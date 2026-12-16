import 'reflect-metadata';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  JobApplicationStatus,
  UserRole,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';

import { FreelancerApplicationDashboardService } from './freelancer-application-dashboard.service.js';

describe('FreelancerApplicationDashboardService', () => {
  let service: FreelancerApplicationDashboardService;

  const prisma = {
    jobApplication: {
      findMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  const application = {
    id: 'application-1',
    userId: 'user-1',
    jobId: 'job-1',
    status: JobApplicationStatus.PENDING,
    submittedAt: new Date('2026-12-03T08:00:00Z'),
    job: {
      id: 'job-1',
      title: 'Backend Developer',
      organization: {
        id: 'organization-1',
        name: 'Test Organization',
        slug: 'test-organization',
      },
      requiredSkills: [],
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    service = new FreelancerApplicationDashboardService(
      prisma as unknown as PrismaService,
    );

    prisma.jobApplication.findMany.mockResolvedValue([application]);
    prisma.jobApplication.count.mockResolvedValue(1);
    prisma.jobApplication.findFirst.mockResolvedValue(application);

    prisma.$transaction.mockImplementation(
      async (operations: Promise<unknown>[]) =>
        Promise.all(operations),
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findMyApplications', () => {
    it('should return the freelancer applications successfully', async () => {
      const result = await service.findMyApplications(
        'user-1',
        UserRole.FREELANCER,
      );

      expect(prisma.jobApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId: 'user-1',
          },
          skip: 0,
          take: 20,
          orderBy: {
            submittedAt: 'desc',
          },
        }),
      );

      expect(prisma.jobApplication.count).toHaveBeenCalledWith({
        where: {
          userId: 'user-1',
        },
      });

      expect(result.items).toEqual([application]);

      expect(result.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      });
    });

    it('should reject users who are not freelancers', async () => {
      await expect(
        service.findMyApplications(
          'user-1',
          UserRole.COMPANY,
        ),
      ).rejects.toThrow(
        'Only freelancers can access this resource.',
      );

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it.each([
      [0, 20],
      [-1, 20],
      [1.5, 20],
      [Number.MAX_SAFE_INTEGER + 1, 20],
      [1, 0],
      [1, -1],
      [1, 101],
      [1, 1.5],
      [1, Number.MAX_SAFE_INTEGER + 1],
    ])('should reject invalid pagination values page=%s limit=%s', async (page, limit) => {
      await expect(
        service.findMyApplications(
          'user-1',
          UserRole.FREELANCER,
          page,
          limit,
        ),
      ).rejects.toThrow('Invalid pagination parameters.');

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('should reject pagination offsets outside the safe integer range', async () => {
      await expect(
        service.findMyApplications(
          'user-1',
          UserRole.FREELANCER,
          Number.MAX_SAFE_INTEGER,
          100,
        ),
      ).rejects.toThrow('Invalid pagination parameters.');

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('should accept the maximum page size of 100', async () => {
      await service.findMyApplications(
        'user-1',
        UserRole.FREELANCER,
        1,
        100,
      );

      expect(prisma.jobApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 100,
        }),
      );
    });

    it('should filter applications by status', async () => {
      await service.findMyApplications(
        'user-1',
        UserRole.FREELANCER,
        1,
        20,
        JobApplicationStatus.PENDING,
      );

      expect(prisma.jobApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId: 'user-1',
            status: JobApplicationStatus.PENDING,
          },
        }),
      );
    });

    it('should reject invalid application statuses', async () => {
      await expect(
        service.findMyApplications(
          'user-1',
          UserRole.FREELANCER,
          1,
          20,
          'INVALID_STATUS' as JobApplicationStatus,
        ),
      ).rejects.toThrow('Invalid application status.');

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('should filter applications by job title and organization name', async () => {
      await service.findMyApplications(
        'user-1',
        UserRole.FREELANCER,
        1,
        20,
        undefined,
        'Backend',
      );

      expect(prisma.jobApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId: 'user-1',
            OR: [
              {
                job: {
                  title: {
                    contains: 'Backend',
                    mode: 'insensitive',
                  },
                },
              },
              {
                job: {
                  organization: {
                    name: {
                      contains: 'Backend',
                      mode: 'insensitive',
                    },
                  },
                },
              },
              {
                job: {
                  individualClient: {
                    firstName: {
                      contains: 'Backend',
                      mode: 'insensitive',
                    },
                  },
                },
              },
              {
                job: {
                  individualClient: {
                    lastName: {
                      contains: 'Backend',
                      mode: 'insensitive',
                    },
                  },
                },
              },
            ],
          },
        }),
      );
    });

    it('should trim search terms before filtering', async () => {
      await service.findMyApplications(
        'user-1',
        UserRole.FREELANCER,
        1,
        20,
        undefined,
        '  Backend  ',
      );

      expect(prisma.jobApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              {
                job: {
                  title: {
                    contains: 'Backend',
                    mode: 'insensitive',
                  },
                },
              },
              {
                job: {
                  organization: {
                    name: {
                      contains: 'Backend',
                      mode: 'insensitive',
                    },
                  },
                },
              },
              {
                job: {
                  individualClient: {
                    firstName: {
                      contains: 'Backend',
                      mode: 'insensitive',
                    },
                  },
                },
              },
              {
                job: {
                  individualClient: {
                    lastName: {
                      contains: 'Backend',
                      mode: 'insensitive',
                    },
                  },
                },
              },
            ],
          }),
        }),
      );
    });

    it('should reject search terms longer than 100 characters', async () => {
      await expect(
        service.findMyApplications(
          'user-1',
          UserRole.FREELANCER,
          1,
          20,
          undefined,
          'a'.repeat(101),
        ),
      ).rejects.toThrow('Search term is too long.');

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('should use the requested pagination offset', async () => {
      await service.findMyApplications(
        'user-1',
        UserRole.FREELANCER,
        3,
        10,
      );

      expect(prisma.jobApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 20,
          take: 10,
        }),
      );
    });

    it('should isolate queries to the authenticated freelancer', async () => {
      await service.findMyApplications(
        'user-1',
        UserRole.FREELANCER,
      );

      expect(prisma.jobApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'user-1',
          }),
        }),
      );
    });

    it('should execute list and count queries in a transaction', async () => {
      await service.findMyApplications(
        'user-1',
        UserRole.FREELANCER,
      );

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.jobApplication.findMany).toHaveBeenCalledTimes(1);
      expect(prisma.jobApplication.count).toHaveBeenCalledTimes(1);
    });
  });

  describe('findMyApplication', () => {
    it('should return an application owned by the freelancer', async () => {
      const result = await service.findMyApplication(
        'user-1',
        UserRole.FREELANCER,
        'application-1',
      );

      expect(prisma.jobApplication.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'application-1',
            userId: 'user-1',
          },
        }),
      );

      expect(result).toEqual(application);
    });

    it('should reject users who are not freelancers', async () => {
      await expect(
        service.findMyApplication(
          'user-1',
          UserRole.COMPANY,
          'application-1',
        ),
      ).rejects.toThrow(
        'Only freelancers can access this resource.',
      );

      expect(prisma.jobApplication.findFirst).not.toHaveBeenCalled();
    });

    it('should not expose applications belonging to another user', async () => {
      prisma.jobApplication.findFirst.mockResolvedValue(null);

      await expect(
        service.findMyApplication(
          'user-1',
          UserRole.FREELANCER,
          'application-1',
        ),
      ).rejects.toThrow('Application not found.');

      expect(prisma.jobApplication.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'application-1',
            userId: 'user-1',
          },
        }),
      );
    });
  });
});

