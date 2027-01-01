/**
 * Registrar and Management workflows against the built server and a real
 * PostgreSQL. Run `pnpm build`, then:
 *   TEST_DATABASE_URL=postgresql://…/something_test pnpm test:integration
 * The database must be migrated and seeded. The suite writes to it, so it
 * refuses to run unless the database name contains "test".
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import pg from 'pg';

const databaseUrl = process.env.TEST_DATABASE_URL ?? '';
const databaseName = databaseUrl ? new URL(databaseUrl).pathname.slice(1) : '';
if (!databaseName.includes('test')) {
  throw new Error('TEST_DATABASE_URL must name a database containing "test"');
}

const PORT = process.env.TEST_PORT ?? '4599';
const BASE = `http://127.0.0.1:${PORT}/api/v1`;
const ORIGIN = 'https://portal.example.test';
const PASSWORD = 'Integration#12345';
const run = Date.now().toString(36);
const mail = (who) => `${who}.${run}@example.test`;
const day = (offset) => new Date(Date.now() + offset * 86_400_000);

const db = new pg.Client({ connectionString: databaseUrl.split('?')[0] });
let server;
let serverLog = '';
const tokens = {};
const users = {};
const ctx = {};

async function call(as, method, path, body, headers = {}) {
  const form = body instanceof FormData;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(as ? { authorization: `Bearer ${tokens[as]}` } : {}),
      ...(body && !form ? { 'content-type': 'application/json' } : {}),
      ...headers,
    },
    body: form ? body : body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = undefined;
  }
  return {
    status: res.status,
    data: json?.data ?? json,
    text,
    headers: res.headers,
  };
}

async function expectStatus(status, ...args) {
  const res = await call(...args);
  assert.equal(
    res.status,
    status,
    `${args[1]} ${args[2]} as ${args[0]}: ${res.status} ${res.text.slice(0, 400)}`,
  );
  return res;
}

const login = (email, password = PASSWORD) =>
  call(null, 'POST', '/auth/login', { email, password });

async function signIn(name, email) {
  const res = await login(email);
  assert.ok(res.status < 300, `login ${name}: ${res.text.slice(0, 300)}`);
  tokens[name] = res.data.tokens.accessToken;
  users[name] = res.data.user.id;
}

const publicSignUp = (email, extra = {}) =>
  call(
    null,
    'POST',
    '/auth/better-auth/sign-up/email',
    { email, password: PASSWORD, name: 'Public Person', ...extra },
    { origin: ORIGIN },
  );

const access = async (email) =>
  (
    await db.query(
      `select u.id, u.role, b.name as bundle, t.id as "traineeProfileId"
       from "user" u
       left join "AuthorityBundle" b on b.id = u."authorityBundleId"
       left join trainee_profiles t on t."userId" = u.id
      where u.email = $1`,
      [email],
    )
  ).rows[0];

/** The first admin normally comes from the seed; here one is promoted in the database. */
async function firstAdmin() {
  const res = await publicSignUp(mail('admin'));
  assert.equal(res.status, 200, res.text);
  const { id } = await access(mail('admin'));
  await db.query('delete from trainee_profiles where "userId" = $1', [id]);
  await db.query(
    `update "user" set role = 'ADMIN', "authorityBundleId" =
       (select id from "AuthorityBundle" where name = 'PLATFORM_ADMIN') where id = $1`,
    [id],
  );
  await signIn('admin', mail('admin'));
}

async function staff(name, staffRole) {
  await expectStatus(201, 'admin', 'POST', '/admins/users', {
    email: mail(name),
    password: PASSWORD,
    name: `${name} Tester`,
    staffRole,
  });
  const created = await access(mail(name));
  assert.equal(created.bundle, staffRole.toUpperCase());
  assert.equal(created.role, 'USER');
  await signIn(name, mail(name));
}

async function walkIn(name) {
  const { data } = await expectStatus(
    201,
    'registrar',
    'POST',
    '/enrollments/walk-in',
    {
      name: `${name} Student`,
      email: mail(name),
      password: PASSWORD,
      highestGrade: 12,
      packageId: ctx.packageId,
      licenseCategory: 'AUTO',
      paymentOption: 'INSTALLMENT',
    },
  );
  await signIn(name, mail(name));
  return data.enrollment;
}

