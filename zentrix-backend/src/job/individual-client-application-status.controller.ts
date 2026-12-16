
import {
  Controller,
  Patch,
  Param,
  Req,
  Body,
  UseGuards,
  ParseUUIDPipe,
  ForbiddenException,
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

@Controller('individual-client/jobs/:jobId/applications')
@UseGuards(JwtAuthGuard)
export class IndividualClientApplicationStatusController {
  constructor(
    private readonly statusService: JobApplicationStatusService,
  ) {}

  @Patch(':applicationId/status')
  updateApplicationStatus(
    @Req() req: AuthenticatedRequest,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
    @Body() dto: UpdateJobApplicationStatusDto,
  ) {
    if (req.user.role !== UserRole.INDIVIDUAL_CLIENT) {
      throw new ForbiddenException(
        'Only individual clients can update these applications.',
      );
    }

    return this.statusService.updateIndividualClientApplicationStatus(
      req.user.id,
      jobId,
      applicationId,
      dto,
    );
  }
}
