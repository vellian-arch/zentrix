
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  AccountStatus,
  RepositoryVisibility,
  UserRole,
  Prisma,
} from '../../generated/prisma/client.js';

import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class RepositoryStarService {
  constructor(private readonly prisma: PrismaService) {}

  private async validateUser(userId: string) {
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
      throw new ForbiddenException('User account not found.');
    }

    if (
      user.status !== AccountStatus.ACTIVE ||
      !user.emailVerified
    ) {
      throw new ForbiddenException(
        'Your account must be active and verified.',
      );
    }

    if (
      user.role !== UserRole.FREELANCER &&
      user.role !== UserRole.COMPANY
    ) {
      throw new ForbiddenException(
        'Your account is not eligible to star repositories.',
      );
    }

    return user;
  }

  private async getPublicRepository(slug: string) {
    const repository =
      await this.prisma.developerRepository.findFirst({
        where: {
          slug,
          visibility: RepositoryVisibility.PUBLIC,
          freelancerProfile: {
            profileVisibility: true,
            user: {
              role: UserRole.FREELANCER,
              status: AccountStatus.ACTIVE,
              emailVerified: true,
            },
          },
        },
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          freelancerProfile: {
            select: {
              userId: true,
              headline: true,
              professionalTitle: true,
              profilePhotoUrl: true,
              country: true,
              city: true,
            },
          },
          _count: {
            select: {
              stars: true,
            },
          },
        },
      });

    if (!repository) {
      throw new NotFoundException(
        'Public repository not found.',
      );
    }

    return repository;
  }

  async starRepository(userId: string, slug: string) {
    const user = await this.validateUser(userId);

    const repository = await this.getPublicRepository(slug);

    if (repository.freelancerProfile.userId === user.id) {
      throw new ForbiddenException(
        'You cannot star your own repository.',
      );
    }

    try {
      await this.prisma.repositoryStar.create({
        data: {
          userId: user.id,
          repositoryId: repository.id,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'You have already starred this repository.',
        );
      }

      throw error;
    }

    const starCount = await this.prisma.repositoryStar.count({
      where: {
        repositoryId: repository.id,
      },
    });

    return {
      message: 'Repository starred successfully.',
      repositoryId: repository.id,
      slug: repository.slug,
      isStarred: true,
      starCount,
    };
  }

  async unstarRepository(userId: string, slug: string) {
    const user = await this.validateUser(userId);

    const repository = await this.getPublicRepository(slug);

    const existing = await this.prisma.repositoryStar.findUnique({
      where: {
        userId_repositoryId: {
          userId: user.id,
          repositoryId: repository.id,
        },
      },
    });

    if (!existing) {
      throw new NotFoundException(
        'You have not starred this repository.',
      );
    }

    await this.prisma.repositoryStar.delete({
      where: {
        userId_repositoryId: {
          userId: user.id,
          repositoryId: repository.id,
        },
      },
    });

    const starCount = await this.prisma.repositoryStar.count({
      where: {
        repositoryId: repository.id,
      },
    });

    return {
      message: 'Repository star removed successfully.',
      repositoryId: repository.id,
      slug: repository.slug,
      isStarred: false,
      starCount,
    };
  }

  async getMyStarredRepositories(userId: string) {
    await this.validateUser(userId);

    const stars = await this.prisma.repositoryStar.findMany({
      where: {
        userId,
        repository: {
          visibility: RepositoryVisibility.PUBLIC,
          freelancerProfile: {
            profileVisibility: true,
            user: {
              role: UserRole.FREELANCER,
              status: AccountStatus.ACTIVE,
              emailVerified: true,
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        createdAt: true,
        repository: {
          select: {
            id: true,
            name: true,
            slug: true,
            description: true,
            freelancerProfile: {
              select: {
                headline: true,
                professionalTitle: true,
                profilePhotoUrl: true,
                country: true,
                city: true,
              },
            },
            _count: {
              select: {
                stars: true,
              },
            },
          },
        },
      },
    });

    return {
      total: stars.length,
      data: stars.map((star) => ({
        starredAt: star.createdAt,
        ...star.repository,
      })),
    };
  }
}
