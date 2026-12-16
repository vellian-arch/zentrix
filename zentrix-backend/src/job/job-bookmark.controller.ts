
import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';

import { Request } from 'express';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';
import { UserRole } from '../generated/prisma/client.js';

import { JobBookmarkService } from './job-bookmark.service.js';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    role: UserRole;
  };
}

@Controller('freelancer/jobs')
@UseGuards(JwtAuthGuard)
export class JobBookmarkController {
  constructor(
    private readonly jobBookmarkService: JobBookmarkService,
  ) {}

  @Post(':jobId/bookmark')
  addBookmark(
    @Req() req: AuthenticatedRequest,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.jobBookmarkService.addBookmark(
      req.user.id,
      req.user.role,
      jobId,
    );
  }

  @Delete(':jobId/bookmark')
  removeBookmark(
    @Req() req: AuthenticatedRequest,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.jobBookmarkService.removeBookmark(
      req.user.id,
      req.user.role,
      jobId,
    );
  }

  @Get('bookmarks')
  findMyBookmarks(
    @Req() req: AuthenticatedRequest,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe)
    page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe)
    limit: number,
  ) {
    return this.jobBookmarkService.findMyBookmarks(
      req.user.id,
      req.user.role,
      page,
      limit,
    );
  }
}
