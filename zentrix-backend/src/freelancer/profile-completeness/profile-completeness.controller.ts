import {
  Controller,
  Get,
  Request,
  UseGuards,
} from '@nestjs/common';

import { ProfileCompletenessService } from './profile-completeness.service.js';
import { JwtAuthGuard } from '../../identity/guards/jwt-auth.guard.js';

@Controller('freelancer/profile/completeness')
@UseGuards(JwtAuthGuard)
export class ProfileCompletenessController {
  constructor(
    private readonly profileCompletenessService: ProfileCompletenessService,
  ) {}

  @Get()
  getCompleteness(
    @Request() req: { user: { id: string } },
  ) {
    return this.profileCompletenessService.getCompleteness(
      req.user.id,
    );
  }
}