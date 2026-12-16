
import {
  Controller,
  Get,
  Query,
} from '@nestjs/common';

import { RepositoryDiscoveryService } from './repository-discovery.service.js';

import { SearchRepositoriesDto } from './dto/search-repositories.dto.js';

@Controller('public/repositories')
export class RepositoryDiscoveryController {
  constructor(
    private readonly repositoryDiscoveryService: RepositoryDiscoveryService,
  ) {}

  @Get('search')
  searchRepositories(
    @Query() dto: SearchRepositoriesDto,
  ) {
    return this.repositoryDiscoveryService.searchRepositories(dto);
  }
}

