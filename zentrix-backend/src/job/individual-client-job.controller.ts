import {
  Body,
  Get,
  Query,
  Param,
  ParseUUIDPipe,
  ParseIntPipe,
  ParseEnumPipe,
  Controller,
  Delete,
  Post,
  Put,
  Request,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';
import { UserRole, JobStatus } from '../generated/prisma/client.js';

import { JobService } from './job.service.js';
import { CreateJobDto } from './dto/create-job.dto.js';
import { UpdateJobDto } from './dto/update-job.dto.js';
@Controller('individual-client/jobs')
@UseGuards(JwtAuthGuard)
export class IndividualClientJobController {
  constructor(
    private readonly jobService: JobService,
  ) {}

  @Get()
  async findMyJobs(
    @Request() req: {
      user: {
        userId: string;
        role: UserRole;
      };
    },
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('limit', new ParseIntPipe({ optional: true })) limit = 20,
    @Query('status', new ParseEnumPipe(JobStatus, { optional: true }))
    status?: JobStatus,
  ) {
    if (req.user.role !== UserRole.INDIVIDUAL_CLIENT) {
      throw new ForbiddenException(
        'Only individual clients can access their jobs.',
      );
    }

    return this.jobService.findIndividualClientJobs(
      req.user.userId,
      page,
      limit,
      status,
    );
  }
  @Get(':jobId')
  async findOne(
    @Request() req: {
      user: {
        userId: string;
        role: UserRole;
      };
    },
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    if (req.user.role !== UserRole.INDIVIDUAL_CLIENT) {
      throw new ForbiddenException(
        'Only individual clients can access their jobs.',
      );
    }

    return this.jobService.findIndividualClientJob(
      req.user.userId,
      jobId,
    );
  }
  @Post()
  async create(
    @Request() req: {
      user: {
        userId: string;
        role: UserRole;
      };
    },
    @Body() dto: CreateJobDto,
  ) {
    if (req.user.role !== UserRole.INDIVIDUAL_CLIENT) {
      throw new ForbiddenException(
        'Only individual clients can create jobs through this endpoint.',
      );
    }

    return this.jobService.createIndividualClientJob(
      req.user.userId,
      dto,
    );
  }
  @Put(':jobId')
  async update(
    @Request() req: {
      user: {
        userId: string;
        role: UserRole;
      };
    },
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Body() dto: UpdateJobDto,
  ) {
    if (req.user.role !== UserRole.INDIVIDUAL_CLIENT) {
      throw new ForbiddenException(
        'Only individual clients can update their jobs.',
      );
    }

    return this.jobService.updateIndividualClientJob(
      req.user.userId,
      jobId,
      dto,
    );
  }
  @Put(':jobId/status')
  async updateStatus(
    @Request() req: {
      user: {
        userId: string;
        role: UserRole;
      };
    },
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Body('status', new ParseEnumPipe(JobStatus)) status: JobStatus,
  ) {
    if (req.user.role !== UserRole.INDIVIDUAL_CLIENT) {
      throw new ForbiddenException(
        'Only individual clients can change their job status.',
      );
    }

    return this.jobService.updateIndividualClientJobStatus(
      req.user.userId,
      jobId,
      status,
    );
  }
  @Delete(':jobId')
  async delete(
    @Request() req: {
      user: {
        userId: string;
        role: UserRole;
      };
    },
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    if (req.user.role !== UserRole.INDIVIDUAL_CLIENT) {
      throw new ForbiddenException(
        'Only individual clients can delete their jobs.',
      );
    }

    return this.jobService.deleteIndividualClientJob(
      req.user.userId,
      jobId,
    );
  }
}

