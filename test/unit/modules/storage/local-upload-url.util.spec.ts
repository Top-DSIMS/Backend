import {
  localUploadRequestAllowed,
  signLocalUploadPublicUrl,
  verifyLocalUploadSignature,
} from '@/modules/storage/local-upload-url.util';

describe('local-upload-url.util', () => {
  const secret = 'test-secret-key-min-16';

  it('signLocalUploadPublicUrl adds exp and sig for /uploads paths', () => {
    const signed = signLocalUploadPublicUrl(
      'http://localhost:5000/uploads/a/b.pdf',
      secret,
      3600,
    );
    const u = new URL(signed);
    expect(u.searchParams.get('exp')).toBeTruthy();
    expect(u.searchParams.get('sig')).toBeTruthy();
    expect(
      verifyLocalUploadSignature(
        u.pathname,
        secret,
        u.searchParams.get('exp') ?? undefined,
        u.searchParams.get('sig') ?? undefined,
      ),
    ).toBe(true);
  });

  it('signLocalUploadPublicUrl leaves non-upload URLs unchanged', () => {
    expect(signLocalUploadPublicUrl('https://ex.com/other', secret, 60)).toBe(
      'https://ex.com/other',
    );
  });

  it('verifyLocalUploadSignature rejects wrong sig', () => {
    const exp = String(Math.floor(Date.now() / 1000) + 60);
    expect(verifyLocalUploadSignature('/uploads/x', secret, exp, 'wrong')).toBe(
      false,
    );
  });

  it('verifyLocalUploadSignature rejects expired exp', () => {
    const exp = String(Math.floor(Date.now() / 1000) - 120);
    expect(
      verifyLocalUploadSignature('/uploads/x', secret, exp, 'any-sig'),
    ).toBe(false);
  });

  it('localUploadRequestAllowed passes non-upload routes', () => {
    expect(localUploadRequestAllowed('GET', '/api/v1/health', secret)).toBe(
      true,
    );
  });

  it('localUploadRequestAllowed rejects GET /uploads without query', () => {
    expect(localUploadRequestAllowed('GET', '/uploads/x/y', secret)).toBe(
      false,
    );
  });

  it('localUploadRequestAllowed allows HEAD with valid signed URL', () => {
    const signed = signLocalUploadPublicUrl(
      'http://localhost:5000/uploads/f.pdf',
      secret,
      120,
    );
    const u = new URL(signed);
    const pathAndQuery = `${u.pathname}${u.search}`;
    expect(localUploadRequestAllowed('HEAD', pathAndQuery, secret)).toBe(true);
  });
});
