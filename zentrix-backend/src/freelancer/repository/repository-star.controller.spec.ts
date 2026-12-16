
import 'reflect-metadata';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { RepositoryStarController } from './repository-star.controller.js';
import { RepositoryStarService } from './repository-star.service.js';

describe('RepositoryStarController', () => {
  let controller: RepositoryStarController;

  const repositoryStarService = {
    starRepository: vi.fn(),
    unstarRepository: vi.fn(),
    getMyStarredRepositories: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    controller = new RepositoryStarController(
      repositoryStarService as unknown as RepositoryStarService,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('starRepository', () => {
    it('should pass the authenticated user ID and repository slug to the service', async () => {
      const req = {
        user: {
          id: 'user-1',
        },
      };

      const response = {
        message: 'Repository starred successfully.',
        repositoryId: 'repository-1',
        slug: 'test-repository',
        isStarred: true,
        starCount: 5,
      };

      repositoryStarService.starRepository.mockResolvedValue(
        response,
      );

      const result = await controller.starRepository(
        req,
        'test-repository',
      );

      expect(
        repositoryStarService.starRepository,
      ).toHaveBeenCalledWith(
        'user-1',
        'test-repository',
      );

      expect(result).toEqual(response);
    });
  });

  describe('unstarRepository', () => {
    it('should pass the authenticated user ID and repository slug to the service', async () => {
      const req = {
        user: {
          id: 'user-1',
        },
      };

      const response = {
        message: 'Repository star removed successfully.',
        repositoryId: 'repository-1',
        slug: 'test-repository',
        isStarred: false,
        starCount: 4,
      };

      repositoryStarService.unstarRepository.mockResolvedValue(
        response,
      );

      const result = await controller.unstarRepository(
        req,
        'test-repository',
      );

      expect(
        repositoryStarService.unstarRepository,
      ).toHaveBeenCalledWith(
        'user-1',
        'test-repository',
      );

      expect(result).toEqual(response);
    });
  });

  describe('getMyStarredRepositories', () => {
    it('should retrieve the authenticated user starred repositories', async () => {
      const req = {
        user: {
          id: 'user-1',
        },
      };

      const response = {
        total: 1,
        data: [
          {
            id: 'repository-1',
            name: 'Test Repository',
            slug: 'test-repository',
          },
        ],
      };

      repositoryStarService.getMyStarredRepositories.mockResolvedValue(
        response,
      );

      const result = await controller.getMyStarredRepositories(
        req,
      );

      expect(
        repositoryStarService.getMyStarredRepositories,
      ).toHaveBeenCalledWith('user-1');

      expect(result).toEqual(response);
    });

    it('should return an empty list when no repositories are starred', async () => {
      const req = {
        user: {
          id: 'user-1',
        },
      };

      const response = {
        total: 0,
        data: [],
      };

      repositoryStarService.getMyStarredRepositories.mockResolvedValue(
        response,
      );

      await expect(
        controller.getMyStarredRepositories(req),
      ).resolves.toEqual(response);
    });
  });
});
