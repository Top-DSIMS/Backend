import { templateCleanupManifest } from './template-cleanup.manifest';

describe('template cleanup manifest', () => {
  it('has unique feature ids', () => {
    const ids = templateCleanupManifest.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has at least one domain feature', () => {
    expect(templateCleanupManifest.some((x) => x.category === 'domain')).toBe(
      true,
    );
  });
});
