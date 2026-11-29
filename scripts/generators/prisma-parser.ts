import * as fs from 'node:fs';
import * as path from 'node:path';
import { prismaDelegateKey, toKebabCase } from './naming';

const PRISMA_SCALARS = new Set([
  'String',
  'Int',
  'BigInt',
  'Boolean',
  'Float',
  'Decimal',
  'DateTime',
  'Json',
  'Bytes',
]);

export interface ParsedField {
  name: string;
  prismaType: string;
  isOptional: boolean;
  isList: boolean;
  isEnum: boolean;
  enumName?: string;
}

/** Prisma relation field (e.g. `publisher User @relation(...)`) */
export interface ParsedRelation {
  fieldName: string;
  relatedModel: string;
  isList: boolean;
}

export interface ParsedModel {
  modelName: string;
  schemaPath: string;
  fields: ParsedField[];
  enumsUsed: Set<string>;
  relations: ParsedRelation[];
}

function stripPrismaComments(src: string): string {
  return src.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Extract `enum Name { ... }` names from file content */
export function parseEnumNames(fileContent: string): Set<string> {
  const names = new Set<string>();
  const re = /\benum\s+(\w+)\s*\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(fileContent)) !== null) {
    names.add(m[1]!);
  }
  return names;
}

function collectAllEnumNames(schemaDir: string): Set<string> {
  const all = new Set<string>();
  if (!fs.existsSync(schemaDir)) return all;
  for (const ent of fs.readdirSync(schemaDir, { withFileTypes: true })) {
    if (!ent.isFile() || !ent.name.endsWith('.prisma')) continue;
    const p = path.join(schemaDir, ent.name);
    const raw = fs.readFileSync(p, 'utf8');
    for (const n of parseEnumNames(raw)) all.add(n);
  }
  return all;
}

export function findModelSchemaPath(
  schemaDir: string,
  modelName: string,
): string | null {
  if (!fs.existsSync(schemaDir)) return null;
  const needle = new RegExp(`\\bmodel\\s+${modelName}\\s*\\{`);
  for (const ent of fs.readdirSync(schemaDir, { withFileTypes: true })) {
    if (!ent.isFile() || !ent.name.endsWith('.prisma')) continue;
    const p = path.join(schemaDir, ent.name);
    const raw = fs.readFileSync(p, 'utf8');
    if (needle.test(stripPrismaComments(raw))) return p;
  }
  return null;
}

function extractModelBody(src: string, modelName: string): string | null {
  const cleaned = stripPrismaComments(src);
  const re = new RegExp(`\\bmodel\\s+${modelName}\\s*\\{`, 'm');
  const match = re.exec(cleaned);
  if (!match || match.index === undefined) return null;
  let i = match.index + match[0].length;
  let depth = 1;
  const start = i;
  while (i < cleaned.length && depth > 0) {
    const c = cleaned[i]!;
    if (c === '{') depth++;
    else if (c === '}') depth--;
    i++;
  }
  if (depth !== 0) return null;
  return cleaned.slice(start, i - 1);
}

/**
 * Parse scalar + enum fields from a model body. Skips relation fields (@relation).
 */
export function parseModelFields(
  body: string,
  enumNames: Set<string>,
): ParsedField[] {
  const fields: ParsedField[] = [];
  const lines = body.split('\n');

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('@@')) continue;

    // Multi-attribute only line
    if (/^@/.test(line) && !/^\w+\s+/.test(line)) continue;

    // Field: name Type[@...][...]
    const fieldMatch = /^(\w+)\s+([^\s]+)/.exec(line);
    if (!fieldMatch) continue;
    const name = fieldMatch[1]!;
    let typeToken = fieldMatch[2]!;

    if (line.includes('@relation')) continue;

    const isList = typeToken.endsWith('[]');
    if (isList) typeToken = typeToken.slice(0, -2);

    const isOptional = typeToken.endsWith('?');
    const baseType = isOptional ? typeToken.slice(0, -1) : typeToken;

    if (PRISMA_SCALARS.has(baseType)) {
      fields.push({
        name,
        prismaType: baseType,
        isOptional,
        isList,
        isEnum: false,
      });
      continue;
    }

    if (enumNames.has(baseType)) {
      fields.push({
        name,
        prismaType: baseType,
        isOptional,
        isList,
        isEnum: true,
        enumName: baseType,
      });
      continue;
    }

    // Assume relation / unsupported — skip
  }

  return fields;
}

/**
 * Parse Prisma relation fields: `name RelatedModel @relation(...)` or `name RelatedModel[]`.
 */
