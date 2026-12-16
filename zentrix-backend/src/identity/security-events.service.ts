
import { Injectable } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import {
  Prisma,
  SecurityEventType,
} from '../generated/prisma/client.js';

@Injectable()
export class SecurityEventsService {
  constructor(private readonly prisma: PrismaService) {}

  async logEvent(
    userId: string,
    type: SecurityEventType,
    details?: {
      ipAddress?: string;
      userAgent?: string;
      metadata?: Prisma.InputJsonValue;
    },
  ) {
    return this.prisma.securityEvent.create({
      data: {
        userId,
        type,
        ipAddress: details?.ipAddress?.slice(0, 64),
        userAgent: details?.userAgent?.slice(0, 500),
        metadata: details?.metadata,
      },
    });
  }

  async getUserHistory(
    userId: string,
    page = 1,
    limit = 20,
  ) {
    const safePage = Math.max(1, Math.floor(page));
    const safeLimit = Math.min(
      100,
      Math.max(1, Math.floor(limit)),
    );

    const skip = (safePage - 1) * safeLimit;

    const [events, total] = await this.prisma.$transaction([
      this.prisma.securityEvent.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: safeLimit,
        select: {
          id: true,
          type: true,
          ipAddress: true,
          userAgent: true,
          metadata: true,
          createdAt: true,
        },
      }),
      this.prisma.securityEvent.count({
        where: { userId },
      }),
    ]);

    return {
      events,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }
}
