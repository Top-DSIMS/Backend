import type { ParsedField, ParsedModel } from './prisma-parser';
import { modelMeta, summaryFieldsForModel } from './prisma-parser';
import { naivePluralize, pluralKebabFromFileBase, toKebabCase } from './naming';

const SKIP_CREATE_FIELDS = new Set([
  'id',
  'referenceId',
  'createdAt',
  'updatedAt',
  'deletedAt',
]);

export interface GenContext {
  parsed: ParsedModel;
  repoRoot: string;
  pluralKebab: string;
  permissionResource: string;
  /** SYN-XXX prefix for generateReferenceId (3 letters) */
  refPrefix: string;
}

export function buildGenContext(
  parsed: ParsedModel,
  opts: { pluralKebab?: string; permissionResource?: string },
  repoRoot: string,
): GenContext {
  const meta = modelMeta(parsed);
  const pluralKebab = pluralKebabFromFileBase(meta.fileBase, opts.pluralKebab);
  const permissionResource =
    opts.permissionResource?.trim() || `system:${pluralKebab}`;
  const refPrefix = parsed.modelName.slice(0, 3).toUpperCase().padEnd(3, 'X');
  return { parsed, repoRoot, pluralKebab, permissionResource, refPrefix };
}

function pluralPascal(modelName: string): string {
  const p = naivePluralize(modelName);
  return p.charAt(0).toUpperCase() + p.slice(1);
}

function dtoCreateFields(fields: ParsedField[]): ParsedField[] {
  return fields.filter(
    (f) =>
      !SKIP_CREATE_FIELDS.has(f.name) && !f.isList && f.prismaType !== 'Bytes',
  );
}

function validatorsForField(f: ParsedField): string[] {
  const decs: string[] = [];
  if (f.isOptional) decs.push('@IsOptional()');
  switch (f.prismaType) {
    case 'String':
      decs.push('@IsString()');
      break;
    case 'Int':
      decs.push('@Type(() => Number)');
      decs.push('@IsInt()');
      break;
    case 'BigInt':
      decs.push('@IsString()');
      break;
    case 'Float':
    case 'Decimal':
      decs.push('@Type(() => Number)');
      decs.push('@IsNumber()');
      break;
    case 'Boolean':
      decs.push('@IsBoolean()');
      break;
    case 'DateTime':
      decs.push('@IsDateString()');
      break;
    case 'Json':
      decs.push('@IsObject()');
      break;
    default:
      if (f.isEnum && f.enumName) {
        decs.push(`@IsEnum(${f.enumName})`);
      }
      break;
  }
  return decs;
}

function getSummaryFieldsWithFallback(
  repoRoot: string,
  relatedModel: string,
): ParsedField[] {
  const s = summaryFieldsForModel(repoRoot, relatedModel);
  if (s.length > 0) return s;
  return [
    {
      name: 'id',
      prismaType: 'String',
      isOptional: false,
      isList: false,
      isEnum: false,
    },
  ];
}

function apiSwaggerPropertyForResponseField(f: ParsedField): string {
  const dec = f.isOptional ? 'ApiPropertyOptional' : 'ApiProperty';
  if (f.isEnum) {
    return `  @${dec}({ enum: ${f.enumName}, description: '${f.name}' })\n  ${f.name}${f.isOptional ? '?' : ''}: ${f.enumName!};`;
  }
  switch (f.prismaType) {
    case 'String':
      return `  @${dec}({ description: '${f.name}', example: '' })\n  ${f.name}${f.isOptional ? '?' : ''}: string;`;
    case 'Int':
    case 'Float':
    case 'Decimal':
      return `  @${dec}({ description: '${f.name}', example: 0 })\n  ${f.name}${f.isOptional ? '?' : ''}: number;`;
    case 'BigInt':
      return `  @${dec}({ description: '${f.name} (stringified)', example: '0' })\n  ${f.name}${f.isOptional ? '?' : ''}: string;`;
    case 'Boolean':
      return `  @${dec}({ description: '${f.name}' })\n  ${f.name}${f.isOptional ? '?' : ''}: boolean;`;
    case 'DateTime':
      return `  @${dec}({ description: '${f.name} (ISO 8601)', example: '2026-01-01T00:00:00.000Z' })\n  ${f.name}${f.isOptional ? '?' : ''}: string;`;
    case 'Json':
      return `  @${dec}({ description: '${f.name} (JSON object)' })\n  ${f.name}${f.isOptional ? '?' : ''}: Record<string, unknown>;`;
    default:
      return `  @${dec}({ description: '${f.name}' })\n  ${f.name}${f.isOptional ? '?' : ''}: unknown;`;
  }
}

