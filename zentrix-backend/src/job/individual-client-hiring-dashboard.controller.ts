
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
import { UserRole } from '../generated/prisma/client.js';

import { IndividualClientHiringDashboardService } from './individual-client-hiring-dashboard.service.js';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    role: UserRole;
  };
}

@Controller('individual-client/hiring-dashboard')
@UseGuards(JwtAuthGuard)
export class IndividualClientHiringDashboardController {
  constructor(
    private readonly dashboardService: IndividualClientHiringDashboardService,
  ) {}

  @Get()
  getDashboard(
    @Req() req: AuthenticatedRequest,
    @Query(
      'recentLimit',
      new DefaultValuePipe(10),
      ParseIntPipe,
    )
    recentLimit: number,
  ) {
    return this.dashboardService.getDashboard(
      req.user.id,
      recentLimit,
    );
  }
}
