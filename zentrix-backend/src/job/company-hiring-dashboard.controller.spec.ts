
import 'reflect-metadata';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { UserRole } from '../generated/prisma/client.js';
import { CompanyHiringDashboardController } from './company-hiring-dashboard.controller.js';
import { CompanyHiringDashboardService } from './company-hiring-dashboard.service.js';

describe('CompanyHiringDashboardController', () => {
  let controller: CompanyHiringDashboardController;

  const dashboardService = {
    getDashboard: vi.fn(),
  };

  const userId = 'authenticated-user-1';
  const organizationId = 'organization-1';

  const request = {
    user: {
      id: userId,
      email: 'manager@example.com',
      role: UserRole.COMPANY,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    controller = new CompanyHiringDashboardController(
      dashboardService as unknown as CompanyHiringDashboardService,
    );

    dashboardService.getDashboard.mockResolvedValue({
      summary: {
        totalJobs: 3,
        totalApplications: 8,
      },
    });
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getDashboard', () => {
    it('should pass authenticated user ID, organization ID, and default limit', async () => {
      await controller.getDashboard(
        request as never,
        organizationId,
        10,
      );

      expect(dashboardService.getDashboard).toHaveBeenCalledWith(
        userId,
        organizationId,
        10,
      );
    });

    it('should pass a custom recent limit to the service', async () => {
      await controller.getDashboard(
        request as never,
        organizationId,
        25,
      );

      expect(dashboardService.getDashboard).toHaveBeenCalledWith(
        userId,
        organizationId,
        25,
      );
    });

    it('should use the authenticated user rather than an untrusted user ID', async () => {
      const forgedRequest = {
        user: {
          ...request.user,
          id: 'forged-user-id',
        },
      };

      await controller.getDashboard(
        forgedRequest as never,
        organizationId,
        10,
      );

      expect(dashboardService.getDashboard).toHaveBeenCalledWith(
        'forged-user-id',
        organizationId,
        10,
      );
    });

    it('should return the dashboard service result', async () => {
      const result = await controller.getDashboard(
        request as never,
        organizationId,
        10,
      );

      expect(result).toEqual({
        summary: {
          totalJobs: 3,
          totalApplications: 8,
        },
      });
    });

    it('should propagate service errors', async () => {
      dashboardService.getDashboard.mockRejectedValue(
        new Error('Dashboard unavailable'),
      );

      await expect(
        controller.getDashboard(request as never, organizationId, 10),
      ).rejects.toThrow('Dashboard unavailable');
    });
  });
});