function summaryDtoImportLines(
  relatedModels: string[],
  pathPrefix: string,
): string {
  return [...relatedModels]
    .sort()
    .map(
      (rm) =>
        `import { ${rm}SummaryDto } from '${pathPrefix}${toKebabCase(rm)}-summary.dto';`,
    )
    .join('\n');
}

function swaggerExtraModelNames(ctx: GenContext): string {
  const meta = modelMeta(ctx.parsed);
  const M = ctx.parsed.modelName;
  return [
    `${M}ResponseDto`,
    `${M}PaginatedResponseDto`,
    ...[...meta.relatedModelsForSummary].sort().map((rm) => `${rm}SummaryDto`),
  ].join(', ');
}

function renderOneSummaryDto(repoRoot: string, relatedModel: string): string {
  const fields = getSummaryFieldsWithFallback(repoRoot, relatedModel);
  const enumNames = [
    ...new Set(
      fields.filter((f) => f.isEnum && f.enumName).map((f) => f.enumName!),
    ),
  ].sort();
  const enumImportLine =
    enumNames.length > 0
      ? `import { ${enumNames.join(', ')} } from '../../../../prisma/generated/client';\n`
      : '';
  const needsOptional = fields.some((f) => f.isOptional);
  const swaggerImport = needsOptional
    ? 'ApiProperty, ApiPropertyOptional'
    : 'ApiProperty';
  const props = fields.map(apiSwaggerPropertyForResponseField).join('\n\n');
  return `import { ${swaggerImport} } from '@nestjs/swagger';
${enumImportLine}/** OpenAPI summary for nested ${relatedModel} (to-one relations). */
export class ${relatedModel}SummaryDto {
${props}
}
`;
}

function renderModelResponseDto(ctx: GenContext): string {
  const { parsed } = ctx;
  const meta = modelMeta(parsed);
  const M = parsed.modelName;
  const enumImports = [...parsed.enumsUsed].sort();
  const enumImportLine =
    enumImports.length > 0
      ? `import { ${enumImports.join(', ')} } from '../../../../prisma/generated/client';\n`
      : '';
  const summaryImports = summaryDtoImportLines(
    meta.relatedModelsForSummary,
    './',
  );
  const scalarProps = parsed.fields
    .map(apiSwaggerPropertyForResponseField)
    .join('\n\n');
  const relationProps =
    meta.toOneRelations.length > 0
      ? meta.toOneRelations
          .map(
            (rel) =>
              `  @ApiPropertyOptional({ type: () => ${rel.relatedModel}SummaryDto, description: 'Nested ${rel.relatedModel} (included on findById / findByIdOrReferenceId)' })\n  ${rel.fieldName}?: ${rel.relatedModel}SummaryDto;`,
          )
          .join('\n\n')
      : '';
  const between = scalarProps && relationProps ? '\n\n' : '';
  return `import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
${enumImportLine}${summaryImports ? summaryImports + '\n' : ''}/** Single ${M} record as returned by the API. */
export class ${M}ResponseDto {
${scalarProps}${between}${relationProps}
}
`;
}

function renderPaginatedResponseDto(ctx: GenContext): string {
  const { parsed } = ctx;
  const meta = modelMeta(parsed);
  const M = parsed.modelName;
  return `import { ApiProperty } from '@nestjs/swagger';

import { ${M}ResponseDto } from './${meta.fileBase}-response.dto';

/** Paginated list shape (matches paginatedResponse helper). */
export class ${M}PaginatedResponseDto {
  @ApiProperty({ type: [${M}ResponseDto], description: 'Records for this page' })
  data: ${M}ResponseDto[];

  @ApiProperty({ example: 100, description: 'Total rows matching the query' })
  total: number;

  @ApiProperty({ example: 1, description: '1-based page index' })
  page: number;

  @ApiProperty({ example: 20, description: 'Page size' })
  limit: number;

  @ApiProperty({ example: 0, description: 'Skip offset' })
  offset: number;
}
`;
}

function tsTypeForField(f: ParsedField): string {
  if (f.isEnum) return f.enumName!;
  switch (f.prismaType) {
    case 'String':
      return 'string';
    case 'Int':
    case 'Float':
    case 'Decimal':
      return 'number';
    case 'BigInt':
      return 'string';
    case 'Boolean':
      return 'boolean';
    case 'DateTime':
      return 'string';
    case 'Json':
      return 'Record<string, unknown>';
    default:
      return 'unknown';
  }
}

