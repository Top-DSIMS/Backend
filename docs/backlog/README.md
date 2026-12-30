# TOP-DS-IMS — Jira backlog seed

Clearer backlog for Jira Cloud project **KAN** (`https://yostenagirma.atlassian.net`).

## Shape

```text
Epic
  ├── [Backend] Story   label: backend
  │     └── [Backend] Task   label: backend
  └── [Frontend] Story  label: frontend
        └── [Frontend] Task  label: frontend
```

### Filter labels (use these in Jira)

| Label        | Meaning                                                                  |
| ------------ | ------------------------------------------------------------------------ |
| `backend`    | Backend-only story or task                                               |
| `frontend`   | Frontend-only story or task                                              |
| `sprint-2`   | First delivery slice (registration, pricing/slots, thin LMS, attendance) |
| `tiver-seed` | Seeded from this backlog                                                 |

Example JQL:

```
project = KAN AND labels = backend ORDER BY Rank
project = KAN AND labels = frontend ORDER BY Rank
project = KAN AND labels = sprint-2 AND labels = backend
```

## Files

| File                                                             | Purpose                                             |
| ---------------------------------------------------------------- | --------------------------------------------------- |
| [TIVER_DS_IMS_Jira_Backlog.md](./TIVER_DS_IMS_Jira_Backlog.md)   | Human-readable backlog                              |
| [jira-seed.json](./jira-seed.json)                               | Seed payload                                        |
| [scripts/generate-backlog.mjs](./scripts/generate-backlog.mjs)   | Regenerates MD + JSON                               |
| [scripts/seed-jira.mjs](./scripts/seed-jira.mjs)                 | Fresh seed into Jira                                |
| [scripts/sync-layer-labels.mjs](./scripts/sync-layer-labels.mjs) | Split/update Backend vs Frontend on existing issues |

## Commands

```bash
node docs/backlog/scripts/generate-backlog.mjs
node docs/backlog/scripts/seed-jira.mjs
node docs/backlog/scripts/sync-layer-labels.mjs
```
