import { Test, TestingModule } from '@nestjs/testing';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';
import { JobActivityService } from './job-activity.service.js';
import { JobActivityController } from './job-activity.controller.js';

describe('JobActivityController', () => {
  let controller: JobActivityController;

  const jobActivityService = {
    findJobActivity: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [JobActivityController],
      providers: [
        {
          provide: JobActivityService,
          useValue: jobActivityService,
        },
      ],
    }).compile();

    controller = module.get<JobActivityController>(
      JobActivityController,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should apply JwtAuthGuard to the controller', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      JobActivityController,
    );

    expect(guards).toContain(JwtAuthGuard);
  });

  it('should pass the authenticated user ID, organization ID, job ID, page and limit to the service', async () => {
    const expectedResult = {
      data: [],
      pagination: {
        page: 2,
        limit: 15,
        total: 0,
        totalPages: 0,
      },
    };

    jobActivityService.findJobActivity.mockResolvedValue(
      expectedResult,
    );

    const result = await controller.findJobActivity(
      { user: { userId: 'user-123' } },
      'organization-123',
      'job-123',
      2,
      15,
    );

    expect(jobActivityService.findJobActivity).toHaveBeenCalledWith(
      'user-123',
      'organization-123',
      'job-123',
      2,
      15,
    );

    expect(result).toEqual(expectedResult);
  });

  it('should pass the default pagination values supplied by the route pipes', async () => {
    jobActivityService.findJobActivity.mockResolvedValue({
      data: [],
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      },
    });

    await controller.findJobActivity(
      { user: { userId: 'user-123' } },
      'organization-123',
      'job-123',
      1,
      20,
    );

    expect(jobActivityService.findJobActivity).toHaveBeenCalledWith(
      'user-123',
      'organization-123',
      'job-123',
      1,
      20,
    );
  });

  it('should return the service result', async () => {
    const expectedResult = { data: [{ id: 'activity-1' }] };

    jobActivityService.findJobActivity.mockResolvedValue(
      expectedResult,
    );

    await expect(
      controller.findJobActivity(
        { user: { userId: 'user-123' } },
        'organization-123',
        'job-123',
        1,
        20,
      ),
    ).resolves.toEqual(expectedResult);
  });

  it('should propagate service errors', async () => {
    const error = new Error('Activity retrieval failed');

    jobActivityService.findJobActivity.mockRejectedValue(error);

    await expect(
      controller.findJobActivity(
        { user: { userId: 'user-123' } },
        'organization-123',
        'job-123',
        1,
        20,
      ),
    ).rejects.toThrow('Activity retrieval failed');
  });
});