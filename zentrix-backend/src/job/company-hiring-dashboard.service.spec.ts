
import 'reflect-metadata';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  JobStatus,
  JobApplicationStatus,
  OrganizationMemberRole,
  OrganizationMemberStatus,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';
import { CompanyHiringDashboardService } from './company-hiring-dashboard.service.js';

describe('CompanyHiringDashboardService', () => {
  let service: CompanyHiringDashboardService;

  const prisma = {
    organizationMember: {
      findFirst: vi.fn(),
    },
    job: {
      count: vi.fn(),
      groupBy: vi.fn(),
      findMany: vi.fn(),
    },
    jobApplication: {
      count: vi.fn(),
      groupBy: vi.fn(),
      findMany: vi.fn(),
    },
  };

  const userId = 'user-1';
  const organizationId = 'organization-1';

  const membership = {
    id: 'membership-1',
    userId,
    organizationId,
    role: OrganizationMemberRole.MANAGER,
    status: OrganizationMemberStatus.ACTIVE,
  };

  const recentApplication = {
    id: 'application-1',
    submittedAt: new Date(),
    user: {
      id: userId,
      firstName: 'Test',
      lastName: 'Freelancer',
      email: 'freelancer@example.com',
    },
    job: {
      id: 'job-1',
      title: 'Backend Developer',
      status: JobStatus.PUBLISHED,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    service = new CompanyHiringDashboardService(
      prisma as unknown as PrismaService,
    );

    prisma.organizationMember.findFirst.mockResolvedValue(membership);

    prisma.job.count.mockResolvedValue(3);
    prisma.job.groupBy.mockResolvedValue([
      { status: JobStatus.PUBLISHED, _count: { _all: 2 } },
      { status: JobStatus.DRAFT, _count: { _all: 1 } },
    ]);

    prisma.jobApplication.count.mockResolvedValue(8);
    prisma.jobApplication.groupBy.mockResolvedValue([
      { status: JobApplicationStatus.PENDING, _count: { _all: 3 } },
      { status: JobApplicationStatus.UNDER_REVIEW, _count: { _all: 2 } },
      { status: JobApplicationStatus.SHORTLISTED, _count: { _all: 1 } },
      { status: JobApplicationStatus.ACCEPTED, _count: { _all: 1 } },
      { status: JobApplicationStatus.REJECTED, _count: { _all: 1 } },
    ]);

    prisma.jobApplication.findMany
      .mockResolvedValueOnce([recentApplication])
      .mockResolvedValueOnce([]);

    prisma.job.findMany.mockResolvedValue([
      {
        id: 'job-1',
        title: 'Backend Developer',
        status: JobStatus.PUBLISHED,
        createdAt: new Date(),
        publishedAt: new Date(),
        closedAt: null,
        _count: { applications: 5 },
      },
    ]);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getDashboard', () => {
    it('should require an active organization membership', async () => {
      prisma.organizationMember.findFirst.mockResolvedValue(null);

      await expect(
        service.getDashboard(userId, organizationId),
      ).rejects.toThrow('Organization not found or you do not have access to it.');

      expect(prisma.job.count).not.toHaveBeenCalled();
    });

    it('should reject members without hiring manager permissions', async () => {
      prisma.organizationMember.findFirst.mockResolvedValue({
        ...membership,
        role: OrganizationMemberRole.MEMBER,
      });

      await expect(
        service.getDashboard(userId, organizationId),
      ).rejects.toThrow('Only organization owners, administrators, and managers can access the hiring dashboard.');

      expect(prisma.job.count).not.toHaveBeenCalled();
    });

    it.each([
      OrganizationMemberRole.OWNER,
      OrganizationMemberRole.ADMIN,
      OrganizationMemberRole.MANAGER,
    ])('should allow hiring dashboard access for %s', async (role) => {
      prisma.organizationMember.findFirst.mockResolvedValue({
        ...membership,
        role,
      });

      await expect(
        service.getDashboard(userId, organizationId),
      ).resolves.toBeDefined();
    });

    it('should query membership using the authenticated user and organization', async () => {
      await service.getDashboard(userId, organizationId);

      expect(prisma.organizationMember.findFirst).toHaveBeenCalledWith({
        where: {
          userId,
          organizationId,
          status: OrganizationMemberStatus.ACTIVE,
        },
      });
    });

    it('should reject a recent limit below one', async () => {
      await expect(
        service.getDashboard(userId, organizationId, 0),
      ).rejects.toThrow('Recent limit must be a positive integer.');
    });

    it('should reject a non-integer recent limit', async () => {
      await expect(
        service.getDashboard(userId, organizationId, 2.5),
      ).rejects.toThrow('Recent limit must be a positive integer.');
    });

    it('should reject an unsafe integer recent limit', async () => {
      await expect(
        service.getDashboard(
          userId,
          organizationId,
          Number.MAX_SAFE_INTEGER + 1,
        ),
      ).rejects.toThrow('Recent limit must be a positive integer.');
    });

    it('should cap the recent application limit at 50', async () => {
      await service.getDashboard(userId, organizationId, 100);

      expect(prisma.jobApplication.findMany).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          take: 50,
        }),
      );
    });

    it('should scope job and application queries to the organization', async () => {
      await service.getDashboard(userId, organizationId);

      expect(prisma.job.count).toHaveBeenCalledWith({
        where: { organizationId },
      });

      expect(prisma.jobApplication.count).toHaveBeenCalledWith({
        where: {
          job: {
            is: { organizationId },
          },
        },
      });
    });

    it('should return dashboard summary counts', async () => {
      const result = await service.getDashboard(userId, organizationId);

      expect(result.summary).toMatchObject({
        totalJobs: 3,
        publishedJobs: 2,
        draftJobs: 1,
        pausedJobs: 0,
        closedJobs: 0,
        archivedJobs: 0,
        totalApplications: 8,
        openApplications: 6,
        acceptedApplications: 1,
        rejectedApplications: 1,
        withdrawnApplications: 0,
      });
    });

    it('should return job and application status counts', async () => {
      const result = await service.getDashboard(userId, organizationId);

      expect(result.jobsByStatus[JobStatus.PUBLISHED]).toBe(2);
      expect(result.jobsByStatus[JobStatus.DRAFT]).toBe(1);
      expect(result.applicationsByStatus[JobApplicationStatus.PENDING]).toBe(3);
      expect(result.applicationsByStatus[JobApplicationStatus.ACCEPTED]).toBe(1);
    });

    it('should return recent applications', async () => {
      const result = await service.getDashboard(userId, organizationId);

      expect(result.recentApplications).toEqual([recentApplication]);
      expect(prisma.jobApplication.findMany).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          orderBy: { submittedAt: 'desc' },
          take: 10,
        }),
      );
    });

    it('should return job statistics with application counts', async () => {
      const result = await service.getDashboard(userId, organizationId);

      expect(result.jobStatistics).toEqual([
        expect.objectContaining({
          id: 'job-1',
          title: 'Backend Developer',
          status: JobStatus.PUBLISHED,
          totalApplications: 5,
        }),
      ]);
    });

    it('should return a 30-day application trend', async () => {
      const result = await service.getDashboard(userId, organizationId);

      expect(result.applicationTrend).toHaveLength(30);
      expect(result.applicationTrend.every(
        (item) =>
          /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
          item.count === 0,
      )).toBe(true);
    });

    it('should count applications in the daily activity trend', async () => {
      const submittedAt = new Date();

      prisma.jobApplication.findMany
        .mockReset()
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ submittedAt }]);

      const result = await service.getDashboard(userId, organizationId);

      const dateKey = submittedAt.toISOString().slice(0, 10);
      const activity = result.applicationTrend.find(
        (item) => item.date === dateKey,
      );

      expect(activity?.count).toBe(1);
    });

    it('should query recent application dates within the last 30 days', async () => {
      await service.getDashboard(userId, organizationId);

      expect(prisma.jobApplication.findMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          where: expect.objectContaining({
            job: {
              is: { organizationId },
            },
            submittedAt: expect.objectContaining({
              gte: expect.any(Date),
              lte: expect.any(Date),
            }),
          }),
          select: {
            submittedAt: true,
          },
        }),
      );
    });
  });
});
