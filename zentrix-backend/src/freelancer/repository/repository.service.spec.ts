
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { RepositoryService } from './repository.service.js';

describe('RepositoryService', () => {
  let service: RepositoryService;
  let prisma: any;

  const userId = 'user-1';
  const profileId = 'profile-1';
  const repositoryId = 'repository-1';
  const projectId = 'project-1';

  const activeFreelancer = {
    id: userId,
    role: 'FREELANCER',
    status: 'ACTIVE',
    emailVerified: true,
    freelancerProfile: {
      id: profileId,
    },
  };

  const repository = {
    id: repositoryId,
    freelancerProfileId: profileId,
    name: 'My Repository',
  };

  const project = {
    id: projectId,
    repositoryId,
    title: 'Test Project',
    startedAt: null,
    completedAt: null,
  };

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue(activeFreelancer),
      },

      developerRepository: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue(repository),
        update: vi.fn().mockResolvedValue(repository),
      },

      repositoryProject: {
        create: vi.fn().mockResolvedValue(project),
        findMany: vi.fn().mockResolvedValue([project]),
        findFirst: vi.fn().mockResolvedValue(project),
        update: vi.fn().mockResolvedValue(project),
        delete: vi.fn().mockResolvedValue(project),
      },

      projectTechnology: {
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      },

      repositoryProjectLink: {
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      },

      $transaction: vi.fn(async (callback: any) => {
        const tx = {
          projectTechnology: {
            deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
          },
          repositoryProjectLink: {
            deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
          },
          repositoryProject: {
            update: vi.fn().mockResolvedValue(project),
          },
        };

        return callback(tx);
      }),
    };

    service = new RepositoryService(prisma);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('account eligibility', () => {
    it('should reject users who are not freelancers', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeFreelancer,
        role: 'COMPANY',
      });

      await expect(
        service.createRepository(userId, {
          name: 'My Repository',
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should reject inactive accounts', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeFreelancer,
        status: 'SUSPENDED',
      });

      await expect(
        service.createRepository(userId, {
          name: 'My Repository',
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should reject unverified email accounts', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeFreelancer,
        emailVerified: false,
      });

      await expect(
        service.createRepository(userId, {
          name: 'My Repository',
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should reject users without a freelancer profile', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeFreelancer,
        freelancerProfile: null,
      });

      await expect(
        service.createRepository(userId, {
          name: 'My Repository',
        } as any),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('createRepository', () => {
    it('should create a repository for an eligible freelancer', async () => {
      const result = await service.createRepository(userId, {
        name: '  My Repository  ',
        description: 'Repository description',
      } as any);

      expect(result).toEqual(repository);

      expect(prisma.developerRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            freelancerProfileId: profileId,
            name: 'My Repository',
            visibility: 'PUBLIC',
          }),
        }),
      );
    });

    it('should reject duplicate repositories', async () => {
      prisma.developerRepository.findUnique.mockResolvedValue(repository);

      await expect(
        service.createRepository(userId, {
          name: 'My Repository',
        } as any),
      ).rejects.toThrow(ConflictException);

      expect(prisma.developerRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('getMyRepository', () => {
    it('should retrieve the freelancer repository', async () => {
      prisma.developerRepository.findUnique.mockResolvedValue(repository);

      const result = await service.getMyRepository(userId);

      expect(result).toEqual(repository);

      expect(prisma.developerRepository.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            freelancerProfileId: profileId,
          },
        }),
      );
    });
  });

  describe('updateRepository', () => {
    it('should update the owned repository', async () => {
      prisma.developerRepository.findUnique.mockResolvedValue(repository);

      const result = await service.updateRepository(userId, {
        name: 'Updated Repository',
        description: 'Updated description',
      } as any);

      expect(result).toEqual(repository);

      expect(prisma.developerRepository.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: repositoryId,
          },
          data: expect.objectContaining({
            name: 'Updated Repository',
            description: 'Updated description',
          }),
        }),
      );
    });

    it('should reject updates when the repository does not exist', async () => {
      prisma.developerRepository.findUnique.mockResolvedValue(null);

      await expect(
        service.updateRepository(userId, {
          name: 'Updated Repository',
        } as any),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('createProject', () => {
    beforeEach(() => {
      prisma.developerRepository.findUnique.mockResolvedValue(repository);
    });

    it('should create a project with normalized technologies', async () => {
      const result = await service.createProject(userId, {
        title: 'Test Project',
        description: 'Project description',
        technologies: [' TypeScript ', 'Node.js', 'TypeScript'],
      } as any);

      expect(result).toEqual(project);

      const createCall = prisma.repositoryProject.create.mock.calls[0][0];

      expect(createCall.data.repositoryId).toBe(repositoryId);

      expect(createCall.data.technologies.create).toHaveLength(2);

      expect(createCall.data.technologies.create.map(
        (item: any) => item.technology.connectOrCreate.where.name,
      )).toEqual(['TypeScript', 'Node.js']);

      expect(createCall.data.status).toBe('DRAFT');
    });

    it('should reject a completion date earlier than the start date', async () => {
      await expect(
        service.createProject(userId, {
          title: 'Invalid Project',
          description: 'Invalid dates',
          startedAt: '2026-05-10T00:00:00.000Z',
          completedAt: '2026-05-01T00:00:00.000Z',
        } as any),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.repositoryProject.create).not.toHaveBeenCalled();
    });

    it('should reject technology names longer than 100 characters', async () => {
      await expect(
        service.createProject(userId, {
          title: 'Test Project',
          description: 'Project description',
          technologies: ['A'.repeat(101)],
        } as any),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getMyProjects', () => {
    it('should list projects belonging to the freelancer repository', async () => {
      prisma.developerRepository.findUnique.mockResolvedValue(repository);

      const result = await service.getMyProjects(userId);

      expect(result).toEqual([project]);

      expect(prisma.repositoryProject.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            repositoryId,
          },
        }),
      );
    });
  });

  describe('getMyProject', () => {
    it('should retrieve a project belonging to the freelancer', async () => {
      prisma.developerRepository.findUnique.mockResolvedValue(repository);

      const result = await service.getMyProject(userId, projectId);

      expect(result).toEqual(project);

      expect(prisma.repositoryProject.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: projectId,
            repositoryId,
          },
        }),
      );
    });

    it('should reject projects not belonging to the freelancer', async () => {
      prisma.developerRepository.findUnique.mockResolvedValue(repository);
      prisma.repositoryProject.findFirst.mockResolvedValue(null);

      await expect(
        service.getMyProject(userId, projectId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateProject', () => {
    it('should update an owned project inside a transaction', async () => {
      prisma.developerRepository.findUnique.mockResolvedValue(repository);

      const result = await service.updateProject(userId, projectId, {
        title: 'Updated Project',
        technologies: ['TypeScript'],
        links: [],
      } as any);

      expect(result).toEqual(project);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('should reject updates to projects not owned by the freelancer', async () => {
      prisma.developerRepository.findUnique.mockResolvedValue(repository);
      prisma.repositoryProject.findFirst.mockResolvedValue(null);

      await expect(
        service.updateProject(userId, projectId, {
          title: 'Updated Project',
        } as any),
      ).rejects.toThrow(NotFoundException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('deleteProject', () => {
    it('should delete an owned project', async () => {
      prisma.developerRepository.findUnique.mockResolvedValue(repository);

      const result = await service.deleteProject(userId, projectId);

      expect(result).toEqual({
        message: 'Repository project deleted successfully.',
      });

      expect(prisma.repositoryProject.delete).toHaveBeenCalledWith({
        where: {
          id: projectId,
        },
      });
    });

    it('should reject deletion of projects not owned by the freelancer', async () => {
      prisma.developerRepository.findUnique.mockResolvedValue(repository);
      prisma.repositoryProject.findFirst.mockResolvedValue(null);

      await expect(
        service.deleteProject(userId, projectId),
      ).rejects.toThrow(NotFoundException);

      expect(prisma.repositoryProject.delete).not.toHaveBeenCalled();
    });
  });
});
