
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Request } from 'express';

import { JwtAuthGuard } from '../../identity/guards/jwt-auth.guard.js';

import {
  OrganizationVerificationSubmissionStatus,
} from '../../generated/prisma/client.js';

import { OrganizationVerificationService } from './organization-verification.service.js';

import { CreateOrganizationVerificationDto } from './dto/create-organization-verification.dto.js';

import { ReviewOrganizationVerificationDto } from './dto/review-organization-verification.dto.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
  };
}

@Controller('organization')
@UseGuards(JwtAuthGuard)
export class OrganizationVerificationController {
  constructor(
    private readonly verificationService: OrganizationVerificationService,
  ) {}

  @Post(':organizationId/verification')
  create(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: CreateOrganizationVerificationDto,
  ) {
    return this.verificationService.create(
      req.user.userId,
      organizationId,
      dto,
    );
  }

  @Get(':organizationId/verification')
  findMine(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
  ) {
    return this.verificationService.findMine(
      req.user.userId,
      organizationId,
    );
  }

  @Get(':organizationId/verification/:verificationId')
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('verificationId', ParseUUIDPipe) verificationId: string,
  ) {
    return this.verificationService.findOne(
      req.user.userId,
      organizationId,
      verificationId,
    );
  }

  @Delete(':organizationId/verification/:verificationId')
  cancel(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('verificationId', ParseUUIDPipe) verificationId: string,
  ) {
    return this.verificationService.cancel(
      req.user.userId,
      organizationId,
      verificationId,
    );
  }

  @Get('verification/admin/all')
  findAllForAdmin(
    @Req() req: AuthenticatedRequest,
    @Query('page', new ParseIntPipe({ optional: true })) page?: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('status') status?: OrganizationVerificationSubmissionStatus,
  ) {
    return this.verificationService.findAllForAdmin(
      req.user.userId,
      page,
      limit,
      status,
    );
  }

  @Post('verification/admin/:verificationId/review')
  review(
    @Req() req: AuthenticatedRequest,
    @Param('verificationId', ParseUUIDPipe) verificationId: string,
    @Body() dto: ReviewOrganizationVerificationDto,
  ) {
    return this.verificationService.review(
      req.user.userId,
      verificationId,
      dto,
    );
  }
}
