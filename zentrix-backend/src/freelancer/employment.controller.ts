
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

import { EmploymentService } from './employment.service.js';

import { CreateEmploymentDto } from './employment/dto/create-employment.dto.js';
import { UpdateEmploymentDto } from './employment/dto/update-employment.dto.js';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';

@Controller('freelancer/employment')
@UseGuards(JwtAuthGuard)
export class EmploymentController {
  constructor(
    private readonly employmentService: EmploymentService,
  ) {}

  @Post()
  createEmployment(
    @Request() req: { user: { id: string } },
    @Body() dto: CreateEmploymentDto,
  ) {
    return this.employmentService.createEmployment(
      req.user.id,
      dto,
    );
  }

  @Get()
  getMyEmployment(
    @Request() req: { user: { id: string } },
  ) {
    return this.employmentService.getMyEmployment(
      req.user.id,
    );
  }

  @Get(':employmentId')
  getEmployment(
    @Request() req: { user: { id: string } },
    @Param('employmentId', ParseUUIDPipe)
    employmentId: string,
  ) {
    return this.employmentService.getEmployment(
      req.user.id,
      employmentId,
    );
  }

  @Put(':employmentId')
  updateEmployment(
    @Request() req: { user: { id: string } },
    @Param('employmentId', ParseUUIDPipe)
    employmentId: string,
    @Body() dto: UpdateEmploymentDto,
  ) {
    return this.employmentService.updateEmployment(
      req.user.id,
      employmentId,
      dto,
    );
  }

  @Delete(':employmentId')
  deleteEmployment(
    @Request() req: { user: { id: string } },
    @Param('employmentId', ParseUUIDPipe)
    employmentId: string,
  ) {
    return this.employmentService.deleteEmployment(
      req.user.id,
      employmentId,
    );
  }
}
