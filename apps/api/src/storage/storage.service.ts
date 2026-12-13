export interface PresignedUploadResult {
  url: string;
  method: 'PUT';
  headers?: Record<string, string>;
}

export interface PresignedDownloadResult {
  url: string;
}

export abstract class StorageService {
  abstract presignUpload(
    key: string,
    contentType: string,
    expiresInSeconds?: number,
  ): Promise<PresignedUploadResult>;

  abstract presignDownload(
    key: string,
    filename: string,
    expiresInSeconds?: number,
  ): Promise<PresignedDownloadResult>;

  abstract putObject(
    key: string,
    body: Buffer,
    contentType: string,
  ): Promise<void>;

  abstract headObject(key: string): Promise<boolean>;

  abstract getObject(key: string): Promise<Buffer>;

  abstract deleteObject(key: string): Promise<void>;
}
