/**
 * Seed docs/backlog/jira-seed.json into Jira Cloud (default project from .env).
 *
 * Env (root .env):
 *   JIRA_EMAIL, JIRA_API_TOKEN, JIRA_BASE_URL, JIRA_CLOUD_ID, JIRA_PROJECT_KEY
 *
 * Team-managed projects: Story children are created as Subtask (not Task).
 *
 * Run: node docs/backlog/scripts/seed-jira.mjs
 * Dry-run: node docs/backlog/scripts/seed-jira.mjs --dry-run
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../..');
const BACKLOG_DIR = path.resolve(__dirname, '..');
const SEED_PATH = path.join(BACKLOG_DIR, 'jira-seed.json');
const RESULT_PATH = path.join(BACKLOG_DIR, 'jira-seed-result.json');
const DRY_RUN = process.argv.includes('--dry-run');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const text = fs.readFileSync(filePath, 'utf8');
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadEnvFile(path.join(ROOT, '.env'));

const EMAIL = process.env.JIRA_EMAIL;
const TOKEN = process.env.JIRA_API_TOKEN;
const CLOUD_ID = process.env.JIRA_CLOUD_ID;
const BASE_URL = (process.env.JIRA_BASE_URL || '').replace(/\/$/, '');
const PROJECT_KEY = process.env.JIRA_PROJECT_KEY || 'KAN';

if (!EMAIL || !TOKEN) {
  console.error('Missing JIRA_EMAIL or JIRA_API_TOKEN in .env');
  process.exit(1);
}
if (!BASE_URL && !CLOUD_ID) {
  console.error(
    'Provide JIRA_BASE_URL (e.g. https://yostena.atlassian.net) and/or JIRA_CLOUD_ID',
  );
  process.exit(1);
}

const BASES = [
  ...(BASE_URL ? [`${BASE_URL}/rest/api/3`] : []),
  ...(CLOUD_ID
    ? [`https://api.atlassian.com/ex/jira/${CLOUD_ID}/rest/api/3`]
    : []),
];
let BASE = BASES[0];
const AUTH = Buffer.from(`${EMAIL}:${TOKEN}`).toString('base64');

async function jira(method, urlPath, body, base = BASE) {
  const res = await fetch(`${base}${urlPath}`, {
    method,
    headers: {
      Authorization: `Basic ${AUTH}`,
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const err = new Error(`${method} ${urlPath} → ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

async function resolveBase() {
  let lastErr;
  for (const candidate of BASES) {
    try {
      const me = await jira('GET', '/myself', undefined, candidate);
      BASE = candidate;
      console.log(
        `Authenticated as ${me.displayName || me.emailAddress} via ${candidate}`,
      );
      return me;
    } catch (e) {
      lastErr = e;
      console.warn(`Auth failed on ${candidate}: ${e.status}`);
    }
  }
  throw lastErr || new Error('No working Jira base URL');
}

function sanitizeLabel(label) {
  return String(label)
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 255);
}

function toAdf(description, acceptanceCriteria = [], externalId) {
  const content = [];
  if (description) {
    content.push({
      type: 'paragraph',
      content: [{ type: 'text', text: description }],
    });
  }
  content.push({
    type: 'paragraph',
    content: [
      {
        type: 'text',
        text: `Seed ID: ${externalId}`,
        marks: [{ type: 'code' }],
      },
    ],
  });
  if (acceptanceCriteria?.length) {
    content.push({
      type: 'heading',
      attrs: { level: 3 },
      content: [{ type: 'text', text: 'Acceptance criteria' }],
    });
    content.push({
      type: 'bulletList',
      content: acceptanceCriteria.map((ac) => ({
        type: 'listItem',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: ac }],
          },
        ],
      })),
    });
  }
  return { type: 'doc', version: 1, content };
}

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function mapIssueType(name, available) {
  const lower = name.toLowerCase();
  const exact = available.find((t) => t.name.toLowerCase() === lower);
  if (exact) return exact.name;
  if (lower === 'story') {
    return (
      available.find((t) => /story/i.test(t.name))?.name ||
      available.find((t) => /task/i.test(t.name) && !/sub/i.test(t.name))?.name
    );
  }
  if (lower === 'task') {
    return (
      available.find((t) => /^task$/i.test(t.name))?.name ||
      available.find((t) => /task/i.test(t.name) && !/sub/i.test(t.name))?.name
    );
  }
  if (lower === 'subtask' || lower === 'sub-task') {
    return (
      available.find((t) => /^subtask$/i.test(t.name))?.name ||
      available.find((t) => /sub[\s-]?task/i.test(t.name))?.name
    );
  }
  if (lower === 'epic') {
    return available.find((t) => /epic/i.test(t.name))?.name;
  }
  return null;
}

function extractSeedId(description) {
  let externalId = null;
  const walk = (node) => {
    if (!node) return;
    if (node.type === 'text' && typeof node.text === 'string') {
      const mm = node.text.match(/Seed ID:\s*(\S+)/);
      if (mm) externalId = mm[1];
    }
    if (Array.isArray(node.content)) node.content.forEach(walk);
  };
  walk(description);
  if (!externalId) {
    const m = JSON.stringify(description || '').match(
      /Seed ID:\s*([A-Z0-9-]+)/,
    );
    if (m) externalId = m[1];
  }
  return externalId;
}

function loadPreviousResults() {
  const found = new Map();
  if (!fs.existsSync(RESULT_PATH)) return found;
  try {
    const prev = JSON.parse(fs.readFileSync(RESULT_PATH, 'utf8'));
    for (const row of prev.issues || []) {
      if (row.jiraKey && row.externalId && row.status !== 'error') {
        found.set(row.externalId, {
          key: row.jiraKey,
          issueType: row.issueType,
        });
      }
    }
  } catch {
    /* ignore corrupt result file */
  }
  return found;
}

