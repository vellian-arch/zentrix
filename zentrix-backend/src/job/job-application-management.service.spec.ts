import 'reflect-metadata';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { JobApplicationStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { JobApplicationManagementService } from './job-application-management.service.js';

describe('JobApplicationManagementService', () => {
  let service: JobApplicationManagementService;

  const prisma = {
    organizationMember: {
      findFirst: vi.fn(),
    },
    job: {
      findFirst: vi.fn(),
    },
    jobApplication: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
    },
    freelancerProfile: {
      findMany: vi.fn(),
    },
  };

  const job = {
    id: 'job-1',
    title: 'Backend Developer',
    status: 'PUBLISHED',
  };

  const application = {
    id: 'application-1',
    jobId: 'job-1',
    userId: 'freelancer-1',
    status: JobApplicationStatus.PENDING,
    submittedAt: new Date('2026-12-03T08:00:00Z'),
    user: {
      id: 'freelancer-1',
      firstName: 'Test',
      lastName: 'Freelancer',
      email: 'freelancer@example.com',
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    service = new JobApplicationManagementService(
      prisma as unknown as PrismaService,
    );

    prisma.job.findFirst.mockResolvedValue(job);
    prisma.jobApplication.findMany.mockResolvedValue([application]);
    prisma.jobApplication.findFirst.mockResolvedValue(application);
    prisma.jobApplication.count.mockResolvedValue(1);
    prisma.freelancerProfile.findMany.mockResolvedValue([]);
  });

  describe('findIndividualClientJobApplications', () => {
    it('should return applications for a job owned by the individual client', async () => {
      const result = await service.findIndividualClientJobApplications(
        'client-1',
        'job-1',
      );

      expect(prisma.job.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'job-1',
          individualClientId: 'client-1',
        },
        select: {
          id: true,
          title: true,
          status: true,
        },
      });

      expect(prisma.jobApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            jobId: 'job-1',
          },
        }),
      );

      expect(result.job).toEqual(job);
      expect(result.items).toHaveLength(1);
      expect(result.items[0].freelancerProfile).toBeNull();
      expect(result.pagination.total).toBe(1);
    });

    it('should reject access to another individual client job', async () => {
      prisma.job.findFirst.mockResolvedValue(null);

      await expect(
        service.findIndividualClientJobApplications(
          'client-1',
          'job-2',
        ),
      ).rejects.toThrow('Job not found.');

      expect(prisma.jobApplication.findMany).not.toHaveBeenCalled();
    });

    it('should filter applications by status', async () => {
      await service.findIndividualClientJobApplications(
        'client-1',
        'job-1',
        1,
        20,
        JobApplicationStatus.PENDING,
      );

      expect(prisma.jobApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            jobId: 'job-1',
            status: JobApplicationStatus.PENDING,
          },
        }),
      );
    });

    it('should reject invalid pagination parameters', async () => {
      await expect(
        service.findIndividualClientJobApplications(
          'client-1',
          'job-1',
          0,
          20,
        ),
      ).rejects.toThrow(
        'Page and limit must be positive integers.',
      );

      expect(prisma.jobApplication.findMany).not.toHaveBeenCalled();
    });
  });

  describe('findIndividualClientJobApplication', () => {
    it('should return an application belonging to the individual client job', async () => {
      const result = await service.findIndividualClientJobApplication(
        'client-1',
        'job-1',
        'application-1',
      );

      expect(prisma.job.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'job-1',
            individualClientId: 'client-1',
          },
        }),
      );

      expect(prisma.jobApplication.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'application-1',
            jobId: 'job-1',
          },
        }),
      );

      expect(result.job).toEqual(job);
      expect(result.application.id).toBe('application-1');
      expect(result.application.freelancerProfile).toBeNull();
    });

    it('should reject access to another individual client job', async () => {
      prisma.job.findFirst.mockResolvedValue(null);

      await expect(
        service.findIndividualClientJobApplication(
          'client-1',
          'job-2',
          'application-1',
        ),
      ).rejects.toThrow('Job not found.');

      expect(prisma.jobApplication.findFirst).not.toHaveBeenCalled();
    });

    it('should return not found when the application does not belong to the job', async () => {
      prisma.jobApplication.findFirst.mockResolvedValue(null);

      await expect(
        service.findIndividualClientJobApplication(
          'client-1',
          'job-1',
          'application-2',
        ),
      ).rejects.toThrow('Application not found for this job.');
    });
  });
});