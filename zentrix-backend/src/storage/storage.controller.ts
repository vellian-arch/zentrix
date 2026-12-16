
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';

import {
  FileInterceptor,
} from '@nestjs/platform-express';

import { memoryStorage } from 'multer';

import type { Request } from 'express';

import { UserRole } from '../generated/prisma/client.js';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';

import { StorageService } from './storage.service.js';
import { UploadFileDto } from './dto/upload-file.dto.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
    role: UserRole;
  };
}

@Controller('storage')
@UseGuards(JwtAuthGuard)
export class StorageController {
  constructor(
    private readonly storageService: StorageService,
  ) {}

  // --------------------------------------------------
  // UPLOAD FILE
  // --------------------------------------------------

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: 10 * 1024 * 1024,
        files: 1,
      },
    }),
  )
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadFileDto,
    @Req() req: AuthenticatedRequest,
  ) {
    if (!file) {
      throw new BadRequestException(
        'Please select a file.',
      );
    }

    return this.storageService.uploadFile(
      req.user.userId,
      req.user.role,
      file,
      dto.purpose,
    );
  }

  // --------------------------------------------------
  // LIST MY FILES
  // --------------------------------------------------

  @Get('mine')
  async getMyFiles(
    @Req() req: AuthenticatedRequest,
  ) {
    return this.storageService.getMyFiles(
      req.user.userId,
      req.user.role,
    );
  }

  // --------------------------------------------------
  // ADMIN VERIFICATION EVIDENCE DOWNLOAD
  // --------------------------------------------------

  @Get(
    'admin/verifications/:verificationId/evidence/:fileId/download',
  )
  async getVerificationEvidenceDownloadUrl(
    @Param('verificationId', ParseUUIDPipe)
    verificationId: string,

    @Param('fileId', ParseUUIDPipe)
    fileId: string,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.storageService.getVerificationEvidenceDownloadUrl(
      req.user.userId,
      verificationId,
      fileId,
    );
  }
    // --------------------------------------------------
  // OWNER FILE DOWNLOAD
  // --------------------------------------------------

  @Get(':fileId/download')
  async getDownloadUrl(
    @Param('fileId', ParseUUIDPipe)
    fileId: string,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.storageService.getDownloadUrl(
      req.user.userId,
      fileId,
      req.user.role,
    );
  }

  // --------------------------------------------------
  // DELETE FILE
  // --------------------------------------------------

  @Delete(':fileId')
  async deleteFile(
    @Param('fileId', ParseUUIDPipe)
    fileId: string,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.storageService.deleteFile(
      req.user.userId,
      fileId,
      req.user.role,
    );
  }
}
