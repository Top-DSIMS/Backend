#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const newName = process.argv[2] ?? 'byfluence-backend';

const targets = ['README.md', 'package.json', 'src/main.ts', '.env.example'];
for (const rel of targets) {
  const abs = path.join(root, rel);
  try {
    const content = await fs.readFile(abs, 'utf8');
    const replaced = content
      .replace(/SyncPro/g, 'Byfluence')
      .replace(/syncpro-backend/g, newName)
      .replace(/syncpro_/g, 'byfluence_');
    await fs.writeFile(abs, replaced, 'utf8');
    // eslint-disable-next-line no-console
    console.log(`Rebranded ${rel}`);
  } catch {
    // ignore
  }
}
