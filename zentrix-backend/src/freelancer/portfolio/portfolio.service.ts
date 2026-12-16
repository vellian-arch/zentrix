
import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';

import {
  AccountStatus,
  UserRole,
  Prisma,
  StoredFilePurpose,
  StoredFileStatus,
} from '../../generated/prisma/client.js';

import { CreatePortfolioItemDto } from './dto/create-portfolio-item.dto.js';
import { UpdatePortfolioItemDto } from './dto/update-portfolio-item.dto.js';

@Injectable()
export class PortfolioService {
  constructor(private readonly prisma: PrismaService) {}

  private async getFreelancerProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        status: true,
        emailVerified: true,
        freelancerProfile: {
          select: { id: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User account not found.');
    }

    if (
      user.role !== UserRole.FREELANCER ||
      user.status !== AccountStatus.ACTIVE ||
      !user.emailVerified
    ) {
      throw new ForbiddenException(
        'Only active, verified freelancer accounts can manage portfolio items.',
      );
    }

    if (!user.freelancerProfile) {
      throw new NotFoundException(
        'Create your freelancer profile before managing portfolio items.',
      );
    }

    return user.freelancerProfile;
  }

  private validateProjectDates(
    startedAt?: string | Date | null,
    completedAt?: string | Date | null,
  ): void {
    if (!startedAt || !completedAt) return;

    const startDate = new Date(startedAt);
    const completionDate = new Date(completedAt);

    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(completionDate.getTime())
    ) {
      throw new BadRequestException('Invalid project date supplied.');
    }