async function upload(as, fileName) {
  const form = new FormData();
  form.set('entityType', 'User');
  form.set('entityId', users[as]);
  form.set('name', fileName);
  form.set(
    'file',
    new Blob([`content of ${fileName}`], { type: 'text/plain' }),
    `${fileName}.txt`,
  );
  const { data } = await expectStatus(
    201,
    as,
    'POST',
    '/documents/upload',
    form,
  );
  return data[0];
}

const vehicleState = async () =>
  (
    await db.query(
      'select status, "statusSubstate" from vehicles where id = $1',
      [ctx.vehicleId],
    )
  ).rows[0].statusSubstate;

before(async () => {
  await db.connect();
  const cwd = mkdtempSync(join(tmpdir(), 'topds-it-'));
  server = spawn(process.execPath, [resolve('dist/src/main.js')], {
    cwd, // no .env here: the suite never uses real credentials
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'staging',
      PORT,
      DATABASE_URL: databaseUrl,
      BETTER_AUTH_SECRET: 'integration-only-secret-0123456789abcdef',
      BETTER_AUTH_URL: `http://127.0.0.1:${PORT}`,
      CORS_ORIGINS: ORIGIN,
      STORAGE_TYPE: 'local',
      LOCAL_UPLOAD_PATH: 'files',
      MEDIA_URL: `http://127.0.0.1:${PORT}`,
    },
  });
  const collect = (chunk) => (serverLog = (serverLog + chunk).slice(-8000));
  server.stdout.on('data', collect);
  server.stderr.on('data', collect);
  const deadline = Date.now() + 90_000;
  for (;;) {
    const ready = await fetch(`${BASE}/health/live`).then(
      (r) => r.ok,
      () => false,
    );
    if (ready) break;
    if (server.exitCode !== null || Date.now() > deadline) {
      throw new Error(`Server did not start:\n${serverLog}`);
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  ctx.packageId = (
    await db.query(
      `select id from training_packages where "referenceId" = 'SYN-PKG-00001'`,
    )
  ).rows[0].id;
  ctx.yardId = (
    await db.query(`select id from yards where "referenceId" = 'SYN-YRD-00001'`)
  ).rows[0].id;
  await firstAdmin();
  await staff('registrar', 'registrar');
  await staff('management', 'management');
  await staff('trainer', 'trainer');
  ctx.enrollment = await walkIn('student');
  ctx.otherEnrollment = await walkIn('other');
});

after(async () => {
  server?.kill('SIGTERM');
  await db.end();
});

test('health answers 200 when only optional providers are missing', async () => {
  const res = await call(null, 'GET', '/health');
  assert.equal(res.status, 200);
  assert.equal(res.data.checks.database.status, 'ok');
  assert.equal(res.data.checks.smtp.status, 'degraded');
});

test('public registration only ever creates students', async () => {
  const attempts = {
    library: () => publicSignUp(mail('pub1')),
    libraryInjected: () =>
      publicSignUp(mail('pub2'), {
        role: 'ADMIN',
        isSuperAdmin: true,
        authorityBundle: 'STAFF',
      }),
    register: () =>
      call(null, 'POST', '/auth/register', {
        email: mail('pub3'),
        password: PASSWORD,
        name: 'Public Person',
      }),
    trainee: () =>
      call(null, 'POST', '/auth/register/trainee', {
        email: mail('pub4'),
        password: PASSWORD,
        name: 'Public Person',
      }),
  };
  let n = 0;
  for (const [route, attempt] of Object.entries(attempts)) {
    const res = await attempt();
    assert.ok(res.status < 300, `${route}: ${res.text.slice(0, 300)}`);
    const created = await access(mail(`pub${++n}`));
    assert.equal(created.role, 'USER', route);
    assert.equal(created.bundle, 'TRAINEE', route);
    assert.ok(created.traineeProfileId, `${route} creates the student profile`);
  }

  const staffBundle = (
    await db.query(`select id from "AuthorityBundle" where name = 'STAFF'`)
  ).rows[0].id;
  const rejected = [
    await publicSignUp(mail('pub5'), { authorityBundleId: staffBundle }),
    await call(null, 'POST', '/auth/register', {
      email: mail('pub5'),
      password: PASSWORD,
      name: 'X',
      role: 'ADMIN',
    }),
    await call(null, 'POST', '/auth/register/trainee', {
      email: mail('pub5'),
      password: PASSWORD,
      name: 'X',
      authorityBundleId: staffBundle,
    }),
  ];
  for (const res of rejected) assert.equal(res.status, 400, res.text);
  assert.equal(await access(mail('pub5')), undefined);

  // Nor can a signed-in student raise their own access later.
  await signIn('pub1', mail('pub1'));
  for (const body of [
    { role: 'ADMIN' },
    { authorityBundleId: staffBundle },
    { name: 'Renamed', role: 'ADMIN' },
  ]) {
    await call('pub1', 'POST', '/auth/better-auth/update-user', body, {
      origin: ORIGIN,
    });
  }
  const after = await access(mail('pub1'));
  assert.equal(after.role, 'USER');
  assert.equal(after.bundle, 'TRAINEE');
});

test('disabling registration closes every public route', async () => {
  const set = (value) =>
    db.query('update "SystemSettings" set "allowRegistration" = $1', [value]);
  await set(false);
  try {
    const body = { email: mail('closed'), password: PASSWORD, name: 'Closed' };
    assert.equal((await publicSignUp(mail('closed'))).status, 403);
    await expectStatus(403, null, 'POST', '/auth/register', body);
    await expectStatus(403, null, 'POST', '/auth/register/trainee', body);
    assert.equal(await access(mail('closed')), undefined);
  } finally {
    await set(true);
  }
});

test('only an admin creates staff accounts', async () => {
  const body = (who, extra = {}) => ({
    email: mail(who),
    password: PASSWORD,
    name: 'Staff Person',
    ...extra,
  });
  const trainer = {
    email: mail('newtrainer'),
    firstName: 'New',
    lastName: 'Trainer',
    licenseNumber: `N-${run}`,
    licenseExpiresAt: day(400),
    instructorPermitNo: `NP-${run}`,
    permitExpiresAt: day(400),
  };
  await expectStatus(401, null, 'POST', '/admins/users', body('sneaky'));
  for (const who of ['student', 'trainer', 'registrar', 'management']) {
    await expectStatus(403, who, 'POST', '/admins/users', body('sneaky'));
    await expectStatus(
      403,
      who,
      'POST',
      '/admins/users',
      body('sneaky', { role: 'ADMIN' }),
    );
    await expectStatus(403, who, 'POST', '/admins', { userId: users[who] });
    // Everyone may update their own record, but never their own access.
    const self = `/admins/users/${users[who]}`;
    await expectStatus(403, who, 'PATCH', `${self}/role`, { role: 'ADMIN' });
    await expectStatus(403, who, 'POST', `${self}/roles`, {
      customRoleIds: [crypto.randomUUID()],
    });
    await expectStatus(403, who, 'PATCH', `${self}/status`, {
      status: 'ACTIVE',
    });
    await expectStatus(
      403,
      who,
      'POST',
      '/practical-training/trainers',
      trainer,
    );
  }
  assert.equal(await access(mail('sneaky')), undefined);
  assert.equal(await access(mail('newtrainer')), undefined);

  // A permission grant alone is not enough: the system role decides.
  const grant = (
    await db.query(
      `insert into "AuthorityPermission" ("id", "authorityBundleId", "resourceSlug", "actionSlug")
     select gen_random_uuid()::text, id, 'system:users', 'create' from "AuthorityBundle" where name = 'REGISTRAR'
     returning id`,
    )
  ).rows[0].id;
  try {
    await expectStatus(
      403,
      'registrar',
      'POST',
      '/admins/users',
      body('sneaky'),
    );
    await expectStatus(403, 'registrar', 'POST', '/admins', {
      userId: users.registrar,
    });
  } finally {
    await db.query('delete from "AuthorityPermission" where id = $1', [grant]);
  }

  await expectStatus(201, 'admin', 'POST', '/admins/users', body('clerk'));
  assert.deepEqual(
    (({ role, bundle, traineeProfileId }) => ({
      role,
      bundle,
      traineeProfileId,
    }))(await access(mail('clerk'))),
    { role: 'USER', bundle: 'STAFF', traineeProfileId: null },
  );
  await expectStatus(
    201,
    'admin',
    'POST',
    '/admins/users',
    body('admin2', { role: 'ADMIN' }),
  );
  assert.equal((await access(mail('admin2'))).bundle, 'PLATFORM_ADMIN');
  await signIn('admin2', mail('admin2'));
  for (const staffRole of [
    'super_admin',
    'platform_admin',
    'trainee',
    'REGISTRAR',
  ]) {
    await expectStatus(
      400,
      'admin',
      'POST',
      '/admins/users',
      body('sneaky', { staffRole }),
    );
  }
  await expectStatus(
    400,
    'admin',
    'POST',
    '/admins/users',
    body('sneaky', { role: 'ADMIN', staffRole: 'registrar' }),
  );
  await expectStatus(
    403,
    'registrar',
    'POST',
    '/admins/users',
    body('sneaky', { staffRole: 'registrar' }),
  );
  assert.equal(await access(mail('sneaky')), undefined);
  await expectStatus(
    403,
    'admin2',
    'POST',
    '/admins/users',
    body('super', { role: 'SUPER_ADMIN' }),
  );
  await expectStatus(403, 'admin2', 'POST', '/admins', {
    userId: users.admin2,
    isSuperAdmin: true,
  });
  await expectStatus(
    201,
    'admin',
    'POST',
    '/practical-training/trainers',
    trainer,
  );
  assert.equal((await access(mail('newtrainer'))).bundle, 'TRAINER');
});

test('public currency list is readable without a session', async () => {
  const res = await expectStatus(
    200,
    null,
    'GET',
    '/financial/currencies/public/active',
  );
  assert.ok(Array.isArray(res.data));
});

test('registrar records payments; status, limits and roles are enforced', async () => {
  const path = `/enrollments/${ctx.enrollment.id}`;
  const before = (
    await expectStatus(200, 'registrar', 'GET', `${path}/payment-status`)
  ).data;
  assert.equal(before.paymentStatus, 'Unpaid');
  assert.equal(before.activation.eligible, false);
  assert.equal(before.activation.blockers.length, 2);
  await expectStatus(400, 'registrar', 'POST', `${path}/activate`);

  const cash = (amount) => ({ amount, method: 'CASH' });
  await expectStatus(403, 'management', 'POST', `${path}/payments`, cash(100));
  await expectStatus(403, 'student', 'POST', `${path}/payments`, cash(100));
  await expectStatus(
    400,
    'registrar',
    'POST',
    `${path}/payments`,
    cash(999_999),
  );
  await expectStatus(400, 'registrar', 'POST', `${path}/payments`, {
    amount: 10,
    method: 'BANK_TRANSFER',
  });

  const first = (
    await expectStatus(
      201,
      'registrar',
      'POST',
      `${path}/payments`,
      cash(before.firstPaymentRequired - 1000),
    )
  ).data;
  assert.equal(first.paymentStatus.paymentStatus, 'Partially Paid');
  assert.equal(first.paymentStatus.firstPaymentMet, false);

  // 1000 is left: two simultaneous payments of 1000 must not both succeed.
  const both = await Promise.all(
    [1, 2].map(() => call('registrar', 'POST', `${path}/payments`, cash(1000))),
  );
  assert.equal(
    both.filter((r) => r.status === 201).length,
    1,
    both.map((r) => r.text).join('\n'),
  );
  const after = (
    await expectStatus(200, 'management', 'GET', `${path}/payment-status`)
  ).data;
  assert.equal(after.amountPaid, before.firstPaymentRequired);
  assert.equal(after.firstPaymentMet, true);
  assert.equal(after.enrollmentStatus, 'REGISTERED');

  const list = (
    await expectStatus(
      200,
      'management',
      'GET',
      '/financial/enrollments/payment-status?limit=100',
    )
  ).data;
  const row = list.data.find((r) => r.enrollmentId === ctx.enrollment.id);
  assert.equal(row.paymentStatus, 'Partially Paid');
});

test('a failed request does not burn its idempotency key, a repeat is refused', async () => {
  const path = `/enrollments/${ctx.otherEnrollment.id}/payments`;
  const key = { 'idempotency-key': `k-${run}` };
  await expectStatus(
    400,
    'registrar',
    'POST',
    path,
    { amount: -1, method: 'CASH' },
    key,
  );
  await expectStatus(
    201,
    'registrar',
    'POST',
    path,
    { amount: 100, method: 'CASH' },
    key,
  );
  await expectStatus(
    409,
    'registrar',
    'POST',
    path,
    { amount: 100, method: 'CASH' },
    key,
  );
});

test('documents are private to the student, readable by staff, and activate the student', async () => {
  const path = `/enrollments/${ctx.enrollment.id}/documents`;
  for (const documentType of [
    'NATIONAL_ID',
    'PHOTOGRAPH',
    'EDUCATION_CERTIFICATE',
  ]) {
    const doc = await upload('student', documentType);
    ctx.documentId = doc.id;
    await expectStatus(403, 'other', 'GET', `/documents/${doc.id}`);
    await expectStatus(403, 'other', 'GET', `/documents/${doc.id}/download`);
    await expectStatus(
      403,
      'other',
      'POST',
      `/enrollments/${ctx.otherEnrollment.id}/documents`,
      { documentType, documentId: doc.id },
    );
    const added = (
      await expectStatus(201, 'student', 'POST', path, {
        documentType,
        documentId: doc.id,
      })
    ).data;
    const file = await expectStatus(
      200,
      'registrar',
      'GET',
      `${path}/${added.id}/download`,
    );
    assert.equal(file.text, `content of ${documentType}`);
    assert.match(file.headers.get('content-disposition'), /^attachment/);
    await expectStatus(
      200,
      'registrar',
      'PATCH',
      `${path}/${added.id}/review`,
      { status: 'APPROVED' },
    );
  }
  await expectStatus(
    200,
    'student',
    'GET',
    `/documents/${ctx.documentId}/download`,
  );
  await expectStatus(403, 'other', 'GET', path);
  const visible = (
    await expectStatus(200, 'other', 'GET', '/documents?limit=100')
  ).data;
  assert.ok(!JSON.stringify(visible).includes(ctx.documentId));

  const status = (
    await expectStatus(
      200,
      'registrar',
      'GET',
      `/enrollments/${ctx.enrollment.id}/payment-status`,
    )
  ).data;
  assert.equal(status.enrollmentStatus, 'WAITING_FOR_CLASS');
  assert.equal(status.activation.activated, true);
});

test('uploads cannot leave the upload folder', async () => {
  const form = new FormData();
  form.set('entityType', '../../../escape');
  form.set('entityId', users.student);
  form.set('file', new Blob(['x'], { type: 'text/plain' }), 'x.txt');
  await expectStatus(400, 'student', 'POST', '/documents/upload', form);
});

test('registered students are accepted in scheduling, waitlist and accidents', async () => {
  // Class formation is not under test here.
  await db.query(
    `update enrollments set status = 'ENROLLED' where id = any($1)`,
    [[ctx.enrollment.id, ctx.otherEnrollment.id]],
  );
  assert.doesNotMatch(
    users.student,
    /^[0-9a-f]{8}-[0-9a-f]{4}-/,
    'Better Auth ids are not UUIDs',
  );

  const trainer = (
    await expectStatus(
      201,
      'registrar',
      'POST',
      '/practical-training/trainers',
      {
        userId: users.trainer,
        licenseClass: 'B',
        licenseNumber: `L-${run}`,
        licenseExpiresAt: day(400),
        instructorPermitNo: `P-${run}`,
        permitExpiresAt: day(400),
      },
    )
  ).data;
  ctx.trainerId = trainer.id;
  await expectStatus(
    200,
    'registrar',
    'PUT',
    `/practical-training/trainers/${trainer.id}/availability`,
    {
      windows: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
        dayOfWeek,
        startTime: '00:00',
        endTime: '23:59',
      })),
    },
  );
  await expectStatus(
    200,
    'registrar',
    'PUT',
    `/practical-training/schedules/trainees/${ctx.enrollment.traineeProfileId}/availability`,
    {
      windows: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
        dayOfWeek,
        startTime: '00:00',
        endTime: '23:59',
      })),
    },
  );
  const vehicle = (
    await expectStatus(201, 'registrar', 'POST', '/fleet/vehicles', {
      plateNo: `T-${run}`,
      model: 'Corolla',
      vehicleType: 'CAR',
      year: 2024,
      licenseClass: 'B',
      insuranceExpiry: day(400),
      registrationExpiry: day(400),
    })
  ).data;
  ctx.vehicleId = vehicle.id;
  await expectStatus(
    201,
    'registrar',
    'POST',
    `/practical-training/trainers/${trainer.id}/vehicles`,
    { vehicleId: vehicle.id },
  );

  const startAt = day(3);
  startAt.setUTCHours(8, 0, 0, 0);
  const session = {
    traineeUserId: users.student,
    trainerUserId: users.trainer,
    vehicleId: vehicle.id,
    yardId: ctx.yardId,
    enrollmentId: ctx.enrollment.id,
    startAt,
  };
  await expectStatus(
    400,
    'registrar',
    'POST',
    '/practical-training/schedules/sessions',
    { ...session, enrollmentId: ctx.otherEnrollment.id },
  );
  await expectStatus(
    404,
    'registrar',
    'POST',
    '/practical-training/schedules/sessions',
    { ...session, traineeUserId: users.management },
  );
  ctx.sessionId = (
    await expectStatus(
      201,
      'registrar',
      'POST',
      '/practical-training/schedules/sessions',
      session,
    )
  ).data.id;
  await expectStatus(
    201,
    'registrar',
    'POST',
    '/practical-training/schedules/waitlist',
    { traineeUserId: users.student, enrollmentId: ctx.enrollment.id },
  );
  await expectStatus(201, 'trainer', 'POST', '/safety/accidents', {
    vehicleId: vehicle.id,
    traineeUserId: users.student,
    severity: 'LEVEL_1',
    description: 'Scratch',
    damageInfo: 'Paint',
    actionsTaken: 'None',
    injury: false,
    photoUrls: ['https://files.example.test/a.jpg'],
  });
});

