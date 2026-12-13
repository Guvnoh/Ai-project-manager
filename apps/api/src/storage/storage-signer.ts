import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';

@Injectable()
export class StorageSigner {
  private readonly secret: string;

  constructor(config: ConfigService) {
    this.secret =
      config.get<string>('STORAGE_SIGNING_SECRET') ??
      config.get<string>('JWT_ACCESS_SECRET') ??
      'dev-storage-secret';
  }

  private compute(key: string, expires: string | number, extra: string): string {
    return createHmac('sha256', this.secret)
      .update(`${key}|${expires}|${extra}`)
      .digest('hex');
  }

  sign(key: string, expires: number, extra = ''): string {
    return this.compute(key, expires, extra);
  }

  verify(
    token: string | undefined,
    key: string,
    expires: string | undefined,
    extra = '',
  ): boolean {
    if (!token || !expires) {
      return false;
    }
    const expiry = Number(expires);
    if (!Number.isFinite(expiry) || Date.now() > expiry) {
      return false;
    }
    const expected = this.compute(key, expires, extra);
    const a = Buffer.from(token);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
