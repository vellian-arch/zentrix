
import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../../identity/guards/jwt-auth.guard.js';

import { RepositoryStarService } from './repository-star.service.js';

@Controller('repository-stars')
@UseGuards(JwtAuthGuard)
export class RepositoryStarController {
  constructor(
    private readonly repositoryStarService: RepositoryStarService,
  ) {}

  @Post(':slug')
  starRepository(
    @Request() req: any,
    @Param('slug') slug: string,
  ) {
    return this.repositoryStarService.starRepository(
      req.user.id,
      slug,
    );
  }

  @Delete(':slug')
  unstarRepository(
    @Request() req: any,
    @Param('slug') slug: string,
  ) {
    return this.repositoryStarService.unstarRepository(
      req.user.id,
      slug,
    );
  }

  @Get('me')
  getMyStarredRepositories(@Request() req: any) {
    return this.repositoryStarService.getMyStarredRepositories(
      req.user.id,
    );
  }
}
