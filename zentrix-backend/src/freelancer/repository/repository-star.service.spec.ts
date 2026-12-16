
import 'reflect-metadata';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  AccountStatus,
  RepositoryVisibility,
  UserRole,
  Prisma,
} from '../../generated/prisma/client.js';

import { PrismaService } from '../../prisma/prisma.service.js';
import { RepositoryStarService } from './repository-star.service.js';

describe('RepositoryStarService', () => {
  let service: RepositoryStarService;

  const prisma = {
    user: {
      findUnique: vi.fn(),
    },
    developerRepository: {
      findFirst: vi.fn(),
    },
    repositoryStar: {
      create: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      delete: vi.fn(),
      findMany: vi.fn(),
    },
  };

  const activeUser = {
    id: 'user-1',
    role: UserRole.COMPANY,
    status: AccountStatus.ACTIVE,
    emailVerified: true,
    freelancerProfile: null,
  };

  const publicRepository = {
    id: 'repository-1',
    name: 'Test Repository',
    slug: 'test-repository',
    description: 'A test repository',
    freelancerProfile: {
      userId: 'freelancer-1',
      headline: 'Backend Developer',
      professionalTitle: 'Software Developer',
      profilePhotoUrl: null,
      country: 'Kenya',
      city: 'Nairobi',
    },
    _count: {
      stars: 4,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    service = new RepositoryStarService(
      prisma as unknown as PrismaService,
    );

    prisma.user.findUnique.mockResolvedValue(activeUser);

    prisma.developerRepository.findFirst.mockResolvedValue(
      publicRepository,
    );

    prisma.repositoryStar.create.mockResolvedValue({
      id: 'star-1',
    });

    prisma.repositoryStar.count.mockResolvedValue(5);

    prisma.repositoryStar.findUnique.mockResolvedValue({
      id: 'star-1',
      userId: 'user-1',
      repositoryId: 'repository-1',
    });

    prisma.repositoryStar.delete.mockResolvedValue({
      id: 'star-1',
    });

    prisma.repositoryStar.findMany.mockResolvedValue([]);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('starRepository', () => {
    it('should successfully star a public repository', async () => {
      const result = await service.starRepository(
        'user-1',
        'test-repository',
      );

      expect(prisma.repositoryStar.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-1',
          repositoryId: 'repository-1',
        },
      });

      expect(result).toEqual({
        message: 'Repository starred successfully.',
        repositoryId: 'repository-1',
        slug: 'test-repository',
        isStarred: true,
        starCount: 5,
      });
    });

    it('should reject duplicate stars', async () => {
      prisma.repositoryStar.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError(
          'Unique constraint failed',
          {
            code: 'P2002',
            clientVersion: '7.10.1',
          },
        ),
      );

      await expect(
        service.starRepository('user-1', 'test-repository'),
      ).rejects.toThrow(
        'You have already starred this repository.',
      );
    });

    it('should prevent freelancers from starring their own repositories', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeUser,
        role: UserRole.FREELANCER,
        freelancerProfile: {
          id: 'profile-1',
        },
      });

      prisma.developerRepository.findFirst.mockResolvedValue({
        ...publicRepository,
        freelancerProfile: {
          ...publicRepository.freelancerProfile,
          userId: 'user-1',
        },
      });

      await expect(
        service.starRepository('user-1', 'test-repository'),
      ).rejects.toThrow(
        'You cannot star your own repository.',
      );

      expect(prisma.repositoryStar.create).not.toHaveBeenCalled();
    });

    it('should reject repositories that are not publicly accessible', async () => {
      prisma.developerRepository.findFirst.mockResolvedValue(null);

      await expect(
        service.starRepository('user-1', 'private-repository'),
      ).rejects.toThrow('Public repository not found.');

      expect(prisma.repositoryStar.create).not.toHaveBeenCalled();
    });

    it('should reject inactive accounts', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeUser,
        status: AccountStatus.SUSPENDED,
      });

      await expect(
        service.starRepository('user-1', 'test-repository'),
      ).rejects.toThrow(
        'Your account must be active and verified.',
      );

      expect(
        prisma.developerRepository.findFirst,
      ).not.toHaveBeenCalled();
    });
  });

  describe('unstarRepository', () => {
    it('should successfully remove a repository star', async () => {
      prisma.repositoryStar.count.mockResolvedValue(4);

      const result = await service.unstarRepository(
        'user-1',
        'test-repository',
      );

      expect(prisma.repositoryStar.delete).toHaveBeenCalledWith({
        where: {
          userId_repositoryId: {
            userId: 'user-1',
            repositoryId: 'repository-1',
          },
        },
      });

      expect(result).toEqual({
        message: 'Repository star removed successfully.',
        repositoryId: 'repository-1',
        slug: 'test-repository',
        isStarred: false,
        starCount: 4,
      });
    });

    it('should reject removal when the user has not starred the repository', async () => {
      prisma.repositoryStar.findUnique.mockResolvedValue(null);

      await expect(
        service.unstarRepository('user-1', 'test-repository'),
      ).rejects.toThrow(
        'You have not starred this repository.',
      );

      expect(prisma.repositoryStar.delete).not.toHaveBeenCalled();
    });
  });

  describe('getMyStarredRepositories', () => {
    it('should return the repositories starred by the user', async () => {
      const stars = [
        {
          createdAt: new Date('2026-12-01T10:00:00Z'),
          repository: {
            id: 'repository-1',
            name: 'Test Repository',
            slug: 'test-repository',
            description: 'A test repository',
            freelancerProfile: {
              headline: 'Backend Developer',
              professionalTitle: 'Software Developer',
              profilePhotoUrl: null,
              country: 'Kenya',
              city: 'Nairobi',
            },
            _count: {
              stars: 5,
            },
          },
        },
      ];

      prisma.repositoryStar.findMany.mockResolvedValue(stars);

      const result = await service.getMyStarredRepositories(
        'user-1',
      );

      expect(prisma.repositoryStar.findMany).toHaveBeenCalledWith({
        where: {
          userId: 'user-1',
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
        select: expect.any(Object),
      });

      expect(result.total).toBe(1);
      expect(result.data[0].slug).toBe('test-repository');
      expect(result.data[0].starredAt).toEqual(stars[0].createdAt);
    });

    it('should return an empty list when the user has no stars', async () => {
      prisma.repositoryStar.findMany.mockResolvedValue([]);

      const result = await service.getMyStarredRepositories(
        'user-1',
      );

      expect(result).toEqual({
        total: 0,
        data: [],
      });
    });
  });
});
