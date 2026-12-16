
import {
  Controller,
  Get,
  Param,
  Query,
  ParseIntPipe,
  DefaultValuePipe,
  ParseUUIDPipe,
} from '@nestjs/common';

import { PublicFreelancerService } from './public-freelancer.service.js';

@Controller('freelancer/public')
export class PublicFreelancerController {
  constructor(
    private readonly publicFreelancerService: PublicFreelancerService,
  ) {}

  @Get()
  browseFreelancers(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe)
    page: number,

    @Query('limit', new DefaultValuePipe(20), ParseIntPipe)
    limit: number,

    @Query('search')
    search?: string,

    @Query('country')
    country?: string,

    @Query('city')
    city?: string,
  ) {
    return this.publicFreelancerService.browseFreelancers(
      page,
      limit,
      search,
      country,
      city,
    );
  }

  @Get(':profileId')
  getPublicProfile(
    @Param('profileId', new ParseUUIDPipe({ version: '4' }))
    profileId: string,
  ) {
    return this.publicFreelancerService.getPublicProfile(
      profileId,
    );
  }
}
