
import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Param,
  Query,
  Request,
  UseGuards,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';

import { OrganizationReviewService } from './organization-review.service.js';

import { CreateOrganizationReviewDto } from './dto/create-organization-review.dto.js';
import { UpdateOrganizationReviewDto } from './dto/update-organization-review.dto.js';
import { ModerateOrganizationReviewDto } from './dto/moderate-organization-review.dto.js';

import { OrganizationReviewStatus } from '../generated/prisma/client.js';

@Controller()
export class OrganizationReviewController {
  constructor(
    private readonly reviewService: OrganizationReviewService,
  ) {}

  // Submit a review
  @Post('organizations/:organizationId/reviews')
  @UseGuards(JwtAuthGuard)
  async create(
    @Request() req: { user: { userId: string } },
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateOrganizationReviewDto,
  ) {
    const review = await this.reviewService.create(
      req.user.userId,
      organizationId,
      dto,
    );

    return {
      message: 'Organization review submitted for moderation.',
      review,
    };
  }

  // Update own review
  @Put('organization-reviews/:reviewId')
  @UseGuards(JwtAuthGuard)
  async update(
    @Request() req: { user: { userId: string } },
    @Param('reviewId') reviewId: string,
    @Body() dto: UpdateOrganizationReviewDto,
  ) {
    const review = await this.reviewService.update(
      req.user.userId,
      reviewId,
      dto,
    );

    return {
      message: 'Review updated and returned to moderation.',
      review,
    };
  }

  // View own review for an organization
  @Get('organizations/:organizationId/reviews/mine')
  @UseGuards(JwtAuthGuard)
  async findMine(
    @Request() req: { user: { userId: string } },
    @Param('organizationId') organizationId: string,
  ) {
    const review = await this.reviewService.findMine(
      req.user.userId,
      organizationId,
    );

    return {
      message: 'Your organization review retrieved successfully.',
      review,
    };
  }

  // Public reviews and aggregate rating
  @Get('public/organizations/:slug/reviews')
  async findPublicReviews(
    @Param('slug') slug: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.reviewService.findPublicReviews(
      slug,
      page,
      limit,
    );
  }

  // Admin review queue
  @Get('admin/organization-reviews')
  @UseGuards(JwtAuthGuard)
  async findAllForAdmin(
    @Request() req: { user: { userId: string } },
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('status') status?: OrganizationReviewStatus,
  ) {
    return this.reviewService.findAllForAdmin(
      req.user.userId,
      page,
      limit,
      status,
    );
  }

  // Admin moderation
  @Post('admin/organization-reviews/:reviewId/moderate')
  @UseGuards(JwtAuthGuard)
  async moderate(
    @Request() req: { user: { userId: string } },
    @Param('reviewId') reviewId: string,
    @Body() dto: ModerateOrganizationReviewDto,
  ) {
    const review = await this.reviewService.moderate(
      req.user.userId,
      reviewId,
      dto,
    );

    return {
      message: 'Organization review moderated successfully.',
      review,
    };
  }
}
