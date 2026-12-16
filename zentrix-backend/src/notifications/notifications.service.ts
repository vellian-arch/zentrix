
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';

import {
  NotificationCategory,
  Prisma,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';
import { EmailService } from '../email/email.service.js';

import { NotificationQueryDto } from './dto/notification-query.dto.js';
import { UpdateNotificationPreferencesDto } from './dto/update-notification-preferences.dto.js';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) {}

  async createNotification(input: {
    recipientId: string;
    category: NotificationCategory;
    type: string;
    title: string;
    message: string;
    data?: Prisma.InputJsonValue;
    deduplicationKey?: string;
  }) {
    if (
      !input.recipientId ||
      !input.type?.trim() ||
      !input.title?.trim() ||
      !input.message?.trim()
    ) {
      throw new BadRequestException(
        'Recipient, type, title and message are required.',
      );
    }

    if (input.type.length > 80 ||
        input.title.length > 180 ||
        input.message.length > 1000) {
      throw new BadRequestException(
        'Notification content exceeds the allowed length.',
      );
    }

    const preference =
      await this.prisma.notificationPreference.findUnique({
        where: {
          userId_category: {
            userId: input.recipientId,
            category: input.category,
          },
        },
      });

    if (preference && !preference.inAppEnabled) {
      return null;
    }

    try {
      return await this.prisma.notification.create({
        data: {
          recipientId: input.recipientId,
          category: input.category,
          type: input.type.trim(),
          title: input.title.trim(),
          message: input.message.trim(),
          ...(input.data !== undefined
            ? { data: input.data }
            : {}),
          ...(input.deduplicationKey
            ? { deduplicationKey: input.deduplicationKey }
            : {}),
        },
      });
    } catch (error) {
      if (
        input.deduplicationKey &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return this.prisma.notification.findUnique({
          where: {
            deduplicationKey: input.deduplicationKey,
          },
        });
      }

      throw error;
    }
  }

  async getMyNotifications(
    userId: string,
    query: NotificationQueryDto,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const where: Prisma.NotificationWhereInput = {
      recipientId: userId,
      ...(query.unreadOnly
        ? { readAt: null }
        : {}),
      ...(query.category
        ? { category: query.category }
        : {}),
    };

    const [notifications, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: {
          createdAt: 'desc',
        },
        skip: (page - 1) * limit,
        take: limit,
      }),

      this.prisma.notification.count({
        where,
      }),
    ]);

    return {
      data: notifications,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getUnreadCount(userId: string) {
    const count = await this.prisma.notification.count({
      where: {
        recipientId: userId,
        readAt: null,
      },
    });

    return { unreadCount: count };
  }

  async markAsRead(
    userId: string,
    notificationId: string,
  ) {
    const result = await this.prisma.notification.updateMany({
      where: {
        id: notificationId,
        recipientId: userId,
        readAt: null,
      },
      data: {
        readAt: new Date(),
      },
    });

    if (result.count === 0) {
      const notification =
        await this.prisma.notification.findFirst({
          where: {
            id: notificationId,
            recipientId: userId,
          },
          select: {
            id: true,
          },
        });

      if (!notification) {
        throw new NotFoundException(
          'Notification not found.',
        );
      }
    }

    return this.prisma.notification.findFirst({
      where: {
        id: notificationId,
        recipientId: userId,
      },
    });
  }

  async markAllAsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: {
        recipientId: userId,
        readAt: null,
      },
      data: {
        readAt: new Date(),
      },
    });

    return {
      message: 'Notifications marked as read.',
      updatedCount: result.count,
    };
  }

  async deleteNotification(
    userId: string,
    notificationId: string,
  ) {
    const result = await this.prisma.notification.deleteMany({
      where: {
        id: notificationId,
        recipientId: userId,
      },
    });

    if (result.count === 0) {
      throw new NotFoundException(
        'Notification not found.',
      );
    }

    return {
      message: 'Notification deleted successfully.',
    };
  }

  async getPreferences(userId: string) {
    const categories = Object.values(NotificationCategory);

    const existing =
      await this.prisma.notificationPreference.findMany({
        where: { userId },
      });

    const preferenceMap = new Map(
      existing.map((item) => [item.category, item]),
    );

    return categories.map((category) => {
      const preference = preferenceMap.get(category);

      return {
        category,
        inAppEnabled: preference?.inAppEnabled ?? true,
        emailEnabled: preference?.emailEnabled ?? true,
      };
    });
  }

  async updatePreferences(
    userId: string,
    dto: UpdateNotificationPreferencesDto,
  ) {
    await this.prisma.$transaction(
      dto.preferences.map((item) =>
        this.prisma.notificationPreference.upsert({
          where: {
            userId_category: {
              userId,
              category: item.category,
            },
          },
          create: {
            userId,
            category: item.category,
            inAppEnabled: item.inAppEnabled ?? true,
            emailEnabled: item.emailEnabled ?? true,
          },
          update: {
            ...(item.inAppEnabled !== undefined
              ? { inAppEnabled: item.inAppEnabled }
              : {}),
            ...(item.emailEnabled !== undefined
              ? { emailEnabled: item.emailEnabled }
              : {}),
          },
        }),
      ),
    );

    return this.getPreferences(userId);
  }

  async sendNotificationEmail(input: {
    recipientId: string;
    category: NotificationCategory;
    subject: string;
    message: string;
  }): Promise<boolean> {
    const [user, preference] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: input.recipientId },
        select: {
          email: true,
          firstName: true,
          status: true,
          emailVerified: true,
        },
      }),

      this.prisma.notificationPreference.findUnique({
        where: {
          userId_category: {
            userId: input.recipientId,
            category: input.category,
          },
        },
      }),
    ]);

    if (
      !user ||
      user.status !== 'ACTIVE' ||
      !user.emailVerified ||
      (preference && !preference.emailEnabled) ||
      !this.emailService.isConfigured()
    ) {
      return false;
    }

    try {
      await this.emailService.sendNotificationEmail(
        user.email,
        user.firstName,
        input.subject,
        input.message,
      );

      return true;
    } catch (error) {
      this.logger.error(
        `Notification email delivery failed for user ${input.recipientId}.`,
        error instanceof Error ? error.stack : undefined,
      );

      return false;
    }
  }
}
