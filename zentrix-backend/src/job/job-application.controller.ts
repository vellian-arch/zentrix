import {
  Controller,
  Post,
  Delete,
  Param,
  Body,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';

import { Request } from 'express';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';
import { UserRole } from '../generated/prisma/client.js';

import { JobApplicationService } from './job-application.service.js';
import { CreateJobApplicationDto } from './dto/create-job-application.dto.js';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    role: UserRole;
  };
}

@Controller()
@UseGuards(JwtAuthGuard)
export class JobApplicationController {
  constructor(
    private readonly jobApplicationService: JobApplicationService,
  ) {}

  @Post('freelancer/jobs/:jobId/applications')
  submitApplication(
    @Req() req: AuthenticatedRequest,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Body() dto: CreateJobApplicationDto,
  ) {
    return this.jobApplicationService.submitApplication(
      req.user.id,
      req.user.role,
      jobId,
      dto,
    );
  }

  @Delete('freelancer/applications/:applicationId')
  withdrawApplication(
    @Req() req: AuthenticatedRequest,
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
  ) {
    return this.jobApplicationService.withdrawApplication(
      req.user.id,
      req.user.role,
      applicationId,
    );
  }
}