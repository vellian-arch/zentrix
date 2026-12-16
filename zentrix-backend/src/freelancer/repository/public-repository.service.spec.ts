
import {
  NotFoundException,
} from '@nestjs/common';

import {
  AccountStatus,
  UserRole,
  RepositoryVisibility,
  RepositoryProjectStatus,
} from '../../generated/prisma/client.js';

import { PublicRepositoryService } from './public-repository.service.js';

import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('PublicRepositoryService', () => {
  let service: PublicRepositoryService;

  const prisma = {
    developerRepository: {
      findFirst: vi.fn(),
    },
    repositoryProject: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    service = new PublicRepositoryService(
      prisma as any,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getPublicRepository', () => {
    it('should return a publicly accessible repository', async () => {
      const repository = {
        id: 'repository-id',
        name: 'Test Repository',
        slug: 'test-repository',
        description: 'A public repository',
        readme: null,
        visibility: RepositoryVisibility.PUBLIC,
        createdAt: new Date(),
        updatedAt: new Date(),
        freelancerProfile: {
          headline: 'Backend Developer',
          bio: 'Developer bio',
          professionalTitle: 'Software Developer',
          country: 'Kenya',
          city: 'Nairobi',
          profilePhotoUrl: null,
          coverImageUrl: null,
          website: null,
          linkedInUrl: null,
          githubUrl: null,
          yearsOfExperience: 3,
          availability: true,
        },
      };

      prisma.developerRepository.findFirst.mockResolvedValue(
        repository,
      );

      const result = await service.getPublicRepository(
        'test-repository',
      );

      expect(result).toEqual(repository);

      expect(
        prisma.developerRepository.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            slug: 'test-repository',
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
          }),
        }),
      );
    });

    it('should reject an inaccessible repository', async () => {
      prisma.developerRepository.findFirst.mockResolvedValue(
        null,
      );

      await expect(
        service.getPublicRepository('private-repository'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getPublicProjects', () => {
    it('should return only active public projects', async () => {
      const projects = [
        {
          id: 'project-id',
          title: 'Public Project',
          slug: 'public-project',
        },
      ];

      prisma.developerRepository.findFirst.mockResolvedValue({
        id: 'repository-id',
      });

      prisma.repositoryProject.findMany.mockResolvedValue(
        projects,
      );

      const result = await service.getPublicProjects(
        'test-repository',
      );

      expect(result).toEqual(projects);

      expect(
        prisma.repositoryProject.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            repositoryId: 'repository-id',
            status: RepositoryProjectStatus.ACTIVE,
            visibility: RepositoryVisibility.PUBLIC,
          },
        }),
      );
    });

    it('should reject projects from an inaccessible repository', async () => {
      prisma.developerRepository.findFirst.mockResolvedValue(
        null,
      );

      await expect(
        service.getPublicProjects('private-repository'),
      ).rejects.toThrow(NotFoundException);

      expect(
        prisma.repositoryProject.findMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('getPublicProject', () => {
    it('should return an accessible active public or unlisted project', async () => {
      const project = {
        id: 'project-id',
        title: 'Test Project',
        slug: 'test-project',
        status: RepositoryProjectStatus.ACTIVE,
        visibility: RepositoryVisibility.PUBLIC,
      };

      prisma.repositoryProject.findFirst.mockResolvedValue(
        project,
      );

      const result = await service.getPublicProject(
        'test-repository',
        'test-project',
      );

      expect(result).toEqual(project);

      expect(
        prisma.repositoryProject.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            slug: 'test-project',
            status: RepositoryProjectStatus.ACTIVE,
            visibility: {
              in: [
                RepositoryVisibility.PUBLIC,
                RepositoryVisibility.UNLISTED,
              ],
            },
            repository: {
              is: {
                slug: 'test-repository',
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
              },
            },
          },
        }),
      );
    });

    it('should reject an inaccessible or unpublished project', async () => {
      prisma.repositoryProject.findFirst.mockResolvedValue(
        null,
      );

      await expect(
        service.getPublicProject(
          'test-repository',
          'draft-project',
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
