
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import {
  UserRole,
  OrganizationMemberRole,
  OrganizationMemberStatus,
  PaymentAgreementStatus,
  ProjectDeliveryStatus,
  ProjectDeliverySubmissionStatus,
  StoredFilePurpose,
  StoredFileStatus,
  NotificationCategory,
  Prisma,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';

import { SubmitProjectDeliveryDto } from './dto/submit-project-delivery.dto.js';
import { ReviewProjectDeliveryDto } from './dto/review-project-delivery.dto.js';
import { SetProjectDeadlineDto } from './dto/set-project-deadline.dto.js';
@Injectable()
export class ProjectDeliveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
    private readonly notifications: NotificationsService,
  ) {}

  private async getAuthorizedDelivery(
    userId: string,
    role: UserRole,
    agreementId: string,
  ) {
    const delivery = await this.prisma.projectDelivery.findUnique({
      where: { agreementId },
      include: {
        agreement: {
          select: {
            id: true,
            freelancerId: true,
            organizationId: true,
            individualClientId: true,
            status: true,
            currency: true,
            totalAmount: true,
          },
        },
        deadlineRevisions: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 20,
        },
        submissions: {
          orderBy: { version: 'desc' },
          include: {
            files: {
              orderBy: { sortOrder: 'asc' },
              include: {
                file: {
                  select: {
                    id: true,
                    originalName: true,
                    mimeType: true,
                    sizeBytes: true,
                    purpose: true,
                    status: true,
                    ownerId: true,
                  },
                },
              },
            },
            submittedBy: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
            reviewedBy: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    });

    if (!delivery) {
      throw new NotFoundException('Project delivery not found.');
    }

    if (role === UserRole.FREELANCER) {
      if (delivery.agreement.freelancerId !== userId) {
        throw new ForbiddenException(
          'You are not authorized to access this project delivery.',
        );
      }

      return delivery;
    }

    if (role === UserRole.COMPANY) {
      if (!delivery.agreement.organizationId) {
        throw new ForbiddenException(
          'This delivery does not belong to an organization.',
        );
      }

      const membership = await this.prisma.organizationMember.findFirst({
        where: {
          userId,
          organizationId: delivery.agreement.organizationId!,
          status: OrganizationMemberStatus.ACTIVE,
          role: {
            in: [
              OrganizationMemberRole.OWNER,
              OrganizationMemberRole.ADMIN,
              OrganizationMemberRole.MANAGER,
            ],
          },
        },
        select: { id: true },
      });

      if (!membership) {
        throw new ForbiddenException(
          'You are not authorized to access this project delivery.',
        );
      }

      return delivery;
    }

    if (role === UserRole.INDIVIDUAL_CLIENT) {
      if (delivery.agreement.individualClientId !== userId) {
        throw new ForbiddenException(
          'You are not authorized to access this project delivery.',
        );
      }

      return delivery;
    }

    throw new ForbiddenException(
      'Only the assigned freelancer or the owning client can access this delivery.',
    );
  }

  async getDelivery(
    userId: string,
    role: UserRole,
    agreementId: string,
  ) {
    return this.getAuthorizedDelivery(userId, role, agreementId);
  }
    async setProjectDeadline(
    userId: string,
    role: UserRole,
    agreementId: string,
    dto: SetProjectDeadlineDto,
  ) {
    await this.getAuthorizedDelivery(userId, role, agreementId);

    if (
      role !== UserRole.COMPANY &&
      role !== UserRole.INDIVIDUAL_CLIENT &&
      role !== UserRole.FREELANCER
    ) {
      throw new ForbiddenException(
        'Only the company and assigned freelancer can manage project deadlines.',
      );
    }

    const deadline = new Date(dto.agreedDeadline);

    if (
      Number.isNaN(deadline.getTime()) ||
      deadline.getTime() <= Date.now()
    ) {
      throw new BadRequestException(
        'The proposed deadline must be a valid future date.',
      );
    }

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const current = await tx.projectDelivery.findUnique({
            where: { agreementId },
            include: {
              agreement: {
                select: {
                  status: true,
                },
              },
            },
          });

          if (!current) {
            throw new NotFoundException(
              'Project delivery not found.',
            );
          }

          if (
            current.approvedAt ||
            current.completedAt ||
            current.cancelledAt ||
            current.status === ProjectDeliveryStatus.APPROVED ||
            current.status === ProjectDeliveryStatus.COMPLETED ||
            current.status === ProjectDeliveryStatus.CANCELLED ||
            current.status === ProjectDeliveryStatus.DISPUTED
          ) {
            throw new ConflictException(
              'Deadlines cannot be changed after approval, completion, cancellation, or during a dispute.',
            );
          }

          const isInitialAgreement =
            current.agreement.status === PaymentAgreementStatus.DRAFT &&
            current.status ===
              ProjectDeliveryStatus.WAITING_FOR_CONFIRMATION &&
            !current.agreedDeadline;

          const isExtension =
            current.agreement.status === PaymentAgreementStatus.ACTIVE &&
            (
              current.status === ProjectDeliveryStatus.IN_PROGRESS ||
              current.status === ProjectDeliveryStatus.REVISION_REQUESTED
            );

          if (!isInitialAgreement && !isExtension) {
            throw new ConflictException(
              'The project is not eligible for a deadline proposal.',
            );
          }

          if (
            isExtension &&
            (
              !current.agreedDeadline ||
              deadline.getTime() <=
                current.agreedDeadline.getTime()
            )
          ) {
            throw new BadRequestException(
              'An extension must be later than the currently agreed deadline.',
            );
          }

          const latest =
            await tx.projectDeadlineRevision.findFirst({
              where: {
                deliveryId: current.id,
              },
              orderBy: [
                { createdAt: 'desc' },
                { id: 'desc' },
              ],
            });

          const now = new Date();

          const isClient = role === UserRole.COMPANY || role === UserRole.INDIVIDUAL_CLIENT;

          const confirmationField = isClient
            ? 'companyConfirmedAt'
            : 'freelancerConfirmedAt';

          let revision;

          if (
            latest &&
            (
              !latest.companyConfirmedAt ||
              !latest.freelancerConfirmedAt
            ) &&
            latest.proposedDeadline.getTime() ===
              deadline.getTime()
          ) {
            if (latest[confirmationField]) {
              throw new ConflictException(
                'You have already confirmed this deadline proposal.',
              );
            }

            revision =
              await tx.projectDeadlineRevision.update({
                where: { id: latest.id },
                data: {
                  [confirmationField]: now,
                },
              });
          } else {
            revision =
              await tx.projectDeadlineRevision.create({
                data: {
                  deliveryId: current.id,
                  previousDeadline: current.agreedDeadline,
                  proposedDeadline: deadline,
                  proposedById: userId,
                  ...(isClient
                    ? { companyConfirmedAt: now }
                    : { freelancerConfirmedAt: now }),
                },
              });
          }

          const mutuallyConfirmed =
            Boolean(revision.companyConfirmedAt) &&
            Boolean(revision.freelancerConfirmedAt);

          const deliveryUpdate: Record<string, Date> = {};

          if (isInitialAgreement) {
            deliveryUpdate[
              isClient
                ? 'companyDeadlineConfirmedAt'
                : 'freelancerDeadlineConfirmedAt'
            ] = now;
          }

          if (mutuallyConfirmed) {
            deliveryUpdate.agreedDeadline =
              revision.proposedDeadline;

            if (isInitialAgreement) {
              deliveryUpdate.companyDeadlineConfirmedAt =
                revision.companyConfirmedAt!;

              deliveryUpdate.freelancerDeadlineConfirmedAt =
                revision.freelancerConfirmedAt!;
            }
          }

          const updatedDelivery =
            Object.keys(deliveryUpdate).length > 0
              ? await tx.projectDelivery.update({
                  where: { id: current.id },
                  data: deliveryUpdate,
                })
              : current;

          return {
            delivery: updatedDelivery,
            revision,
            mutuallyConfirmed,
            pendingConfirmation: !mutuallyConfirmed,
          };
        },
        {
          isolationLevel: 'Serializable',
        },
      );
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'The deadline changed concurrently. Refresh and try again.',
        );
      }

      throw error;
    }
  }  async submitDelivery(
    userId: string,
    role: UserRole,
    agreementId: string,
    dto: SubmitProjectDeliveryDto,
  ) {
    if (role !== UserRole.FREELANCER) {
      throw new ForbiddenException(
        'Only the assigned freelancer can submit project work.',
      );
    }

    const delivery = await this.getAuthorizedDelivery(
      userId,
      role,
      agreementId,
    );

    if (
      delivery.agreement.status !== PaymentAgreementStatus.ACTIVE
    ) {
      throw new ConflictException(
        'The payment agreement must be active before work can be submitted.',
      );
    }

    if (
  delivery.status !== ProjectDeliveryStatus.IN_PROGRESS &&
  delivery.status !== ProjectDeliveryStatus.REVISION_REQUESTED
) {
      throw new ConflictException(
        'This project delivery is not accepting submissions.',
      );
    }

    const fileIds = [...new Set(dto.fileIds ?? [])];

    if (fileIds.length > 10) {
      throw new BadRequestException(
        'A maximum of 10 attachments is allowed.',
      );
    }

    if (fileIds.length > 0) {
      const files = await this.prisma.storedFile.findMany({
        where: {
          id: { in: fileIds },
          ownerId: userId,
          purpose: StoredFilePurpose.PROJECT_ATTACHMENT,
          status: StoredFileStatus.AVAILABLE,
        },
        select: { id: true },
      });

      if (files.length !== fileIds.length) {
        throw new BadRequestException(
          'One or more attachments are unavailable, invalid, or do not belong to you.',
        );
      }

      const alreadyLinked =
        await this.prisma.projectDeliverySubmissionFile.findMany({
          where: { fileId: { in: fileIds } },
          select: { fileId: true },
        });

      if (alreadyLinked.length > 0) {
        throw new ConflictException(
          'One or more attachments have already been used in a submission.',
        );
      }
    }

    let created;

    try {
      created = await this.prisma.$transaction(
        async (tx) => {
          const current = await tx.projectDelivery.findUnique({
            where: { id: delivery.id },
            include: {
              submissions: {
                orderBy: { version: 'desc' },
                take: 1,
                select: {
                  version: true,
                  status: true,
                },
              },
            },
          });

          if (
            !current ||
            (current.status !== ProjectDeliveryStatus.IN_PROGRESS &&
              current.status !== ProjectDeliveryStatus.REVISION_REQUESTED)
          ) {
            throw new ConflictException(
              'The delivery status changed. Refresh and try again.',
            );
          }

          const latest = current.submissions[0];

          if (
            current.status === ProjectDeliveryStatus.REVISION_REQUESTED &&
            latest?.status !==
              ProjectDeliverySubmissionStatus.REVISION_REQUESTED
          ) {
            throw new ConflictException(
              'The latest submission is not awaiting revision.',
            );
          }

          if (
            current.status === ProjectDeliveryStatus.IN_PROGRESS &&
            latest?.status ===
              ProjectDeliverySubmissionStatus.SUBMITTED
          ) {
            throw new ConflictException(
              'The latest submission is awaiting company review.',
            );
          }

          const version = (latest?.version ?? 0) + 1;

          if (
            latest?.status ===
            ProjectDeliverySubmissionStatus.REVISION_REQUESTED
          ) {
            await tx.projectDeliverySubmission.updateMany({
              where: {
                deliveryId: current.id,
                version: latest.version,
                status:
                  ProjectDeliverySubmissionStatus.REVISION_REQUESTED,
              },
              data: {
                status: ProjectDeliverySubmissionStatus.SUPERSEDED,
              },
            });
          }

          const submission =
            await tx.projectDeliverySubmission.create({
              data: {
                deliveryId: current.id,
                version,
                message: dto.message.trim(),
                submittedById: userId,
                status: ProjectDeliverySubmissionStatus.SUBMITTED,
                files: {
                  create: fileIds.map((fileId, index) => ({
                    fileId,
                    sortOrder: index,
                  })),
                },
              },
              include: {
                files: {
                  include: {
                    file: {
                      select: {
                        id: true,
                        originalName: true,
                        mimeType: true,
                        sizeBytes: true,
                      },
                    },
                  },
                },
              },
            });

          const updated = await tx.projectDelivery.updateMany({
            where: {
              id: current.id,
              status: current.status,
            },
            data: {
              status: ProjectDeliveryStatus.SUBMITTED,
              lastSubmittedAt: new Date(),
            },
          });

          if (updated.count !== 1) {
            throw new ConflictException(
              'The delivery changed while the submission was being saved.',
            );
          }

          return submission;
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2002' || error.code === 'P2034')
      ) {
        throw new ConflictException(
          'Another delivery operation occurred simultaneously. Refresh and try again.',
        );
      }

      throw error;
    }

    await this.notifyCompanyMembers(
      agreementId,
      userId,
      {
        type: 'PROJECT_DELIVERY_SUBMITTED',
        title: 'Project work submitted',
        message: `The freelancer submitted version ${created.version} for company review.`,
      },
    );

    return created;
  }

  async reviewDelivery(
  userId: string,
  role: UserRole,
  agreementId: string,
  submissionId: string,
  dto: ReviewProjectDeliveryDto,
) {
    if (role !== UserRole.COMPANY && role !== UserRole.INDIVIDUAL_CLIENT) {
      throw new ForbiddenException('Only the owning client can review project submissions.');
    }

    const delivery = await this.getAuthorizedDelivery(
      userId,
      role,
      agreementId,
    );

    if (
      delivery.agreement.status !== PaymentAgreementStatus.ACTIVE
    ) {
      throw new ConflictException(
        'Only active payment agreements can be reviewed.',
      );
    }

    if (delivery.status !== ProjectDeliveryStatus.SUBMITTED) {
      throw new ConflictException(
        'There is no submission awaiting review.',
      );
    }

    const latest = delivery.submissions[0];

   if (
  !latest ||
  latest.id !== submissionId ||
  latest.status !== ProjectDeliverySubmissionStatus.SUBMITTED
) {
      throw new ConflictException(
        'The latest submission is not awaiting review.',
      );
    }

    if (
      dto.decision === 'REQUEST_REVISION' &&
      !dto.reviewNotes?.trim()
    ) {
      throw new BadRequestException(
        'Review notes are required when requesting revisions.',
      );
    }

    const nextStatus =
      dto.decision === 'APPROVE'
        ? ProjectDeliveryStatus.APPROVED
        : ProjectDeliveryStatus.REVISION_REQUESTED;

    const submissionStatus =
      dto.decision === 'APPROVE'
        ? ProjectDeliverySubmissionStatus.APPROVED
        : ProjectDeliverySubmissionStatus.REVISION_REQUESTED;

    const updated = await this.prisma.$transaction(
      async (tx) => {
        const changed = await tx.projectDeliverySubmission.updateMany({
          where: {
            id: latest.id,
            status: ProjectDeliverySubmissionStatus.SUBMITTED,
          },
          data: {
            status: submissionStatus,
            reviewNotes: dto.reviewNotes?.trim() ?? null,
            reviewedById: userId,
            reviewedAt: new Date(),
          },
        });

        if (changed.count !== 1) {
          throw new ConflictException(
            'This submission has already been reviewed.',
          );
        }

        const deliveryChanged = await tx.projectDelivery.updateMany({
          where: {
            id: delivery.id,
            status: ProjectDeliveryStatus.SUBMITTED,
          },
          data: {
            status: nextStatus,
            ...(dto.decision === 'APPROVE'
              ? { approvedAt: new Date() }
              : {}),
          },
        });

        if (deliveryChanged.count !== 1) {
          throw new ConflictException(
            'The delivery status changed during review.',
          );
        }

        return tx.projectDeliverySubmission.findUnique({
          where: { id: latest.id },
          include: {
            files: {
              include: {
                file: {
                  select: {
                    id: true,
                    originalName: true,
                    mimeType: true,
                    sizeBytes: true,
                  },
                },
              },
            },
          },
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    await this.notifyFreelancer(
      delivery.agreement.freelancerId,
      agreementId,
      {
        type:
          dto.decision === 'APPROVE'
            ? 'PROJECT_DELIVERY_APPROVED'
            : 'PROJECT_DELIVERY_REVISION_REQUESTED',
        title:
          dto.decision === 'APPROVE'
            ? 'Project work approved'
            : 'Revisions requested',
        message:
          dto.decision === 'APPROVE'
            ? 'Your client approved your submitted project work. The completion payment is the next step.'
            : `Your client requested revisions: ${dto.reviewNotes!.trim()}`,
      },
    );

    return {
      deliveryStatus: nextStatus,
      submission: updated,
      completionPaymentRequired:
        dto.decision === 'APPROVE',
      message:
        dto.decision === 'APPROVE'
          ? 'Submission approved. The completion payment has not yet been collected.'
          : 'Revision request recorded. The freelancer can submit a new version.',
    };
  }

  private async notifyCompanyMembers(
    agreementId: string,
    actorId: string,
    notification: {
      type: string;
      title: string;
      message: string;
    },
  ) {
    try {
      const agreement = await this.prisma.paymentAgreement.findUnique({
        where: { id: agreementId },
        select: {
          organizationId: true,
          individualClientId: true,
        },
      });

      if (!agreement) return;

      const members = agreement.organizationId
        ? await this.prisma.organizationMember.findMany({
            where: {
              organizationId: agreement.organizationId,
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

      const recipientIds = [
        ...new Set([
          agreement.individualClientId,
          ...members.map((member) => member.userId),
        ].filter((id): id is string => id !== null)),
      ];
      await Promise.all(
        recipientIds
          .filter((recipientId) => recipientId !== actorId)
          .map(async (recipientId) => {
            try {
              await this.notifications.createNotification({
                recipientId,
                category: NotificationCategory.APPLICATION,
                type: notification.type,
                title: notification.title,
                message: notification.message,
                data: { agreementId },
                deduplicationKey:
                  `project-delivery:${agreementId}:${notification.type}:${recipientId}`,
              });
            } catch {
              // Notifications must not undo delivery operations.
            }
          }),
      );
    } catch {
      // Notification failures must not undo delivery operations.
    }
  }

  private async notifyFreelancer(
    freelancerId: string,
    agreementId: string,
    notification: {
      type: string;
      title: string;
      message: string;
    },
  ) {
    try {
      await this.notifications.createNotification({
        recipientId: freelancerId,
        category: NotificationCategory.APPLICATION,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        data: { agreementId },
        deduplicationKey:
          `project-delivery:${agreementId}:${notification.type}:${freelancerId}`,
      });
    } catch {
      // Notifications must not undo delivery operations.
    }
  }
}



