import 'reflect-metadata';


import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  RepositoryVisibility,
  RepositoryProjectStatus,
  UserRole,
  AccountStatus,
} from '../../generated/prisma/client.js';

import {
  RepositorySortBy,
  SearchRepositoriesDto,
} from './dto/search-repositories.dto.js';

import { RepositoryDiscoveryService } from './repository-discovery.service.js';

describe('RepositoryDiscoveryService', () => {
  let service: RepositoryDiscoveryService;

  const prisma = {
    developerRepository: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    service = new RepositoryDiscoveryService(
      prisma as any,
    );

    prisma.developerRepository.findMany.mockResolvedValue([]);
    prisma.developerRepository.count.mockResolvedValue(0);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should search public repositories using default pagination', async () => {
    const repositories = [
      {
        id: 'repository-1',
        name: 'Backend Repository',
        slug: 'backend-repository',
      },
    ];

    prisma.developerRepository.findMany.mockResolvedValue(
      repositories,
    );

    prisma.developerRepository.count.mockResolvedValue(1);

    const result = await service.searchRepositories({});

    expect(result.data).toEqual(repositories);

    expect(result.pagination).toEqual({
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });

    expect(
      prisma.developerRepository.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: {
          updatedAt: 'desc',
        },
      }),
    );
  });

  it('should only discover public repositories belonging to eligible freelancers', async () => {
    await service.searchRepositories({});

    expect(
      prisma.developerRepository.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          visibility: RepositoryVisibility.PUBLIC,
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

  it('should filter repositories by name or description', async () => {
    await service.searchRepositories({
      search: 'backend',
    });

    expect(
      prisma.developerRepository.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            {
              name: {
                contains: 'backend',
                mode: 'insensitive',
              },
            },
            {
              description: {
                contains: 'backend',
                mode: 'insensitive',
              },
            },
          ],
        }),
      }),
    );
  });

  it('should filter repositories by programming language', async () => {
    await service.searchRepositories({
      language: 'TypeScript',
    });

    expect(
      prisma.developerRepository.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          projects: {
            some: expect.objectContaining({
              status: RepositoryProjectStatus.ACTIVE,
              visibility: RepositoryVisibility.PUBLIC,
              primaryLanguage: {
                contains: 'TypeScript',
                mode: 'insensitive',
              },
            }),
          },
        }),
      }),
    );
  });

  it('should filter repositories by technology', async () => {
    await service.searchRepositories({
      technology: 'NestJS',
    });

    expect(
      prisma.developerRepository.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          projects: {
            some: expect.objectContaining({
              technologies: {
                some: {
                  technology: {
                    is: {
                      name: {
                        contains: 'NestJS',
                        mode: 'insensitive',
                      },
                    },
                  },
                },
              },
            }),
          },
        }),
      }),
    );
  });

  it('should filter repositories by country and city', async () => {
    await service.searchRepositories({
      country: 'Kenya',
      city: 'Nairobi',
    });

    expect(
      prisma.developerRepository.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          freelancerProfile: {
            is: {
              profileVisibility: true,
              country: {
                contains: 'Kenya',
                mode: 'insensitive',
              },
              city: {
                contains: 'Nairobi',
                mode: 'insensitive',
              },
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

  it('should apply pagination correctly', async () => {
    await service.searchRepositories({
      page: 3,
      limit: 10,
    });

    expect(
      prisma.developerRepository.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,
        take: 10,
      }),
    );
  });

  it('should calculate pagination metadata correctly', async () => {
    prisma.developerRepository.count.mockResolvedValue(45);

    const result = await service.searchRepositories({
      page: 2,
      limit: 10,
    });

    expect(result.pagination).toEqual({
      total: 45,
      page: 2,
      limit: 10,
      totalPages: 5,
      hasNextPage: true,
      hasPreviousPage: true,
    });
  });

  it('should sort repositories by name ascending', async () => {
    await service.searchRepositories({
      sortBy: RepositorySortBy.NAME_ASC,
    });

    expect(
      prisma.developerRepository.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: {
          name: 'asc',
        },
      }),
    );
  });

  it('should sort repositories by oldest first', async () => {
    await service.searchRepositories({
      sortBy: RepositorySortBy.OLDEST,
    });

    expect(
      prisma.developerRepository.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: {
          createdAt: 'asc',
        },
      }),
    );
  });

  it('should exclude non-public projects from repository project counts', async () => {
    await service.searchRepositories({});

    expect(
      prisma.developerRepository.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          _count: {
            select: {
              projects: {
                where: {
                  status: RepositoryProjectStatus.ACTIVE,
                  visibility: RepositoryVisibility.PUBLIC,
                },
              },
            },
          },
        }),
      }),
    );
  });

  it('should return empty results when no repositories match', async () => {
    const result = await service.searchRepositories({
      search: 'nonexistent',
    });

    expect(result.data).toEqual([]);
    expect(result.pagination.total).toBe(0);
    expect(result.pagination.totalPages).toBe(0);
    expect(result.pagination.hasNextPage).toBe(false);
  });
});

