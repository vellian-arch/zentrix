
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

import { FreelancerService } from './freelancer.service.js';

import { CreateFreelancerProfileDto } from './dto/create-freelancer-profile.dto.js';
import { UpdateFreelancerProfileDto } from './dto/update-freelancer-profile.dto.js';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';

@Controller('freelancer')
@UseGuards(JwtAuthGuard)
export class FreelancerController {
  constructor(
    private readonly freelancerService: FreelancerService,
  ) {}

  @Post('profile')
  createProfile(
    @Request() req: { user: { id: string } },
    @Body() dto: CreateFreelancerProfileDto,
  ) {
    return this.freelancerService.createProfile(
      req.user.id,
      dto,
    );
  }

  @Get('profile')
  getMyProfile(
    @Request() req: { user: { id: string } },
  ) {
    return this.freelancerService.getMyProfile(
      req.user.id,
    );
  }

  @Put('profile')
  updateProfile(
    @Request() req: { user: { id: string } },
    @Body() dto: UpdateFreelancerProfileDto,
  ) {
    return this.freelancerService.updateProfile(
      req.user.id,
      dto,
    );
  }

  @Put('profile/deactivate')
  deactivateProfile(
    @Request() req: { user: { id: string } },
  ) {
    return this.freelancerService.deactivateProfile(
      req.user.id,
    );
  }

  @Put('profile/reactivate')
  reactivateProfile(
    @Request() req: { user: { id: string } },
  ) {
    return this.freelancerService.reactivateProfile(
      req.user.id,
    );
  }

  @Put('profile/availability')
  updateAvailability(
    @Request() req: { user: { id: string } },
    @Body() body: { availability: boolean },
  ) {
    return this.freelancerService.updateAvailability(
      req.user.id,
      body.availability,
    );
  }

  @Delete('profile')
  deleteProfile(
    @Request() req: { user: { id: string } },
  ) {
    return this.freelancerService.deleteProfile(
      req.user.id,
    );
  }
}