test('cancelling a work order releases the vehicle only when nothing else holds it', async () => {
  const open = () =>
    expectStatus(201, 'registrar', 'POST', '/maintenance/work-orders', {
      vehicleId: ctx.vehicleId,
      type: 'SCHEDULED',
      workshopName: 'Garage',
      description: 'Service',
    }).then((r) => r.data.id);
  const cancel = (id) =>
    expectStatus(200, 'registrar', 'PATCH', `/maintenance/work-orders/${id}`, {
      status: 'CANCELLED',
    });
  const first = await open();
  const second = await open();
  assert.equal(await vehicleState(), 'IN_WORKSHOP');
  await expectStatus(
    400,
    'registrar',
    'PATCH',
    `/maintenance/work-orders/${first}`,
    { status: 'COMPLETED' },
  );
  await cancel(first);
  assert.equal(await vehicleState(), 'IN_WORKSHOP');
  await cancel(second);
  assert.equal(await vehicleState(), 'AVAILABLE');
  await expectStatus(
    409,
    'registrar',
    'PATCH',
    `/maintenance/work-orders/${second}`,
    { status: 'IN_PROGRESS' },
  );

  const third = await open();
  await expectStatus(
    201,
    'registrar',
    'POST',
    `/maintenance/work-orders/${third}/complete`,
    { cost: 100 },
  );
  assert.equal(await vehicleState(), 'NEEDS_INSPECTION');
  await expectStatus(
    201,
    'registrar',
    'POST',
    `/maintenance/work-orders/${third}/clear`,
    { inspectionNotes: 'Fine' },
  );
  assert.equal(await vehicleState(), 'AVAILABLE');
});

