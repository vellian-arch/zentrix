
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { HackathonController } from './hackathon.controller.js';
import { HackathonService } from './hackathon.service.js';

describe('HackathonController', () => {
  let controller: HackathonController;

  const hackathonService = {
    create: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    controller = new HackathonController(
      hackathonService as unknown as HackathonService,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should create a hackathon using the authenticated user and organization', async () => {
    const request = {
      user: {
        userId: 'user-uuid',
      },
    };

    const dto = {
      title: 'Global Developer Challenge',
      description:
        'A global hackathon where developers build innovative technology solutions.',
    } as any;

    const expectedResult = {
      id: 'hackathon-uuid',
      title: dto.title,
      organizationId: 'organization-uuid',
      createdById: 'user-uuid',
      status: 'DRAFT',
    };

    hackathonService.create.mockResolvedValue(expectedResult);

    const result = await controller.create(
      request,
      'organization-uuid',
      dto,
    );

    expect(result).toEqual(expectedResult);

    expect(hackathonService.create).toHaveBeenCalledWith(
      'user-uuid',
      'organization-uuid',
      dto,
    );

    expect(hackathonService.create).toHaveBeenCalledOnce();
  });

  it('should propagate service errors', async () => {
    const request = {
      user: {
        userId: 'user-uuid',
      },
    };

    const dto = {} as any;

    hackathonService.create.mockRejectedValue(
      new Error('Organization access denied'),
    );

    await expect(
      controller.create(request, 'organization-uuid', dto),
    ).rejects.toThrow('Organization access denied');
  });
});
