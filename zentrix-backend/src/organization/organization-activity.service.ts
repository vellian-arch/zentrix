
import { Injectable } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { OrganizationActivityAction } from '../generated/prisma/client.js';

export interface CreateOrganizationActivityInput {
  organizationId: string;
  actorId?: string | null;
  actorName?: string | null;
  actorEmail?: string | null;
  action: OrganizationActivityAction;
  description: string;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class OrganizationActivityService {
  constructor(private readonly prisma: PrismaService) {}

  async log(input: CreateOrganizationActivityInput) {
    return this.prisma.organizationActivityLog.create({
      data: {
        organizationId: input.organizationId,
        actorId: input.actorId ?? null,
        actorName: input.actorName ?? null,
        actorEmail: input.actorEmail ?? null,
        action: input.action,
        description: input.description,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        metadata: input.metadata
          ? JSON.parse(JSON.stringify(input.metadata))
          : undefined,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      },
    });
  }

  async findOrganizationActivity(
    organizationId: string,
    page = 1,
    limit = 20,
  ) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));

    const [activities, total] = await this.prisma.$transaction([
      this.prisma.organizationActivityLog.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      }),
      this.prisma.organizationActivityLog.count({
        where: { organizationId },
      }),
    ]);

    return {
      data: activities,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }
}
