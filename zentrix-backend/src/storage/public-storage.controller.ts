import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';

import { StorageService } from './storage.service.js';

@Controller('storage/public')
export class PublicStorageController {
  constructor(
    private readonly storageService: StorageService,
  ) {}

  @Get(':fileId')
  getPublicMediaUrl(
    @Param('fileId', ParseUUIDPipe)
    fileId: string,
  ) {
    return this.storageService.getPublicMediaUrl(fileId);
  }
}