import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  AccountStatus,
  OrganizationMemberStatus,
  OrganizationReviewStatus,
  Prisma,
  UserRole,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';

import { CreateOrganizationReviewDto } from './dto/create-organization-review.dto.js';
import { UpdateOrganizationReviewDto } from './dto/update-organization-review.dto.js';
import { ModerateOrganizationReviewDto } from './dto/moderate-organization-review.dto.js';

@Injectable()
export class OrganizationReviewService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureEligibleReviewer(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        status: true,
        emailVerified: true,
      },
    });

    if (
      !user ||
      user.status !== AccountStatus.ACTIVE ||
      !user.emailVerified
    ) {
      throw new ForbiddenException(
        'An active, email-verified account is required to submit reviews.',
      );
    }

    return user;
  }

  private async ensureAdmin(adminId: string) {
    const admin = await this.prisma.user.findUnique({
      where: { id: adminId },
      select: {
        id: true,
        role: true,
        status: true,
        emailVerified: true,
      },
    });

    if (
      !admin ||
      admin.role !== UserRole.ADMIN ||
      admin.status !== AccountStatus.ACTIVE ||
      !admin.emailVerified
    ) {
      throw new ForbiddenException(
        'Active, email-verified administrator access is required.',
      );
    }

    return admin;
  }

  private validateRating(rating: number) {
    if (
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5
    ) {
      throw new BadRequestException(
        'Rating must be a whole number between 1 and 5.',
      );
    }
  }

  private validatePagination(page: number, limit: number) {
    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1
    ) {
      throw new BadRequestException(
        'Page and limit must be positive whole numbers.',
      );
    }

    return {
      safePage: page,
      safeLimit: Math.min(50, limit),
    };
  }

  private validateReviewStatus(status?: OrganizationReviewStatus) {
    if (status === undefined) {
      return;
    }

    const validStatuses = Object.values(OrganizationReviewStatus);

    if (!validStatuses.includes(status)) {
      throw new BadRequestException(
        'Invalid organization review status.',
      );
    }
  }

  private async ensureOrganizationCanBeReviewed(
    userId: string,
    organizationId: string,
  ) {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        id: true,
        name: true,
        slug: true,
        isPublic: true,
      },
    });

    if (!organization || !organization.isPublic) {
      throw new NotFoundException(
        'Public organization not found.',
      );
    }

    const membership =
      await this.prisma.organizationMember.findFirst({
        where: {
          organizationId,
          userId,
          status: OrganizationMemberStatus.ACTIVE,
        },
        select: { id: true },
      });

    if (membership) {
      throw new ForbiddenException(
        'Organization owners and active team members cannot review their own organization.',
      );
    }

    return organization;
  }

  async create(
    userId: string,
    organizationId: string,
    dto: CreateOrganizationReviewDto,
  ) {
    await this.ensureEligibleReviewer(userId);

    await this.ensureOrganizationCanBeReviewed(
      userId,
      organizationId,
    );

    this.validateRating(dto.rating);

    const comment = dto.comment?.trim();

    if (!comment) {
      throw new BadRequestException(
        'Review comment cannot be empty.',
      );
    }

    try {
      return await this.prisma.organizationReview.create({
        data: {
          organizationId,
          reviewerId: userId,
          rating: dto.rating,
          title: dto.title?.trim() || null,
          comment,
          status: OrganizationReviewStatus.PENDING,
        },
        select: {
          id: true,
          organizationId: true,
          reviewerId: true,
          rating: true,
          title: true,
          comment: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'You have already submitted a review for this organization. Update your existing review instead.',
        );
      }

      throw error;
    }
  }

  async update(
    userId: string,
    reviewId: string,
    dto: UpdateOrganizationReviewDto,
  ) {
    await this.ensureEligibleReviewer(userId);

    if (
      dto.rating === undefined &&
      dto.title === undefined &&
      dto.comment === undefined
    ) {
      throw new BadRequestException(
        'Provide at least one field to update.',
      );
    }

    if (dto.rating !== undefined) {
      this.validateRating(dto.rating);
    }

    if (
      dto.comment !== undefined &&
      !dto.comment.trim()
    ) {
      throw new BadRequestException(
        'Review comment cannot be empty.',
      );
    }

    const existing = await this.prisma.organizationReview.findFirst({
      where: {
        id: reviewId,
        reviewerId: userId,
      },
    });

    if (!existing) {
      throw new NotFoundException(
        'Your organization review was not found.',
      );
    }

    return this.prisma.organizationReview.update({
      where: { id: reviewId },
      data: {
        ...(dto.rating !== undefined && {
          rating: dto.rating,
        }),
        ...(dto.title !== undefined && {
          title: dto.title.trim() || null,
        }),
        ...(dto.comment !== undefined && {
          comment: dto.comment.trim(),
        }),
        status: OrganizationReviewStatus.PENDING,
        publishedAt: null,
        moderationNotes: null,
        moderatedById: null,
        moderatedAt: null,
      },
      select: {
        id: true,
        organizationId: true,
        reviewerId: true,
        rating: true,
        title: true,
        comment: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async findMine(
    userId: string,
    organizationId: string,
  ) {
    await this.ensureEligibleReviewer(userId);

    return this.prisma.organizationReview.findFirst({
      where: {
        organizationId,
        reviewerId: userId,
      },
      select: {
        id: true,
        organizationId: true,
        reviewerId: true,
        rating: true,
        title: true,
        comment: true,
        status: true,
        moderationNotes: true,
        moderatedAt: true,
        publishedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async findPublicReviews(
    slug: string,
    page = 1,
    limit = 20,
  ) {
    const organization = await this.prisma.organization.findFirst({
      where: {
        slug,
        isPublic: true,
      },
      select: {
        id: true,
        name: true,
        slug: true,
      },
    });

    if (!organization) {
      throw new NotFoundException(
        'Public organization not found.',
      );
    }

    const { safePage, safeLimit } =
      this.validatePagination(page, limit);

    const where: Prisma.OrganizationReviewWhereInput = {
      organizationId: organization.id,
      status: OrganizationReviewStatus.PUBLISHED,
    };

    const [items, total, aggregate] =
      await this.prisma.$transaction([
        this.prisma.organizationReview.findMany({
          where,
          skip: (safePage - 1) * safeLimit,
          take: safeLimit,
          orderBy: {
            publishedAt: 'desc',
          },
          select: {
            id: true,
            rating: true,
            title: true,
            comment: true,
            publishedAt: true,
          },
        }),
        this.prisma.organizationReview.count({
          where,
        }),
        this.prisma.organizationReview.aggregate({
          where,
          _avg: {
            rating: true,
          },
          _count: {
            _all: true,
          },
        }),
      ]);

    return {
      organization,
      rating: {
        average: aggregate._avg.rating
          ? Number(aggregate._avg.rating.toFixed(2))
          : null,
        reviewCount: aggregate._count._all,
      },
      items,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }

  async findAllForAdmin(
    adminId: string,
    page = 1,
    limit = 20,
    status?: OrganizationReviewStatus,
  ) {
    await this.ensureAdmin(adminId);

    this.validateReviewStatus(status);

    const { safePage, safeLimit } =
      this.validatePagination(page, limit);

    const where: Prisma.OrganizationReviewWhereInput =
      status ? { status } : {};

    const [items, total] = await this.prisma.$transaction([
      this.prisma.organizationReview.findMany({
        where,
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
        orderBy: {
          createdAt: 'asc',
        },
        include: {
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          reviewer: {
            select: {
              id: true,
              email: true,
            },
          },
          moderatedBy: {
            select: {
              id: true,
              email: true,
            },
          },
        },
      }),
      this.prisma.organizationReview.count({
        where,
      }),
    ]);

    return {
      items,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }

  async moderate(
    adminId: string,
    reviewId: string,
    dto: ModerateOrganizationReviewDto,
  ) {
    await this.ensureAdmin(adminId);

    const allowedStatuses: OrganizationReviewStatus[] = [
      OrganizationReviewStatus.PUBLISHED,
      OrganizationReviewStatus.REJECTED,
      OrganizationReviewStatus.HIDDEN,
    ];

    if (!allowedStatuses.includes(dto.status)) {
      throw new BadRequestException(
        'A review can only be published, rejected, or hidden through moderation.',
      );
    }

    const notes = dto.moderationNotes?.trim() || null;

    if (
      (
        dto.status === OrganizationReviewStatus.REJECTED ||
        dto.status === OrganizationReviewStatus.HIDDEN
      ) &&
      !notes
    ) {
      throw new BadRequestException(
        'Moderation notes are required when rejecting or hiding a review.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.organizationReview.findUnique({
        where: { id: reviewId },
      });

      if (!existing) {
        throw new NotFoundException(
          'Organization review not found.',
        );
      }

      if (
        existing.status !== OrganizationReviewStatus.PENDING
      ) {
        throw new BadRequestException(
          'Only pending reviews can be moderated.',
        );
      }

      const claimed = await tx.organizationReview.updateMany({
        where: {
          id: reviewId,
          status: OrganizationReviewStatus.PENDING,
        },
        data: {
          status: dto.status,
          moderationNotes: notes,
          moderatedById: adminId,
          moderatedAt: new Date(),
          publishedAt:
            dto.status === OrganizationReviewStatus.PUBLISHED
              ? new Date()
              : null,
        },
      });

      if (claimed.count !== 1) {
        throw new ConflictException(
          'This review has already been moderated.',
        );
      }

      return tx.organizationReview.findUnique({
        where: { id: reviewId },
        include: {
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          reviewer: {
            select: {
              id: true,
              email: true,
            },
          },
          moderatedBy: {
            select: {
              id: true,
              email: true,
            },
          },
        },
      });
    });
  }
}