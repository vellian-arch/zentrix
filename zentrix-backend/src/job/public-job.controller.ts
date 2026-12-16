
import {
  Controller,
  Get,
  Param,
  Query,
  ParseUUIDPipe,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';

import { PublicJobService } from './public-job.service.js';

@Controller('public/jobs')
export class PublicJobController {
  constructor(
    private readonly publicJobService: PublicJobService,
  ) {}

  // --------------------------------------------------
  // PUBLIC JOB LISTINGS
  // --------------------------------------------------

  @Get()
  findAll(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe)
    page: number,

    @Query('limit', new DefaultValuePipe(20), ParseIntPipe)
    limit: number,

    @Query('search')
    search?: string,

    @Query('countryCode')
    countryCode?: string,

    @Query('city')
    city?: string,

    @Query('employmentType')
    employmentType?: string,

    @Query('workArrangement')
    workArrangement?: string,

    @Query('experienceLevel')
    experienceLevel?: string,

    @Query('isRemote')
    isRemote?: string,

    @Query('organizationId')
    organizationId?: string,

    @Query('skill')
    skill?: string,
  ) {
    return this.publicJobService.findAll({
      page,
      limit,
      search,
      countryCode,
      city,
      employmentType,
      workArrangement,
      experienceLevel,
      isRemote,
      organizationId,
      skill,
    });
  }

  // --------------------------------------------------
  // PUBLIC JOB DETAILS
  // --------------------------------------------------

  @Get(':jobId')
  findOne(
    @Param('jobId', ParseUUIDPipe)
    jobId: string,
  ) {
    return this.publicJobService.findOne(jobId);
  }
}
