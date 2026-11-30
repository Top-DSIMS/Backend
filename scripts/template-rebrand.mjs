#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const newName = process.argv[2] ?? 'top-ds-ims-backend';

const targets = ['README.md', 'package.json', 'src/main.ts', '.env.example'];
for (const rel of targets) {
  const abs = path.join(root, rel);
  try {
    const content = await fs.readFile(abs, 'utf8');
    const replaced = content
      .replace(/SyncPro/g, 'TOP-DS-IMS')
      .replace(/kalab-nestjsboilerplate/g, 'top-ds-ims')
      .replace(/syncpro-backend/g, newName)
      .replace(/syncpro_/g, 'top_ds_ims_')
      .replace(/Byfluence/g, 'TOP-DS-IMS')
      .replace(/byfluence-backend/g, newName)
      .replace(/byfluence_/g, 'top_ds_ims_');
    await fs.writeFile(abs, replaced, 'utf8');
    // eslint-disable-next-line no-console
    console.log(`Rebranded ${rel}`);
  } catch {
    // ignore
  }
}