test('management reads exams, branches, students and corrects student details', async () => {
  await expectStatus(
    200,
    'management',
    'GET',
    '/learning/exam-attempts/performance',
  );
  await expectStatus(
    200,
    'management',
    'GET',
    '/learning/progress/performance',
  );
  const attempts = (
    await expectStatus(
      200,
      'management',
      'GET',
      '/learning/exam-attempts?limit=5',
    )
  ).data;
  assert.equal(attempts.limit, 5);
  await expectStatus(403, 'student', 'GET', '/learning/exam-attempts');

  for (const role of ['management', 'registrar']) {
    assert.ok(
      (await expectStatus(200, role, 'GET', '/branches')).data.total >= 1,
    );
    assert.ok((await expectStatus(200, role, 'GET', '/yards')).data.total >= 1);
  }

  const found = (
    await expectStatus(
      200,
      'management',
      'GET',
      `/students?search=${mail('student')}`,
    )
  ).data;
  assert.equal(found.total, 1);
  const updated = (
    await expectStatus(
      200,
      'management',
      'PATCH',
      `/students/${found.data[0].id}`,
      { firstName: 'Corrected', city: 'Adama' },
    )
  ).data;
  assert.equal(updated.user.name, 'Corrected Student');
  await expectStatus(
    400,
    'management',
    'PATCH',
    `/students/${found.data[0].id}`,
    { status: 'ENROLLED' },
  );
  await expectStatus(403, 'student', 'GET', '/students');
});

