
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
} from '@nestjs/common';

import { SkillsService } from './skills.service.js';

import { CreateSkillDto } from './dto/create-skill.dto.js';
import { UpdateSkillDto } from './dto/update-skill.dto.js';

import { JwtAuthGuard } from '../../identity/guards/jwt-auth.guard.js';

@Controller('freelancer/skills')
@UseGuards(JwtAuthGuard)
export class SkillsController {
  constructor(
    private readonly skillsService: SkillsService,
  ) {}

  @Post()
  createSkill(
    @Request() req: { user: { id: string } },
    @Body() dto: CreateSkillDto,
  ) {
    return this.skillsService.createSkill(
      req.user.id,
      dto,
    );
  }

  @Get()
  getMySkills(
    @Request() req: { user: { id: string } },
  ) {
    return this.skillsService.getMySkills(
      req.user.id,
    );
  }

  @Get(':skillId')
  getSkill(
    @Request() req: { user: { id: string } },
    @Param('skillId') skillId: string,
  ) {
    return this.skillsService.getSkill(
      req.user.id,
      skillId,
    );
  }

  @Put(':skillId')
  updateSkill(
    @Request() req: { user: { id: string } },
    @Param('skillId') skillId: string,
    @Body() dto: UpdateSkillDto,
  ) {
    return this.skillsService.updateSkill(
      req.user.id,
      skillId,
      dto,
    );
  }

  @Delete(':skillId')
  deleteSkill(
    @Request() req: { user: { id: string } },
    @Param('skillId') skillId: string,
  ) {
    return this.skillsService.deleteSkill(
      req.user.id,
      skillId,
    );
  }
}
