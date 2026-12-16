
import {
  Controller,
  Get,
  Param,
} from '@nestjs/common';

import { OrganizationPortfolioService } from './organization-portfolio.service.js';

@Controller('public/organizations/:organizationSlug/portfolio')
export class PublicOrganizationPortfolioController {
  constructor(
    private readonly portfolioService: OrganizationPortfolioService,
  ) {}

  @Get()
  findPublicPortfolio(
    @Param('organizationSlug') organizationSlug: string,
  ) {
    return this.portfolioService.findPublicPortfolio(
      organizationSlug,
    );
  }

  @Get(':itemSlug')
  findPublicPortfolioItem(
    @Param('organizationSlug') organizationSlug: string,
    @Param('itemSlug') itemSlug: string,
  ) {
    return this.portfolioService.findPublicPortfolioItem(
      organizationSlug,
      itemSlug,
    );
  }
}
