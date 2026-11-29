/**
 * Scaffold a NestJS module from a Prisma model.
 * Usage: pnpm gen:module <ModelName> [--resource=system:foo] [--plural=foos] [--dry-run] [--force]
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { loadParsedModel, modelMeta } from './generators/prisma-parser';
import { buildGenContext, getGeneratedFiles } from './generators/templates';

const repoRoot = path.resolve(__dirname, '..');

function parseArgs(argv: string[]) {
  const positional: string[] = [];
  let resource: string | undefined;
  let plural: string | undefined;
  let dryRun = false;
  let force = false;
  for (const a of argv) {
    if (a === '--dry-run') dryRun = true;
    else if (a === '--force') force = true;
    else if (a.startsWith('--resource='))
      resource = a.slice('--resource='.length);
    else if (a.startsWith('--plural=')) plural = a.slice('--plural='.length);
    else if (a.startsWith('-')) throw new Error(`Unknown flag: ${a}`);
    else positional.push(a);
  }
  return { positional, resource, plural, dryRun, force };
}

function ensureDirForFile(filePath: string) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
}

function insertModuleImport(
  source: string,
  className: string,
  fileBase: string,
): string {
  const importLine = `import { ${className}Module } from './modules/${fileBase}/${fileBase}.module';`;
  if (source.includes(`from './modules/${fileBase}/${fileBase}.module'`))
    return source;

  const lines = source.split('\n');
  const isModuleImport = (l: string) =>
    /^import \{ \w+Module \} from '\.\/modules\//.test(l.trim());

  let insertAt = lines.findIndex(
    (l) => isModuleImport(l) && l.localeCompare(importLine) > 0,
  );
  if (insertAt === -1) {
    let last = -1;
    for (let i = 0; i < lines.length; i++) {
      if (isModuleImport(lines[i]!)) last = i;
    }
    insertAt =
      last === -1 ? lines.findIndex((l) => l.includes('@Module')) : last + 1;
    if (insertAt < 0) insertAt = 0;
  }
  lines.splice(insertAt, 0, importLine);
  return lines.join('\n');
}

/**
 * Insert `    FooModule,` into the @Module imports array in alphabetical order
 * among lines that are exactly `    XxxModule,` (single-token module refs).
 */
function insertIntoImportsArray(source: string, className: string): string {
  const newLine = `    ${className}Module,`;
  if (source.includes(newLine)) return source;

  const lines = source.split('\n');
  const start = lines.findIndex((l) => /^\s*imports:\s*\[$/.test(l));
  if (start === -1)
    throw new Error('Could not find imports: [ in app.module.ts');

  let end = -1;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^\s*\],\s*$/.test(lines[i]!)) {
      end = i;
      break;
    }
  }
  if (end === -1)
    throw new Error('Could not find end of imports array in app.module.ts');

  const head = lines.slice(0, start + 1);
  const block = lines.slice(start + 1, end);
  const tail = lines.slice(end);

  const isSimpleModuleRef = (l: string) => /^\s+\w+Module,\s*$/.test(l);

  const simpleIndices: number[] = [];
  for (let i = 0; i < block.length; i++) {
    if (isSimpleModuleRef(block[i]!)) simpleIndices.push(i);
  }

  let insertOffset: number;
  if (simpleIndices.length === 0) {
    insertOffset = block.length;
  } else {
    insertOffset = simpleIndices[simpleIndices.length - 1]! + 1;
    for (const idx of simpleIndices) {
      if (block[idx]!.localeCompare(newLine) > 0) {
        insertOffset = idx;
        break;
      }
    }
  }

  const nextBlock = [
    ...block.slice(0, insertOffset),
    newLine,
    ...block.slice(insertOffset),
  ];
  return [...head, ...nextBlock, ...tail].join('\n');
}

function patchAppModule(
  source: string,
  className: string,
  fileBase: string,
): string {
  let s = insertModuleImport(source, className, fileBase);
  s = insertIntoImportsArray(s, className);
  return s;
}

function main() {
  let parsedArgs: ReturnType<typeof parseArgs>;
  try {
    parsedArgs = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
    return;
  }
  const { positional, resource, plural, dryRun, force } = parsedArgs;
  if (positional.length !== 1) {
    console.error(
      'Usage: pnpm gen:module <ModelName> [--resource=system:slug] [--plural=kebab-plural] [--dry-run] [--force]',
    );
    process.exit(1);
    return;
  }

  const raw = positional[0]!;
  const prismaModel = raw.charAt(0).toUpperCase() + raw.slice(1);

  const parsed = loadParsedModel(repoRoot, prismaModel);
  if (!parsed.fields.some((f) => f.name === 'id')) {
    console.error(
      'This generator requires a scalar `id` field on the Prisma model (composite @@id models are not supported).',
    );
    process.exit(1);
    return;
  }
  const ctx = buildGenContext(
    parsed,
    {
      permissionResource: resource,
      pluralKebab: plural,
    },
    repoRoot,
  );
  const files = getGeneratedFiles(ctx);

  const conflicts: string[] = [];
  for (const rel of Object.keys(files)) {
    const abs = path.join(repoRoot, rel);
    if (fs.existsSync(abs)) conflicts.push(rel);
  }

  if (conflicts.length && !force) {
    console.error('Target files already exist (use --force to overwrite):');
    for (const c of conflicts) console.error(`  ${c}`);
    process.exit(1);
    return;
  }

  console.log(`Model: ${parsed.modelName}`);
  console.log(`Schema: ${parsed.schemaPath}`);

  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(repoRoot, rel);
    console.log(dryRun ? `would write ${rel}` : `write ${rel}`);
    if (!dryRun) {
      ensureDirForFile(abs);
      fs.writeFileSync(abs, content, 'utf8');
    }
  }

  const appPath = path.join(repoRoot, 'src', 'app.module.ts');
  const appSrc = fs.readFileSync(appPath, 'utf8');
  const { fileBase } = modelMeta(parsed);
  const newApp = patchAppModule(appSrc, parsed.modelName, fileBase);
  if (newApp !== appSrc) {
    console.log(
      dryRun ? 'would patch src/app.module.ts' : 'patch src/app.module.ts',
    );
    if (!dryRun) fs.writeFileSync(appPath, newApp, 'utf8');
  } else {
    console.log('src/app.module.ts unchanged (already wired)');
  }

  console.log('\nDone. Run: pnpm lint:fix && pnpm type:check');
}

main();
