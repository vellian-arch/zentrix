
import {
  Controller,
  Patch,
  Param,
  Req,
  Body,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';

import { Request } from 'express';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';
import { UserRole } from '../generated/prisma/client.js';

import { JobApplicationStatusService } from './job-application-status.service.js';
import { UpdateJobApplicationStatusDto } from './dto/update-job-application-status.dto.js';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    role: UserRole;
  };
}

@Controller(
  'organization/:organizationId/jobs/:jobId/applications',
)
@UseGuards(JwtAuthGuard)
export class JobApplicationStatusController {
  constructor(
    private readonly statusService: JobApplicationStatusService,
  ) {}

  @Patch(':applicationId/status')
  updateApplicationStatus(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
    @Body() dto: UpdateJobApplicationStatusDto,
  ) {
    return this.statusService.updateApplicationStatus(
      req.user.id,
      organizationId,
      jobId,
      applicationId,
      dto,
    );
  }
}
