import 'reflect-metadata';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { UserRole, JobApplicationStatus } from '../generated/prisma/client.js';

import { FreelancerApplicationDashboardController } from './freelancer-application-dashboard.controller.js';

import { FreelancerApplicationDashboardService } from './freelancer-application-dashboard.service.js';

describe('FreelancerApplicationDashboardController', () => {
  let controller: FreelancerApplicationDashboardController;

  const dashboardService = {
    findMyApplications: vi.fn(),
    findMyApplication: vi.fn(),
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

    controller = new FreelancerApplicationDashboardController(
      dashboardService as unknown as FreelancerApplicationDashboardService,
    );

    dashboardService.findMyApplications.mockResolvedValue({
      items: [],
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      },
    });

    dashboardService.findMyApplication.mockResolvedValue({
      id: 'application-1',
      userId: 'user-1',
    });
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findMyApplications', () => {
    it('should pass authenticated user ID, role, and default pagination', async () => {
      const result = await controller.findMyApplications(
        request as never,
        1,
        20,
        {},
      );

      expect(dashboardService.findMyApplications).toHaveBeenCalledWith(
        'user-1',
        UserRole.FREELANCER,
        1,
        20,
        undefined,
        undefined,
      );

      expect(result).toEqual({
        items: [],
        pagination: {
          page: 1,
          limit: 20,
          total: 0,
          totalPages: 0,
        },
      });
    });

    it('should pass pagination and query filters to the service', async () => {
      const query = {
        status: JobApplicationStatus.PENDING,
        search: 'Backend',
      };

      await controller.findMyApplications(
        request as never,
        2,
        10,
        query,
      );

      expect(dashboardService.findMyApplications).toHaveBeenCalledWith(
        'user-1',
        UserRole.FREELANCER,
        2,
        10,
        JobApplicationStatus.PENDING,
        'Backend',
      );
    });

    it('should not accept a user ID from query parameters', async () => {
      const forgedRequest = {
        user: {
          id: 'authenticated-user',
          email: 'freelancer@example.com',
          role: UserRole.FREELANCER,
        },
      };

      await controller.findMyApplications(
        forgedRequest as never,
        1,
        20,
        {
          userId: 'another-user',
        } as never,
      );

      expect(dashboardService.findMyApplications).toHaveBeenCalledWith(
        'authenticated-user',
        UserRole.FREELANCER,
        1,
        20,
        undefined,
        undefined,
      );
    });

    it('should return the service result', async () => {
      const expected = {
        items: [{ id: 'application-1' }],
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          totalPages: 1,
        },
      };

      dashboardService.findMyApplications.mockResolvedValue(expected);

      const result = await controller.findMyApplications(
        request as never,
        1,
        20,
        {},
      );

      expect(result).toBe(expected);
    });
  });

  describe('findMyApplication', () => {
    it('should pass authenticated user ID, role, and application ID', async () => {
      const result = await controller.findMyApplication(
        request as never,
        'application-1',
      );

      expect(dashboardService.findMyApplication).toHaveBeenCalledWith(
        'user-1',
        UserRole.FREELANCER,
        'application-1',
      );

      expect(result).toEqual({
        id: 'application-1',
        userId: 'user-1',
      });
    });

    it('should return the service result', async () => {
      const expected = {
        id: 'application-2',
        userId: 'user-1',
      };

      dashboardService.findMyApplication.mockResolvedValue(expected);

      const result = await controller.findMyApplication(
        request as never,
        'application-2',
      );

      expect(result).toBe(expected);
    });
  });
});