
import { Injectable } from '@nestjs/common';

import {
  AccountStatus,
  UserRole,
  RepositoryVisibility,
  RepositoryProjectStatus,
  Prisma,
} from '../../generated/prisma/client.js';

import { PrismaService } from '../../prisma/prisma.service.js';

import {
  RepositorySortBy,
  SearchRepositoriesDto,
} from './dto/search-repositories.dto.js';

@Injectable()
export class RepositoryDiscoveryService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  private buildProjectFilter(
    dto: SearchRepositoriesDto,
  ): Prisma.RepositoryProjectWhereInput {
    return {
      status: RepositoryProjectStatus.ACTIVE,
      visibility: RepositoryVisibility.PUBLIC,

      ...(dto.language
        ? {
            primaryLanguage: {
              contains: dto.language.trim(),
              mode: 'insensitive',
            },
          }
        : {}),

      ...(dto.technology
        ? {
            technologies: {
              some: {
                technology: {
                  is: {
                    name: {
                      contains: dto.technology.trim(),
                      mode: 'insensitive',
                    },
                  },
                },
              },
            },
          }
        : {}),
    };
  }

  private buildRepositoryFilter(
    dto: SearchRepositoriesDto,
  ): Prisma.DeveloperRepositoryWhereInput {
    const projectFilter = this.buildProjectFilter(dto);

    return {
      visibility: RepositoryVisibility.PUBLIC,

      freelancerProfile: {
        is: {
          profileVisibility: true,

          ...(dto.country
            ? {
                country: {
                  contains: dto.country.trim(),
                  mode: 'insensitive',
                },
              }
            : {}),

          ...(dto.city
            ? {
                city: {
                  contains: dto.city.trim(),
                  mode: 'insensitive',
                },
              }
            : {}),

          user: {
            is: {
              role: UserRole.FREELANCER,
              status: AccountStatus.ACTIVE,
              emailVerified: true,
            },
          },
        },
      },

      ...(dto.search?.trim()
        ? {
            OR: [
              {
                name: {
                  contains: dto.search.trim(),
                  mode: 'insensitive',
                },
              },
              {
                description: {
                  contains: dto.search.trim(),
                  mode: 'insensitive',
                },
              },
            ],
          }
        : {}),

      ...(dto.language || dto.technology
        ? {
            projects: {
              some: projectFilter,
            },
          }
        : {}),
    };
  }

  private buildSortOrder(
    sortBy: RepositorySortBy,
  ): Prisma.DeveloperRepositoryOrderByWithRelationInput {
    switch (sortBy) {
      case RepositorySortBy.NEWEST:
        return { createdAt: 'desc' };

      case RepositorySortBy.OLDEST:
        return { createdAt: 'asc' };

      case RepositorySortBy.NAME_ASC:
        return { name: 'asc' };

      case RepositorySortBy.NAME_DESC:
        return { name: 'desc' };

      case RepositorySortBy.RECENTLY_UPDATED:
      default:
        return { updatedAt: 'desc' };
    }
  }

  async searchRepositories(
    dto: SearchRepositoriesDto,
  ) {
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 20;

    const skip = (page - 1) * limit;

    const where = this.buildRepositoryFilter(dto);

    const orderBy = this.buildSortOrder(
      dto.sortBy ?? RepositorySortBy.RECENTLY_UPDATED,
    );

    const publicProjectFilter =
      this.buildProjectFilter({});

    const [repositories, total] = await Promise.all([
      this.prisma.developerRepository.findMany({
        where,
        orderBy,
        skip,
        take: limit,

        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          visibility: true,
          createdAt: true,
          updatedAt: true,

          freelancerProfile: {
            select: {
              headline: true,
              bio: true,
              professionalTitle: true,
              country: true,
              city: true,
              profilePhotoUrl: true,
              coverImageUrl: true,
              website: true,
              linkedInUrl: true,
              githubUrl: true,
              yearsOfExperience: true,
              availability: true,
            },
          },

          _count: {
            select: {
              projects: {
                where: publicProjectFilter,
              },
            },
          },
        },
      }),

      this.prisma.developerRepository.count({
        where,
      }),
    ]);

    return {
      data: repositories,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
    };
  }
}
