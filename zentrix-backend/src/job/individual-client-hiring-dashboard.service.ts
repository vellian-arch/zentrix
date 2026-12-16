
import {
  Injectable,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import {
  JobStatus,
  JobApplicationStatus,
  UserRole,
  Prisma,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class IndividualClientHiringDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private async requireIndividualClient(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        status: true,
      },
    });

    if (!user || user.role !== UserRole.INDIVIDUAL_CLIENT) {
      throw new ForbiddenException(
        'Only individual clients can access this hiring dashboard.',
      );
    }

    return user;
  }

  async getDashboard(userId: string, recentLimit = 10) {
    await this.requireIndividualClient(userId);

    if (!Number.isSafeInteger(recentLimit) || recentLimit < 1) {
      throw new BadRequestException(
        'Recent limit must be a positive integer.',
      );
    }

    const safeRecentLimit = Math.min(recentLimit, 50);

    const now = new Date();
    const thirtyDaysAgo = new Date(
      now.getTime() - 30 * 24 * 60 * 60 * 1000,
    );

    const jobWhere: Prisma.JobWhereInput = {
      individualClientId: userId,
    };

    const applicationWhere: Prisma.JobApplicationWhereInput = {
      job: {
        is: {
          individualClientId: userId,
        },
      },
    };

    const [
      totalJobs,
      jobsByStatus,
      totalApplications,
      applicationsByStatus,
      recentApplications,
      jobs,
      recentApplicationDates,
    ] = await Promise.all([
      this.prisma.job.count({
        where: jobWhere,
      }),

      this.prisma.job.groupBy({
        by: ['status'],
        where: jobWhere,
        _count: {
          _all: true,
        },
      }),

      this.prisma.jobApplication.count({
        where: applicationWhere,
      }),

      this.prisma.jobApplication.groupBy({
        by: ['status'],
        where: applicationWhere,
        _count: {
          _all: true,
        },
      }),

      this.prisma.jobApplication.findMany({
        where: applicationWhere,
        orderBy: {
          submittedAt: 'desc',
        },
        take: safeRecentLimit,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          job: {
            select: {
              id: true,
              title: true,
              status: true,
            },
          },
        },
      }),

      this.prisma.job.findMany({
        where: jobWhere,
        orderBy: {
          createdAt: 'desc',
        },
        select: {
          id: true,
          title: true,
          status: true,
          createdAt: true,
          publishedAt: true,
          closedAt: true,
          _count: {
            select: {
              applications: true,
            },
          },
        },
      }),

      this.prisma.jobApplication.findMany({
        where: {
          ...applicationWhere,
          submittedAt: {
            gte: thirtyDaysAgo,
            lte: now,
          },
        },
        select: {
          submittedAt: true,
        },
      }),
    ]);

    const jobStatusCounts = Object.fromEntries(
      Object.values(JobStatus).map((status) => [
        status,
        jobsByStatus.find(
          (item) => item.status === status,
        )?._count._all ?? 0,
      ]),
    );

    const applicationStatusCounts = Object.fromEntries(
      Object.values(JobApplicationStatus).map((status) => [
        status,
        applicationsByStatus.find(
          (item) => item.status === status,
        )?._count._all ?? 0,
      ]),
    );

    const dailyActivity = new Map<string, number>();

    for (let index = 29; index >= 0; index--) {
      const date = new Date(now);
      date.setDate(date.getDate() - index);

      const dateKey = date.toISOString().slice(0, 10);
      dailyActivity.set(dateKey, 0);
    }

    for (const application of recentApplicationDates) {
      const dateKey = application.submittedAt
        .toISOString()
        .slice(0, 10);

      if (dailyActivity.has(dateKey)) {
        dailyActivity.set(
          dateKey,
          (dailyActivity.get(dateKey) ?? 0) + 1,
        );
      }
    }

    const openApplications =
      (applicationStatusCounts[JobApplicationStatus.PENDING] ?? 0) +
      (applicationStatusCounts[JobApplicationStatus.UNDER_REVIEW] ?? 0) +
      (applicationStatusCounts[JobApplicationStatus.SHORTLISTED] ?? 0) +
      (applicationStatusCounts[JobApplicationStatus.INTERVIEW] ?? 0);

    return {
      summary: {
        totalJobs,
        publishedJobs: jobStatusCounts[JobStatus.PUBLISHED] ?? 0,
        draftJobs: jobStatusCounts[JobStatus.DRAFT] ?? 0,
        pausedJobs: jobStatusCounts[JobStatus.PAUSED] ?? 0,
        closedJobs: jobStatusCounts[JobStatus.CLOSED] ?? 0,
        archivedJobs: jobStatusCounts[JobStatus.ARCHIVED] ?? 0,
        totalApplications,
        openApplications,
        acceptedApplications:
          applicationStatusCounts[JobApplicationStatus.ACCEPTED] ?? 0,
        rejectedApplications:
          applicationStatusCounts[JobApplicationStatus.REJECTED] ?? 0,
        withdrawnApplications:
          applicationStatusCounts[JobApplicationStatus.WITHDRAWN] ?? 0,
      },

      jobsByStatus: jobStatusCounts,
      applicationsByStatus: applicationStatusCounts,
      recentApplications,

      jobStatistics: jobs.map((job) => ({
        id: job.id,
        title: job.title,
        status: job.status,
        createdAt: job.createdAt,
        publishedAt: job.publishedAt,
        closedAt: job.closedAt,
        totalApplications: job._count.applications,
      })),

      applicationTrend: Array.from(
        dailyActivity.entries(),
      ).map(([date, count]) => ({
        date,
        count,
      })),
    };
  }
}
