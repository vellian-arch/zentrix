import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module.js';

import { StorageController } from './storage.controller.js';
import { PublicStorageController } from './public-storage.controller.js';
import { StorageService } from './storage.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [
    StorageController,
    PublicStorageController,
  ],
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}