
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
  JobStatus,
  UserRole,
  OrganizationVerificationStatus,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';
import { JobApplicationService } from './job-application.service.js';
import { JobEventNotificationService } from './job-event-notification.service.js';

describe('JobApplicationService', () => {
  let service: JobApplicationService;

  const prisma = {
    freelancerProfile: {
      findUnique: vi.fn(),
    },
    job: {
      findFirst: vi.fn(),
    },
    jobApplication: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
  };

  const notifications = {
    notifyNewApplication: vi.fn(),
  };

  const profile = {
    id: 'profile-1',
    availability: true,
  };

  const job = {
    id: 'job-1',
    title: 'Backend Developer',
    openings: 2,
  };

  const application = {
    id: 'application-1',
    userId: 'user-1',
    jobId: 'job-1',
    status: JobApplicationStatus.PENDING,
    submittedAt: new Date('2026-12-03T08:00:00Z'),
    job: {
      id: 'job-1',
      organizationId: 'organization-1',
      title: 'Backend Developer',
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    service = new JobApplicationService(
      prisma as unknown as PrismaService,
      notifications as unknown as JobEventNotificationService,
    );

    prisma.freelancerProfile.findUnique.mockResolvedValue(profile);
    prisma.job.findFirst.mockResolvedValue(job);
    prisma.jobApplication.findUnique.mockResolvedValue(null);
    prisma.jobApplication.findFirst.mockResolvedValue(null);
    prisma.jobApplication.create.mockResolvedValue(application);
    prisma.jobApplication.updateMany.mockResolvedValue({ count: 1 });
    prisma.user.findUnique.mockResolvedValue({
      firstName: 'Test',
      lastName: 'Freelancer',
    });
    notifications.notifyNewApplication.mockResolvedValue(undefined);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('submitApplication', () => {
    it('should submit a new application successfully', async () => {
      const result = await service.submitApplication(
        'user-1',
        UserRole.FREELANCER,
        'job-1',
        {
          coverLetter: 'I am interested in this position.',
        },
      );

      expect(prisma.job.findFirst).toHaveBeenCalledWith(
  expect.objectContaining({
    where: expect.objectContaining({
      id: 'job-1',
      status: JobStatus.PUBLISHED,
      OR: expect.arrayContaining([
        {
          individualClientId: {
            not: null,
          },
        },
        {
          organization: {
            is: {
              isPublic: true,
              verificationStatus:
                OrganizationVerificationStatus.VERIFIED,
            },
          },
        },
      ]),
    }),
  }),
);
      expect(prisma.jobApplication.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user-1',
            jobId: 'job-1',
            coverLetter: 'I am interested in this position.',
            status: JobApplicationStatus.PENDING,
          }),
        }),
      );

      expect(notifications.notifyNewApplication).toHaveBeenCalled();
      expect(result.message).toBe(
        'Your job application has been submitted successfully.',
      );
    });

    it('should reject users who are not freelancers', async () => {
      await expect(
        service.submitApplication(
          'user-1',
          UserRole.COMPANY,
          'job-1',
          {},
        ),
      ).rejects.toThrow(
        'Only freelancers can submit or withdraw job applications.',
      );

      expect(prisma.freelancerProfile.findUnique).not.toHaveBeenCalled();
    });

    it('should reject users without a freelancer profile', async () => {
      prisma.freelancerProfile.findUnique.mockResolvedValue(null);

      await expect(
        service.submitApplication(
          'user-1',
          UserRole.FREELANCER,
          'job-1',
          {},
        ),
      ).rejects.toThrow(
        'Complete your freelancer profile before applying for jobs.',
      );

      expect(prisma.job.findFirst).not.toHaveBeenCalled();
    });

    it('should reject unavailable freelancer profiles', async () => {
      prisma.freelancerProfile.findUnique.mockResolvedValue({
        ...profile,
        availability: false,
      });

      await expect(
        service.submitApplication(
          'user-1',
          UserRole.FREELANCER,
          'job-1',
          {},
        ),
      ).rejects.toThrow(
        'Your freelancer profile is currently unavailable for work.',
      );

      expect(prisma.job.findFirst).not.toHaveBeenCalled();
    });

    it('should require currency when a proposed budget is supplied', async () => {
      await expect(
        service.submitApplication(
          'user-1',
          UserRole.FREELANCER,
          'job-1',
          {
            proposedBudget: 1000,
          },
        ),
      ).rejects.toThrow(
        'Currency is required when providing a proposed budget.',
      );

      expect(prisma.freelancerProfile.findUnique).not.toHaveBeenCalled();
    });

    it('should reject jobs that are not publicly accepting applications', async () => {
      prisma.job.findFirst.mockResolvedValue(null);

      await expect(
        service.submitApplication(
          'user-1',
          UserRole.FREELANCER,
          'job-1',
          {},
        ),
      ).rejects.toThrow(
        'Job not found or is no longer accepting applications.',
      );

      expect(prisma.jobApplication.create).not.toHaveBeenCalled();
    });

    it('should reject jobs with no openings', async () => {
      prisma.job.findFirst.mockResolvedValue({
        ...job,
        openings: 0,
      });

      await expect(
        service.submitApplication(
          'user-1',
          UserRole.FREELANCER,
          'job-1',
          {},
        ),
      ).rejects.toThrow(
        'This job is no longer accepting applications.',
      );

      expect(prisma.jobApplication.create).not.toHaveBeenCalled();
    });

    it('should reject duplicate applications', async () => {
      prisma.jobApplication.findUnique.mockResolvedValue({
        id: 'application-1',
        status: JobApplicationStatus.PENDING,
      });

      await expect(
        service.submitApplication(
          'user-1',
          UserRole.FREELANCER,
          'job-1',
          {},
        ),
      ).rejects.toThrow(
        'You have already applied for this job.',
      );

      expect(prisma.jobApplication.create).not.toHaveBeenCalled();
    });

    it('should allow a withdrawn application to be resubmitted', async () => {
      prisma.jobApplication.findUnique.mockResolvedValue({
        id: 'application-1',
        status: JobApplicationStatus.WITHDRAWN,
      });

      prisma.jobApplication.updateMany.mockResolvedValue({ count: 1 });
      prisma.jobApplication.findUnique
        .mockResolvedValueOnce({
          id: 'application-1',
          status: JobApplicationStatus.WITHDRAWN,
        })
        .mockResolvedValueOnce(application);

      const result = await service.submitApplication(
        'user-1',
        UserRole.FREELANCER,
        'job-1',
        {
          coverLetter: 'Updated application.',
        },
      );

      expect(prisma.jobApplication.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'application-1',
            userId: 'user-1',
            jobId: 'job-1',
            status: JobApplicationStatus.WITHDRAWN,
          },
        }),
      );

      expect(result.message).toBe(
        'Your application has been submitted again successfully.',
      );
    });

    it('should reject resubmission if the withdrawn application changed concurrently', async () => {
      prisma.jobApplication.findUnique.mockResolvedValue({
        id: 'application-1',
        status: JobApplicationStatus.WITHDRAWN,
      });

      prisma.jobApplication.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.submitApplication(
          'user-1',
          UserRole.FREELANCER,
          'job-1',
          {},
        ),
      ).rejects.toThrow(
        'This application has changed. Refresh and try again.',
      );

      expect(prisma.jobApplication.create).not.toHaveBeenCalled();
    });
  });

  describe('withdrawApplication', () => {
    it('should withdraw an active application successfully', async () => {
      prisma.jobApplication.findFirst.mockResolvedValue({
        id: 'application-1',
        status: JobApplicationStatus.PENDING,
      });

      prisma.jobApplication.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.withdrawApplication(
        'user-1',
        UserRole.FREELANCER,
        'application-1',
      );

      expect(prisma.jobApplication.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'application-1',
            userId: 'user-1',
            status: {
              in: [
                JobApplicationStatus.PENDING,
                JobApplicationStatus.UNDER_REVIEW,
                JobApplicationStatus.SHORTLISTED,
                JobApplicationStatus.INTERVIEW,
              ],
            },
          },
          data: expect.objectContaining({
            status: JobApplicationStatus.WITHDRAWN,
            withdrawnAt: expect.any(Date),
          }),
        }),
      );

      expect(result).toEqual({
        message: 'Your job application has been withdrawn successfully.',
        withdrawn: true,
      });
    });

    it('should reject users who are not freelancers', async () => {
      await expect(
        service.withdrawApplication(
          'user-1',
          UserRole.COMPANY,
          'application-1',
        ),
      ).rejects.toThrow(
        'Only freelancers can submit or withdraw job applications.',
      );

      expect(prisma.jobApplication.findFirst).not.toHaveBeenCalled();
    });

    it('should return safely when the application is already withdrawn', async () => {
      prisma.jobApplication.findFirst.mockResolvedValue({
        id: 'application-1',
        status: JobApplicationStatus.WITHDRAWN,
      });

      const result = await service.withdrawApplication(
        'user-1',
        UserRole.FREELANCER,
        'application-1',
      );

      expect(result).toEqual({
        message: 'This application has already been withdrawn.',
        withdrawn: false,
      });

      expect(prisma.jobApplication.updateMany).not.toHaveBeenCalled();
    });

    it.each([
      JobApplicationStatus.ACCEPTED,
      JobApplicationStatus.REJECTED,
    ])('should prevent withdrawal of terminal status %s', async (status) => {
      prisma.jobApplication.findFirst.mockResolvedValue({
        id: 'application-1',
        status,
      });

      await expect(
        service.withdrawApplication(
          'user-1',
          UserRole.FREELANCER,
          'application-1',
        ),
      ).rejects.toThrow(
        'An accepted or rejected application cannot be withdrawn.',
      );

      expect(prisma.jobApplication.updateMany).not.toHaveBeenCalled();
    });

    it('should return not found for an application owned by another user', async () => {
      prisma.jobApplication.findFirst.mockResolvedValue(null);

      await expect(
        service.withdrawApplication(
          'user-1',
          UserRole.FREELANCER,
          'application-1',
        ),
      ).rejects.toThrow('Job application not found.');

      expect(prisma.jobApplication.updateMany).not.toHaveBeenCalled();
    });

    it('should not overwrite an application changed concurrently', async () => {
      prisma.jobApplication.findFirst
        .mockResolvedValueOnce({
          id: 'application-1',
          status: JobApplicationStatus.PENDING,
        })
        .mockResolvedValueOnce({
          status: JobApplicationStatus.ACCEPTED,
        });

      prisma.jobApplication.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.withdrawApplication(
          'user-1',
          UserRole.FREELANCER,
          'application-1',
        ),
      ).rejects.toThrow(
        'This application has changed and can no longer be withdrawn.',
      );
    });

    it('should report already withdrawn when another request withdrew it first', async () => {
      prisma.jobApplication.findFirst
        .mockResolvedValueOnce({
          id: 'application-1',
          status: JobApplicationStatus.PENDING,
        })
        .mockResolvedValueOnce({
          status: JobApplicationStatus.WITHDRAWN,
        });

      prisma.jobApplication.updateMany.mockResolvedValue({ count: 0 });

      const result = await service.withdrawApplication(
        'user-1',
        UserRole.FREELANCER,
        'application-1',
      );

      expect(result).toEqual({
        message: 'This application has already been withdrawn.',
        withdrawn: false,
      });
    });
  });
});
