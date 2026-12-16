
import {
  Controller,
  Get,
  Param,
} from '@nestjs/common';

import { PublicRepositoryService } from './public-repository.service.js';

@Controller('public/repositories')
export class PublicRepositoryController {
  constructor(
    private readonly publicRepositoryService: PublicRepositoryService,
  ) {}

  @Get(':slug')
  getPublicRepository(
    @Param('slug') slug: string,
  ) {
    return this.publicRepositoryService.getPublicRepository(slug);
  }

  @Get(':slug/projects')
  getPublicProjects(
    @Param('slug') slug: string,
  ) {
    return this.publicRepositoryService.getPublicProjects(slug);
  }

  @Get(':slug/projects/:projectSlug')
  getPublicProject(
    @Param('slug') slug: string,
    @Param('projectSlug') projectSlug: string,
  ) {
    return this.publicRepositoryService.getPublicProject(
      slug,
      projectSlug,
    );
  }
}
