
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

import { EducationService } from './education.service.js';

import { CreateEducationDto } from './education/dto/create-education.dto.js';
import { UpdateEducationDto } from './education/dto/update-education.dto.js';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';

@Controller('freelancer/education')
@UseGuards(JwtAuthGuard)
export class EducationController {
  constructor(
    private readonly educationService: EducationService,
  ) {}

  @Post()
  createEducation(
    @Request() req: { user: { id: string } },
    @Body() dto: CreateEducationDto,
  ) {
    return this.educationService.createEducation(
      req.user.id,
      dto,
    );
  }

  @Get()
  getMyEducation(
    @Request() req: { user: { id: string } },
  ) {
    return this.educationService.getMyEducation(
      req.user.id,
    );
  }

  @Get(':educationId')
  getEducation(
    @Request() req: { user: { id: string } },
    @Param('educationId', ParseUUIDPipe)
    educationId: string,
  ) {
    return this.educationService.getEducation(
      req.user.id,
      educationId,
    );
  }

  @Put(':educationId')
  updateEducation(
    @Request() req: { user: { id: string } },
    @Param('educationId', ParseUUIDPipe)
    educationId: string,
    @Body() dto: UpdateEducationDto,
  ) {
    return this.educationService.updateEducation(
      req.user.id,
      educationId,
      dto,
    );
  }

  @Delete(':educationId')
  deleteEducation(
    @Request() req: { user: { id: string } },
    @Param('educationId', ParseUUIDPipe)
    educationId: string,
  ) {
    return this.educationService.deleteEducation(
      req.user.id,
      educationId,
    );
  }
}
