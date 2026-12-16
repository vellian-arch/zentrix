
import 'reflect-metadata';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { UserRole } from '../generated/prisma/client.js';

import { JobApplicationController } from './job-application.controller.js';
import { JobApplicationService } from './job-application.service.js';

describe('JobApplicationController', () => {
  let controller: JobApplicationController;

  const jobApplicationService = {
    submitApplication: vi.fn(),
    withdrawApplication: vi.fn(),
  };

  const request = {
    user: {
      id: 'user-1',
      email: 'freelancer@example.com',
      role: UserRole.FREELANCER,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    controller = new JobApplicationController(
      jobApplicationService as unknown as JobApplicationService,
    );

    jobApplicationService.submitApplication.mockResolvedValue({
      message: 'Your job application has been submitted successfully.',
    });

    jobApplicationService.withdrawApplication.mockResolvedValue({
      message: 'Your job application has been withdrawn successfully.',
      withdrawn: true,
    });
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('submitApplication', () => {
    it('should pass the authenticated user ID, role, job ID and DTO to the service', async () => {
      const dto = {
        coverLetter: 'I am interested in this position.',
        proposedBudget: 1000,
        currency: 'USD',
      };

      await controller.submitApplication(
        request as any,
        'job-1',
        dto,
      );

      expect(
        jobApplicationService.submitApplication,
      ).toHaveBeenCalledWith(
        'user-1',
        UserRole.FREELANCER,
        'job-1',
        dto,
      );
    });

    it('should return the service result', async () => {
      const result = await controller.submitApplication(
        request as any,
        'job-1',
        {
          coverLetter: 'My application.',
        },
      );

      expect(result).toEqual({
        message: 'Your job application has been submitted successfully.',
      });
    });

    it('should pass the authenticated role without allowing a client-supplied user ID', async () => {
      const forgedRequest = {
        user: {
          ...request.user,
        },
        body: {
          userId: 'another-user',
        },
      };

      await controller.submitApplication(
        forgedRequest as any,
        'job-1',
        {},
      );

      expect(
        jobApplicationService.submitApplication,
      ).toHaveBeenCalledWith(
        'user-1',
        UserRole.FREELANCER,
        'job-1',
        {},
      );
    });
  });

  describe('withdrawApplication', () => {
    it('should pass the authenticated user ID, role and application ID to the service', async () => {
      await controller.withdrawApplication(
        request as any,
        'application-1',
      );

      expect(
        jobApplicationService.withdrawApplication,
      ).toHaveBeenCalledWith(
        'user-1',
        UserRole.FREELANCER,
        'application-1',
      );
    });

    it('should return the service result', async () => {
      const result = await controller.withdrawApplication(
        request as any,
        'application-1',
      );

      expect(result).toEqual({
        message: 'Your job application has been withdrawn successfully.',
        withdrawn: true,
      });
    });
  });
});
