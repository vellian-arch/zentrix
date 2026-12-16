
import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  AccountStatus,
  UserRole,
  RepositoryVisibility,
  RepositoryProjectStatus,
} from '../../generated/prisma/client.js';

import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class PublicRepositoryService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly publicProfileSelect = {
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
  } as const;

  private readonly publicRepositoryWhere = {
    visibility: {
      in: [
        RepositoryVisibility.PUBLIC,
        RepositoryVisibility.UNLISTED,
      ],
    },
    freelancerProfile: {
      is: {
        profileVisibility: true,
        user: {
          is: {
            role: UserRole.FREELANCER,
            status: AccountStatus.ACTIVE,
            emailVerified: true,
          },
        },
      },
    },
  };

  private async findAccessibleRepository(slug: string) {
    const repository = await this.prisma.developerRepository.findFirst({
      where: {
        slug,
        ...this.publicRepositoryWhere,
      },
      select: {
        id: true,
      },
    });

    if (!repository) {
      throw new NotFoundException('Developer repository not found.');
    }

    return repository;
  }

  async getPublicRepository(slug: string) {
    const repository = await this.prisma.developerRepository.findFirst({
      where: {
        slug,
        ...this.publicRepositoryWhere,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        readme: true,
        visibility: true,
        createdAt: true,
        updatedAt: true,
        freelancerProfile: {
          select: this.publicProfileSelect,
        },
      },
    });

    if (!repository) {
      throw new NotFoundException('Developer repository not found.');
    }

    return repository;
  }

  async getPublicProjects(repositorySlug: string) {
    const repository =
      await this.findAccessibleRepository(repositorySlug);

    return this.prisma.repositoryProject.findMany({
      where: {
        repositoryId: repository.id,
        status: RepositoryProjectStatus.ACTIVE,
        visibility: RepositoryVisibility.PUBLIC,
      },
      orderBy: {
        updatedAt: 'desc',
      },
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        primaryLanguage: true,
        license: true,
        startedAt: true,
        completedAt: true,
        createdAt: true,
        updatedAt: true,
        technologies: {
          select: {
            technology: {
              select: {
                name: true,
                slug: true,
              },
            },
          },
        },
        links: {
          select: {
            type: true,
            label: true,
            url: true,
          },
        },
      },
    });
  }

  async getPublicProject(
    repositorySlug: string,
    projectSlug: string,
  ) {
    const project = await this.prisma.repositoryProject.findFirst({
      where: {
        slug: projectSlug,
        status: RepositoryProjectStatus.ACTIVE,
        visibility: {
          in: [
            RepositoryVisibility.PUBLIC,
            RepositoryVisibility.UNLISTED,
          ],
        },
        repository: {
          is: {
            slug: repositorySlug,
            ...this.publicRepositoryWhere,
          },
        },
      },
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        readme: true,
        primaryLanguage: true,
        license: true,
        status: true,
        visibility: true,
        startedAt: true,
        completedAt: true,
        createdAt: true,
        updatedAt: true,
        technologies: {
          select: {
            technology: {
              select: {
                name: true,
                slug: true,
              },
            },
          },
        },
        links: {
          select: {
            type: true,
            label: true,
            url: true,
          },
        },
        repository: {
          select: {
            name: true,
            slug: true,
            description: true,
            freelancerProfile: {
              select: this.publicProfileSelect,
            },
          },
        },
      },
    });

    if (!project) {
      throw new NotFoundException('Repository project not found.');
    }

    return project;
  }
}