function renderCreateDto(ctx: GenContext): string {
  const { parsed } = ctx;
  const className = parsed.modelName;
  const fields = dtoCreateFields(parsed.fields);
  const enumImports = [...parsed.enumsUsed].sort();
  const enumImportLine =
    enumImports.length > 0
      ? `import { ${enumImports.join(', ')} } from '../../../../prisma/generated/client';\n`
      : '';

  const cv = new Set<string>();
  for (const f of fields) {
    for (const d of validatorsForField(f)) {
      if (d.includes('@IsString')) cv.add('IsString');
      if (d.includes('@IsInt')) cv.add('IsInt');
      if (d.includes('@IsNumber')) cv.add('IsNumber');
      if (d.includes('@IsBoolean')) cv.add('IsBoolean');
      if (d.includes('@IsDateString')) cv.add('IsDateString');
      if (d.includes('@IsObject')) cv.add('IsObject');
      if (d.includes('@IsEnum')) cv.add('IsEnum');
      if (d.includes('@IsOptional')) cv.add('IsOptional');
      if (d.includes('@Type')) cv.add('Type');
    }
  }
  const cvList = [...cv].sort();
  const validatorImport =
    cvList.length > 0
      ? `import { ${cvList.join(', ')} } from 'class-validator';\n`
      : '';

  const props = fields
    .map((f) => {
      const decs = validatorsForField(f);
      const apiDec = f.isOptional
        ? `@ApiPropertyOptional({ description: '${f.name}' })`
        : `@ApiProperty({ description: '${f.name}' })`;
      const opt = f.isOptional ? '?' : '';
      return `  ${apiDec}\n${decs.map((d) => `  ${d}`).join('\n')}\n  ${f.name}${opt}: ${tsTypeForField(f)};`;
    })
    .join('\n\n');

  return `import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
${validatorImport}${enumImportLine}export class Create${className}Dto {
${props || '  // No writable scalar fields detected — add manually\n'}
}
`;
}

function renderUpdateDto(ctx: GenContext): string {
  const { parsed } = ctx;
  const className = parsed.modelName;
  const fields = dtoCreateFields(parsed.fields);
  const enumImports = [...parsed.enumsUsed].sort();
  const enumImportLine =
    enumImports.length > 0
      ? `import { ${enumImports.join(', ')} } from '../../../../prisma/generated/client';\n`
      : '';

  const cv = new Set<string>(['IsOptional']);
  for (const f of fields) {
    for (const d of validatorsForField({ ...f, isOptional: true })) {
      if (d.includes('@IsString')) cv.add('IsString');
      if (d.includes('@IsInt')) cv.add('IsInt');
      if (d.includes('@IsNumber')) cv.add('IsNumber');
      if (d.includes('@IsBoolean')) cv.add('IsBoolean');
      if (d.includes('@IsDateString')) cv.add('IsDateString');
      if (d.includes('@IsObject')) cv.add('IsObject');
      if (d.includes('@IsEnum')) cv.add('IsEnum');
      if (d.includes('@Type')) cv.add('Type');
    }
  }
  const cvList = [...cv].sort();

  const props = fields
    .map((f) => {
      const decs = validatorsForField({ ...f, isOptional: true });
      const api = `@ApiPropertyOptional({ description: '${f.name}' })`;
      return `  ${api}\n${decs.map((d) => `  ${d}`).join('\n')}\n  ${f.name}?: ${tsTypeForField(f)};`;
    })
    .join('\n\n');

  return `import { ApiPropertyOptional } from '@nestjs/swagger';
import { ${cvList.join(', ')} } from 'class-validator';
${enumImportLine}export class Update${className}Dto {
${props || '  // No writable scalar fields — add manually\n'}
}
`;
}

function renderListQueryDto(ctx: GenContext): string {
  const { parsed } = ctx;
  const meta = modelMeta(parsed);
  const plural = pluralPascal(parsed.modelName);
  const sortLiteral = meta.sortFields.map((s) => `'${s}'`).join(', ');
  return `import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional, IsString } from 'class-validator';

import { PaginationDto } from '../../../common/dto/pagination.dto';

const SORT_BY_FIELDS = [${sortLiteral}] as const;

export class List${plural}QueryDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Full-text search (string columns)', example: 'acme' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Filter from createdAt (ISO)', example: '2025-01-01' })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional({ description: 'Filter to createdAt (ISO)', example: '2025-12-31' })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({ description: 'Sort field', enum: SORT_BY_FIELDS })
  @IsOptional()
  @IsIn(SORT_BY_FIELDS)
  override sortBy?: (typeof SORT_BY_FIELDS)[number];
}
`;
}

