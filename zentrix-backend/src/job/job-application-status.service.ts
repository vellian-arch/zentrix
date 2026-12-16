
import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import {
  JobApplicationStatus,
  OrganizationMemberRole,
  OrganizationMemberStatus,
  OrganizationActivityAction,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';
import { OrganizationActivityService } from '../organization/organization-activity.service.js';
import { PaymentAgreementService } from '../payment/payment-agreement.service.js';

import { UpdateJobApplicationStatusDto } from './dto/update-job-application-status.dto.js';
import { JobEventNotificationService } from './job-event-notification.service.js';

@Injectable()
export class JobApplicationStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityService: OrganizationActivityService,
    private readonly eventNotifications: JobEventNotificationService,
    private readonly paymentAgreementService: PaymentAgreementService,
  ) {}

  private async requireApplicationManager(
    userId: string,
    organizationId: string,
  ) {
    const membership = await this.prisma.organizationMember.findFirst({
      where: {
        userId,
        organizationId,
        status: OrganizationMemberStatus.ACTIVE,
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
        'Only organization owners, administrators, and managers can update application statuses.',
      );
    }

    return membership;
  }

  private getAllowedTransitions(
    currentStatus: JobApplicationStatus,
  ): JobApplicationStatus[] {
    const transitions: Record<
      JobApplicationStatus,
      JobApplicationStatus[]
    > = {
      [JobApplicationStatus.PENDING]: [
        JobApplicationStatus.UNDER_REVIEW,
        JobApplicationStatus.REJECTED,
      ],
      [JobApplicationStatus.UNDER_REVIEW]: [
        JobApplicationStatus.SHORTLISTED,
        JobApplicationStatus.INTERVIEW,
        JobApplicationStatus.ACCEPTED,
        JobApplicationStatus.REJECTED,
      ],
      [JobApplicationStatus.SHORTLISTED]: [
        JobApplicationStatus.INTERVIEW,
        JobApplicationStatus.ACCEPTED,
        JobApplicationStatus.REJECTED,
      ],
      [JobApplicationStatus.INTERVIEW]: [
        JobApplicationStatus.ACCEPTED,
        JobApplicationStatus.REJECTED,
      ],
      [JobApplicationStatus.ACCEPTED]: [],
      [JobApplicationStatus.REJECTED]: [],
      [JobApplicationStatus.WITHDRAWN]: [],
    };

    return transitions[currentStatus];
  }

  async updateApplicationStatus(
    actorId: string,
    organizationId: string,
    jobId: string,
    applicationId: string,
    dto: UpdateJobApplicationStatusDto,
  ) {
    const membership = await this.requireApplicationManager(
      actorId,
      organizationId,
    );

    const newStatus = dto.status;

    // Hiring authority is restricted to organization owners and administrators.
    if (
      newStatus === JobApplicationStatus.ACCEPTED &&
      membership.role !== OrganizationMemberRole.OWNER &&
      membership.role !== OrganizationMemberRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Only organization owners and administrators can hire freelancers.',
      );
    }

    if (
      newStatus === JobApplicationStatus.ACCEPTED &&
      (
        dto.agreedAmount === undefined ||
        !Number.isFinite(dto.agreedAmount) ||
        dto.agreedAmount <= 0 ||
        !dto.currency
      )
    ) {
      throw new ConflictException(
        'A valid agreed amount and currency are required to hire a freelancer.',
      );
    }

    const application = await this.prisma.jobApplication.findFirst({
      where: {
        id: applicationId,
        jobId,
        job: {
          organizationId,
        },
      },
      include: {
        job: {
          select: {
            id: true,
            title: true,
            organizationId: true,
          },
        },
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException(
        'Application not found for this organization and job.',
      );
    }

    const currentStatus = application.status;

    if (currentStatus === newStatus) {
      throw new ConflictException(
        'The application already has this status.',
      );
    }

    const allowedTransitions =
      this.getAllowedTransitions(currentStatus);

    if (!allowedTransitions.includes(newStatus)) {
      throw new ConflictException(
        `Application cannot move from ${currentStatus} to ${newStatus}.`,
      );
    }

    // Update the application and create its payment agreement atomically.
    const updatedApplication = await this.prisma.$transaction(
      async (tx) => {
        const updateResult = await tx.jobApplication.updateMany({
          where: {
            id: applicationId,
            jobId,
            status: currentStatus,
          },
          data: {
            status: newStatus,
          },
        });

        if (updateResult.count !== 1) {
          throw new ConflictException(
            'The application status changed while you were processing it. Refresh and try again.',
          );
        }

        if (newStatus === JobApplicationStatus.ACCEPTED) {
          await this.paymentAgreementService.createFromAcceptedApplication(
            tx,
            {
              applicationId,
              organizationId,
              freelancerId: application.userId,
              createdById: actorId,
              totalAmount: dto.agreedAmount!,
              currency: dto.currency!,
            },
          );
        }

        const updated = await tx.jobApplication.findUnique({
          where: {
            id: applicationId,
          },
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
              },
            },
          },
        });

        if (!updated) {
          throw new NotFoundException(
            'The updated application could not be found.',
          );
        }

        return updated;
      },
    );

    const actor = await this.prisma.user.findUnique({
      where: {
        id: actorId,
      },
      select: {
        firstName: true,
        lastName: true,
        email: true,
      },
    });

    const actorName = actor
      ? `${actor.firstName ?? ''} ${actor.lastName ?? ''}`.trim()
      : null;

    await this.activityService.log({
      organizationId,
      actorId,
      actorName,
      actorEmail: actor?.email ?? null,
      action: OrganizationActivityAction.APPLICATION_STATUS_UPDATED,
      description: `Application for "${application.job.title}" changed from ${currentStatus} to ${newStatus}.`,
      entityType: 'JOB_APPLICATION',
      entityId: applicationId,
      metadata: {
        jobId,
        jobTitle: application.job.title,
        applicationId,
        applicantId: application.userId,
        applicantEmail: application.user.email,
        previousStatus: currentStatus,
        newStatus,
        ...(newStatus === JobApplicationStatus.ACCEPTED
          ? {
              agreedAmount: dto.agreedAmount,
              currency: dto.currency,
              paymentAgreementCreated: true,
            }
          : {}),
      },
    });

    await this.eventNotifications.notifyApplicationStatusChanged({
      applicationId,
      applicantId: application.userId,
      jobId,
      jobTitle: application.job.title,
      previousStatus: currentStatus,
      newStatus,
    });

    return {
      message: `Application status successfully changed to ${newStatus}.`,
      application: updatedApplication,
    };
  }

  async updateIndividualClientApplicationStatus(
    actorId: string,
    jobId: string,
    applicationId: string,
    dto: UpdateJobApplicationStatusDto,
  ) {
    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        individualClientId: actorId,
      },
      select: {
        id: true,
        title: true,
        individualClientId: true,
      },
    });

    if (!job) {
      throw new NotFoundException(
        'Job not found or you do not own this job.',
      );
    }

    const newStatus = dto.status;

    if (
      newStatus === JobApplicationStatus.ACCEPTED &&
      (
        dto.agreedAmount === undefined ||
        !Number.isFinite(dto.agreedAmount) ||
        dto.agreedAmount <= 0 ||
        !dto.currency
      )
    ) {
      throw new ConflictException(
        'A valid agreed amount and currency are required to hire a freelancer.',
      );
    }

    const application = await this.prisma.jobApplication.findFirst({
      where: {
        id: applicationId,
        jobId,
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException(
        'Application not found for this job.',
      );
    }

    const currentStatus = application.status;

    if (currentStatus === newStatus) {
      throw new ConflictException(
        'The application already has this status.',
      );
    }

    const allowedTransitions =
      this.getAllowedTransitions(currentStatus);

    if (!allowedTransitions.includes(newStatus)) {
      throw new ConflictException(
        `Application cannot move from ${currentStatus} to ${newStatus}.`,
      );
    }

    const updatedApplication = await this.prisma.$transaction(
      async (tx) => {
        const updateResult = await tx.jobApplication.updateMany({
          where: {
            id: applicationId,
            jobId,
            status: currentStatus,
          },
          data: {
            status: newStatus,
          },
        });

        if (updateResult.count !== 1) {
          throw new ConflictException(
            'The application status changed while you were processing it. Refresh and try again.',
          );
        }

        if (newStatus === JobApplicationStatus.ACCEPTED) {
          await this.paymentAgreementService.createFromAcceptedApplication(
            tx,
            {
              applicationId,
              individualClientId: actorId,
              freelancerId: application.userId,
              createdById: actorId,
              totalAmount: dto.agreedAmount!,
              currency: dto.currency!,
            },
          );
        }

        const updated = await tx.jobApplication.findUnique({
          where: { id: applicationId },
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
              },
            },
          },
        });

        if (!updated) {
          throw new NotFoundException(
            'The updated application could not be found.',
          );
        }

        return updated;
      },
    );

    await this.eventNotifications.notifyApplicationStatusChanged({
      applicationId,
      applicantId: application.userId,
      jobId,
      jobTitle: job.title,
      previousStatus: currentStatus,
      newStatus,
    });

    return {
      message: `Application status successfully changed to ${newStatus}.`,
      application: updatedApplication,
    };
  }
}
