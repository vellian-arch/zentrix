
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class OrganizationAdminService {
  constructor(private readonly prisma: PrismaService) {}

  async listOrganizations(
    page = 1,
    limit = 20,
    search?: string,
  ) {
    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      throw new BadRequestException(
        'Page must be at least 1 and limit must be between 1 and 100.',
      );
    }

    const skip = (page - 1) * limit;

    const where = search?.trim()
      ? {
          OR: [
            {
              name: {
                contains: search.trim(),
                mode: 'insensitive' as const,
              },
            },
            {
              slug: {
                contains: search.trim(),
                mode: 'insensitive' as const,
              },
            },
            {
              legalName: {
                contains: search.trim(),
                mode: 'insensitive' as const,
              },
            },
            {
              contactEmail: {
                contains: search.trim(),
                mode: 'insensitive' as const,
              },
            },
          ],
        }
      : {};

    const [organizations, total] = await Promise.all([
      this.prisma.organization.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          createdAt: 'desc',
        },
        select: {
          id: true,
          name: true,
          slug: true,
          legalName: true,
          type: true,
          industry: true,
          countryCode: true,
          city: true,
          contactEmail: true,
          verificationStatus: true,
          isPublic: true,
          isHiring: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: {
              members: true,
              reviews: true,
              portfolioItems: true,
              invitations: true,
            },
          },
        },
      }),
      this.prisma.organization.count({ where }),
    ]);

    return {
      data: organizations,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getOrganizationDetails(organizationId: string) {
    const organization = await this.prisma.organization.findUnique({
      where: {
        id: organizationId,
      },
      include: {
        members: {
          orderBy: {
            joinedAt: 'desc',
          },
          select: {
            id: true,
            userId: true,
            role: true,
            status: true,
            joinedAt: true,
          },
        },
        verifications: {
          orderBy: {
            submittedAt: 'desc',
          },
          take: 10,
          select: {
            id: true,
            submittedById: true,
            registrationNumber: true,
            registrationCountry: true,
            status: true,
            reviewerId: true,
            reviewNotes: true,
            reviewedAt: true,
            submittedAt: true,
          },
        },
        reviews: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 10,
          select: {
            id: true,
            rating: true,
            title: true,
            status: true,
            createdAt: true,
          },
        },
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

    return organization;
  }

  async updatePublicVisibility(
    organizationId: string,
    isPublic: boolean,
  ) {
    const organization = await this.prisma.organization.findUnique({
      where: {
        id: organizationId,
      },
      select: {
        id: true,
      },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found.');
    }

    return this.prisma.organization.update({
      where: {
        id: organizationId,
      },
      data: {
        isPublic,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        isPublic: true,
        updatedAt: true,
      },
    });
  }

  async updateHiringStatus(
    organizationId: string,
    isHiring: boolean,
  ) {
    const organization = await this.prisma.organization.findUnique({
      where: {
        id: organizationId,
      },
      select: {
        id: true,
      },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found.');
    }

    return this.prisma.organization.update({
      where: {
        id: organizationId,
      },
      data: {
        isHiring,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        isHiring: true,
        updatedAt: true,
      },
    });
  }
}