function renderAdminListQueryDto(ctx: GenContext): string {
  const { parsed } = ctx;
  const plural = pluralPascal(parsed.modelName);
  const meta = modelMeta(parsed);
  const enumLines: string[] = [];
  const enumImports = [...parsed.enumsUsed].sort();
  const enumImportLine =
    enumImports.length > 0
      ? `import { ${enumImports.join(', ')} } from '../../../../prisma/generated/client';\n`
      : '';

  for (const ef of meta.enumFilterFields) {
    enumLines.push(`
  @ApiPropertyOptional({ description: 'Filter by ${ef.name}', enum: ${ef.enumName} })
  @IsOptional()
  @IsEnum(${ef.enumName})
  ${ef.name}?: ${ef.enumName};`);
  }

  const includeDeletedBlock = meta.hasDeletedAt
    ? `
  @ApiPropertyOptional({ description: 'Include soft-deleted rows', example: false })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  includeDeleted?: boolean;`
    : '';

  const extraImports = new Set<string>(['IsOptional']);
  if (meta.hasDeletedAt) {
    extraImports.add('IsBoolean');
    extraImports.add('Transform');
  }
  if (meta.enumFilterFields.length > 0) {
    extraImports.add('IsEnum');
  }
  const swaggerImports = ['ApiPropertyOptional'];

  return `import { ${swaggerImports.join(', ')} } from '@nestjs/swagger';
import { ${[...extraImports].sort().join(', ')} } from 'class-validator';
${meta.hasDeletedAt ? "import { Transform } from 'class-transformer';\n" : ''}${enumImportLine}import { List${plural}QueryDto } from './list-${meta.fileBase}-query.dto';

export class AdminList${plural}QueryDto extends List${plural}QueryDto {${includeDeletedBlock}
${enumLines.join('')}
}
`;
}

function renderDtoBarrel(ctx: GenContext): string {
  const { parsed } = ctx;
  const meta = modelMeta(parsed);
  const plural = pluralPascal(parsed.modelName);
  const exports: string[] = [];
  exports.push(
    `export { Create${parsed.modelName}Dto } from './create-${meta.fileBase}.dto';`,
  );
  exports.push(
    `export { Update${parsed.modelName}Dto } from './update-${meta.fileBase}.dto';`,
  );
  exports.push(
    `export { List${plural}QueryDto } from './list-${meta.fileBase}-query.dto';`,
  );
  exports.push(
    `export { AdminList${plural}QueryDto } from './admin-list-${meta.fileBase}-query.dto';`,
  );
  for (const rm of [...meta.relatedModelsForSummary].sort()) {
    exports.push(
      `export { ${rm}SummaryDto } from './${toKebabCase(rm)}-summary.dto';`,
    );
  }
  exports.push(
    `export { ${parsed.modelName}ResponseDto } from './${meta.fileBase}-response.dto';`,
  );
  exports.push(
    `export { ${parsed.modelName}PaginatedResponseDto } from './${meta.fileBase}-paginated-response.dto';`,
  );
  return exports.join('\n') + '\n';
}

