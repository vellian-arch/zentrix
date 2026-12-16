import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { randomUUID } from 'node:crypto';

import {
  AccountStatus,
  UserRole,
  RepositoryProjectStatus,
  RepositoryVisibility,
  Prisma,
} from '../../generated/prisma/client.js';

import { PrismaService } from '../../prisma/prisma.service.js';

import { CreateRepositoryDto } from './dto/create-repository.dto.js';
import { UpdateRepositoryDto } from './dto/update-repository.dto.js';
import { CreateRepositoryProjectDto } from './dto/create-repository-project.dto.js';
import { UpdateRepositoryProjectDto } from './dto/update-repository-project.dto.js';

@Injectable()
export class RepositoryService {
  constructor(private readonly prisma: PrismaService) {}

  private slugify(value: string): string {
    const slug = value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 150);

    return slug || 'project';
  }

  private uniqueSlug(value: string): string {
    return `${this.slugify(value)}-${randomUUID().slice(0, 8)}`;
  }

  private async getFreelancerProfileId(userId: string): Promise<string> {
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

    if (!user || user.role !== UserRole.FREELANCER) {
      throw new ForbiddenException('Only freelancers can use the developer repository.');
    }

    if (user.status !== AccountStatus.ACTIVE || !user.emailVerified) {
      throw new ForbiddenException('Your account must be active and verified.');
    }

    if (!user.freelancerProfile) {
      throw new NotFoundException('Freelancer profile not found.');
    }

    return user.freelancerProfile.id;
  }

  private async getOwnedRepository(userId: string) {
    const profileId = await this.getFreelancerProfileId(userId);

    const repository = await this.prisma.developerRepository.findUnique({
      where: { freelancerProfileId: profileId },
    });

    if (!repository) {
      throw new NotFoundException(
        'Developer repository not found. Create your repository first.',
      );
    }

    return repository;
  }

  private validateDates(startedAt?: Date | null, completedAt?: Date | null) {
    if (startedAt && completedAt && completedAt < startedAt) {
      throw new BadRequestException(
        'Project completion date cannot be earlier than its start date.',
      );
    }
  }

  private normalizeTechnologies(names?: string[]) {
    if (!names) return [];

    const normalized = names
      .map((name) => name.trim())
      .filter(Boolean);

    if (normalized.some((name) => name.length > 100)) {
      throw new BadRequestException(
        'Technology names cannot exceed 100 characters.',
      );
    }

    return [...new Set(normalized)];
  }

  // --------------------------------------------------
  // REPOSITORY
  // --------------------------------------------------

  async createRepository(userId: string, dto: CreateRepositoryDto) {
    const profileId = await this.getFreelancerProfileId(userId);

    const existing = await this.prisma.developerRepository.findUnique({
      where: { freelancerProfileId: profileId },
    });

    if (existing) {
      throw new ConflictException('You already have a developer repository.');
    }

    try {
      return await this.prisma.developerRepository.create({
        data: {
          freelancerProfileId: profileId,
          name: dto.name.trim(),
          slug: this.uniqueSlug(dto.name),
          description: dto.description,
          readme: dto.readme,
          visibility: dto.visibility ?? RepositoryVisibility.PUBLIC,
        },
        include: {
          projects: {
            orderBy: { createdAt: 'desc' },
          },
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('A repository with this information already exists.');
      }
      throw error;
    }
  }

  async getMyRepository(userId: string) {
    const profileId = await this.getFreelancerProfileId(userId);

    return this.prisma.developerRepository.findUnique({
      where: { freelancerProfileId: profileId },
      include: {
        projects: {
          orderBy: { createdAt: 'desc' },
          include: {
            technologies: {
              include: { technology: true },
            },
            links: true,
          },
        },
      },
    });
  }

  async updateRepository(userId: string, dto: UpdateRepositoryDto) {
    const repository = await this.getOwnedRepository(userId);

    const data: Prisma.DeveloperRepositoryUpdateInput = {};

    if (dto.name !== undefined) {
      data.name = dto.name.trim();
      data.slug = this.uniqueSlug(dto.name);
    }

    if (dto.description !== undefined) {
      data.description = dto.description;
    }

    if (dto.readme !== undefined) {
      data.readme = dto.readme;
    }

    if (dto.visibility !== undefined) {
      data.visibility = dto.visibility;
    }

    return this.prisma.developerRepository.update({
      where: { id: repository.id },
      data,
      include: {
        projects: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });
  }

  // --------------------------------------------------
  // PROJECTS
  // --------------------------------------------------

  async createProject(
    userId: string,
    dto: CreateRepositoryProjectDto,
  ) {
    const repository = await this.getOwnedRepository(userId);

    const startedAt = dto.startedAt ? new Date(dto.startedAt) : null;
    const completedAt = dto.completedAt ? new Date(dto.completedAt) : null;

    this.validateDates(startedAt, completedAt);

    const technologies = this.normalizeTechnologies(dto.technologies);

    return this.prisma.repositoryProject.create({
      data: {
        repositoryId: repository.id,
        title: dto.title.trim(),
        slug: this.uniqueSlug(dto.title),
        description: dto.description,
        readme: dto.readme,
        primaryLanguage: dto.primaryLanguage,
        license: dto.license,
        status: dto.status ?? RepositoryProjectStatus.DRAFT,
        visibility: dto.visibility ?? RepositoryVisibility.PUBLIC,
        startedAt,
        completedAt,

        technologies: {
          create: technologies.map((name) => ({
            technology: {
              connectOrCreate: {
                where: { name },
                create: {
                  name,
                  slug: this.uniqueSlug(name),
                },
              },
            },
          })),
        },

        links: {
          create: (dto.links ?? []).map((link) => ({
            type: link.type,
            label: link.label,
            url: link.url,
          })),
        },
      },
      include: {
        technologies: {
          include: { technology: true },
        },
        links: true,
      },
    });
  }

  async getMyProjects(userId: string) {
    const repository = await this.getOwnedRepository(userId);

    return this.prisma.repositoryProject.findMany({
      where: { repositoryId: repository.id },
      orderBy: { createdAt: 'desc' },
      include: {
        technologies: {
          include: { technology: true },
        },
        links: true,
      },
    });
  }

  async getMyProject(userId: string, projectId: string) {
    const repository = await this.getOwnedRepository(userId);

    const project = await this.prisma.repositoryProject.findFirst({
      where: {
        id: projectId,
        repositoryId: repository.id,
      },
      include: {
        technologies: {
          include: { technology: true },
        },
        links: true,
      },
    });

    if (!project) {
      throw new NotFoundException('Repository project not found.');
    }

    return project;
  }

  async updateProject(
    userId: string,
    projectId: string,
    dto: UpdateRepositoryProjectDto,
  ) {
    const repository = await this.getOwnedRepository(userId);

    const existing = await this.prisma.repositoryProject.findFirst({
      where: {
        id: projectId,
        repositoryId: repository.id,
      },
    });

    if (!existing) {
      throw new NotFoundException('Repository project not found.');
    }

    const startedAt =
      dto.startedAt !== undefined
        ? new Date(dto.startedAt)
        : existing.startedAt;

    const completedAt =
      dto.completedAt !== undefined
        ? new Date(dto.completedAt)
        : existing.completedAt;

    this.validateDates(startedAt, completedAt);

    const technologies =
      dto.technologies !== undefined
        ? this.normalizeTechnologies(dto.technologies)
        : undefined;

    return this.prisma.$transaction(async (tx) => {
      if (technologies !== undefined) {
        await tx.projectTechnology.deleteMany({
          where: { projectId },
        });
      }

      if (dto.links !== undefined) {
        await tx.repositoryProjectLink.deleteMany({
          where: { projectId },
        });
      }

      return tx.repositoryProject.update({
        where: { id: projectId },
        data: {
          ...(dto.title !== undefined && {
            title: dto.title.trim(),
            slug: this.uniqueSlug(dto.title),
          }),
          ...(dto.description !== undefined && {
            description: dto.description,
          }),
          ...(dto.readme !== undefined && { readme: dto.readme }),
          ...(dto.primaryLanguage !== undefined && {
            primaryLanguage: dto.primaryLanguage,
          }),
          ...(dto.license !== undefined && { license: dto.license }),
          ...(dto.status !== undefined && { status: dto.status }),
          ...(dto.visibility !== undefined && {
            visibility: dto.visibility,
          }),
          ...(dto.startedAt !== undefined && { startedAt }),
          ...(dto.completedAt !== undefined && { completedAt }),

          ...(technologies !== undefined && {
            technologies: {
              create: technologies.map((name) => ({
                technology: {
                  connectOrCreate: {
                    where: { name },
                    create: {
                      name,
                      slug: this.uniqueSlug(name),
                    },
                  },
                },
              })),
            },
          }),

          ...(dto.links !== undefined && {
            links: {
              create: dto.links.map((link) => ({
                type: link.type,
                label: link.label,
                url: link.url,
              })),
            },
          }),
        },
        include: {
          technologies: {
            include: { technology: true },
          },
          links: true,
        },
      });
    });
  }

  async deleteProject(userId: string, projectId: string) {
    const repository = await this.getOwnedRepository(userId);

    const project = await this.prisma.repositoryProject.findFirst({
      where: {
        id: projectId,
        repositoryId: repository.id,
      },
      select: { id: true },
    });

    if (!project) {
      throw new NotFoundException('Repository project not found.');
    }

    await this.prisma.repositoryProject.delete({
      where: { id: project.id },
    });

    return {
      message: 'Repository project deleted successfully.',
    };
  }
}