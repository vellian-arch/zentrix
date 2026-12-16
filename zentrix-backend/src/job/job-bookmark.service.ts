
import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import {
  Prisma,
  JobStatus,
  UserRole,
  OrganizationVerificationStatus,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class JobBookmarkService {
  constructor(private readonly prisma: PrismaService) {}

  private requireFreelancer(role: UserRole): void {
    if (role !== UserRole.FREELANCER) {
      throw new ForbiddenException(
        'Only freelancers can manage job bookmarks.',
      );
    }
  }

  async addBookmark(
    userId: string,
    role: UserRole,
    jobId: string,
  ) {
    this.requireFreelancer(role);

    const now = new Date();

    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        status: JobStatus.PUBLISHED,
        organization: {
          is: {
            isPublic: true,
            verificationStatus:
              OrganizationVerificationStatus.VERIFIED,
          },
        },
        OR: [
          { applicationDeadline: null },
          { applicationDeadline: { gte: now } },
        ],
      },
      select: {
        id: true,
      },
    });

    if (!job) {
      throw new NotFoundException(
        'Job not found or is no longer available for bookmarking.',
      );
    }

    return this.prisma.jobBookmark.upsert({
      where: {
        userId_jobId: {
          userId,
          jobId,
        },
      },
      update: {},
      create: {
        userId,
        jobId,
      },
      include: {
        job: {
          include: {
            organization: true,
            requiredSkills: true,
          },
        },
      },
    });
  }

  async removeBookmark(
    userId: string,
    role: UserRole,
    jobId: string,
  ) {
    this.requireFreelancer(role);

    const result = await this.prisma.jobBookmark.deleteMany({
      where: {
        userId,
        jobId,
      },
    });

    return {
      message: result.count > 0
        ? 'Job bookmark removed successfully.'
        : 'Job was not bookmarked.',
      removed: result.count > 0,
    };
  }

  async findMyBookmarks(
    userId: string,
    role: UserRole,
    page = 1,
    limit = 20,
  ) {
    this.requireFreelancer(role);

    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1
    ) {
      throw new BadRequestException(
        'Page and limit must be positive integers.',
      );
    }

    const safeLimit = Math.min(limit, 100);
    const skip = (page - 1) * safeLimit;

    const where: Prisma.JobBookmarkWhereInput = {
      userId,
    };

    const [bookmarks, total] = await Promise.all([
      this.prisma.jobBookmark.findMany({
        where,
        skip,
        take: safeLimit,
        orderBy: {
          createdAt: 'desc',
        },
        include: {
          job: {
            include: {
              organization: true,
              requiredSkills: true,
            },
          },
        },
      }),

      this.prisma.jobBookmark.count({ where }),
    ]);

    const now = new Date();

    const items = bookmarks.map((bookmark) => ({
      ...bookmark,
      isAvailable:
        bookmark.job.status === JobStatus.PUBLISHED &&
        (
          bookmark.job.individualClientId !== null ||
          (
            bookmark.job.organization !== null &&
            bookmark.job.organization.isPublic &&
            bookmark.job.organization.verificationStatus ===
              OrganizationVerificationStatus.VERIFIED
          )
        ) &&
        (
          bookmark.job.applicationDeadline === null ||
          bookmark.job.applicationDeadline >= now
        ),    }));

    return {
      items,
      pagination: {
        page,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
        hasNextPage: page * safeLimit < total,
        hasPreviousPage: page > 1,
      },
    };
  }
}
