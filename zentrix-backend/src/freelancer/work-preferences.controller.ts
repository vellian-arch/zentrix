
import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Request,
  UseGuards,
} from '@nestjs/common';

import { WorkPreferencesService } from './work-preferences.service.js';

import { CreateWorkPreferencesDto } from './work-preferences/dto/create-work-preferences.dto.js';
import { UpdateWorkPreferencesDto } from './work-preferences/dto/update-work-preferences.dto.js';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';

@Controller('freelancer/work-preferences')
@UseGuards(JwtAuthGuard)
export class WorkPreferencesController {
  constructor(
    private readonly workPreferencesService: WorkPreferencesService,
  ) {}

  @Post()
  createOrUpdatePreferences(
    @Request() req: { user: { id: string } },
    @Body() dto: CreateWorkPreferencesDto,
  ) {
    return this.workPreferencesService.createOrUpdatePreferences(
      req.user.id,
      dto,
    );
  }

  @Get()
  getMyPreferences(
    @Request() req: { user: { id: string } },
  ) {
    return this.workPreferencesService.getMyPreferences(
      req.user.id,
    );
  }

  @Put()
  updatePreferences(
    @Request() req: { user: { id: string } },
    @Body() dto: UpdateWorkPreferencesDto,
  ) {
    return this.workPreferencesService.updatePreferences(
      req.user.id,
      dto,
    );
  }

  @Delete()
  deletePreferences(
    @Request() req: { user: { id: string } },
  ) {
    return this.workPreferencesService.deletePreferences(
      req.user.id,
    );
  }
}
