
import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import {
  OrganizationMemberRole,
  OrganizationMemberStatus,
  Prisma,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class JobActivityService {
  constructor(private readonly prisma: PrismaService) {}

  private sanitizeMetadata(
    entityType: string | null,
    metadata: Prisma.JsonValue | null,
  ): Record<string, unknown> {
    const source =
      metadata &&
      typeof metadata === 'object' &&
      !Array.isArray(metadata)
        ? (metadata as Record<string, unknown>)
        : {};

    const allowedFields =
      entityType === 'JOB'
        ? ['title', 'previousStatus', 'newStatus']
        : entityType === 'JOB_APPLICATION'
          ? [
              'jobId',
              'jobTitle',
              'applicationId',
              'previousStatus',
              'newStatus',
              'paymentAgreementCreated',
            ]
          : [];

    const safeMetadata: Record<string, unknown> = {};

    for (const field of allowedFields) {
      const value = source[field];

      if (
        field === 'paymentAgreementCreated' &&
        typeof value === 'boolean'
      ) {
        safeMetadata[field] = value;
      } else if (
        field !== 'paymentAgreementCreated' &&
        typeof value === 'string'
      ) {
        safeMetadata[field] = value;
      }
    }

    return safeMetadata;
  }

  async findJobActivity(
    userId: string,
    organizationId: string,
    jobId: string,
    page = 1,
    limit = 20,
  ) {
    const membership = await this.prisma.organizationMember.findFirst({
      where: {
        userId,
        organizationId,
        status: OrganizationMemberStatus.ACTIVE,
      },
      select: {
        role: true,
      },
    });

    if (!membership) {
      throw new NotFoundException(
        'Organization not found or you do not have access to it.',
      );
    }

    if (
      membership.role !== OrganizationMemberRole.OWNER &&
      membership.role !== OrganizationMemberRole.ADMIN &&
      membership.role !== OrganizationMemberRole.MANAGER
    ) {
      throw new ForbiddenException(
        'Only organization owners, administrators, and managers can view job activity.',
      );
    }

    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      !Number.isSafeInteger(limit) ||
      limit < 1
    ) {
      throw new BadRequestException(
        'Page and limit must be positive safe integers.',
      );
    }

    const safeLimit = Math.min(100, limit);
    const skip = (page - 1) * safeLimit;

    if (!Number.isSafeInteger(skip)) {
      throw new BadRequestException(
        'Requested page is outside the supported range.',
      );
    }

    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        organizationId,
      },
      select: {
        id: true,
        title: true,
      },
    });

    if (!job) {
      throw new NotFoundException('Job not found.');
    }

    const where: Prisma.OrganizationActivityLogWhereInput = {
      organizationId,
      OR: [
        {
          entityType: 'JOB',
          entityId: jobId,
        },
        {
          entityType: 'JOB_APPLICATION',
          metadata: {
            path: ['jobId'],
            equals: jobId,
          },
        },
      ],
    };

    const [activities, total] = await this.prisma.$transaction([
      this.prisma.organizationActivityLog.findMany({
        where,
        orderBy: {
          createdAt: 'desc',
        },
        skip,
        take: safeLimit,
        select: {
          id: true,
          actorId: true,
          actorName: true,
          action: true,
          description: true,
          entityType: true,
          entityId: true,
          metadata: true,
          createdAt: true,
        },
      }),

      this.prisma.organizationActivityLog.count({
        where,
      }),
    ]);

    const sanitizedActivities = activities.map((activity) => ({
      ...activity,
      metadata: this.sanitizeMetadata(
        activity.entityType,
        activity.metadata,
      ),
    }));

    return {
      message: 'Job activity retrieved successfully.',
      job,
      data: sanitizedActivities,
      pagination: {
        page,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }
}
