import {
  Controller,
  Get,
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

import { JobApplicationManagementService } from './job-application-management.service.js';

import { JobApplicationManagementQueryDto } from './dto/job-application-management-query.dto.js';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    role: UserRole;
  };
}

@Controller('organization/:organizationId/jobs/:jobId/applications')
@UseGuards(JwtAuthGuard)
export class JobApplicationManagementController {
  constructor(
    private readonly applicationManagementService: JobApplicationManagementService,
  ) {}

  @Get()
  findJobApplications(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe)
    page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe)
    limit: number,
    @Query() query: JobApplicationManagementQueryDto,
  ) {
    return this.applicationManagementService.findJobApplications(
      req.user.id,
      organizationId,
      jobId,
      page,
      limit,
      query.status,
      query.search,
    );
  }

  @Get(':applicationId')
  findJobApplication(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
  ) {
    return this.applicationManagementService.findJobApplication(
      req.user.id,
      organizationId,
      jobId,
      applicationId,
    );
  }
}