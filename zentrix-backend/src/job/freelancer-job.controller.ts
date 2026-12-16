
import {
  Controller,
  Get,
  Query,
  Req,
  UseGuards,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';

import { Request } from 'express';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';
import { FreelancerJobService } from './freelancer-job.service.js';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    role: string;
  };
}

@Controller('freelancer/jobs')
@UseGuards(JwtAuthGuard)
export class FreelancerJobController {
  constructor(
    private readonly freelancerJobService: FreelancerJobService,
  ) {}

  @Get('discover')
  discover(
    @Req() req: AuthenticatedRequest,

    @Query('page', new DefaultValuePipe(1), ParseIntPipe)
    page: number,

    @Query('limit', new DefaultValuePipe(20), ParseIntPipe)
    limit: number,

    @Query('search') search?: string,
    @Query('countryCode') countryCode?: string,
    @Query('city') city?: string,
    @Query('employmentType') employmentType?: string,
    @Query('workArrangement') workArrangement?: string,
    @Query('experienceLevel') experienceLevel?: string,
    @Query('skill') skill?: string,
    @Query('sortBy') sortBy?: string,
  ) {
    return this.freelancerJobService.discover(
      req.user.id,
      {
        page,
        limit,
        search,
        countryCode,
        city,
        employmentType,
        workArrangement,
        experienceLevel,
        skill,
        sortBy,
      },
    );
  }
}