test('every role saves its own preferences', async () => {
  for (const role of ['management', 'registrar', 'student']) {
    assert.equal(
      (await expectStatus(200, role, 'GET', '/users/me/preferences')).data
        .theme,
      'light',
    );
    await expectStatus(200, role, 'PATCH', '/users/me/preferences', {
      theme: 'dark',
    });
    assert.equal(
      (await expectStatus(200, role, 'GET', '/users/me/preferences')).data
        .theme,
      'dark',
    );
  }
  await expectStatus(400, 'student', 'PATCH', '/users/me/preferences', {
    theme: 'pink',
  });
});

test('registrar marks notifications as read', async () => {
  const inbox = (
    await expectStatus(200, 'registrar', 'GET', '/notifications?limit=5')
  ).data;
  assert.ok(inbox.data.length > 0);
  await expectStatus(
    200,
    'registrar',
    'PATCH',
    `/notifications/${inbox.data[0].id}/read`,
  );
});

test('trainer ratings follow the five-session and five-response rules', async () => {
  const rate = (as, sessionId) =>
    call(as, 'POST', '/practical-training/trainers/ratings', {
      sessionId,
      rating: 4,
    });
  const { rows } = await db.query(
    'select * from training_sessions where id = $1',
    [ctx.sessionId],
  );
  const template = rows[0];
  const ids = [];
  for (let i = 1; i <= 25; i++) {
    const copy = {
      ...template,
      id: crypto.randomUUID(),
      referenceId: `IT-${run}-${i}`,
      status: 'COMPLETED',
      startAt: day(-60 + i),
      endAt: new Date(day(-60 + i).getTime() + 3_600_000),
    };
    const columns = Object.keys(copy);
    await db.query(
      `insert into training_sessions (${columns.map((c) => `"${c}"`).join(',')}) values (${columns.map((_, n) => `$${n + 1}`).join(',')})`,
      Object.values(copy),
    );
    ids.push(copy.id);
  }
  assert.equal((await rate('student', ids[3])).status, 400);
  assert.equal((await rate('other', ids[4])).status, 404);
  const path = `/practical-training/trainers/${ctx.trainerId}/ratings`;
  for (const n of [4, 9, 14, 19])
    assert.equal((await rate('student', ids[n])).status, 201);
  assert.equal((await rate('student', ids[4])).status, 409);
  const hidden = (await expectStatus(200, 'management', 'GET', path)).data;
  assert.equal(hidden.summary.averageRating, null);
  assert.equal(hidden.data.length, 0);
  assert.equal((await rate('student', ids[24])).status, 201);
  const shown = (await expectStatus(200, 'management', 'GET', path)).data;
  assert.equal(shown.summary.averageRating, 4);
  await expectStatus(403, 'registrar', 'GET', path);
  const asManagement = (
    await expectStatus(
      200,
      'management',
      'GET',
      '/practical-training/trainers?limit=100',
    )
  ).data;
  assert.equal(
    asManagement.data.find((t) => t.id === ctx.trainerId).averageRating,
    4,
  );
  const asRegistrar = (
    await expectStatus(
      200,
      'registrar',
      'GET',
      '/practical-training/trainers?limit=100',
    )
  ).data;
  assert.ok(!('averageRating' in asRegistrar.data[0]));
  const inactive = (
    await expectStatus(
      200,
      'registrar',
      'GET',
      '/practical-training/trainers?isActive=false&limit=100',
    )
  ).data;
  assert.ok(inactive.data.every((t) => t.isActive === false));
});

