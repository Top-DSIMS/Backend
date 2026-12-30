/**
 * Split legacy fullstack Stories into Backend + Frontend stories.
 * Adds filter labels: `backend` | `frontend`.
 *
 * Run: node docs/backlog/scripts/sync-layer-labels.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../..');
const BACKLOG_DIR = path.resolve(__dirname, '..');
const RESULT_PATH = path.join(BACKLOG_DIR, 'jira-seed-result.json');
const SEED_PATH = path.join(BACKLOG_DIR, 'jira-seed.json');
const LEGACY_PATH = path.join(BACKLOG_DIR, 'jira-seed-result.legacy.json');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const raw of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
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
const BASE_URL = (process.env.JIRA_BASE_URL || '').replace(/\/$/, '');
const PROJECT_KEY = process.env.JIRA_PROJECT_KEY || 'KAN';
const BASE = `${BASE_URL}/rest/api/3`;
const AUTH = Buffer.from(`${EMAIL}:${TOKEN}`).toString('base64');

async function jira(method, urlPath, body) {
  const res = await fetch(`${BASE}${urlPath}`, {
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
        content: [{ type: 'paragraph', content: [{ type: 'text', text: ac }] }],
      })),
    });
  }
  return { type: 'doc', version: 1, content };
}

async function main() {
  // Prefer legacy mapping snapshot if present (pre-botched sync)
  const mapSource = fs.existsSync(LEGACY_PATH) ? LEGACY_PATH : RESULT_PATH;
  const result = JSON.parse(fs.readFileSync(mapSource, 'utf8'));
  const seed = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));
  const newSeedById = new Map(seed.map((i) => [i.externalId, i]));

  // Build maps from whatever result file we have + discover via JQL if needed
  const idToKey = new Map(
    (result.issues || [])
      .filter((i) => i.jiraKey && i.externalId)
      .map((i) => [i.externalId, i.jiraKey]),
  );

  // Legacy pairs: story STORY-n-m, tasks STORY-n-m-BE / STORY-n-m-FE
  // Also accept already-converted STORY-n-m-BE story keys
  const baseIds = new Set();
  for (const id of idToKey.keys()) {
    const m = id.match(/^(STORY-\d+-\d+)(?:-(BE|FE)(?:-TASK)?)?$/);
    if (m) baseIds.add(m[1]);
  }

  // Known epic keys
  const epicKeys = new Map();
  for (const [id, key] of idToKey) {
    if (id.startsWith('EPIC-')) epicKeys.set(id, key);
  }

  const updates = [];
  console.log(`Processing ${baseIds.size} feature bases`);

  for (const baseId of [...baseIds].sort()) {
    const beSeed = newSeedById.get(`${baseId}-BE`);
    const feSeed = newSeedById.get(`${baseId}-FE`);
    const beTaskSeed = newSeedById.get(`${baseId}-BE-TASK`);
    const feTaskSeed = newSeedById.get(`${baseId}-FE-TASK`);
    if (!beSeed || !feSeed) {
      console.warn(`No seed for ${baseId}`);
      continue;
    }

    const epicKey = epicKeys.get(beSeed.parentExternalId);
    if (!epicKey) {
      console.warn(`No epic key for ${beSeed.parentExternalId}`);
      continue;
    }

    // Resolve keys carefully — never confuse story with task
    let backendStoryKey =
      idToKey.get(`${baseId}-BE`) &&
      !String(idToKey.get(`${baseId}-BE`)).includes('placeholder')
        ? null
        : null;

    // Prefer legacy story key STORY-n-m
    const legacyStoryKey = idToKey.get(baseId);
    const legacyBeTaskKey = idToKey.get(`${baseId}-BE`);
    const legacyFeTaskKey = idToKey.get(`${baseId}-FE`);

    // If STORY-n-m-BE already points at a key that was the legacy story (same as baseId key), use it
    backendStoryKey = legacyStoryKey || idToKey.get(`${baseId}-BE`);

    // Heuristic: if legacyBeTaskKey === legacyStoryKey, mapping was corrupted; treat as story only
    let beTaskKey =
      legacyBeTaskKey && legacyBeTaskKey !== legacyStoryKey
        ? legacyBeTaskKey
        : null;
    let feTaskKey =
      legacyFeTaskKey && legacyFeTaskKey !== legacyStoryKey
        ? legacyFeTaskKey
        : null;

    // If we only have STORY-n-m-BE mapped and no baseId, that key is the backend story
    if (!legacyStoryKey && idToKey.get(`${baseId}-BE`)) {
      backendStoryKey = idToKey.get(`${baseId}-BE`);
      beTaskKey = idToKey.get(`${baseId}-BE-TASK`) || null;
    }

    if (!backendStoryKey) {
      console.warn(`No backend story key for ${baseId}`);
      continue;
    }

    // Update backend story
    try {
      await jira('PUT', `/issue/${backendStoryKey}`, {
        fields: {
          summary: beSeed.summary,
          description: toAdf(
            beSeed.description,
            beSeed.acceptanceCriteria,
            beSeed.externalId,
          ),
          labels: [...new Set((beSeed.labels || []).map(sanitizeLabel))],
        },
      });
      console.log(`OK backend story ${backendStoryKey}: ${beSeed.summary}`);
      updates.push({
        externalId: beSeed.externalId,
        jiraKey: backendStoryKey,
        issueType: 'Story',
        status: 'updated-backend',
      });
    } catch (e) {
      console.error(
        `FAIL backend story ${backendStoryKey}`,
        e.status,
        JSON.stringify(e.data),
      );
      continue;
    }

    // Create or update frontend story
    let frontendStoryKey = idToKey.get(`${baseId}-FE-STORY`);
    // Don't reuse FE task key as story
    if (frontendStoryKey && feTaskKey && frontendStoryKey === feTaskKey) {
      frontendStoryKey = null;
    }
    // Also ignore if mapped FE id was the old task
    const mappedFe = idToKey.get(`${baseId}-FE`);
    if (
      !frontendStoryKey &&
      mappedFe &&
      mappedFe !== feTaskKey &&
      mappedFe !== backendStoryKey
    ) {
      // Could be a previously created FE story if we stored it under STORY-n-m-FE incorrectly
      // Only trust if issue type is Story — check via API
      try {
        const issue = await jira(
          'GET',
          `/issue/${mappedFe}?fields=issuetype,summary`,
        );
        if (issue.fields.issuetype.name === 'Story') {
          frontendStoryKey = mappedFe;
        }
      } catch {
        /* ignore */
      }
    }

    if (!frontendStoryKey) {
      try {
        const created = await jira('POST', '/issue', {
          fields: {
            project: { key: PROJECT_KEY },
            summary: feSeed.summary,
            issuetype: { name: 'Story' },
            description: toAdf(
              feSeed.description,
              feSeed.acceptanceCriteria,
              feSeed.externalId,
            ),
            labels: [...new Set((feSeed.labels || []).map(sanitizeLabel))],
            parent: { key: epicKey },
          },
        });
        frontendStoryKey = created.key;
        console.log(`OK frontend story ${frontendStoryKey}: ${feSeed.summary}`);
        updates.push({
          externalId: feSeed.externalId,
          jiraKey: frontendStoryKey,
          issueType: 'Story',
          status: 'created-frontend',
        });
      } catch (e) {
        console.error(
          `FAIL create FE story ${baseId}`,
          e.status,
          JSON.stringify(e.data),
        );
        continue;
      }
    } else {
      try {
        await jira('PUT', `/issue/${frontendStoryKey}`, {
          fields: {
            summary: feSeed.summary,
            description: toAdf(
              feSeed.description,
              feSeed.acceptanceCriteria,
              feSeed.externalId,
            ),
            labels: [...new Set((feSeed.labels || []).map(sanitizeLabel))],
          },
        });
        console.log(`OK update FE story ${frontendStoryKey}`);
        updates.push({
          externalId: feSeed.externalId,
          jiraKey: frontendStoryKey,
          issueType: 'Story',
          status: 'updated-frontend',
        });
      } catch (e) {
        console.error(
          `FAIL update FE story ${frontendStoryKey}`,
          e.status,
          JSON.stringify(e.data),
        );
      }
    }

    // Update backend task labels/summary (keep under backend story)
    if (beTaskKey && beTaskSeed) {
      try {
        await jira('PUT', `/issue/${beTaskKey}`, {
          fields: {
            summary: beTaskSeed.summary,
            description: toAdf(
              beTaskSeed.description,
              [],
              beTaskSeed.externalId,
            ),
            labels: [...new Set((beTaskSeed.labels || []).map(sanitizeLabel))],
          },
        });
        console.log(`  OK BE task ${beTaskKey}`);
        updates.push({
          externalId: beTaskSeed.externalId,
          jiraKey: beTaskKey,
          issueType: 'Subtask',
          status: 'updated-backend-task',
        });
      } catch (e) {
        console.error(
          `  FAIL BE task ${beTaskKey}`,
          e.status,
          JSON.stringify(e.data),
        );
      }
    }

    // Update frontend task; try reparent under FE story
    if (feTaskKey && feTaskSeed && frontendStoryKey) {
      try {
        await jira('PUT', `/issue/${feTaskKey}`, {
          fields: {
            summary: feTaskSeed.summary,
            description: toAdf(
              feTaskSeed.description,
              [],
              feTaskSeed.externalId,
            ),
            labels: [...new Set((feTaskSeed.labels || []).map(sanitizeLabel))],
            parent: { key: frontendStoryKey },
          },
        });
        console.log(`  OK FE task ${feTaskKey} → ${frontendStoryKey}`);
        updates.push({
          externalId: feTaskSeed.externalId,
          jiraKey: feTaskKey,
          issueType: 'Subtask',
          status: 'updated-frontend-task',
        });
      } catch (e) {
        try {
          await jira('PUT', `/issue/${feTaskKey}`, {
            fields: {
              summary: feTaskSeed.summary,
              labels: [
                ...new Set((feTaskSeed.labels || []).map(sanitizeLabel)),
              ],
            },
          });
          console.warn(`  FE task ${feTaskKey} labels only`);
        } catch (e2) {
          console.error(
            `  FAIL FE task ${feTaskKey}`,
            e.status,
            JSON.stringify(e.data),
          );
        }
      }
    }
  }

  // Persist mapping
  const byId = new Map();
  for (const [id, key] of epicKeys) {
    byId.set(id, {
      externalId: id,
      jiraKey: key,
      issueType: 'Epic',
      status: 'kept',
    });
  }
  for (const row of updates) byId.set(row.externalId, row);

  const summary = {
    project: PROJECT_KEY,
    syncedAt: new Date().toISOString(),
    totals: {
      updated: updates.filter((u) => u.status.startsWith('updated')).length,
      created: updates.filter((u) => u.status.startsWith('created')).length,
    },
    issues: [...byId.values()],
  };
  fs.writeFileSync(RESULT_PATH, JSON.stringify(summary, null, 2), 'utf8');
  console.log('Wrote', RESULT_PATH);
  console.log('Summary:', summary.totals);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
