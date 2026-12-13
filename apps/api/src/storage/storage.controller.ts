import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Put,
  Query,
  Req,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { StorageSigner } from './storage-signer';
import { StorageService } from './storage.service';

@Controller()
export class StorageController {
  constructor(
    private readonly storage: StorageService,
    private readonly signer: StorageSigner,
  ) {}

  @Put('storage/upload')
  async upload(
    @Req() req: Request,
    @Query('key') key: string,
    @Query('expires') expires: string,
    @Query('ct') ct: string,
    @Query('token') token: string,
  ) {
    if (!key || !this.signer.verify(token, key, expires, ct ?? '')) {
      throw new BadRequestException('Invalid or expired upload token');
    }
    const body = req.body;
    if (!Buffer.isBuffer(body)) {
      throw new BadRequestException('Missing file body');
    }
    await this.storage.putObject(key, body, ct ?? 'application/octet-stream');
    return { ok: true, key, size: body.length };
  }

  @Get('storage/download')
  async download(
    @Query('key') key: string,
    @Query('expires') expires: string,
    @Query('filename') filename: string,
    @Query('token') token: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!key || !this.signer.verify(token, key, expires, '')) {
      throw new BadRequestException('Invalid or expired download token');
    }
    if (!(await this.storage.headObject(key))) {
      throw new NotFoundException('File not found');
    }
    const buffer = await this.storage.getObject(key);
    const safeName = (filename ?? 'download').replace(/["\r\n]/g, '');
    res.set({
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${safeName}"`,
      'Content-Length': String(buffer.length),
    });
    return new StreamableFile(buffer);
  }
}
