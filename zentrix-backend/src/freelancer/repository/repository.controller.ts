
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Request,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../../identity/guards/jwt-auth.guard.js';

import { RepositoryService } from './repository.service.js';

import { CreateRepositoryDto } from './dto/create-repository.dto.js';
import { UpdateRepositoryDto } from './dto/update-repository.dto.js';
import { CreateRepositoryProjectDto } from './dto/create-repository-project.dto.js';
import { UpdateRepositoryProjectDto } from './dto/update-repository-project.dto.js';

@Controller('freelancer/repository')
@UseGuards(JwtAuthGuard)
export class RepositoryController {
  constructor(
    private readonly repositoryService: RepositoryService,
  ) {}

  @Post()
  createRepository(
    @Request() req: any,
    @Body() dto: CreateRepositoryDto,
  ) {
    return this.repositoryService.createRepository(
      req.user.id,
      dto,
    );
  }

  @Get()
  getMyRepository(@Request() req: any) {
    return this.repositoryService.getMyRepository(
      req.user.id,
    );
  }

  @Put()
  updateRepository(
    @Request() req: any,
    @Body() dto: UpdateRepositoryDto,
  ) {
    return this.repositoryService.updateRepository(
      req.user.id,
      dto,
    );
  }

  @Post('projects')
  createProject(
    @Request() req: any,
    @Body() dto: CreateRepositoryProjectDto,
  ) {
    return this.repositoryService.createProject(
      req.user.id,
      dto,
    );
  }

  @Get('projects')
  getMyProjects(@Request() req: any) {
    return this.repositoryService.getMyProjects(
      req.user.id,
    );
  }

  @Get('projects/:projectId')
  getMyProject(
    @Request() req: any,
    @Param('projectId') projectId: string,
  ) {
    return this.repositoryService.getMyProject(
      req.user.id,
      projectId,
    );
  }

  @Put('projects/:projectId')
  updateProject(
    @Request() req: any,
    @Param('projectId') projectId: string,
    @Body() dto: UpdateRepositoryProjectDto,
  ) {
    return this.repositoryService.updateProject(
      req.user.id,
      projectId,
      dto,
    );
  }

  @Delete('projects/:projectId')
  deleteProject(
    @Request() req: any,
    @Param('projectId') projectId: string,
  ) {
    return this.repositoryService.deleteProject(
      req.user.id,
      projectId,
    );
  }
}
