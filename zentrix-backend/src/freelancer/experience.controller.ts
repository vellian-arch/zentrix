
import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Request,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';

import { ExperienceService } from './experience.service.js';

import { CreateExperienceDto } from './experience/dto/create-experience.dto.js';
import { UpdateExperienceDto } from './experience/dto/update-experience.dto.js';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';

@Controller('freelancer/experience')
@UseGuards(JwtAuthGuard)
export class ExperienceController {
  constructor(
    private readonly experienceService: ExperienceService,
  ) {}

  @Post()
  createExperience(
    @Request() req: { user: { id: string } },
    @Body() dto: CreateExperienceDto,
  ) {
    return this.experienceService.createExperience(
      req.user.id,
      dto,
    );
  }

  @Get()
  getMyExperience(
    @Request() req: { user: { id: string } },
  ) {
    return this.experienceService.getMyExperience(
      req.user.id,
    );
  }

  @Get('verified')
  getVerifiedExperience(
    @Request() req: { user: { id: string } },
  ) {
    return this.experienceService.getVerifiedExperience(
      req.user.id,
    );
  }

  @Get(':experienceId')
  getExperience(
    @Request() req: { user: { id: string } },
    @Param('experienceId', ParseUUIDPipe)
    experienceId: string,
  ) {
    return this.experienceService.getExperience(
      req.user.id,
      experienceId,
    );
  }

  @Put(':experienceId')
  updateExperience(
    @Request() req: { user: { id: string } },
    @Param('experienceId', ParseUUIDPipe)
    experienceId: string,
    @Body() dto: UpdateExperienceDto,
  ) {
    return this.experienceService.updateExperience(
      req.user.id,
      experienceId,
      dto,
    );
  }

  @Delete(':experienceId')
  deleteExperience(
    @Request() req: { user: { id: string } },
    @Param('experienceId', ParseUUIDPipe)
    experienceId: string,
  ) {
    return this.experienceService.deleteExperience(
      req.user.id,
      experienceId,
    );
  }
}
