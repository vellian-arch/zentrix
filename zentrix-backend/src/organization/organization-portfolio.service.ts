
import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { randomUUID } from 'node:crypto';

import { PrismaService } from '../prisma/prisma.service.js';
import { OrganizationActivityService } from './organization-activity.service.js';

import {
  OrganizationActivityAction,
  OrganizationMemberRole,
  OrganizationMemberStatus,
  OrganizationPortfolioStatus,
  StoredFilePurpose,
  StoredFileStatus,
} from '../generated/prisma/client.js';

import { CreateOrganizationPortfolioItemDto } from './dto/create-organization-portfolio-item.dto.js';
import { UpdateOrganizationPortfolioItemDto } from './dto/update-organization-portfolio-item.dto.js';
import { AttachOrganizationPortfolioMediaDto } from './dto/attach-organization-portfolio-media.dto.js';

@Injectable()
export class OrganizationPortfolioService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityService: OrganizationActivityService,
  ) {}

  private async requireMembership(
    userId: string,
    organizationId: string,
  ) {
    const membership =
      await this.prisma.organizationMember.findFirst({
        where: {
          userId,
          organizationId,
          status: OrganizationMemberStatus.ACTIVE,
        },
      });

    if (!membership) {
      throw new NotFoundException(
        'Organization not found or you do not have access to it.',
      );
    }

    return membership;
  }

  private async requireManager(
    userId: string,
    organizationId: string,
  ) {
    const membership = await this.requireMembership(
      userId,
      organizationId,
    );

    const allowedRoles: OrganizationMemberRole[] = [
      OrganizationMemberRole.OWNER,
      OrganizationMemberRole.ADMIN,
      OrganizationMemberRole.MANAGER,
    ];

    if (!allowedRoles.includes(membership.role)) {
      throw new ForbiddenException(
        'You do not have permission to manage the organization portfolio.',
      );
    }

    return membership;
  }

  private slugify(value: string): string {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 180);
  }

  private async createUniqueSlug(
    organizationId: string,
    title: string,
    excludeItemId?: string,
  ): Promise<string> {
    const baseSlug = this.slugify(title) || 'project';

    const existing =
      await this.prisma.organizationPortfolioItem.findFirst({
        where: {
          organizationId,
          slug: baseSlug,
          ...(excludeItemId
            ? { id: { not: excludeItemId } }
            : {}),
        },
        select: { id: true },
      });

    if (!existing) {
      return baseSlug;
    }

    return `${baseSlug}-${randomUUID().slice(0, 8)}`;
  }

  private validateProjectDates(
    startedAt?: string | null,
    completedAt?: string | null,
  ) {
    if (startedAt && completedAt) {
      if (new Date(completedAt) < new Date(startedAt)) {
        throw new BadRequestException(
          'Project completion date cannot be earlier than its start date.',
        );
      }
    }
  }

  private async requirePortfolioItem(
    organizationId: string,
    itemId: string,
  ) {
    const item =
      await this.prisma.organizationPortfolioItem.findFirst({
        where: {
          id: itemId,
          organizationId,
        },
        include: {
          media: {
            orderBy: { sortOrder: 'asc' },
            include: {
              file: {
                select: {
                  id: true,
                  originalName: true,
                  mimeType: true,
                  sizeBytes: true,
                  status: true,
                },
              },
            },
          },
        },
      });

    if (!item) {
      throw new NotFoundException(
        'Portfolio item not found.',
      );
    }

    return item;
  }

  private async logActivity(
    organizationId: string,
    actorId: string,
    description: string,
    entityId?: string,
  ) {
    await this.activityService.log({
      organizationId,
      actorId,
      action: OrganizationActivityAction.ORGANIZATION_UPDATED,
      description,
      entityType: 'ORGANIZATION_PORTFOLIO_ITEM',
      entityId: entityId ?? null,
    });
  }

  async findOrganizationPortfolio(
    userId: string,
    organizationId: string,
  ) {
    await this.requireMembership(userId, organizationId);

    return this.prisma.organizationPortfolioItem.findMany({
      where: { organizationId },
      include: {
        media: {
          orderBy: { sortOrder: 'asc' },
          include: {
            file: {
              select: {
                id: true,
                originalName: true,
                mimeType: true,
                sizeBytes: true,
                status: true,
              },
            },
          },
        },
      },
      orderBy: [
        { isFeatured: 'desc' },
        { sortOrder: 'asc' },
        { createdAt: 'desc' },
      ],
    });
  }

  async findOrganizationPortfolioItem(
    userId: string,
    organizationId: string,
    itemId: string,
  ) {
    await this.requireMembership(userId, organizationId);

    return this.requirePortfolioItem(
      organizationId,
      itemId,
    );
  }

  async createPortfolioItem(
    userId: string,
    organizationId: string,
    dto: CreateOrganizationPortfolioItemDto,
  ) {
    await this.requireManager(userId, organizationId);

    this.validateProjectDates(
      dto.startedAt,
      dto.completedAt,
    );

    const slug = await this.createUniqueSlug(
      organizationId,
      dto.title,
    );

    const item =
      await this.prisma.organizationPortfolioItem.create({
        data: {
          organizationId,
          title: dto.title.trim(),
          slug,
          summary: dto.summary?.trim(),
          description: dto.description,
          clientName: dto.clientName?.trim(),
          industry: dto.industry?.trim(),
          organizationRole: dto.organizationRole?.trim(),
          technologies: dto.technologies ?? [],
          outcomes: dto.outcomes ?? [],
          projectUrl: dto.projectUrl,
          githubUrl: dto.githubUrl,
          startedAt: dto.startedAt
            ? new Date(dto.startedAt)
            : null,
          completedAt: dto.completedAt
            ? new Date(dto.completedAt)
            : null,
        },
      });

    await this.logActivity(
      organizationId,
      userId,
      `Created portfolio item: ${item.title}`,
      item.id,
    );

    return item;
  }

  async updatePortfolioItem(
    userId: string,
    organizationId: string,
    itemId: string,
    dto: UpdateOrganizationPortfolioItemDto,
  ) {
    await this.requireManager(userId, organizationId);

    const existing = await this.requirePortfolioItem(
      organizationId,
      itemId,
    );

    const startedAt =
      dto.startedAt !== undefined
        ? dto.startedAt
        : existing.startedAt?.toISOString();

    const completedAt =
      dto.completedAt !== undefined
        ? dto.completedAt
        : existing.completedAt?.toISOString();

    this.validateProjectDates(
      startedAt,
      completedAt,
    );

    let slug = existing.slug;

    if (
      dto.title !== undefined &&
      dto.title.trim() !== existing.title
    ) {
      slug = await this.createUniqueSlug(
        organizationId,
        dto.title,
        itemId,
      );
    }

    const publishing =
      dto.status === OrganizationPortfolioStatus.PUBLISHED;

    const item =
      await this.prisma.organizationPortfolioItem.update({
        where: { id: itemId },
        data: {
          ...(dto.title !== undefined
            ? { title: dto.title.trim(), slug }
            : {}),
          ...(dto.summary !== undefined
            ? { summary: dto.summary?.trim() || null }
            : {}),
          ...(dto.description !== undefined
            ? { description: dto.description }
            : {}),
          ...(dto.clientName !== undefined
            ? { clientName: dto.clientName?.trim() || null }
            : {}),
          ...(dto.industry !== undefined
            ? { industry: dto.industry?.trim() || null }
            : {}),
          ...(dto.organizationRole !== undefined
            ? {
                organizationRole:
                  dto.organizationRole?.trim() || null,
              }
            : {}),
          ...(dto.technologies !== undefined
            ? { technologies: dto.technologies }
            : {}),
          ...(dto.outcomes !== undefined
            ? { outcomes: dto.outcomes }
            : {}),
          ...(dto.projectUrl !== undefined
            ? { projectUrl: dto.projectUrl || null }
            : {}),
          ...(dto.githubUrl !== undefined
            ? { githubUrl: dto.githubUrl || null }
            : {}),
          ...(dto.startedAt !== undefined
            ? {
                startedAt: dto.startedAt
                  ? new Date(dto.startedAt)
                  : null,
              }
            : {}),
          ...(dto.completedAt !== undefined
            ? {
                completedAt: dto.completedAt
                  ? new Date(dto.completedAt)
                  : null,
              }
            : {}),
          ...(dto.status !== undefined
            ? {
                status: dto.status,
                publishedAt: publishing
                  ? existing.publishedAt ?? new Date()
                  : null,
              }
            : {}),
          ...(dto.isFeatured !== undefined
            ? { isFeatured: dto.isFeatured }
            : {}),
          ...(dto.sortOrder !== undefined
            ? { sortOrder: dto.sortOrder }
            : {}),
        },
      });

    await this.logActivity(
      organizationId,
      userId,
      `Updated portfolio item: ${item.title}`,
      item.id,
    );

    return item;
  }

  async deletePortfolioItem(
    userId: string,
    organizationId: string,
    itemId: string,
  ) {
    await this.requireManager(userId, organizationId);

    const item = await this.requirePortfolioItem(
      organizationId,
      itemId,
    );

    await this.prisma.organizationPortfolioItem.delete({
      where: { id: itemId },
    });

    await this.logActivity(
      organizationId,
      userId,
      `Deleted portfolio item: ${item.title}`,
      itemId,
    );

    return {
      message: 'Portfolio item deleted successfully.',
    };
  }

  async attachPortfolioMedia(
    userId: string,
    organizationId: string,
    itemId: string,
    dto: AttachOrganizationPortfolioMediaDto,
  ) {
    await this.requireManager(userId, organizationId);

    await this.requirePortfolioItem(
      organizationId,
      itemId,
    );

    const file = await this.prisma.storedFile.findFirst({
      where: {
        id: dto.fileId,
        ownerId: userId,
        purpose: StoredFilePurpose.ORGANIZATION_PORTFOLIO_MEDIA,
        status: StoredFileStatus.AVAILABLE,
      },
    });

    if (!file) {
      throw new NotFoundException(
        'Available portfolio media file not found.',
      );
    }

    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(
        file.mimeType,
      )
    ) {
      throw new BadRequestException(
        'Only JPEG, PNG, and WEBP images can be attached to a portfolio item.',
      );
    }

    const existing =
      await this.prisma.organizationPortfolioMedia.findUnique({
        where: { fileId: dto.fileId },
      });

    if (existing) {
      throw new BadRequestException(
        'This file is already attached to a portfolio item.',
      );
    }

    const media =
      await this.prisma.organizationPortfolioMedia.create({
        data: {
          portfolioItemId: itemId,
          fileId: dto.fileId,
          sortOrder: dto.sortOrder ?? 0,
        },
        include: {
          file: {
            select: {
              id: true,
              originalName: true,
              mimeType: true,
              sizeBytes: true,
            },
          },
        },
      });

    await this.logActivity(
      organizationId,
      userId,
      'Attached media to an organization portfolio item.',
      itemId,
    );

    return media;
  }

  async removePortfolioMedia(
    userId: string,
    organizationId: string,
    itemId: string,
    mediaId: string,
  ) {
    await this.requireManager(userId, organizationId);

    await this.requirePortfolioItem(
      organizationId,
      itemId,
    );

    const media =
      await this.prisma.organizationPortfolioMedia.findFirst({
        where: {
          id: mediaId,
          portfolioItemId: itemId,
        },
      });

    if (!media) {
      throw new NotFoundException(
        'Portfolio media attachment not found.',
      );
    }

    await this.prisma.organizationPortfolioMedia.delete({
      where: { id: mediaId },
    });

    await this.logActivity(
      organizationId,
      userId,
      'Removed media from an organization portfolio item.',
      itemId,
    );

    return {
      message: 'Portfolio media detached successfully.',
    };
  }

  async findPublicPortfolio(organizationSlug: string) {
    const organization =
      await this.prisma.organization.findFirst({
        where: {
          slug: organizationSlug,
          isPublic: true,
        },
        select: { id: true },
      });

    if (!organization) {
      throw new NotFoundException(
        'Organization not found.',
      );
    }

    return this.prisma.organizationPortfolioItem.findMany({
      where: {
        organizationId: organization.id,
        status: OrganizationPortfolioStatus.PUBLISHED,
      },
      include: {
        media: {
          orderBy: { sortOrder: 'asc' },
          include: {
            file: {
              select: {
                id: true,
                originalName: true,
                mimeType: true,
                sizeBytes: true,
              },
            },
          },
        },
      },
      orderBy: [
        { isFeatured: 'desc' },
        { sortOrder: 'asc' },
        { publishedAt: 'desc' },
      ],
    });
  }

  async findPublicPortfolioItem(
    organizationSlug: string,
    itemSlug: string,
  ) {
    const organization =
      await this.prisma.organization.findFirst({
        where: {
          slug: organizationSlug,
          isPublic: true,
        },
        select: { id: true },
      });

    if (!organization) {
      throw new NotFoundException(
        'Organization not found.',
      );
    }

    const item =
      await this.prisma.organizationPortfolioItem.findFirst({
        where: {
          organizationId: organization.id,
          slug: itemSlug,
          status: OrganizationPortfolioStatus.PUBLISHED,
        },
        include: {
          media: {
            orderBy: { sortOrder: 'asc' },
            include: {
              file: {
                select: {
                  id: true,
                  originalName: true,
                  mimeType: true,
                  sizeBytes: true,
                },
              },
            },
          },
        },
      });

    if (!item) {
      throw new NotFoundException(
        'Published portfolio item not found.',
      );
    }

    return item;
  }
}
