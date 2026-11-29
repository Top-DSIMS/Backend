/**
 * Static check: any route using PermissionGuard must declare @RequirePermission,
 * unless the handler is marked @Public().
 * Run: node scripts/check-permission-guard-metadata.mjs
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { dirname, join, relative } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const METHOD_DECORATOR_RE = /\n  @(Get|Post|Put|Patch|Delete|Head|Options)\(/g;
const USE_GUARDS_PERMISSION_RE =
  /@UseGuards\(\s*[^)]*\bPermissionGuard\b[^)]*\)/;
const REQUIRE_PERMISSION_RE = /@RequirePermission\s*\(/;
const PUBLIC_RE = /@Public\s*\(/;
/** Handlers that only use @AuthUser() rely on session identity (no bundle check today). */
const AUTH_USER_HANDLER_RE = /@AuthUser\s*\(/;

function walkTsFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walkTsFiles(full, out);
    else if (name.endsWith('.ts')) out.push(full);
  }
  return out;
}

function extractClassBody(source, exportIndex) {
  const brace0 = source.indexOf('{', exportIndex);
  if (brace0 < 0) return '';
  let depth = 0;
  for (let i = brace0; i < source.length; i++) {
    const ch = source[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return source.slice(brace0 + 1, i);
    }
  }
  return '';
}

/** Include decorators (e.g. @Public) that sit above the @(Get|Post|...) line. */
function extendBlockStart(classBody, httpDecoratorIndex) {
  let lineStart = classBody.lastIndexOf('\n', httpDecoratorIndex - 1) + 1;
  while (true) {
    if (lineStart <= 1) break;
    const prevNl = classBody.lastIndexOf('\n', lineStart - 2);
    if (prevNl < 0) break;
    const prevLineStart = prevNl + 1;
    const prevLine = classBody.slice(prevLineStart, lineStart - 1).trimEnd();
    if (!prevLine.startsWith('@')) break;
    if (/^@(Get|Post|Put|Patch|Delete|Head|Options)\(/.test(prevLine)) break;
    lineStart = prevLineStart;
  }
  return lineStart;
}

function splitMethodBlocks(classBody) {
  const blocks = [];
  const re = new RegExp(METHOD_DECORATOR_RE);
  re.lastIndex = 0;
  const starts = [];
  let m;
  while ((m = re.exec(classBody)) !== null) {
    starts.push(m.index);
  }
  for (let i = 0; i < starts.length; i++) {
    const from = extendBlockStart(classBody, starts[i]);
    const to =
      i + 1 < starts.length
        ? extendBlockStart(classBody, starts[i + 1])
        : classBody.length;
    blocks.push(classBody.slice(from, to));
  }
  return blocks;
}

const root = join(__dirname, '..', 'src');
const files = walkTsFiles(root);
const failures = [];

for (const file of files) {
  if (file.endsWith('permission.guard.ts')) continue;
  const text = readFileSync(file, 'utf8');
  if (!text.includes('PermissionGuard')) continue;
  if (!USE_GUARDS_PERMISSION_RE.test(text)) continue;

  const exportMatch = /\bexport class \w+Controller\b/.exec(text);
  if (!exportMatch) continue;

  const beforeExport = text.slice(0, exportMatch.index);
  const classLevelPermission = USE_GUARDS_PERMISSION_RE.test(beforeExport);
  const classBody = extractClassBody(text, exportMatch.index);

  const blocks = splitMethodBlocks(classBody);
  for (let bi = 0; bi < blocks.length; bi++) {
    const block = blocks[bi];
    if (PUBLIC_RE.test(block)) continue;
    const methodUsesPermissionGuard =
      USE_GUARDS_PERMISSION_RE.test(block) || classLevelPermission;
    if (!methodUsesPermissionGuard) continue;
    if (AUTH_USER_HANDLER_RE.test(block) && !REQUIRE_PERMISSION_RE.test(block)) {
      continue;
    }
    if (!REQUIRE_PERMISSION_RE.test(block)) {
      failures.push(
        `${relative(join(__dirname, '..'), file).replace(/\\/g, '/')} block #${bi + 1}: PermissionGuard without @RequirePermission`,
      );
    }
  }
}

if (failures.length) {
  console.error(
    'PermissionGuard / @RequirePermission pairing check failed:\n',
    failures.join('\n'),
  );
  process.exit(1);
}
console.log('check-permission-guard-metadata: ok');
