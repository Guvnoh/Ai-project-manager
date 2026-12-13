import { ConfigService } from '@nestjs/config';
import { StorageSigner } from './storage-signer';

describe('StorageSigner', () => {
  const config = {
    get: (key: string) =>
      key === 'STORAGE_SIGNING_SECRET' ? 'test-secret' : undefined,
  } as unknown as ConfigService;

  const signer = new StorageSigner(config);

  it('verifies a valid token', () => {
    const expires = Date.now() + 10_000;
    const token = signer.sign('key', expires, 'text/plain');
    expect(signer.verify(token, 'key', String(expires), 'text/plain')).toBe(
      true,
    );
  });

  it('rejects a tampered key', () => {
    const expires = Date.now() + 10_000;
    const token = signer.sign('key', expires, '');
    expect(signer.verify(token, 'other', String(expires), '')).toBe(false);
  });

  it('rejects an expired token', () => {
    const expires = Date.now() - 1_000;
    const token = signer.sign('key', expires, '');
    expect(signer.verify(token, 'key', String(expires), '')).toBe(false);
  });
});
