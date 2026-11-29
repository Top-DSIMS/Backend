import * as path from 'node:path';
import {
  modelMeta,
  parseRelations,
  summaryFieldsForModel,
} from './prisma-parser';
import type { ParsedModel } from './prisma-parser';

describe('parseRelations', () => {
  it('parses to-one relation with @relation on same line', () => {
    const body = `
  publisherId String
  publisher   User                 @relation("UserToAnnouncement", fields: [publisherId], references: [id])
`;
    const enums = new Set<string>();
    const rels = parseRelations(body, enums);
    expect(rels).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          fieldName: 'publisher',
          relatedModel: 'User',
          isList: false,
        }),
      ]),
    );
  });

  it('parses one-to-many relation array without @relation on same line', () => {
    const body = `
  reads AnnouncementRead[]
`;
    const enums = new Set<string>();
    const rels = parseRelations(body, enums);
    expect(rels).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          fieldName: 'reads',
          relatedModel: 'AnnouncementRead',
          isList: true,
        }),
      ]),
    );
  });

  it('does not treat scalars or enums as relations', () => {
    const body = `
  title String
  category SomeEnum
`;
    const enums = new Set<string>(['SomeEnum']);
    const rels = parseRelations(body, enums);
    expect(rels).toHaveLength(0);
  });
});

describe('modelMeta', () => {
  it('filters toOneRelations and relatedModelsForSummary', () => {
    const parsed: ParsedModel = {
      modelName: 'Announcement',
      schemaPath: '/x.prisma',
      fields: [
        {
          name: 'id',
          prismaType: 'String',
          isOptional: false,
          isList: false,
          isEnum: false,
        },
      ],
      enumsUsed: new Set(),
      relations: [
        {
          fieldName: 'publisher',
          relatedModel: 'User',
          isList: false,
        },
        {
          fieldName: 'reads',
          relatedModel: 'AnnouncementRead',
          isList: true,
        },
      ],
    };
    const meta = modelMeta(parsed);
    expect(meta.toOneRelations).toHaveLength(1);
    expect(meta.toOneRelations[0]!.fieldName).toBe('publisher');
    expect(meta.relatedModelsForSummary).toEqual(['User']);
  });
});

describe('summaryFieldsForModel', () => {
  const repoRoot = path.join(__dirname, '../..');

  it('returns allowlisted scalar fields for User from real schema', () => {
    const fields = summaryFieldsForModel(repoRoot, 'User');
    expect(fields.length).toBeGreaterThan(0);
    expect(fields.some((f) => f.name === 'id')).toBe(true);
  });
});
