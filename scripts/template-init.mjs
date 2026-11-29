#!/usr/bin/env node
import { spawnSync } from 'node:child_process';

const projectName = process.argv[2] ?? 'byfluence-backend';

spawnSync('node', ['scripts/template-rebrand.mjs', projectName], {
  stdio: 'inherit',
});
spawnSync('node', ['scripts/template-cleanup.mjs'], { stdio: 'inherit' });
