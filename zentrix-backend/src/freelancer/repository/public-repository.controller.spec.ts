
import { describe, expect, it, beforeEach, vi } from 'vitest';

import { PublicRepositoryController } from './public-repository.controller.js';
import { PublicRepositoryService } from './public-repository.service.js';

describe('PublicRepositoryController', () => {
  let controller: PublicRepositoryController;

  const publicRepositoryService = {
    getPublicRepository: vi.fn(),
    getPublicProjects: vi.fn(),
    getPublicProject: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    controller = new PublicRepositoryController(
      publicRepositoryService as unknown as PublicRepositoryService,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getPublicRepository', () => {
    it('should return the requested public repository', async () => {
      const repository = {
        id: 'repository-id',
        name: 'Test Repository',
        slug: 'test-repository',
      };

      publicRepositoryService.getPublicRepository.mockResolvedValue(
        repository,
      );

      const result = await controller.getPublicRepository(
        'test-repository',
      );

      expect(result).toEqual(repository);

      expect(
        publicRepositoryService.getPublicRepository,
      ).toHaveBeenCalledWith('test-repository');
    });
  });

  describe('getPublicProjects', () => {
    it('should return projects for the requested repository', async () => {
      const projects = [
        {
          id: 'project-id',
          title: 'Test Project',
          slug: 'test-project',
        },
      ];

      publicRepositoryService.getPublicProjects.mockResolvedValue(
        projects,
      );

      const result = await controller.getPublicProjects(
        'test-repository',
      );

      expect(result).toEqual(projects);

      expect(
        publicRepositoryService.getPublicProjects,
      ).toHaveBeenCalledWith('test-repository');
    });
  });

  describe('getPublicProject', () => {
    it('should return the requested public project', async () => {
      const project = {
        id: 'project-id',
        title: 'Test Project',
        slug: 'test-project',
      };

      publicRepositoryService.getPublicProject.mockResolvedValue(
        project,
      );

      const result = await controller.getPublicProject(
        'test-repository',
        'test-project',
      );

      expect(result).toEqual(project);

      expect(
        publicRepositoryService.getPublicProject,
      ).toHaveBeenCalledWith(
        'test-repository',
        'test-project',
      );
    });
  });
});