    if (completionDate < startDate) {
      throw new BadRequestException(
        'Project completion date cannot be earlier than its start date.',
      );
    }
  }

  private normalizeStringArray(
    values?: string[],
  ): string[] | undefined {
    if (values === undefined) return undefined;

    return [
      ...new Set(
        values
          .map((value) => value.trim())
          .filter((value) => value.length > 0),
      ),
    ];
  }

  private async validateMediaFiles(
    tx: Prisma.TransactionClient,
    userId: string,
    portfolioItemId: string | null,
    coverImageFileId?: string | null,
    mediaFileIds?: string[],
  ) {
    if (
      coverImageFileId &&
      mediaFileIds?.includes(coverImageFileId)
    ) {
      throw new BadRequestException(
        'The same file cannot be used as both the portfolio cover and a gallery image.',
      );
    }

    if (
      mediaFileIds &&
      new Set(mediaFileIds).size !== mediaFileIds.length
    ) {
      throw new BadRequestException(
        'Duplicate gallery media files are not allowed.',
      );
    }

    const requestedFiles = [
      ...(coverImageFileId
        ? [{ fileId: coverImageFileId, slot: 'COVER' as const }]
        : []),

      ...(mediaFileIds ?? []).map((fileId) => ({
        fileId,
        slot: 'GALLERY' as const,
      })),
    ];

    // Sort IDs so concurrent requests acquire locks
    // in a consistent order and reduce deadlock risk.
    requestedFiles.sort((a, b) =>
      a.fileId.localeCompare(b.fileId),
    );

    for (const requested of requestedFiles) {
      // Acquire a row-level write lock on the stored file.
      // The update and all subsequent checks are part of
      // the same database transaction.
      const lockedFile = await tx.storedFile.updateMany({
        where: {
          id: requested.fileId,
          ownerId: userId,
          purpose: StoredFilePurpose.PORTFOLIO_MEDIA,
          status: StoredFileStatus.AVAILABLE,
        },
        data: {
          updatedAt: new Date(),
        },
      });

      if (lockedFile.count !== 1) {
        const fileExists = await tx.storedFile.findUnique({
          where: { id: requested.fileId },
          select: {
            id: true,
            ownerId: true,
          },
        });

        if (!fileExists) {
          throw new NotFoundException(
            'One or more selected portfolio media files could not be found.',
          );
        }

        if (fileExists.ownerId !== userId) {
          throw new ForbiddenException(
            'You can only attach media files that belong to your account.',
          );
        }

        throw new BadRequestException(
          'One or more selected media files are not available for attachment.',
        );
      }

      const file = await tx.storedFile.findUnique({
        where: { id: requested.fileId },
        include: {
          profilePhotoFor: {
            select: { id: true },
          },
          profileCoverFor: {
            select: { id: true },
          },
          portfolioCoverFor: {
            select: { id: true },
          },
          portfolioMedia: {
            select: {
              id: true,
              portfolioItemId: true,
            },
          },
          verificationEvidence: {
            select: { id: true },
          },
        },
      });

      if (!file) {
        throw new NotFoundException(
          'One or more selected portfolio media files could not be found.',
        );
      }

      if (
        file.profilePhotoFor ||
        file.profileCoverFor ||
        file.verificationEvidence.length > 0
      ) {
        throw new ConflictException(
          'A selected file is already attached to another resource.',
        );
      }

      if (requested.slot === 'COVER') {
        const alreadyUsedAsAnotherCover =
          file.portfolioCoverFor !== null &&
          file.portfolioCoverFor.id !== portfolioItemId;

        const alreadyUsedInGallery =
          file.portfolioMedia.length > 0;

        if (
          alreadyUsedAsAnotherCover ||
          alreadyUsedInGallery
        ) {
          throw new ConflictException(
            'The selected cover image is already attached to another portfolio resource.',
          );
        }
      }

      if (requested.slot === 'GALLERY') {
        const alreadyUsedAsCover =
          file.portfolioCoverFor !== null;

        const alreadyUsedInAnotherGallery =
          file.portfolioMedia.some(
            (media) =>
              media.portfolioItemId !== portfolioItemId,
          );

        if (
          alreadyUsedAsCover ||
          alreadyUsedInAnotherGallery
        ) {
          throw new ConflictException(
            'A selected gallery image is already attached to another resource.',
          );
        }
      }
    }
  }

  private portfolioInclude() {
    return {
      coverImageFile: {
        select: {
          id: true,
          originalName: true,
          mimeType: true,
          sizeBytes: true,
        },
      },
      media: {
        orderBy: {
          sortOrder: 'asc' as const,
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
      },
    };
  }

  async createPortfolioItem(
    userId: string,
    dto: CreatePortfolioItemDto,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    this.validateProjectDates(dto.startedAt, dto.completedAt);

    if (dto.coverImageFileId && dto.coverImageUrl) {
      throw new BadRequestException(
        'Provide either a stored cover image file or a cover image URL, not both.',
      );
    }

       const technologies =
      this.normalizeStringArray(dto.technologies) ?? [];

    const mediaUrls =
      this.normalizeStringArray(dto.mediaUrls) ?? [];

    return this.prisma.$transaction(async (tx) => {
      await this.validateMediaFiles(
        tx,
        userId,
        null,
        dto.coverImageFileId,
        dto.mediaFileIds,
      );

      return tx.freelancerPortfolioItem.create({
        data: {
          freelancerProfile: {
            connect: { id: profile.id },
          },

          title: dto.title.trim(),
          description: dto.description.trim(),
          role: dto.role?.trim(),

          technologies,

          projectUrl: dto.projectUrl,
          githubUrl: dto.githubUrl,

          coverImageUrl: dto.coverImageFileId
            ? null
            : dto.coverImageUrl,

          mediaUrls,

          startedAt: dto.startedAt
            ? new Date(dto.startedAt)
            : null,

          completedAt: dto.completedAt
            ? new Date(dto.completedAt)
            : null,

          isPublished: dto.isPublished ?? true,
          sortOrder: dto.sortOrder ?? 0,

          ...(dto.coverImageFileId
            ? {
                coverImageFile: {
                  connect: { id: dto.coverImageFileId },
                },
              }
            : {}),

          ...(dto.mediaFileIds !== undefined &&
          dto.mediaFileIds.length > 0
            ? {
                media: {
                  create: dto.mediaFileIds.map(
                    (fileId, index) => ({
                      sortOrder: index,
                      file: {
                        connect: { id: fileId },
                      },
                    }),
                  ),
                },
              }
            : {}),
        },
        include: this.portfolioInclude(),
      });
    });
  }

  async getMyPortfolio(userId: string) {
    const profile = await this.getFreelancerProfile(userId);

    return this.prisma.freelancerPortfolioItem.findMany({
      where: { freelancerProfileId: profile.id },
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'desc' },
      ],
      include: this.portfolioInclude(),
    });
  }

  async getPortfolioItem(userId: string, itemId: string) {
    const profile = await this.getFreelancerProfile(userId);

    const item =
      await this.prisma.freelancerPortfolioItem.findFirst({
        where: {
          id: itemId,
          freelancerProfileId: profile.id,
        },
        include: this.portfolioInclude(),
      });

    if (!item) {
      throw new NotFoundException('Portfolio item not found.');
    }

    return item;
  }

  async updatePortfolioItem(
    userId: string,
    itemId: string,
    dto: UpdatePortfolioItemDto,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    return this.prisma.$transaction(async (tx) => {
      const existing =
        await tx.freelancerPortfolioItem.findFirst({
          where: {
            id: itemId,
            freelancerProfileId: profile.id,
          },
          include: {
            media: {
              select: { id: true, fileId: true },
            },
          },
        });

      if (!existing) {
        throw new NotFoundException('Portfolio item not found.');
      }

      if (Object.keys(dto).length === 0) {
        throw new BadRequestException(
          'Provide at least one field to update.',
        );
      }

      if (
        dto.coverImageFileId !== undefined &&
        dto.coverImageUrl !== undefined
      ) {
        throw new BadRequestException(
          'Provide either a stored cover image file or a cover image URL, not both.',
        );
      }

            const effectiveStartedAt =
        dto.startedAt !== undefined
          ? dto.startedAt
          : existing.startedAt;

      const effectiveCompletedAt =
        dto.completedAt !== undefined
          ? dto.completedAt
          : existing.completedAt;

      this.validateProjectDates(
        effectiveStartedAt,
        effectiveCompletedAt,
      );

      await this.validateMediaFiles(
        tx,
        userId,
        existing.id,
        dto.coverImageFileId,
        dto.mediaFileIds,
      );

      const technologies =
        this.normalizeStringArray(dto.technologies);

      const mediaUrls =
        this.normalizeStringArray(dto.mediaUrls);

      const {
        coverImageFileId,
        mediaFileIds,
        ...ordinaryFields
      } = dto;

      const data: Prisma.FreelancerPortfolioItemUpdateInput = {
        ...(ordinaryFields.title !== undefined && {
          title: ordinaryFields.title.trim(),
        }),

        ...(ordinaryFields.description !== undefined && {
          description: ordinaryFields.description.trim(),
        }),

        ...(ordinaryFields.role !== undefined && {
          role: ordinaryFields.role.trim(),
        }),

        ...(technologies !== undefined && { technologies }),

        ...(ordinaryFields.projectUrl !== undefined && {
          projectUrl: ordinaryFields.projectUrl,
        }),

        ...(ordinaryFields.githubUrl !== undefined && {
          githubUrl: ordinaryFields.githubUrl,
        }),

        ...(ordinaryFields.startedAt !== undefined && {
          startedAt: new Date(ordinaryFields.startedAt),
        }),

        ...(ordinaryFields.completedAt !== undefined && {
          completedAt: new Date(ordinaryFields.completedAt),
        }),

        ...(ordinaryFields.isPublished !== undefined && {
          isPublished: ordinaryFields.isPublished,
        }),

        ...(ordinaryFields.sortOrder !== undefined && {
          sortOrder: ordinaryFields.sortOrder,
        }),
      };

      if (coverImageFileId !== undefined) {
        data.coverImageFile =
          coverImageFileId === null
            ? { disconnect: true }
            : { connect: { id: coverImageFileId } };

        data.coverImageUrl = null;
      } else if (ordinaryFields.coverImageUrl !== undefined) {
        data.coverImageFile = { disconnect: true };
        data.coverImageUrl = ordinaryFields.coverImageUrl;
      }

            if (mediaFileIds !== undefined) {
        await tx.freelancerPortfolioMedia.deleteMany({
          where: { portfolioItemId: existing.id },
        });

        if (mediaFileIds.length > 0) {
          await tx.freelancerPortfolioMedia.createMany({
            data: mediaFileIds.map((fileId, index) => ({
              portfolioItemId: existing.id,
              fileId,
              sortOrder: index,
            })),
          });
        }
      }

      if (mediaUrls !== undefined) {
        data.mediaUrls = mediaUrls;
      }
      return tx.freelancerPortfolioItem.update({
        where: { id: existing.id },
        data,
        include: this.portfolioInclude(),
      });
    });
  }

  async deletePortfolioItem(userId: string, itemId: string) {
    const profile = await this.getFreelancerProfile(userId);

    const result =
      await this.prisma.freelancerPortfolioItem.deleteMany({
        where: {
          id: itemId,
          freelancerProfileId: profile.id,
        },
      });

    if (result.count === 0) {
      throw new NotFoundException('Portfolio item not found.');
    }

    return {
      message: 'Portfolio item deleted successfully.',
    };
  }
}
