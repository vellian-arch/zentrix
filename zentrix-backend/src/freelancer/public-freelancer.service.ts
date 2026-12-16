
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';

import {
  AccountStatus,
  UserRole,
} from '../generated/prisma/client.js';

const MAX_PAGE_SIZE = 50;
const MAX_PAGE_NUMBER = 10000;

@Injectable()
export class PublicFreelancerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  private async resolveMedia(fileId?: string | null) {
    if (!fileId) {
      return null;
    }

    try {
      return await this.storage.getPublicMediaUrl(fileId);
    } catch {
      return null;
    }
  }

  private normalizePagination(page: number, limit: number) {
    if (
      !Number.isFinite(page) ||
      !Number.isFinite(limit)
    ) {
      throw new BadRequestException(
        'Page and limit must be valid numbers.',
      );
    }

    const currentPage = Math.max(
      1,
      Math.min(MAX_PAGE_NUMBER, Math.floor(page)),
    );

    const pageSize = Math.max(
      1,
      Math.min(MAX_PAGE_SIZE, Math.floor(limit)),
    );

    return {
      currentPage,
      pageSize,
      skip: (currentPage - 1) * pageSize,
    };
  }

  private readonly publicUserFilter = {
    role: UserRole.FREELANCER,
    status: AccountStatus.ACTIVE,
    emailVerified: true,
  };

  async browseFreelancers(
    page = 1,
    limit = 20,
    search?: string,
    country?: string,
    city?: string,
  ) {
    const {
      currentPage,
      pageSize,
      skip,
    } = this.normalizePagination(page, limit);

    const normalizedSearch = search?.trim();
    const normalizedCountry = country?.trim();
    const normalizedCity = city?.trim();

    const where = {
      profileVisibility: true,

      user: {
        is: this.publicUserFilter,
      },

      ...(normalizedCountry && {
        country: {
          equals: normalizedCountry,
          mode: 'insensitive' as const,
        },
      }),

      ...(normalizedCity && {
        city: {
          equals: normalizedCity,
          mode: 'insensitive' as const,
        },
      }),

      ...(normalizedSearch && {
        OR: [
          {
            headline: {
              contains: normalizedSearch,
              mode: 'insensitive' as const,
            },
          },
          {
            professionalTitle: {
              contains: normalizedSearch,
              mode: 'insensitive' as const,
            },
          },
          {
            bio: {
              contains: normalizedSearch,
              mode: 'insensitive' as const,
            },
          },
          {
            user: {
              is: {
                firstName: {
                  contains: normalizedSearch,
                  mode: 'insensitive' as const,
                },
              },
            },
          },
          {
            user: {
              is: {
                lastName: {
                  contains: normalizedSearch,
                  mode: 'insensitive' as const,
                },
              },
            },
          },
          {
            skills: {
              some: {
                name: {
                  contains: normalizedSearch,
                  mode: 'insensitive' as const,
                },
              },
            },
          },
        ],
      }),
    };

    const [freelancers, total] = await Promise.all([
      this.prisma.freelancerProfile.findMany({
        where,

        select: {
          id: true,
          headline: true,
          professionalTitle: true,
          country: true,
          city: true,

          profilePhotoFileId: true,

          yearsOfExperience: true,
          availability: true,

          user: {
            select: {
              firstName: true,
              lastName: true,
            },
          },

          skills: {
            select: {
              id: true,
              name: true,
              proficiency: true,
            },
            orderBy: {
              name: 'asc',
            },
          },

          portfolioItems: {
            where: {
              isPublished: true,
            },
            select: {
              id: true,
              title: true,
              coverImageFileId: true,
            },
            orderBy: [
              { sortOrder: 'asc' },
              { createdAt: 'desc' },
            ],
            take: 3,
          },
        },

        orderBy: {
          updatedAt: 'desc',
        },

        skip,
        take: pageSize,
      }),

      this.prisma.freelancerProfile.count({
        where,
      }),
    ]);

    const data = await Promise.all(
      freelancers.map(async (freelancer) => {
        const [
          profilePhotoMedia,
          portfolioItems,
        ] = await Promise.all([
          this.resolveMedia(
            freelancer.profilePhotoFileId,
          ),

          Promise.all(
            freelancer.portfolioItems.map(
              async (item) => ({
                id: item.id,
                title: item.title,
                coverImageMedia: await this.resolveMedia(
                  item.coverImageFileId,
                ),
              }),
            ),
          ),
        ]);

        return {
          id: freelancer.id,
          headline: freelancer.headline,
          professionalTitle: freelancer.professionalTitle,
          country: freelancer.country,
          city: freelancer.city,
          yearsOfExperience: freelancer.yearsOfExperience,
          availability: freelancer.availability,
          user: freelancer.user,
          skills: freelancer.skills,
          profilePhotoMedia,
          portfolioItems,
        };
      }),
    );

    const totalPages = Math.ceil(total / pageSize);

    return {
      data,

      pagination: {
        total,
        page: currentPage,
        limit: pageSize,
        totalPages,
        hasNextPage: currentPage < totalPages,
        hasPreviousPage: currentPage > 1,
      },
    };
  }

  async getPublicProfile(profileId: string) {
    const profile =
      await this.prisma.freelancerProfile.findFirst({
        where: {
          id: profileId,
          profileVisibility: true,

          user: {
            is: this.publicUserFilter,
          },
        },

        select: {
          id: true,
          headline: true,
          bio: true,
          professionalTitle: true,

          country: true,
          city: true,
          timezone: true,

          profilePhotoFileId: true,
          coverImageFileId: true,

          website: true,
          linkedInUrl: true,
          githubUrl: true,

          yearsOfExperience: true,
          hourlyRate: true,
          currency: true,
          availability: true,

          createdAt: true,
          updatedAt: true,

          user: {
            select: {
              firstName: true,
              lastName: true,
            },
          },

          skills: {
            select: {
              id: true,
              name: true,
              proficiency: true,
              yearsOfExperience: true,
            },
            orderBy: {
              name: 'asc',
            },
          },

          portfolioItems: {
            where: {
              isPublished: true,
            },

            select: {
              id: true,
              title: true,
              description: true,
              role: true,
              technologies: true,
              projectUrl: true,
              githubUrl: true,

              coverImageFileId: true,

              startedAt: true,
              completedAt: true,
              isFeatured: true,
              sortOrder: true,
              createdAt: true,

              media: {
                orderBy: {
                  sortOrder: 'asc',
                },
                select: {
                  id: true,
                  sortOrder: true,
                  file: {
                    select: {
                      id: true,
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
          },
        },
      });

    if (!profile) {
      throw new NotFoundException(
        'Public freelancer profile not found.',
      );
    }

    const [
      profilePhotoMedia,
      coverImageMedia,
      portfolioItems,
    ] = await Promise.all([
      this.resolveMedia(profile.profilePhotoFileId),

      this.resolveMedia(profile.coverImageFileId),

      Promise.all(
        profile.portfolioItems.map(async (item) => {
          const [
            portfolioCoverMedia,
            galleryMedia,
          ] = await Promise.all([
            this.resolveMedia(item.coverImageFileId),

            Promise.all(
              item.media.map(async (media) => ({
                id: media.id,
                sortOrder: media.sortOrder,
                image: await this.resolveMedia(
                  media.file.id,
                ),
              })),
            ),
          ]);

          return {
            id: item.id,
            title: item.title,
            description: item.description,
            role: item.role,
            technologies: item.technologies,
            projectUrl: item.projectUrl,
            githubUrl: item.githubUrl,
            startedAt: item.startedAt,
            completedAt: item.completedAt,
            isFeatured: item.isFeatured,
            sortOrder: item.sortOrder,
            createdAt: item.createdAt,
            coverImageMedia: portfolioCoverMedia,
            galleryMedia,
          };
        }),
      ),
    ]);

    return {
      id: profile.id,
      headline: profile.headline,
      bio: profile.bio,
      professionalTitle: profile.professionalTitle,
      country: profile.country,
      city: profile.city,
      timezone: profile.timezone,
      website: profile.website,
      linkedInUrl: profile.linkedInUrl,
      githubUrl: profile.githubUrl,
      yearsOfExperience: profile.yearsOfExperience,
      hourlyRate: profile.hourlyRate,
      currency: profile.currency,
      availability: profile.availability,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
      user: profile.user,
      skills: profile.skills,
      profilePhotoMedia,
      coverImageMedia,
      portfolioItems,
    };
  }
}