async function findExistingBySeedLabel() {
  const jql = `project = ${PROJECT_KEY} AND labels = tiver-seed ORDER BY created ASC`;
  const found = new Map();
  let nextPageToken = undefined;
  for (;;) {
    const body = {
      jql,
      maxResults: 100,
      fields: ['summary', 'description', 'labels', 'issuetype'],
      ...(nextPageToken ? { nextPageToken } : {}),
    };
    let data;
    try {
      data = await jira('POST', '/search/jql', body);
    } catch (e) {
      if (e.status === 404 || e.status === 410) {
        // Fallback older query shape if available
        data = await jira(
          'GET',
          `/search/jql?jql=${encodeURIComponent(jql)}&maxResults=100&fields=summary,description,labels,issuetype`,
        );
      } else {
        throw e;
      }
    }
    for (const issue of data.issues || []) {
      const externalId = extractSeedId(issue.fields?.description);
      if (externalId) {
        found.set(externalId, {
          key: issue.key,
          issueType: issue.fields.issuetype.name,
        });
      }
    }
    if (!data.nextPageToken || !(data.issues || []).length) break;
    nextPageToken = data.nextPageToken;
  }
  return found;
}

function buildFields(
  issue,
  typeName,
  parentKey,
  priorities,
  { skipPriority = false } = {},
) {
  const priorityName = issue.priority || 'Medium';
  const priority =
    priorities.find((p) => p.name === priorityName) ||
    priorities.find((p) => p.name === 'Medium');

  const fields = {
    project: { key: PROJECT_KEY },
    summary: issue.summary.slice(0, 255),
    issuetype: { name: typeName },
    description: toAdf(
      issue.description,
      issue.acceptanceCriteria,
      issue.externalId,
    ),
    labels: [...new Set((issue.labels || []).map(sanitizeLabel))].slice(0, 40),
  };
  if (priority && !skipPriority) fields.priority = { name: priority.name };
  if (parentKey) fields.parent = { key: parentKey };
  return fields;
}