export function parseRelations(
  body: string,
  enumNames: Set<string>,
): ParsedRelation[] {
  const relations: ParsedRelation[] = [];
  const lines = body.split('\n');

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('@@')) continue;

    const fieldMatch = /^(\w+)\s+(\w+)(\[\])?/.exec(line);
    if (!fieldMatch) continue;
    const fieldName = fieldMatch[1]!;
    const relatedModel = fieldMatch[2]!;
    const isList = !!fieldMatch[3];

    if (PRISMA_SCALARS.has(relatedModel)) continue;
    if (enumNames.has(relatedModel)) continue;

    relations.push({ fieldName, relatedModel, isList });
  }

  return relations;
}

/** Scalar fields on a related model suitable for OpenAPI summary DTOs */
const SUMMARY_FIELD_ALLOWLIST = [
  'id',
  'referenceId',
  'name',
  'email',
  'title',
  'avatar',
  'firstName',
  'lastName',
] as const;

export function summaryFieldsForModel(
  repoRoot: string,
  relatedModelName: string,
): ParsedField[] {
  const schemaDir = path.join(repoRoot, 'prisma', 'schema');
  const schemaPath = findModelSchemaPath(schemaDir, relatedModelName);
  if (!schemaPath) return [];
  const enumNames = collectAllEnumNames(schemaDir);
  const fileContent = fs.readFileSync(schemaPath, 'utf8');
  const body = extractModelBody(fileContent, relatedModelName);
  if (!body) return [];
  const fields = parseModelFields(body, enumNames);
  const allow = new Set<string>(SUMMARY_FIELD_ALLOWLIST);
  return fields.filter(
    (f) => allow.has(f.name) && !f.isList && f.prismaType !== 'Bytes',
  );
}

export function loadParsedModel(
  repoRoot: string,
  modelName: string,
): ParsedModel {
  const schemaDir = path.join(repoRoot, 'prisma', 'schema');
  const schemaPath = findModelSchemaPath(schemaDir, modelName);
  if (!schemaPath) {
    throw new Error(
      `Model "${modelName}" not found under ${schemaDir}. Check model name and prisma schema files.`,
    );
  }
  const enumNames = collectAllEnumNames(schemaDir);
  const fileContent = fs.readFileSync(schemaPath, 'utf8');
  const body = extractModelBody(fileContent, modelName);
  if (!body) {
    throw new Error(
      `Could not parse body of model "${modelName}" in ${schemaPath}`,
    );
  }
  const fields = parseModelFields(body, enumNames);
  const relations = parseRelations(body, enumNames);
  const enumsUsed = new Set<string>();
  for (const f of fields) {
    if (f.isEnum && f.enumName) enumsUsed.add(f.enumName);
  }
  return { modelName, schemaPath, fields, enumsUsed, relations };
}

export function modelMeta(parsed: ParsedModel) {
  const hasField = (n: string) => parsed.fields.some((f) => f.name === n);
  const hasReferenceId = hasField('referenceId');
  const hasDeletedAt = hasField('deletedAt');
  const delegate = prismaDelegateKey(parsed.modelName);
  const fileBase = toKebabCase(parsed.modelName);

  const stringSearchFields = parsed.fields
    .filter((f) => f.prismaType === 'String' && !f.isList)
    .map((f) => f.name)
    .filter((n) => !['id', 'referenceId'].includes(n));

  const sortFieldCandidates = ['createdAt', 'updatedAt'];
  const sortFields = sortFieldCandidates.filter((n) => hasField(n));
  if (sortFields.length === 0) {
    const title = parsed.fields.find(
      (f) => f.name === 'title' && f.prismaType === 'String',
    );
    if (title) sortFields.push('title');
  }
  if (sortFields.length === 0 && hasField('id')) {
    sortFields.push('id');
  }

  const enumFilterFields = parsed.fields
    .filter((f) => f.isEnum && !f.isList)
    .map((f) => ({ name: f.name, enumName: f.enumName! }));

  const toOneRelations = parsed.relations.filter((r) => !r.isList);
  const relatedModelsForSummary = [
    ...new Set(toOneRelations.map((r) => r.relatedModel)),
  ];

  return {
    hasReferenceId,
    hasDeletedAt,
    delegate,
    fileBase,
    stringSearchFields,
    sortFields:
      sortFields.length > 0 ? sortFields : (['createdAt'] as string[]),
    enumFilterFields,
    toOneRelations,
    relatedModelsForSummary,
  };
}
