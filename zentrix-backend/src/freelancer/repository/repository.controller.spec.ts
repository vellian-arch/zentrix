
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RepositoryController } from './repository.controller.js';

describe('RepositoryController', () => {
  let controller: RepositoryController;
  let repositoryService: any;

  const userId = 'user-1';
  const projectId = 'project-1';

  const req = {
    user: {
      id: userId,
    },
  };

  beforeEach(() => {
    repositoryService = {
      createRepository: vi.fn().mockResolvedValue({ id: 'repository-1' }),
      getMyRepository: vi.fn().mockResolvedValue({ id: 'repository-1' }),
      updateRepository: vi.fn().mockResolvedValue({ id: 'repository-1' }),
      createProject: vi.fn().mockResolvedValue({ id: projectId }),
      getMyProjects: vi.fn().mockResolvedValue([]),
      getMyProject: vi.fn().mockResolvedValue({ id: projectId }),
      updateProject: vi.fn().mockResolvedValue({ id: projectId }),
      deleteProject: vi.fn().mockResolvedValue({
        message: 'Repository project deleted successfully.',
      }),
    };

    controller = new RepositoryController(repositoryService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should create a repository for the authenticated user', async () => {
    const dto = { name: 'My Repository' };

    await expect(
      controller.createRepository(req, dto as any),
    ).resolves.toEqual({ id: 'repository-1' });

    expect(repositoryService.createRepository).toHaveBeenCalledWith(
      userId,
      dto,
    );
  });

  it('should get the authenticated user repository', async () => {
    await expect(
      controller.getMyRepository(req),
    ).resolves.toEqual({ id: 'repository-1' });

    expect(repositoryService.getMyRepository).toHaveBeenCalledWith(userId);
  });

  it('should update the authenticated user repository', async () => {
    const dto = { name: 'Updated Repository' };

    await expect(
      controller.updateRepository(req, dto as any),
    ).resolves.toEqual({ id: 'repository-1' });

    expect(repositoryService.updateRepository).toHaveBeenCalledWith(
      userId,
      dto,
    );
  });

  it('should create a project for the authenticated user', async () => {
    const dto = {
      title: 'My Project',
      description: 'A test project',
    };

    await expect(
      controller.createProject(req, dto as any),
    ).resolves.toEqual({ id: projectId });

    expect(repositoryService.createProject).toHaveBeenCalledWith(
      userId,
      dto,
    );
  });

  it('should get the authenticated user projects', async () => {
    await expect(
      controller.getMyProjects(req),
    ).resolves.toEqual([]);

    expect(repositoryService.getMyProjects).toHaveBeenCalledWith(userId);
  });

  it('should get a specific project for the authenticated user', async () => {
    await expect(
      controller.getMyProject(req, projectId),
    ).resolves.toEqual({ id: projectId });

    expect(repositoryService.getMyProject).toHaveBeenCalledWith(
      userId,
      projectId,
    );
  });

  it('should update a specific project for the authenticated user', async () => {
    const dto = { title: 'Updated Project' };

    await expect(
      controller.updateProject(req, projectId, dto as any),
    ).resolves.toEqual({ id: projectId });

    expect(repositoryService.updateProject).toHaveBeenCalledWith(
      userId,
      projectId,
      dto,
    );
  });

  it('should delete a specific project for the authenticated user', async () => {
    const result = {
      message: 'Repository project deleted successfully.',
    };

    await expect(
      controller.deleteProject(req, projectId),
    ).resolves.toEqual(result);

    expect(repositoryService.deleteProject).toHaveBeenCalledWith(
      userId,
      projectId,
    );
  });
});
