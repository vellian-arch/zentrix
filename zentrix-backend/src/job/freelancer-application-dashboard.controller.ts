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

import { FreelancerApplicationDashboardService } from './freelancer-application-dashboard.service.js';

import { FreelancerApplicationDashboardQueryDto } from './dto/freelancer-application-dashboard-query.dto.js';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    role: UserRole;
  };
}

@Controller('freelancer/applications')
@UseGuards(JwtAuthGuard)
export class FreelancerApplicationDashboardController {
  constructor(
    private readonly dashboardService: FreelancerApplicationDashboardService,
  ) {}

  @Get()
  findMyApplications(
    @Req() req: AuthenticatedRequest,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe)
    page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe)
    limit: number,
    @Query() query: FreelancerApplicationDashboardQueryDto,
  ) {
    return this.dashboardService.findMyApplications(
      req.user.id,
      req.user.role,
      page,
      limit,
      query.status,
      query.search,
    );
  }

  @Get(':applicationId')
  findMyApplication(
    @Req() req: AuthenticatedRequest,
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
  ) {
    return this.dashboardService.findMyApplication(
      req.user.id,
      req.user.role,
      applicationId,
    );
  }
}