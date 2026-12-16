
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  OrganizationMemberRole,
  OrganizationMemberStatus,
} from '../generated/prisma/client.js';

import { JobActivityService } from './job-activity.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('JobActivityService', () => {
  let service: JobActivityService;

  const prisma = {
    organizationMember: {
      findFirst: vi.fn(),
    },
    job: {
      findFirst: vi.fn(),
    },
    organizationActivityLog: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  const membership = {
    role: OrganizationMemberRole.MANAGER,
  };

  const job = {
    id: 'job-1',
    title: 'Backend Developer',
  };

  const activity = {
    id: 'activity-1',
    actorId: 'actor-1',
    actorName: 'Manager',
    action: 'APPLICATION_STATUS_UPDATED',
    description: 'Application status changed.',
    entityType: 'JOB_APPLICATION',
    entityId: 'application-1',
    metadata: {
      jobId: 'job-1',
      jobTitle: 'Backend Developer',
      applicationId: 'application-1',
      applicantId: 'private-user-id',
      applicantEmail: 'private@example.com',
      previousStatus: 'PENDING',
      newStatus: 'ACCEPTED',
      agreedAmount: 5000,
      currency: 'KES',
      paymentAgreementCreated: true,
      unexpectedSecret: 'must-not-leak',
    },
    createdAt: new Date('2026-12-03T08:00:00.000Z'),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    prisma.organizationMember.findFirst.mockResolvedValue(membership);
    prisma.job.findFirst.mockResolvedValue(job);
    prisma.organizationActivityLog.findMany.mockResolvedValue([activity]);
    prisma.organizationActivityLog.count.mockResolvedValue(1);

    prisma.$transaction.mockImplementation(
      async (queries: Promise<unknown>[]) => Promise.all(queries),
    );

    service = new JobActivityService(
      prisma as unknown as PrismaService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should require an active organization membership', async () => {
    prisma.organizationMember.findFirst.mockResolvedValue(null);

    await expect(
      service.findJobActivity('user-1', 'org-1', 'job-1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('should query membership using user, organization, and active status', async () => {
    await service.findJobActivity('user-1', 'org-1', 'job-1');

    expect(prisma.organizationMember.findFirst).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        organizationId: 'org-1',
        status: OrganizationMemberStatus.ACTIVE,
      },
      select: {
        role: true,
      },
    });
  });

  it.each([
    OrganizationMemberRole.MEMBER,
  ])('should reject members without management permissions', async (role) => {
    prisma.organizationMember.findFirst.mockResolvedValue({ role });

    await expect(
      service.findJobActivity('user-1', 'org-1', 'job-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it.each([
    OrganizationMemberRole.OWNER,
    OrganizationMemberRole.ADMIN,
    OrganizationMemberRole.MANAGER,
  ])('should allow authorized organization managers: %s', async (role) => {
    prisma.organizationMember.findFirst.mockResolvedValue({ role });

    await expect(
      service.findJobActivity('user-1', 'org-1', 'job-1'),
    ).resolves.toBeDefined();
  });

  it('should reject a job that does not belong to the organization', async () => {
    prisma.job.findFirst.mockResolvedValue(null);

    await expect(
      service.findJobActivity('user-1', 'org-1', 'job-1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('should scope job lookup to the requested organization', async () => {
    await service.findJobActivity('user-1', 'org-1', 'job-1');

    expect(prisma.job.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'job-1',
        organizationId: 'org-1',
      },
      select: {
        id: true,
        title: true,
      },
    });
  });

  it.each([
    [0, 20],
    [-1, 20],
    [1.5, 20],
    [Number.MAX_SAFE_INTEGER + 1, 20],
    [1, 0],
    [1, -1],
    [1, 1.5],
    [1, Number.MAX_SAFE_INTEGER + 1],
  ])('should reject invalid pagination values: page=%s limit=%s', async (page, limit) => {
    await expect(
      service.findJobActivity('user-1', 'org-1', 'job-1', page, limit),
    ).rejects.toThrow(BadRequestException);
  });

  it('should reject pagination offsets outside the safe integer range', async () => {
    await expect(
      service.findJobActivity(
        'user-1',
        'org-1',
        'job-1',
        Number.MAX_SAFE_INTEGER,
        100,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('should cap the requested limit at 100', async () => {
    await service.findJobActivity('user-1', 'org-1', 'job-1', 1, 500);

    expect(prisma.organizationActivityLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 100,
        skip: 0,
      }),
    );
  });

  it('should retrieve job and application activities scoped to the organization and job', async () => {
    await service.findJobActivity('user-1', 'org-1', 'job-1');

    expect(prisma.organizationActivityLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId: 'org-1',
          OR: [
            {
              entityType: 'JOB',
              entityId: 'job-1',
            },
            {
              entityType: 'JOB_APPLICATION',
              metadata: {
                path: ['jobId'],
                equals: 'job-1',
              },
            },
          ],
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
    );
  });

  it('should remove sensitive and unapproved application metadata', async () => {
    const result = await service.findJobActivity(
      'user-1',
      'org-1',
      'job-1',
    );

    expect(result.data[0].metadata).toEqual({
      jobId: 'job-1',
      jobTitle: 'Backend Developer',
      applicationId: 'application-1',
      previousStatus: 'PENDING',
      newStatus: 'ACCEPTED',
      paymentAgreementCreated: true,
    });
  });

  it('should preserve approved job metadata', async () => {
    prisma.organizationActivityLog.findMany.mockResolvedValue([
      {
        ...activity,
        entityType: 'JOB',
        metadata: {
          title: 'Backend Developer',
          previousStatus: 'DRAFT',
          newStatus: 'PUBLISHED',
          applicantEmail: 'private@example.com',
          secret: 'must-not-leak',
        },
      },
    ]);

    const result = await service.findJobActivity(
      'user-1',
      'org-1',
      'job-1',
    );

    expect(result.data[0].metadata).toEqual({
      title: 'Backend Developer',
      previousStatus: 'DRAFT',
      newStatus: 'PUBLISHED',
    });
  });

  it('should return empty metadata for unsupported entity types', async () => {
    prisma.organizationActivityLog.findMany.mockResolvedValue([
      {
        ...activity,
        entityType: 'OTHER',
      },
    ]);

    const result = await service.findJobActivity(
      'user-1',
      'org-1',
      'job-1',
    );

    expect(result.data[0].metadata).toEqual({});
  });

  it('should return pagination information and the job', async () => {
    const result = await service.findJobActivity(
      'user-1',
      'org-1',
      'job-1',
      2,
      10,
    );

    expect(result).toMatchObject({
      message: 'Job activity retrieved successfully.',
      job,
      pagination: {
        page: 2,
        limit: 10,
        total: 1,
        totalPages: 1,
      },
    });

    expect(prisma.organizationActivityLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
      }),
    );
  });

  it('should execute activity retrieval and count in a transaction', async () => {
    await service.findJobActivity('user-1', 'org-1', 'job-1');

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });
});
