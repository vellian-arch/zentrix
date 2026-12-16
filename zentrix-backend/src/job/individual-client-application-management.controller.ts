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
  ForbiddenException,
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

@Controller('individual-client/jobs/:jobId/applications')
@UseGuards(JwtAuthGuard)
export class IndividualClientApplicationManagementController {
  constructor(
    private readonly applicationManagementService: JobApplicationManagementService,
  ) {}

  private ensureIndividualClient(req: AuthenticatedRequest) {
    if (req.user.role !== UserRole.INDIVIDUAL_CLIENT) {
      throw new ForbiddenException(
        'Only individual clients can manage applications for their jobs.',
      );
    }
  }

  @Get()
  findJobApplications(
    @Req() req: AuthenticatedRequest,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe)
    page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe)
    limit: number,
    @Query() query: JobApplicationManagementQueryDto,
  ) {
    this.ensureIndividualClient(req);

    return this.applicationManagementService.findIndividualClientJobApplications(
      req.user.id,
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
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
  ) {
    this.ensureIndividualClient(req);

    return this.applicationManagementService.findIndividualClientJobApplication(
      req.user.id,
      jobId,
      applicationId,
    );
  }
}