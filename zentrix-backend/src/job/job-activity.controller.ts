
import {
  Controller,
  Get,
  Param,
  Query,
  Request,
  UseGuards,
  ParseUUIDPipe,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';
import { JobActivityService } from './job-activity.service.js';

@Controller('organization/:organizationId/jobs/:jobId/activity')
@UseGuards(JwtAuthGuard)
export class JobActivityController {
  constructor(
    private readonly jobActivityService: JobActivityService,
  ) {}

  @Get()
  async findJobActivity(
    @Request() req: { user: { userId: string } },
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.jobActivityService.findJobActivity(
      req.user.userId,
      organizationId,
      jobId,
      page,
      limit,
    );
  }
}
