import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LocalStorageDriver } from './local-storage.driver';
import { S3StorageDriver } from './s3-storage.driver';
import { StorageController } from './storage.controller';
import { StorageSigner } from './storage-signer';
import { StorageService } from './storage.service';

@Global()
@Module({
  controllers: [StorageController],
  providers: [
    StorageSigner,
    {
      provide: StorageService,
      inject: [ConfigService, StorageSigner],
      useFactory: (
        config: ConfigService,
        signer: StorageSigner,
      ): StorageService => {
        const driver = config.get<string>('STORAGE_DRIVER') ?? 'local';
        return driver === 's3'
          ? new S3StorageDriver(config)
          : new LocalStorageDriver(config, signer);
      },
    },
  ],
  exports: [StorageService, StorageSigner],
})
export class StorageModule {}
