#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import mri from 'mri';
import pc from 'picocolors';
import { checkbox, confirm } from '@inquirer/prompts';
import { Project, SyntaxKind } from 'ts-morph';

const root = process.cwd();
const { templateCleanupManifest } =
  await import('./template-cleanup.manifest.ts');

const args = mri(process.argv.slice(2), {
  boolean: ['apply', 'list', 'yes', 'allow-dirty'],
  string: ['features'],
});

if (args.list) {
  for (const f of templateCleanupManifest) {
    console.log(`${f.id} [${f.category}] - ${f.description}`);
  }
  process.exit(0);
}

const selectedIds =
  typeof args.features === 'string' && args.features.length > 0
    ? args.features.split(',').map((s) => s.trim())
    : await checkbox({
        message: 'Select features to remove from this template',
        choices: templateCleanupManifest.map((f) => ({
          value: f.id,
          name: `${f.name} (${f.category})`,
          description: f.description,
        })),
      });

if (selectedIds.length === 0) {
  console.log(pc.yellow('No features selected.'));
  process.exit(0);
}

const selected = templateCleanupManifest.filter((f) =>
  selectedIds.includes(f.id),
);
const shouldApply =
  args.apply ||
  (args.yes ??
    (await confirm({
      message: `Dry-run complete. Apply ${selected.length} feature removals?`,
      default: false,
    })));

console.log(pc.cyan('\nPlanned removals:'));
for (const f of selected) {
  console.log(`- ${f.id}`);
}

if (!shouldApply) {
  console.log(
    pc.yellow('\nDry-run mode only. Re-run with --apply to mutate files.'),
  );
  process.exit(0);
}

for (const feature of selected) {
  for (const rel of feature.paths ?? []) {
    const abs = path.join(root, rel);
    await fs.rm(abs, { recursive: true, force: true });
    console.log(pc.red(`Removed ${rel}`));
  }
}

const project = new Project({
  tsConfigFilePath: path.join(root, 'tsconfig.json'),
});
const appModulePath = path.join(root, 'src/app.module.ts');
const mainPath = path.join(root, 'src/main.ts');

const importsToRemove = selected.flatMap((f) => f.appModuleImports ?? []);
if (importsToRemove.length > 0) {
  const appModule = project.addSourceFileAtPathIfExists(appModulePath);
  if (appModule) {
    for (const name of importsToRemove) {
      const imp = appModule
        .getImportDeclarations()
        .find((d) => d.getNamedImports().some((n) => n.getName() === name));
      if (imp) imp.remove();
    }
    const appModuleDecorator = appModule
      .getClass('AppModule')
      ?.getDecorator('Module');
    const arg = appModuleDecorator?.getArguments()[0];
    if (arg && arg.getKind() === SyntaxKind.ObjectLiteralExpression) {
      const obj = arg.asKindOrThrow(SyntaxKind.ObjectLiteralExpression);
      const importsProp = obj.getProperty('imports');
      if (
        importsProp &&
        importsProp.getKind() === SyntaxKind.PropertyAssignment
      ) {
        const arr = importsProp
          .asKindOrThrow(SyntaxKind.PropertyAssignment)
          .getInitializerIfKind(SyntaxKind.ArrayLiteralExpression);
        if (arr) {
          arr.getElements().forEach((e) => {
            const t = e.getText().replace(',', '').trim();
            if (importsToRemove.includes(t)) e.remove();
          });
        }
      }
    }
    await appModule.save();
  }
}

const tagsToRemove = selected.flatMap((f) => f.swaggerTags ?? []);
if (tagsToRemove.length > 0) {
  const main = project.addSourceFileAtPathIfExists(mainPath);
  if (main) {
    main.getDescendantsOfKind(SyntaxKind.CallExpression).forEach((call) => {
      const expr = call.getExpression();
      if (expr.getKind() !== SyntaxKind.PropertyAccessExpression) return;
      const prop = expr.asKindOrThrow(SyntaxKind.PropertyAccessExpression);
      if (prop.getName() !== 'addTag') return;
      const first = call.getArguments()[0];
      if (!first) return;
      const text = first.getText().replace(/['"]/g, '');
      if (tagsToRemove.includes(text)) {
        const chain = call.getParentIfKind(SyntaxKind.PropertyAccessExpression);
        if (chain) chain.replaceWithText(chain.getExpression().getText());
      }
    });
    await main.save();
  }
}

const envKeys = selected.flatMap((f) => f.envKeys ?? []);
if (envKeys.length > 0) {
  const envPath = path.join(root, '.env.example');
  try {
    const current = await fs.readFile(envPath, 'utf8');
    const next = current
      .split('\n')
      .filter(
        (line) =>
          !envKeys.some(
            (k) => line.startsWith(`${k}=`) || line.startsWith(`# ${k}`),
          ),
      )
      .join('\n');
    await fs.writeFile(envPath, next, 'utf8');
  } catch {
    // ignore missing env file
  }
}

console.log(pc.green('\nTemplate cleanup applied successfully.'));
