
import {
  Controller,
  Get,
  Post,
  Query,
  Request,
  UseGuards,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';

import { DesService } from './des.service.js';
import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';

@Controller('des')
@UseGuards(JwtAuthGuard)
export class DesController {
  constructor(
    private readonly desService: DesService,
  ) {}

  @Post('calculate')
  calculateScore(@Request() req: any) {
    return this.desService.calculateScore(
      req.user.id,
    );
  }

  @Get('latest')
  getLatestScore(@Request() req: any) {
    return this.desService.getLatestScore(
      req.user.id,
    );
  }

  @Get('history')
  getScoreHistory(
    @Request() req: any,

    @Query(
      'page',
      new DefaultValuePipe(1),
      ParseIntPipe,
    )
    page: number,

    @Query(
      'limit',
      new DefaultValuePipe(20),
      ParseIntPipe,
    )
    limit: number,
  ) {
    return this.desService.getScoreHistory(
      req.user.id,
      page,
      limit,
    );
  }
}
