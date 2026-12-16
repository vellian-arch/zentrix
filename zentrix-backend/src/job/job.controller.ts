
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  ParseEnumPipe,
  Post,
  Put,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';

import { JobService } from './job.service.js';

import { CreateJobDto } from './dto/create-job.dto.js';
import { UpdateJobDto } from './dto/update-job.dto.js';
import { UpdateJobStatusDto } from './dto/update-job-status.dto.js';

import { JobStatus } from '../generated/prisma/client.js';

@Controller('organization/:organizationId/jobs')
@UseGuards(JwtAuthGuard)
export class JobController {
  constructor(
    private readonly jobService: JobService,
  ) {}

  // --------------------------------------------------
  // CREATE JOB
  // --------------------------------------------------

  @Post()
  async create(
    @Request() req: { user: { userId: string } },
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: CreateJobDto,
  ) {
    return this.jobService.create(
      req.user.userId,
      organizationId,
      dto,
    );
  }

  // --------------------------------------------------
  // ORGANIZATION JOB LIST
  // --------------------------------------------------

  @Get()
  async findOrganizationJobs(
    @Request() req: { user: { userId: string } },
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('limit', new ParseIntPipe({ optional: true })) limit = 20,
    @Query('status', new ParseEnumPipe(JobStatus, { optional: true }))
    status?: JobStatus,
  ) {
    return this.jobService.findOrganizationJobs(
      req.user.userId,
      organizationId,
      page,
      limit,
      status,
    );
  }

  // --------------------------------------------------
  // SINGLE JOB
  // --------------------------------------------------

  @Get(':jobId')
  async findOne(
    @Request() req: { user: { userId: string } },
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.jobService.findOne(
      req.user.userId,
      organizationId,
      jobId,
    );
  }

  // --------------------------------------------------
  // UPDATE JOB DETAILS
  // --------------------------------------------------

  @Put(':jobId')
  async update(
    @Request() req: { user: { userId: string } },
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Body() dto: UpdateJobDto,
  ) {
    return this.jobService.update(
      req.user.userId,
      organizationId,
      jobId,
      dto,
    );
  }

  // --------------------------------------------------
  // GENERAL JOB STATUS UPDATE
  // --------------------------------------------------

  @Put(':jobId/status')
  async updateStatus(
    @Request() req: { user: { userId: string } },
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Body() dto: UpdateJobStatusDto,
  ) {
    return this.jobService.updateStatus(
      req.user.userId,
      organizationId,
      jobId,
      dto.status,
    );
  }

  // --------------------------------------------------
  // DEDICATED PUBLISH JOB
  // --------------------------------------------------

  @Post(':jobId/publish')
  async publish(
    @Request() req: { user: { userId: string } },
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.jobService.updateStatus(
      req.user.userId,
      organizationId,
      jobId,
      JobStatus.PUBLISHED,
    );
  }

  // --------------------------------------------------
  // DEDICATED PAUSE JOB
  // --------------------------------------------------

  @Post(':jobId/pause')
  async pause(
    @Request() req: { user: { userId: string } },
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.jobService.updateStatus(
      req.user.userId,
      organizationId,
      jobId,
      JobStatus.PAUSED,
    );
  }

  // --------------------------------------------------
  // DEDICATED CLOSE JOB
  // --------------------------------------------------

  @Post(':jobId/close')
  async close(
    @Request() req: { user: { userId: string } },
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.jobService.updateStatus(
      req.user.userId,
      organizationId,
      jobId,
      JobStatus.CLOSED,
    );
  }

  // --------------------------------------------------
  // DEDICATED ARCHIVE JOB
  // --------------------------------------------------

  @Post(':jobId/archive')
  async archive(
    @Request() req: { user: { userId: string } },
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.jobService.updateStatus(
      req.user.userId,
      organizationId,
      jobId,
      JobStatus.ARCHIVED,
    );
  }

  // --------------------------------------------------
  // DELETE DRAFT JOB
  // --------------------------------------------------

  @Delete(':jobId')
  async delete(
    @Request() req: { user: { userId: string } },
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.jobService.delete(
      req.user.userId,
      organizationId,
      jobId,
    );
  }
}