function renderRepository(ctx: GenContext): string {
  const { parsed } = ctx;
  const meta = modelMeta(parsed);
  const M = parsed.modelName;
  const d = meta.delegate;
  const sortConst = `${M.toUpperCase()}_SORT_FIELDS`;
  const sortFields = meta.sortFields.map((s) => `'${s}'`).join(', ');

  const searchBlock =
    meta.stringSearchFields.length > 0
      ? `if (opts?.search?.trim()) {
      const term = opts.search.trim();
      where.OR = [
        ${meta.stringSearchFields
          .map(
            (n) =>
              `{ ${n}: { contains: term, mode: 'insensitive' as const } },`,
          )
          .join('\n        ')}
      ];
    }`
      : '';

  const deletedFilter = meta.hasDeletedAt
    ? `if (!opts?.includeDeleted) {
      where.deletedAt = null;
    }`
    : '';

  const hasCreatedAt = parsed.fields.some((f) => f.name === 'createdAt');
  const dateFilter = hasCreatedAt
    ? `if (opts?.dateFrom || opts?.dateTo) {
      const dateFilter: Record<string, Date> = {};
      if (opts.dateFrom) dateFilter.gte = new Date(opts.dateFrom);
      if (opts.dateTo) dateFilter.lte = new Date(opts.dateTo);
      where.createdAt = dateFilter;
    }`
    : '';

  const enumFilters = meta.enumFilterFields
    .map(
      (ef) => `if (opts?.${ef.name} != null) {
      where.${ef.name} = opts.${ef.name};
    }`,
    )
    .join('\n    ');

  return `import { Injectable } from '@nestjs/common';
import { buildOrderBy, type SortOrder } from '../../common/dto/pagination.dto';
import { isUuid } from '../../common/utils/uuid.util';
import { PrismaService } from '../../prisma/prisma.service';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyPrisma = any;

${
  meta.toOneRelations.length > 0
    ? `const ${meta.delegate}ToOneRelationInclude = {\n${meta.toOneRelations.map((r) => `  ${r.fieldName}: true,`).join('\n')}} as const;\n\n`
    : ''
}const ${sortConst} = [${sortFields}] as const;

@Injectable()
export class ${M}Repository {
  private get db(): AnyPrisma {
    return this.prisma.client as AnyPrisma;
  }

  constructor(private readonly prisma: PrismaService) {}

  async findAll(opts?: {
    search?: string;
    limit?: number;
    offset?: number;
    sortBy?: string;
    sortOrder?: SortOrder;
    dateFrom?: string;
    dateTo?: string;
    includeDeleted?: boolean;
${meta.enumFilterFields.map((e) => `    ${e.name}?: ${e.enumName};`).join('\n')}
  }) {
    const where: Record<string, unknown> = {};
    ${deletedFilter}
    ${searchBlock}
    ${dateFilter}
    ${enumFilters}
    const limit = opts?.limit ?? 20;
    const offset = opts?.offset ?? 0;
    const orderBy = buildOrderBy(
      opts?.sortBy,
      opts?.sortOrder,
      ${sortConst},
      ${sortConst}[0],
    );
    const [data, total] = await Promise.all([
      this.db.${d}.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy,
      }),
      this.db.${d}.count({ where }),
    ]);
    return { data, total };
  }

  findById(id: string) {
    return this.db.${d}.findUnique({
      where: { id },
${meta.toOneRelations.length > 0 ? `      include: ${meta.delegate}ToOneRelationInclude,\n` : ''}    });
  }

  findByIdOrReferenceId(idOrRef: string, opts?: { includeDeleted?: boolean }) {
    const base = isUuid(idOrRef)
      ? { id: idOrRef }
      : ${meta.hasReferenceId ? `{ referenceId: idOrRef }` : `{ id: idOrRef }`};
    const where: Record<string, unknown> = { ...base };
    ${
      meta.hasDeletedAt
        ? `if (!opts?.includeDeleted) {
      (where as { deletedAt?: null }).deletedAt = null;
    }`
        : ''
    }
    return this.db.${d}.findFirst({
      where,
${meta.toOneRelations.length > 0 ? `      include: ${meta.delegate}ToOneRelationInclude,\n` : ''}    });
  }

  create(data: Record<string, unknown>) {
    return this.db.${d}.create({ data });
  }

  update(id: string, data: Record<string, unknown>) {
    return this.db.${d}.update({ where: { id }, data });
  }

  ${
    meta.hasDeletedAt
      ? `softDelete(id: string) {
    return this.db.${d}.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  restore(id: string) {
    return this.db.${d}.update({
      where: { id },
      data: { deletedAt: null },
    });
  }
`
      : ''
  }
  hardDelete(id: string) {
    return this.db.${d}.delete({ where: { id } });
  }
}
`;
}

function renderService(ctx: GenContext): string {
  const { parsed, refPrefix } = ctx;
  const meta = modelMeta(parsed);
  const M = parsed.modelName;
  const v = meta.delegate;
  const plural = pluralPascal(parsed.modelName);

  const refBlock = meta.hasReferenceId
    ? `const referenceId = await generateReferenceId(
      this.prisma.client,
      '${v}',
      '${refPrefix}',
    );
    return this.${v}Repository.create({
      ...dto,
      referenceId,
    } as Record<string, unknown>);`
    : `return this.${v}Repository.create(dto as Record<string, unknown>);`;

  const removeBlock = meta.hasDeletedAt
    ? `const row = await this.findById(idOrRef);
    return this.${v}Repository.softDelete(row.id);`
    : `const row = await this.findById(idOrRef);
    return this.${v}Repository.hardDelete(row.id);`;

  return `import { Injectable, NotFoundException } from '@nestjs/common';
import { paginatedResponse } from '../../utils/paginate';
${meta.hasReferenceId ? "import { generateReferenceId } from '../../utils/reference-id';\n" : ''}import { PrismaService } from '../../prisma/prisma.service';
import { Create${M}Dto } from './dto/create-${meta.fileBase}.dto';
import { Update${M}Dto } from './dto/update-${meta.fileBase}.dto';
import { List${plural}QueryDto } from './dto/list-${meta.fileBase}-query.dto';
import { ${M}Repository } from './${meta.fileBase}.repository';

@Injectable()
export class ${M}Service {
  constructor(
    private readonly ${v}Repository: ${M}Repository,
    private readonly prisma: PrismaService,
  ) {}

  async findAll(query: List${plural}QueryDto) {
    const { data, total } = await this.${v}Repository.findAll({
      search: query.search,
      limit: query.limit,
      offset: query.offset,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      includeDeleted: false,
    });
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;
    return paginatedResponse(data, total, limit, offset);
  }

  async findById(idOrRef: string) {
    const row = await this.${v}Repository.findByIdOrReferenceId(idOrRef, {
      includeDeleted: false,
    });
    if (!row) throw new NotFoundException(\`${M} \${idOrRef} not found\`);
    return row;
  }

  async create(dto: Create${M}Dto) {
    ${refBlock}
  }

  async update(idOrRef: string, dto: Update${M}Dto) {
    const row = await this.findById(idOrRef);
    return this.${v}Repository.update(row.id, dto as Record<string, unknown>);
  }

  async remove(idOrRef: string) {
    ${removeBlock}
  }
}
`;
}

function renderAdminService(ctx: GenContext): string {
  const { parsed, refPrefix } = ctx;
  const meta = modelMeta(parsed);
  const M = parsed.modelName;
  const v = meta.delegate;
  const plural = pluralPascal(parsed.modelName);

  const refBlock = meta.hasReferenceId
    ? `const referenceId = await generateReferenceId(
      this.prisma.client,
      '${v}',
      '${refPrefix}',
    );
    return this.${v}Repository.create({
      ...dto,
      referenceId,
    } as Record<string, unknown>);`
    : `return this.${v}Repository.create(dto as Record<string, unknown>);`;

  const restoreBlock = meta.hasDeletedAt
    ? `async restore(idOrRef: string) {
    const row = await this.findByIdForAdmin(idOrRef, true);
    return this.${v}Repository.restore(row.id);
  }`
    : '';

  const softDeleteBlock = meta.hasDeletedAt
    ? `async softDelete(idOrRef: string) {
    const row = await this.findByIdForAdmin(idOrRef, true);
    return this.${v}Repository.softDelete(row.id);
  }`
    : '';

  return `import { Injectable, NotFoundException } from '@nestjs/common';
import { paginatedResponse } from '../../utils/paginate';
${meta.hasReferenceId ? "import { generateReferenceId } from '../../utils/reference-id';\n" : ''}import { PrismaService } from '../../prisma/prisma.service';
import { Create${M}Dto } from './dto/create-${meta.fileBase}.dto';
import { Update${M}Dto } from './dto/update-${meta.fileBase}.dto';
import { AdminList${plural}QueryDto } from './dto/admin-list-${meta.fileBase}-query.dto';
import { ${M}Repository } from './${meta.fileBase}.repository';

@Injectable()
export class Admin${M}Service {
  constructor(
    private readonly ${v}Repository: ${M}Repository,
    private readonly prisma: PrismaService,
  ) {}

  async findAllForAdmin(query: AdminList${plural}QueryDto) {
    const { data, total } = await this.${v}Repository.findAll({
      search: query.search,
      limit: query.limit,
      offset: query.offset,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
${meta.hasDeletedAt ? `      includeDeleted: query.includeDeleted,\n` : ''}${meta.enumFilterFields.map((e) => `      ${e.name}: query.${e.name},`).join('\n')}
    });
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;
    return paginatedResponse(data, total, limit, offset);
  }

  async findByIdForAdmin(idOrRef: string, includeDeleted = true) {
    const row = await this.${v}Repository.findByIdOrReferenceId(idOrRef, {
      includeDeleted,
    });
    if (!row) throw new NotFoundException(\`${M} \${idOrRef} not found\`);
    return row;
  }

  async create(dto: Create${M}Dto) {
    ${refBlock}
  }

  async update(idOrRef: string, dto: Update${M}Dto) {
    const row = await this.findByIdForAdmin(idOrRef, true);
    return this.${v}Repository.update(row.id, dto as Record<string, unknown>);
  }

  ${softDeleteBlock}

  async hardDelete(idOrRef: string) {
    const row = await this.findByIdForAdmin(idOrRef, true);
    return this.${v}Repository.hardDelete(row.id);
  }

  ${restoreBlock}
}
`;
}

function renderUserController(ctx: GenContext): string {
  const { parsed, pluralKebab, permissionResource } = ctx;
  const meta = modelMeta(parsed);
  const M = parsed.modelName;
  const v = meta.delegate;
  const plural = pluralPascal(parsed.modelName);
  const summaryImports = summaryDtoImportLines(
    meta.relatedModelsForSummary,
    '../dto/',
  );
  const extraModels = swaggerExtraModelNames(ctx);

  const deleteSummary = meta.hasDeletedAt
    ? 'Soft-delete record'
    : 'Permanently delete record';

  return `import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtraModels,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { Create${M}Dto } from '../dto/create-${meta.fileBase}.dto';
import { ${M}PaginatedResponseDto } from '../dto/${meta.fileBase}-paginated-response.dto';
import { ${M}ResponseDto } from '../dto/${meta.fileBase}-response.dto';
import { List${plural}QueryDto } from '../dto/list-${meta.fileBase}-query.dto';
import { Update${M}Dto } from '../dto/update-${meta.fileBase}.dto';
${summaryImports ? summaryImports + '\n' : ''}import { ${M}Service } from '../service/${meta.fileBase}.service';

@ApiExtraModels(${extraModels})
@ApiTags('${plural}')
@ApiBearerAuth('access-token')
@Controller('${pluralKebab}')
export class ${M}Controller {
  constructor(private readonly ${v}Service: ${M}Service) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission({ resource: '${permissionResource}', action: 'list' })
  @ApiOperation({ summary: 'List ${pluralKebab} (paginated)' })
  @ApiOkResponse({
    description: 'Paginated: { data, total, page, limit, offset }',
    type: ${M}PaginatedResponseDto,
  })
  findAll(@Query() query: List${plural}QueryDto) {
    return this.${v}Service.findAll(query);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: '${permissionResource}',
    action: 'read',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Get by id or referenceId' })
  @ApiOkResponse({ type: ${M}ResponseDto })
  @ApiNotFoundResponse({ description: 'Not found' })
  findOne(@Param('id') id: string) {
    return this.${v}Service.findById(id);
  }

  @Post()
  @Audit({ action: 'CREATE', entityType: '${M}' })
  @UseGuards(PermissionGuard)
  @RequirePermission({ resource: '${permissionResource}', action: 'create' })
  @ApiOperation({ summary: 'Create' })
  @ApiOkResponse({ type: ${M}ResponseDto })
  create(@Body() dto: Create${M}Dto) {
    return this.${v}Service.create(dto);
  }

  @Patch(':id')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: '${M}',
  })
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: '${permissionResource}',
    action: 'update',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Update' })
  @ApiOkResponse({ type: ${M}ResponseDto })
  @ApiNotFoundResponse({ description: 'Not found' })
  update(@Param('id') id: string, @Body() dto: Update${M}Dto) {
    return this.${v}Service.update(id, dto);
  }

  @Delete(':id')
  @Audit({
    action: 'DELETE',
    resourceIdParam: 'id',
    entityType: '${M}',
  })
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: '${permissionResource}',
    action: 'delete',
    resourceIdParam: 'id',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: '${deleteSummary}' })
  @ApiNoContentResponse({ description: 'Deleted' })
  @ApiNotFoundResponse({ description: 'Not found' })
  remove(@Param('id') id: string) {
    return this.${v}Service.remove(id);
  }
}
`;
}

function renderAdminController(ctx: GenContext): string {
  const { parsed, pluralKebab, permissionResource } = ctx;
  const meta = modelMeta(parsed);
  const M = parsed.modelName;
  const plural = pluralPascal(parsed.modelName);
  const summaryImports = summaryDtoImportLines(
    meta.relatedModelsForSummary,
    '../dto/',
  );
  const extraModels = swaggerExtraModelNames(ctx);

  const softDeleteRoutes = meta.hasDeletedAt
    ? `
  @Delete(':id')
  @Audit({
    action: 'DELETE',
    resourceIdParam: 'id',
    entityType: '${M}',
  })
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: '${permissionResource}',
    action: 'delete',
    resourceIdParam: 'id',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete' })
  @ApiNoContentResponse({ description: 'Soft-deleted' })
  @ApiNotFoundResponse({ description: 'Not found' })
  softRemove(@Param('id') id: string) {
    return this.admin${M}Service.softDelete(id);
  }

  @Patch(':id/restore')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: '${M}',
  })
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: '${permissionResource}',
    action: 'update',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Restore soft-deleted row' })
  @ApiOkResponse({ type: ${M}ResponseDto })
  @ApiNotFoundResponse({ description: 'Not found' })
  restore(@Param('id') id: string) {
    return this.admin${M}Service.restore(id);
  }
`
    : '';

  return `import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtraModels,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Audit } from '../../../common/interceptors/audit-log.interceptor';
import { AdminList${plural}QueryDto } from '../dto/admin-list-${meta.fileBase}-query.dto';
import { Create${M}Dto } from '../dto/create-${meta.fileBase}.dto';
import { ${M}PaginatedResponseDto } from '../dto/${meta.fileBase}-paginated-response.dto';
import { ${M}ResponseDto } from '../dto/${meta.fileBase}-response.dto';
import { Update${M}Dto } from '../dto/update-${meta.fileBase}.dto';
${summaryImports ? summaryImports + '\n' : ''}import { Admin${M}Service } from '../service/admin-${meta.fileBase}.service';

@ApiExtraModels(${extraModels})
@ApiTags('Admin — ${plural} management')
@ApiBearerAuth('access-token')
@Controller('admins/${pluralKebab}')
export class Admin${M}Controller {
  constructor(private readonly admin${M}Service: Admin${M}Service) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission({ resource: '${permissionResource}', action: 'list' })
  @ApiOperation({ summary: 'List (admin, paginated)' })
  @ApiOkResponse({
    description: 'Paginated: { data, total, page, limit, offset }',
    type: ${M}PaginatedResponseDto,
  })
  findAll(@Query() query: AdminList${plural}QueryDto) {
    return this.admin${M}Service.findAllForAdmin(query);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: '${permissionResource}',
    action: 'read',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Get by id or referenceId (includes soft-deleted)' })
  @ApiOkResponse({ type: ${M}ResponseDto })
  @ApiNotFoundResponse({ description: 'Not found' })
  findOne(@Param('id') id: string) {
    return this.admin${M}Service.findByIdForAdmin(id, true);
  }

  @Post()
  @Audit({ action: 'CREATE', entityType: '${M}' })
  @UseGuards(PermissionGuard)
  @RequirePermission({ resource: '${permissionResource}', action: 'create' })
  @ApiOperation({ summary: 'Create' })
  @ApiOkResponse({ type: ${M}ResponseDto })
  create(@Body() dto: Create${M}Dto) {
    return this.admin${M}Service.create(dto);
  }

  @Patch(':id')
  @Audit({
    action: 'UPDATE',
    resourceIdParam: 'id',
    entityType: '${M}',
  })
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: '${permissionResource}',
    action: 'update',
    resourceIdParam: 'id',
  })
  @ApiOperation({ summary: 'Update' })
  @ApiOkResponse({ type: ${M}ResponseDto })
  @ApiNotFoundResponse({ description: 'Not found' })
  update(@Param('id') id: string, @Body() dto: Update${M}Dto) {
    return this.admin${M}Service.update(id, dto);
  }
${softDeleteRoutes}
  @Delete(':id/hard')
  @Audit({
    action: 'DELETE',
    resourceIdParam: 'id',
    entityType: '${M}',
  })
  @UseGuards(PermissionGuard)
  @RequirePermission({
    resource: '${permissionResource}',
    action: 'delete',
    resourceIdParam: 'id',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Hard-delete permanently' })
  @ApiNoContentResponse({ description: 'Permanently deleted' })
  @ApiNotFoundResponse({ description: 'Not found' })
  hardRemove(@Param('id') id: string) {
    return this.admin${M}Service.hardDelete(id);
  }
}
`;
}

function renderModule(ctx: GenContext): string {
  const { parsed } = ctx;
  const meta = modelMeta(parsed);
  const M = parsed.modelName;
  return `import { Module } from '@nestjs/common';
import { PermissionModule } from '../permission/permission.module';
import { ${M}Controller } from './controller/${meta.fileBase}.controller';
import { Admin${M}Controller } from './controller/admin-${meta.fileBase}.controller';
import { ${M}Service } from './service/${meta.fileBase}.service';
import { Admin${M}Service } from './service/admin-${meta.fileBase}.service';
import { ${M}Repository } from './${meta.fileBase}.repository';

@Module({
  imports: [PermissionModule],
  controllers: [${M}Controller, Admin${M}Controller],
  providers: [${M}Service, Admin${M}Service, ${M}Repository],
  exports: [${M}Service, Admin${M}Service],
})
export class ${M}Module {}
`;
}

/** Relative paths from repo root under src/modules/<fileBase>/ */
export function getGeneratedFiles(ctx: GenContext): Record<string, string> {
  const meta = modelMeta(ctx.parsed);
  const base = `src/modules/${meta.fileBase}`;
  const files: Record<string, string> = {
    [`${base}/${meta.fileBase}.module.ts`]: renderModule(ctx),
    [`${base}/${meta.fileBase}.repository.ts`]: renderRepository(ctx),
    [`${base}/controller/${meta.fileBase}.controller.ts`]:
      renderUserController(ctx),
    [`${base}/controller/admin-${meta.fileBase}.controller.ts`]:
      renderAdminController(ctx),
    [`${base}/service/${meta.fileBase}.service.ts`]: renderService(ctx),
    [`${base}/service/admin-${meta.fileBase}.service.ts`]:
      renderAdminService(ctx),
    [`${base}/dto/create-${meta.fileBase}.dto.ts`]: renderCreateDto(ctx),
    [`${base}/dto/update-${meta.fileBase}.dto.ts`]: renderUpdateDto(ctx),
    [`${base}/dto/list-${meta.fileBase}-query.dto.ts`]: renderListQueryDto(ctx),
    [`${base}/dto/admin-list-${meta.fileBase}-query.dto.ts`]:
      renderAdminListQueryDto(ctx),
    [`${base}/dto/${meta.fileBase}-response.dto.ts`]:
      renderModelResponseDto(ctx),
    [`${base}/dto/${meta.fileBase}-paginated-response.dto.ts`]:
      renderPaginatedResponseDto(ctx),
    [`${base}/dto/index.ts`]: renderDtoBarrel(ctx),
  };
  for (const rm of [...meta.relatedModelsForSummary].sort()) {
    files[`${base}/dto/${toKebabCase(rm)}-summary.dto.ts`] =
      renderOneSummaryDto(ctx.repoRoot, rm);
  }
  return files;
}