test('a trainer is removed only after sessions and vehicles are handed over', async () => {
  const path = `/practical-training/trainers/${ctx.trainerId}`;
  await expectStatus(403, 'registrar', 'DELETE', path);
  await expectStatus(409, 'admin', 'DELETE', path);
  await db.query(
    `update training_sessions set status = 'CANCELLED' where id = $1`,
    [ctx.sessionId],
  );
  await expectStatus(409, 'admin', 'DELETE', path);
  const assignment = (
    await expectStatus(200, 'registrar', 'GET', `${path}/vehicles`)
  ).data[0];
  await expectStatus(
    200,
    'registrar',
    'PATCH',
    `/practical-training/trainers/vehicle-assignments/${assignment.id}/return`,
  );
  await expectStatus(200, 'admin', 'DELETE', path);
  await expectStatus(404, 'registrar', 'GET', path);
  const again = (
    await expectStatus(
      201,
      'registrar',
      'POST',
      '/practical-training/trainers',
      {
        userId: users.trainer,
        licenseNumber: `L2-${run}`,
        licenseExpiresAt: day(400),
        instructorPermitNo: `P2-${run}`,
        permitExpiresAt: day(400),
      },
    )
  ).data;
  assert.equal(again.id, ctx.trainerId);
});

test('a submission is not marked as sent when no mail provider is configured', async () => {
  await db.query(
    `update enrollments set status = 'ELIGIBLE_FOR_NATIONAL_EXAM' where id = $1`,
    [ctx.enrollment.id],
  );
  const created = (
    await expectStatus(
      201,
      'registrar',
      'POST',
      '/transport-authority/submissions',
      {
        authorityEmail: 'authority@example.test',
        enrollmentIds: [ctx.enrollment.id],
      },
    )
  ).data;
  await expectStatus(
    503,
    'registrar',
    'POST',
    `/transport-authority/submissions/${created.id}/email`,
  );
  const stored = (
    await expectStatus(
      200,
      'registrar',
      'GET',
      `/transport-authority/submissions/${created.id}`,
    )
  ).data;
  assert.equal(stored.status, 'DRAFT');
  assert.equal(stored.emailStatus, 'NOT_SENT');
});

test('Better Auth cookie sessions work and failed logins lock one account only', async () => {
  const origin = { origin: ORIGIN };
  const signedIn = await call(
    null,
    'POST',
    '/auth/better-auth/sign-in/email',
    { email: mail('management'), password: PASSWORD },
    origin,
  );
  assert.equal(signedIn.status, 200, signedIn.text);
  const cookie = signedIn.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
  const session = await call(
    null,
    'GET',
    '/auth/better-auth/get-session',
    undefined,
    { cookie },
  );
  assert.equal(session.data.user.email, mail('management'));
  // Well past the former limit of 10 per address.
  const reads = await Promise.all(
    Array.from({ length: 30 }, () =>
      call(null, 'GET', '/auth/better-auth/get-session', undefined, { cookie }),
    ),
  );
  assert.ok(reads.every((r) => r.status === 200));

  const attempts = [];
  for (let i = 0; i < 11; i++)
    attempts.push((await login(mail('other'), 'wrong-password-1')).status);
  assert.equal(attempts.at(-1), 429, attempts.join());
  assert.ok((await login(mail('registrar'))).status < 300);
});
