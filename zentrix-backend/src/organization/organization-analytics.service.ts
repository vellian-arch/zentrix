
import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import {
  OrganizationMemberStatus,
  OrganizationPortfolioStatus,
  OrganizationVerificationSubmissionStatus,
} from '../generated/prisma/client.js';

@Injectable()
export class OrganizationAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private async requireAccess(userId: string, organizationId: string) {
    const membership = await this.prisma.organizationMember.findFirst({
      where: {
        userId,
        organizationId,
        status: OrganizationMemberStatus.ACTIVE,
      },
      select: {
        id: true,
      },
    });

    if (!membership) {
      throw new NotFoundException(
        'Organization not found or you do not have access to it.',
      );
    }
  }

  async getOverview(userId: string, organizationId: string) {
    await this.requireAccess(userId, organizationId);

    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        id: true,
        name: true,
        slug: true,
        createdAt: true,
        verificationStatus: true,
        _count: {
          select: {
            members: true,
            reviews: true,
            portfolioItems: true,
            invitations: true,
          },
        },
      },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found.');
    }

    const [
      publishedPortfolioItems,
      draftPortfolioItems,
      archivedPortfolioItems,
      pendingInvitations,
      verifiedSubmissions,
      recentReviews,
    ] = await Promise.all([
      this.prisma.organizationPortfolioItem.count({
        where: {
          organizationId,
          status: OrganizationPortfolioStatus.PUBLISHED,
        },
      }),
      this.prisma.organizationPortfolioItem.count({
        where: {
          organizationId,
          status: OrganizationPortfolioStatus.DRAFT,
        },
      }),
      this.prisma.organizationPortfolioItem.count({
        where: {
          organizationId,
          status: OrganizationPortfolioStatus.ARCHIVED,
        },
      }),
      this.prisma.organizationInvitation.count({
        where: {
          organizationId,
          acceptedAt: null,
          revokedAt: null,
        },
      }),
      this.prisma.organizationVerification.count({
        where: {
          organizationId,
          status: OrganizationVerificationSubmissionStatus.APPROVED,
        },
      }),
      this.prisma.organizationReview.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          rating: true,
          title: true,
          createdAt: true,
        },
      }),
    ]);

    const averageRating = await this.prisma.organizationReview.aggregate({
      where: { organizationId },
      _avg: {
        rating: true,
      },
    });

    return {
      organization: {
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
        createdAt: organization.createdAt,
        verificationStatus: organization.verificationStatus,
      },
      totals: {
        members: organization._count.members,
        reviews: organization._count.reviews,
        portfolioItems: organization._count.portfolioItems,
        invitations: organization._count.invitations,
      },
      portfolio: {
        published: publishedPortfolioItems,
        drafts: draftPortfolioItems,
        archived: archivedPortfolioItems,
      },
      invitations: {
        pending: pendingInvitations,
      },
      verification: {
        verifiedSubmissions,
        organizationStatus: organization.verificationStatus,
      },
      reputation: {
        averageRating: averageRating._avg.rating
          ? Number(averageRating._avg.rating.toFixed(2))
          : null,
        totalReviews: organization._count.reviews,
      },
      recentReviews,
    };
  }

  async getPortfolioAnalytics(
    userId: string,
    organizationId: string,
  ) {
    await this.requireAccess(userId, organizationId);

    const [total, published, drafts, archived, featured] =
      await Promise.all([
        this.prisma.organizationPortfolioItem.count({
          where: { organizationId },
        }),
        this.prisma.organizationPortfolioItem.count({
          where: {
            organizationId,
            status: OrganizationPortfolioStatus.PUBLISHED,
          },
        }),
        this.prisma.organizationPortfolioItem.count({
          where: {
            organizationId,
            status: OrganizationPortfolioStatus.DRAFT,
          },
        }),
        this.prisma.organizationPortfolioItem.count({
          where: {
            organizationId,
            status: OrganizationPortfolioStatus.ARCHIVED,
          },
        }),
        this.prisma.organizationPortfolioItem.count({
          where: {
            organizationId,
            isFeatured: true,
          },
        }),
      ]);

    return {
      total,
      published,
      drafts,
      archived,
      featured,
    };
  }

  async getTeamAnalytics(userId: string, organizationId: string) {
    await this.requireAccess(userId, organizationId);

    const memberships = await this.prisma.organizationMember.groupBy({
      by: ['role', 'status'],
      where: { organizationId },
      _count: {
        _all: true,
      },
    });

    return {
      totalMembers: memberships.reduce(
        (total, item) => total + item._count._all,
        0,
      ),
      breakdown: memberships.map((item) => ({
        role: item.role,
        status: item.status,
        count: item._count._all,
      })),
    };
  }

  async getReviewAnalytics(userId: string, organizationId: string) {
    await this.requireAccess(userId, organizationId);

    const [aggregate, distribution] = await Promise.all([
      this.prisma.organizationReview.aggregate({
        where: { organizationId },
        _count: {
          _all: true,
        },
        _avg: {
          rating: true,
        },
      }),
      this.prisma.organizationReview.groupBy({
        by: ['rating'],
        where: { organizationId },
        _count: {
          _all: true,
        },
        orderBy: {
          rating: 'asc',
        },
      }),
    ]);

    return {
      totalReviews: aggregate._count._all,
      averageRating: aggregate._avg.rating
        ? Number(aggregate._avg.rating.toFixed(2))
        : null,
      ratingDistribution: distribution.map((item) => ({
        rating: item.rating,
        count: item._count._all,
      })),
    };
  }
}
