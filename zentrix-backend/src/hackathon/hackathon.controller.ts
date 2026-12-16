
import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';

import { CreateHackathonDto } from './dto/create-hackathon.dto.js';
import { HackathonService } from './hackathon.service.js';

@Controller('organizations/:organizationId/hackathons')
@UseGuards(JwtAuthGuard)
export class HackathonController {
  constructor(
    private readonly hackathonService: HackathonService,
  ) {}

  @Post()
  create(
    @Request() req: any,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: CreateHackathonDto,
  ) {
    return this.hackathonService.create(
      req.user.userId,
      organizationId,
      dto,
    );
  }
}
