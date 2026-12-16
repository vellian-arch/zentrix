import { Controller, Get, Param, Query } from '@nestjs/common';

import { OrganizationService } from './organization.service.js';
import { PublicOrganizationQueryDto } from './dto/public-organization-query.dto.js';

@Controller('public/organizations')
export class PublicOrganizationController {
  constructor(
    private readonly organizationService: OrganizationService,
  ) {}

  @Get()
  findPublicOrganizations(
    @Query() query: PublicOrganizationQueryDto,
  ) {
    return this.organizationService.findPublicOrganizations(query);
  }

  @Get(':slug')
  findPublicOrganizationBySlug(
    @Param('slug') slug: string,
  ) {
    return this.organizationService.findPublicOrganizationBySlug(slug);
  }
}