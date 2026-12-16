
import {
  Controller,
  Get,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';
import { OrganizationAnalyticsService } from './organization-analytics.service.js';

interface AuthenticatedRequest {
  user: {
    userId: string;
  };
}

@Controller('organization/:id/analytics')
@UseGuards(JwtAuthGuard)
export class OrganizationAnalyticsController {
  constructor(
    private readonly analyticsService: OrganizationAnalyticsService,
  ) {}

  @Get()
  getOverview(
    @Req() req: AuthenticatedRequest,
    @Param('id') organizationId: string,
  ) {
    return this.analyticsService.getOverview(
      req.user.userId,
      organizationId,
    );
  }

  @Get('portfolio')
  getPortfolioAnalytics(
    @Req() req: AuthenticatedRequest,
    @Param('id') organizationId: string,
  ) {
    return this.analyticsService.getPortfolioAnalytics(
      req.user.userId,
      organizationId,
    );
  }

  @Get('team')
  getTeamAnalytics(
    @Req() req: AuthenticatedRequest,
    @Param('id') organizationId: string,
  ) {
    return this.analyticsService.getTeamAnalytics(
      req.user.userId,
      organizationId,
    );
  }

  @Get('reviews')
  getReviewAnalytics(
    @Req() req: AuthenticatedRequest,
    @Param('id') organizationId: string,
  ) {
    return this.analyticsService.getReviewAnalytics(
      req.user.userId,
      organizationId,
    );
  }
}
