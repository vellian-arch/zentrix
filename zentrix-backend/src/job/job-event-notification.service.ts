
import { Injectable, Logger } from '@nestjs/common';

import {
  JobApplicationStatus,
  JobStatus,
  NotificationCategory,
  OrganizationMemberRole,
  OrganizationMemberStatus,
  Prisma,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';

@Injectable()
export class JobEventNotificationService {
  private readonly logger = new Logger(
    JobEventNotificationService.name,
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private async deliver(input: {
    recipientId: string;
    category: NotificationCategory;
    type: string;
    title: string;
    message: string;
    data: Prisma.InputJsonValue;
    deduplicationKey: string;
  }) {
    try {
      await this.notifications.createNotification(input);
    } catch (error) {
      this.logger.error(
        `In-app notification failed for ${input.recipientId}.`,
        error instanceof Error ? error.stack : undefined,
      );
    }

    try {
      await this.notifications.sendNotificationEmail({
        recipientId: input.recipientId,
        category: input.category,
        subject: input.title,
        message: input.message,
      });
    } catch (error) {
      this.logger.error(
        `Email notification failed for ${input.recipientId}.`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  async notifyNewApplication(input: {
    applicationId: string;
    jobId: string;
    jobTitle: string;
    organizationId: string | null;
    individualClientId: string | null;
    applicantName: string;
    submittedAt: Date;
  }) {
    try {
      const recipients = input.individualClientId
        ? [{ userId: input.individualClientId }]
        : input.organizationId
          ? await this.prisma.organizationMember.findMany({
              where: {
                organizationId: input.organizationId,
                status: OrganizationMemberStatus.ACTIVE,
                role: {
                  in: [
                    OrganizationMemberRole.OWNER,
                    OrganizationMemberRole.ADMIN,
                    OrganizationMemberRole.MANAGER,
                  ],
                },
              },
              select: { userId: true },
            })
          : [];

      await Promise.all(
        recipients.map((recipient) =>
          this.deliver({
            recipientId: recipient.userId,
            category: NotificationCategory.APPLICATION,
            type: 'NEW_JOB_APPLICATION',
            title: 'New job application',
            message: `${input.applicantName} applied for "${input.jobTitle}".`,
            data: {
              applicationId: input.applicationId,
              jobId: input.jobId,
              jobTitle: input.jobTitle,
            },
            deduplicationKey:
              `job-application:${input.applicationId}:${input.individualClientId ? 'individual' : 'company'}:${recipient.userId}:${input.submittedAt.getTime()}`,
          }),
        ),
      );
    } catch (error) {
      this.logger.error(
        'New application notification processing failed.',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
  async notifyApplicationStatusChanged(input: {
    applicationId: string;
    applicantId: string;
    jobId: string;
    jobTitle: string;
    previousStatus: JobApplicationStatus;
    newStatus: JobApplicationStatus;
  }) {
    await this.deliver({
      recipientId: input.applicantId,
      category: NotificationCategory.APPLICATION,
      type: 'APPLICATION_STATUS_CHANGED',
      title: 'Application status updated',
      message:
        `Your application for "${input.jobTitle}" ` +
        `has changed from ${input.previousStatus} to ${input.newStatus}.`,
      data: {
        applicationId: input.applicationId,
        jobId: input.jobId,
        jobTitle: input.jobTitle,
        previousStatus: input.previousStatus,
        newStatus: input.newStatus,
      },
      deduplicationKey:
        `application:${input.applicationId}:status:${input.newStatus}`,
    });
  }

  async notifyJobStatusChanged(
    jobId: string,
    status: JobStatus,
  ) {
    try {
      const job = await this.prisma.job.findUnique({
        where: { id: jobId },
        select: {
          id: true,
          title: true,
          updatedAt: true,
          applications: {
            where: {
              status: {
                not: JobApplicationStatus.WITHDRAWN,
              },
            },
            select: {
              userId: true,
            },
          },
        },
      });

      if (!job) {
        return;
      }

      const messages: Record<
        JobStatus,
        { title: string; message: string }
      > = {
        [JobStatus.DRAFT]: {
          title: 'Job saved as draft',
          message: `The job "${job.title}" was saved as a draft.`,
        },
        [JobStatus.PUBLISHED]: {
          title: 'Job published',
          message: `The job "${job.title}" is now published.`,
        },
        [JobStatus.PAUSED]: {
          title: 'Job temporarily paused',
          message: `Applications for "${job.title}" have been temporarily paused.`,
        },
        [JobStatus.CLOSED]: {
          title: 'Job closed',
          message: `The job "${job.title}" has been closed.`,
        },
        [JobStatus.ARCHIVED]: {
          title: 'Job archived',
          message: `The job "${job.title}" has been archived.`,
        },
      };

      const notification = messages[status];

      const recipients = [
        ...new Set(job.applications.map((application) => application.userId)),
      ];

      await Promise.all(
        recipients.map((recipientId) =>
          this.deliver({
            recipientId,
            category: NotificationCategory.JOB,
            type: 'JOB_STATUS_CHANGED',
            title: notification.title,
            message: notification.message,
            data: {
              jobId: job.id,
              jobTitle: job.title,
              status,
            },
            deduplicationKey:
              `job:${job.id}:status:${status}:${job.updatedAt.getTime()}:${recipientId}`,
          }),
        ),
      );
    } catch (error) {
      this.logger.error(
        'Job status notification processing failed.',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}