async function main() {
  console.log(
    `Project=${PROJECT_KEY} baseUrl=${BASE_URL || '(none)'} cloudId=${CLOUD_ID || '(none)'} dryRun=${DRY_RUN}`,
  );
  const seed = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));
  console.log(`Loaded ${seed.length} seed issues`);

  await resolveBase();

  const project = await jira('GET', `/project/${PROJECT_KEY}`);
  console.log(`OK project ${project.key} — ${project.name}`);

  const meta = await jira(
    'GET',
    `/issue/createmeta?projectKeys=${PROJECT_KEY}&expand=projects.issuetypes`,
  );
  const types = meta.projects?.[0]?.issuetypes || [];
  console.log('Issue types:', types.map((t) => t.name).join(', '));

  const typeMap = {
    Epic: mapIssueType('Epic', types),
    Story: mapIssueType('Story', types),
    Task: mapIssueType('Task', types),
    Subtask: mapIssueType('Subtask', types),
  };
  for (const [k, v] of Object.entries(typeMap)) {
    if (!v && k !== 'Task') {
      console.error(`Cannot map issue type ${k} in project ${PROJECT_KEY}`);
      process.exit(1);
    }
  }
  // Story children must be Subtasks in team-managed projects
  const childType = typeMap.Subtask || typeMap.Task;
  console.log('Type map:', typeMap, 'childType:', childType);

  const priorities = (await jira('GET', '/priority')) || [];

  let existing = loadPreviousResults();
  console.log(`Loaded ${existing.size} ids from previous result file`);
  try {
    const searched = await findExistingBySeedLabel();
    for (const [id, v] of searched) existing.set(id, v);
    console.log(
      `Found ${searched.size} via JQL search; merged map size ${existing.size}`,
    );
  } catch (e) {
    console.warn('Search for existing skipped:', e.message, e.data || '');
  }

  const idToKey = new Map(
    [...existing.entries()].map(([id, v]) => [id, v.key]),
  );
  const results = [...existing.entries()].map(([externalId, v]) => ({
    externalId,
    jiraKey: v.key,
    issueType: v.issueType,
    status: 'skipped-existing',
  }));

  const epics = seed.filter((i) => i.issueType === 'Epic');
  const stories = seed.filter((i) => i.issueType === 'Story');
  const tasks = seed.filter((i) => i.issueType === 'Task');

  // Epics one-by-one
  for (const epic of epics) {
    if (idToKey.has(epic.externalId)) {
      console.log(
        `SKIP epic ${epic.externalId} → ${idToKey.get(epic.externalId)}`,
      );
      continue;
    }
    const fields = buildFields(epic, typeMap.Epic, null, priorities);
    if (DRY_RUN) {
      console.log('DRY epic', epic.externalId, epic.summary);
      idToKey.set(epic.externalId, `DRY-${epic.externalId}`);
      results.push({
        externalId: epic.externalId,
        jiraKey: `DRY-${epic.externalId}`,
        issueType: 'Epic',
        status: 'dry-run',
      });
      continue;
    }
    try {
      const created = await jira('POST', '/issue', { fields });
      idToKey.set(epic.externalId, created.key);
      results.push({
        externalId: epic.externalId,
        jiraKey: created.key,
        issueType: 'Epic',
        status: 'created',
      });
      console.log(`CREATED epic ${epic.externalId} → ${created.key}`);
    } catch (e) {
      console.error(
        `FAIL epic ${epic.externalId}`,
        e.status,
        JSON.stringify(e.data),
      );
      results.push({
        externalId: epic.externalId,
        jiraKey: null,
        issueType: 'Epic',
        status: 'error',
        error: e.data,
      });
    }
  }

  function resolveTypeName(item, typeKey) {
    if (typeKey === 'Task' || item.issueType === 'Task') {
      // Under a Story → Subtask; otherwise Task
      if (item.parentExternalId?.startsWith('STORY-')) return childType;
      return typeMap.Task || childType;
    }
    return typeMap[typeKey];
  }

  async function createBulk(items, typeKey, label) {
    const pending = items.filter((i) => !idToKey.has(i.externalId));
    for (const batch of chunk(pending, 50)) {
      const issueUpdates = [];
      const batchMeta = [];
      for (const item of batch) {
        const parentKey = item.parentExternalId
          ? idToKey.get(item.parentExternalId)
          : null;
        if (item.parentExternalId && !parentKey) {
          results.push({
            externalId: item.externalId,
            jiraKey: null,
            issueType: item.issueType,
            status: 'error',
            error: `Missing parent ${item.parentExternalId}`,
          });
          continue;
        }
        const typeName = resolveTypeName(item, typeKey);
        const isSubtask = /sub/i.test(typeName);
        const fields = buildFields(item, typeName, parentKey, priorities, {
          skipPriority: isSubtask,
        });
        if (DRY_RUN) {
          const dryKey = `DRY-${item.externalId}`;
          idToKey.set(item.externalId, dryKey);
          results.push({
            externalId: item.externalId,
            jiraKey: dryKey,
            issueType: typeName,
            status: 'dry-run',
          });
          continue;
        }
        issueUpdates.push({ fields });
        batchMeta.push({ item, typeName });
      }
      if (DRY_RUN || !issueUpdates.length) continue;
      try {
        const res = await jira('POST', '/issue/bulk', { issueUpdates });
        const errors = res.errors || [];
        const created = res.issues || [];
        let createdIdx = 0;
        for (let i = 0; i < batchMeta.length; i++) {
          const failed = errors.find((e) => e.failedElementNumber === i);
          const { item, typeName } = batchMeta[i];
          if (failed) {
            console.error(
              `FAIL ${label} ${item.externalId}`,
              failed.elementErrors || failed,
            );
            results.push({
              externalId: item.externalId,
              jiraKey: null,
              issueType: typeName,
              status: 'error',
              error: failed,
            });
          } else {
            const c = created[createdIdx++];
            if (!c?.key) {
              results.push({
                externalId: item.externalId,
                jiraKey: null,
                issueType: typeName,
                status: 'error',
                error: 'No key in bulk response',
              });
              continue;
            }
            idToKey.set(item.externalId, c.key);
            results.push({
              externalId: item.externalId,
              jiraKey: c.key,
              issueType: typeName,
              status: 'created',
            });
            console.log(`CREATED ${label} ${item.externalId} → ${c.key}`);
          }
        }
      } catch (e) {
        console.warn(
          `Bulk ${label} failed (${e.status}), falling back to single creates`,
        );
        for (const { item, typeName } of batchMeta) {
          const parentKey = item.parentExternalId
            ? idToKey.get(item.parentExternalId)
            : null;
          const isSubtask = /sub/i.test(typeName);
          const fields = buildFields(item, typeName, parentKey, priorities, {
            skipPriority: isSubtask,
          });
          try {
            const created = await jira('POST', '/issue', { fields });
            idToKey.set(item.externalId, created.key);
            results.push({
              externalId: item.externalId,
              jiraKey: created.key,
              issueType: typeName,
              status: 'created',
            });
            console.log(`CREATED ${label} ${item.externalId} → ${created.key}`);
          } catch (err) {
            console.error(
              `FAIL ${label} ${item.externalId}`,
              err.status,
              JSON.stringify(err.data),
            );
            results.push({
              externalId: item.externalId,
              jiraKey: null,
              issueType: typeName,
              status: 'error',
              error: err.data,
            });
          }
        }
      }
    }
  }

  await createBulk(stories, 'Story', 'story');
  await createBulk(tasks, 'Task', 'subtask');

  const summary = {
    project: PROJECT_KEY,
    dryRun: DRY_RUN,
    totals: {
      seed: seed.length,
      created: results.filter((r) => r.status === 'created').length,
      skipped: results.filter((r) => r.status === 'skipped-existing').length,
      dryRun: results.filter((r) => r.status === 'dry-run').length,
      errors: results.filter((r) => r.status === 'error').length,
    },
    byType: {
      Epic: results.filter(
        (r) => r.issueType === 'Epic' || r.issueType === typeMap.Epic,
      ).length,
      Story: results.filter((r) => r.externalId?.startsWith('STORY-')).length,
      Task: results.filter(
        (r) =>
          r.externalId?.includes('-BE') ||
          r.externalId?.includes('-API') ||
          r.externalId?.includes('-FE') ||
          r.externalId?.includes('-MOB'),
      ).length,
    },
    issues: results,
  };

  fs.writeFileSync(RESULT_PATH, JSON.stringify(summary, null, 2), 'utf8');
  console.log('Wrote', RESULT_PATH);
  console.log('Summary:', summary.totals);
  if (summary.totals.errors) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
