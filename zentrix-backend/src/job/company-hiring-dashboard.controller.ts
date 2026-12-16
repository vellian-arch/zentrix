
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

import { CompanyHiringDashboardService } from './company-hiring-dashboard.service.js';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    role: UserRole;
  };
}

@Controller('organization/:organizationId/hiring-dashboard')
@UseGuards(JwtAuthGuard)
export class CompanyHiringDashboardController {
  constructor(
    private readonly dashboardService: CompanyHiringDashboardService,
  ) {}

  @Get()
  getDashboard(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query(
      'recentLimit',
      new DefaultValuePipe(10),
      ParseIntPipe,
    )
    recentLimit: number,
  ) {
    return this.dashboardService.getDashboard(
      req.user.id,
      organizationId,
      recentLimit,
    );
  }
}
