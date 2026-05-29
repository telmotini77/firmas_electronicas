import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { StorageService } from './storage.service';
import { StorageProcessor } from './storage.processor';
import { StorageController } from './storage.controller';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'storage-queue',
    }),
  ],
  controllers: [StorageController],
  providers: [StorageService, StorageProcessor],
  exports: [StorageService],
})
export class StorageModule {}
