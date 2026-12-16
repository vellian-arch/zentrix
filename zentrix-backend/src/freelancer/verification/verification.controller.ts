
import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Query,
  Request,
  UseGuards,
  ParseIntPipe,
  DefaultValuePipe,
  ParseUUIDPipe,
  ParseEnumPipe,
  BadRequestException,
} from '@nestjs/common';

import { VerificationService } from './verification.service.js';

import { CreateVerificationDto } from './dto/create-verification.dto.js';
import { UpdateVerificationDto } from './dto/update-verification.dto.js';
import { ReviewVerificationDto } from './dto/review-verification.dto.js';

import {
  FreelancerVerificationStatus,
} from '../../generated/prisma/client.js';

import { JwtAuthGuard } from '../../identity/guards/jwt-auth.guard.js';

@Controller('freelancer/verification')
@UseGuards(JwtAuthGuard)
export class VerificationController {
  constructor(
    private readonly verificationService: VerificationService,
  ) {}

  // Freelancer: Submit a verification request
  @Post()
  create(
    @Request() req: { user: { id: string } },
    @Body() dto: CreateVerificationDto,
  ) {
    return this.verificationService.create(
      req.user.id,
      dto,
    );
  }

  // Freelancer: View all personal submissions
  @Get('mine')
  findMine(
    @Request() req: { user: { id: string } },
  ) {
    return this.verificationService.findMine(
      req.user.id,
    );
  }

  // Administrator: View all verification submissions
  @Get('admin/all')
  findAllForAdmin(
    @Request() req: { user: { id: string } },

    @Query(
      'status',
      new ParseEnumPipe(FreelancerVerificationStatus, {
        optional: true,
      }),
    )
    status?: FreelancerVerificationStatus,

    @Query('page', new DefaultValuePipe(1), ParseIntPipe)
    page?: number,

    @Query('limit', new DefaultValuePipe(20), ParseIntPipe)
    limit?: number,
  ) {
    if (!Number.isSafeInteger(page) || page! < 1) {
      throw new BadRequestException(
        'Page must be a positive integer.',
      );
    }

    if (
      !Number.isSafeInteger(limit) ||
      limit! < 1 ||
      limit! > 50
    ) {
      throw new BadRequestException(
        'Limit must be between 1 and 50.',
      );
    }

    return this.verificationService.findAllForAdmin(
      req.user.id,
      status,
      page,
      limit,
    );
  }

  // Administrator: Approve or reject a submission
  @Put('admin/:verificationId/review')
  review(
    @Request() req: { user: { id: string } },

    @Param('verificationId', ParseUUIDPipe)
    verificationId: string,

    @Body() dto: ReviewVerificationDto,
  ) {
    return this.verificationService.review(
      req.user.id,
      verificationId,
      dto,
    );
  }

  // Freelancer: View one personal submission
  @Get(':verificationId')
  findOne(
    @Request() req: { user: { id: string } },

    @Param('verificationId', ParseUUIDPipe)
    verificationId: string,
  ) {
    return this.verificationService.findOne(
      req.user.id,
      verificationId,
    );
  }

  // Freelancer: Update a pending submission
  @Put(':verificationId')
  update(
    @Request() req: { user: { id: string } },

    @Param('verificationId', ParseUUIDPipe)
    verificationId: string,

    @Body() dto: UpdateVerificationDto,
  ) {
    return this.verificationService.update(
      req.user.id,
      verificationId,
      dto,
    );
  }

  // Freelancer: Cancel a pending submission
  @Delete(':verificationId')
  cancel(
    @Request() req: { user: { id: string } },

    @Param('verificationId', ParseUUIDPipe)
    verificationId: string,
  ) {
    return this.verificationService.cancel(
      req.user.id,
      verificationId,
    );
  }
}
