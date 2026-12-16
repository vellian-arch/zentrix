
import 'reflect-metadata';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RepositoryDiscoveryController } from './repository-discovery.controller.js';
import { RepositoryDiscoveryService } from './repository-discovery.service.js';
import { SearchRepositoriesDto } from './dto/search-repositories.dto.js';

describe('RepositoryDiscoveryController', () => {
  let controller: RepositoryDiscoveryController;

  const repositoryDiscoveryService = {
    searchRepositories: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    controller = new RepositoryDiscoveryController(
      repositoryDiscoveryService as unknown as RepositoryDiscoveryService,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should search repositories using the supplied filters', async () => {
    const dto: SearchRepositoriesDto = {
      search: 'backend',
      language: 'TypeScript',
      technology: 'NestJS',
      country: 'Kenya',
      city: 'Nairobi',
      page: 1,
      limit: 20,
    };

    const response = {
      data: [
        {
          id: 'repository-id',
          name: 'Backend Repository',
          slug: 'backend-repository',
        },
      ],
      pagination: {
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    };

    repositoryDiscoveryService.searchRepositories.mockResolvedValue(
      response,
    );

    const result = await controller.searchRepositories(dto);

    expect(result).toEqual(response);

    expect(
      repositoryDiscoveryService.searchRepositories,
    ).toHaveBeenCalledWith(dto);
  });

  it('should support an empty search query', async () => {
    const dto: SearchRepositoriesDto = {};

    const response = {
      data: [],
      pagination: {
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    };

    repositoryDiscoveryService.searchRepositories.mockResolvedValue(
      response,
    );

    const result = await controller.searchRepositories(dto);

    expect(result).toEqual(response);

    expect(
      repositoryDiscoveryService.searchRepositories,
    ).toHaveBeenCalledWith(dto);
  });

  it('should forward pagination and sorting parameters', async () => {
    const dto: SearchRepositoriesDto = {
      page: 3,
      limit: 10,
      sortBy: 'NAME_ASC' as any,
    };

    repositoryDiscoveryService.searchRepositories.mockResolvedValue({
      data: [],
      pagination: {},
    });

    await controller.searchRepositories(dto);

    expect(
      repositoryDiscoveryService.searchRepositories,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 3,
        limit: 10,
        sortBy: 'NAME_ASC',
      }),
    );
  });
});
