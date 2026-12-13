import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { StorageSigner } from './storage-signer';
import {
  PresignedDownloadResult,
  PresignedUploadResult,
  StorageService,
} from './storage.service';

@Injectable()
export class LocalStorageDriver extends StorageService {
  private readonly baseDir: string;
  private readonly publicBase: string;

  constructor(
    config: ConfigService,
    private readonly signer: StorageSigner,
  ) {
    super();
    this.baseDir = resolve(
      config.get<string>('STORAGE_LOCAL_DIR') ?? join(process.cwd(), '.storage'),
    );
    const port = config.get<string>('API_PORT') ?? '4000';
    this.publicBase =
      config.get<string>('STORAGE_PUBLIC_BASE_URL') ??
      `http://localhost:${port}/api`;
  }

  private pathFor(key: string): string {
    const full = resolve(this.baseDir, key);
    if (full !== this.baseDir && !full.startsWith(this.baseDir + sep)) {
      throw new BadRequestException('Invalid storage key');
    }
    return full;
  }

  async presignUpload(
    key: string,
    contentType: string,
    expiresInSeconds = 900,
  ): Promise<PresignedUploadResult> {
    const expires = Date.now() + expiresInSeconds * 1000;
    const token = this.signer.sign(key, expires, contentType);
    const query = new URLSearchParams({
      key,
      expires: String(expires),
      ct: contentType,
      token,
    });
    return {
      url: `${this.publicBase}/storage/upload?${query.toString()}`,
      method: 'PUT',
      headers: { 'Content-Type': contentType },
    };
  }

  async presignDownload(
    key: string,
    filename: string,
    expiresInSeconds = 900,
  ): Promise<PresignedDownloadResult> {
    const expires = Date.now() + expiresInSeconds * 1000;
    const token = this.signer.sign(key, expires, '');
    const query = new URLSearchParams({
      key,
      expires: String(expires),
      filename,
      token,
    });
    return {
      url: `${this.publicBase}/storage/download?${query.toString()}`,
    };
  }

  async putObject(key: string, body: Buffer): Promise<void> {
    const full = this.pathFor(key);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, body);
  }

  async headObject(key: string): Promise<boolean> {
    try {
      await stat(this.pathFor(key));
      return true;
    } catch {
      return false;
    }
  }

  async getObject(key: string): Promise<Buffer> {
    return readFile(this.pathFor(key));
  }

  async deleteObject(key: string): Promise<void> {
    try {
      await rm(this.pathFor(key));
    } catch {
      return;
    }
  }
}
