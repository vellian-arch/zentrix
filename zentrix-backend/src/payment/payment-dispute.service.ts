import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import {
  UserRole,
  AccountStatus,
  OrganizationMemberRole,
  OrganizationMemberStatus,
  PaymentAgreementStatus,
  PaymentDisputeStatus,
  PaymentDisputeResolution,
  PaymentDisputeExecutionStatus,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePaymentDisputeDto } from './dto/create-payment-dispute.dto.js';
import { PaymentDisputeMessageDto } from './dto/payment-dispute-message.dto.js';
import { ResolvePaymentDisputeDto } from './dto/resolve-payment-dispute.dto.js';
import { StoredFilePurpose, StoredFileStatus } from '../generated/prisma/client.js';
import { StorageService } from '../storage/storage.service.js';
import { AttachPaymentDisputeEvidenceDto } from './dto/attach-payment-dispute-evidence.dto.js';
import { RejectPaymentDisputeDto } from './dto/reject-payment-dispute.dto.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { NotificationCategory } from '../generated/prisma/client.js';
const ACTIVE_DISPUTE_STATUSES: PaymentDisputeStatus[] = [
  PaymentDisputeStatus.OPEN,
  PaymentDisputeStatus.UNDER_REVIEW,
  PaymentDisputeStatus.AWAITING_RESPONSE,
];

@Injectable()
export class PaymentDisputeService {
  constructor(
  private readonly prisma: PrismaService,
  private readonly storageService: StorageService,
  private readonly notifications: NotificationsService,
) {}
private async notifyDisputeParticipants(
  disputeId: string,
  actorId: string,
  notification: {
    type: string;
    title: string;
    message: string;
  },
): Promise<void> {
  try {
    const dispute = await this.prisma.paymentDispute.findUnique({
      where: { id: disputeId },
      select: {
        agreement: {
          select: {
            freelancerId: true,
            organizationId: true,
            individualClientId: true,
          },
        },
      },
    });

    if (!dispute) {
      return;
    }

    const members = dispute.agreement.organizationId
      ? await this.prisma.organizationMember.findMany({
          where: {
            organizationId: dispute.agreement.organizationId,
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
        dispute.agreement.freelancerId,
        dispute.agreement.individualClientId,
        ...members.map((member) => member.userId),
      ].filter((id): id is string => id !== null)),
    ].filter((recipientId) => recipientId !== actorId);
    await Promise.all(
      recipientIds.map(async (recipientId) => {
        try {
          await this.notifications.createNotification({
            recipientId,
            category: NotificationCategory.SYSTEM,
            type: notification.type,
            title: notification.title,
            message: notification.message,
            data: { disputeId },
            deduplicationKey: `payment-dispute:${disputeId}:${notification.type}:${recipientId}`,
          });

          await this.notifications.sendNotificationEmail({
            recipientId,
            category: NotificationCategory.SYSTEM,
            subject: notification.title,
            message: notification.message,
          });
        } catch {
          // Notification failures must not undo the dispute operation.
        }
      }),
    );
  } catch {
    // Notification failures must not affect dispute processing.
  }
}
  private async ensureAdmin(userId: string) {
    const admin = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        status: true,
        emailVerified: true,
      },
    });

    if (
      !admin ||
      admin.role !== UserRole.ADMIN ||
      admin.status !== AccountStatus.ACTIVE ||
      !admin.emailVerified
    ) {
      throw new ForbiddenException(
        'Only active, verified administrators can perform this action.',
      );
    }
  }

  private async getAgreementParticipant(
    userId: string,
    role: UserRole,
    agreementId: string,
  ) {
    const agreement = await this.prisma.paymentAgreement.findUnique({
      where: { id: agreementId },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
          },
        },
        freelancer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    if (!agreement) {
      throw new NotFoundException('Payment agreement not found.');
    }

    if (role === UserRole.FREELANCER) {
      if (agreement.freelancerId !== userId) {
        throw new ForbiddenException(
          'You are not a participant in this payment agreement.',
        );
      }

      return agreement;
    }

    if (role === UserRole.COMPANY) {
      if (!agreement.organizationId) {
        throw new ForbiddenException(
          'This payment agreement does not belong to an organization.',
        );
      }

      const membership = await this.prisma.organizationMember.findFirst({
        where: {
          userId,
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
        select: { id: true },
      });

      if (!membership) {
        throw new ForbiddenException(
          'You are not authorized to access this payment agreement.',
        );
      }

      return agreement;
    }

    if (role === UserRole.INDIVIDUAL_CLIENT) {
      if (agreement.individualClientId !== userId) {
        throw new ForbiddenException(
          'You are not authorized to access this payment agreement.',
        );
      }

      return agreement;
    }

    throw new ForbiddenException(
      'Only the freelancer or the owning client can access this agreement.',
    );
  }
  private async ensureDisputeParticipant(
    userId: string,
    role: UserRole,
    disputeId: string,
  ) {
    const dispute = await this.prisma.paymentDispute.findUnique({
      where: { id: disputeId },
      include: {
        agreement: true,
      },
    });

    if (!dispute) {
      throw new NotFoundException('Payment dispute not found.');
    }

    await this.getAgreementParticipant(
      userId,
      role,
      dispute.agreementId,
    );

    return dispute;
  }

  
  async createDispute(
    userId: string,
    role: UserRole,
    agreementId: string,
    dto: CreatePaymentDisputeDto,
  ) {
    const agreement = await this.getAgreementParticipant(
      userId,
      role,
      agreementId,
    );

    if (
      agreement.status !== PaymentAgreementStatus.ACTIVE &&
      agreement.status !== PaymentAgreementStatus.COMPLETED
    ) {
      throw new ConflictException(
        'A dispute can only be opened for an active or completed agreement.',
      );
    }

    const existing = await this.prisma.paymentDispute.findFirst({
      where: {
        agreementId,
        status: { in: ACTIVE_DISPUTE_STATUSES },
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        'An active dispute already exists for this agreement.',
      );
    }

    try {
      const dispute = await this.prisma.$transaction(async (tx) => {
        const createdDispute = await tx.paymentDispute.create({
          data: {
            agreementId,
            openedById: userId,
            reason: dto.reason,
            description: dto.description.trim(),
            status: PaymentDisputeStatus.OPEN,
            previousAgreementStatus: agreement.status,
          },
        });

        await tx.paymentAgreement.update({
          where: { id: agreementId },
          data: { status: PaymentAgreementStatus.DISPUTED },
        });

        await tx.paymentDisputeActivity.create({
          data: {
            disputeId: createdDispute.id,
            actorId: userId,
            action: 'DISPUTE_OPENED',
            description: 'A payment dispute was opened.',
            metadata: { reason: dto.reason },
          },
        });

        return createdDispute;
      });

      await this.notifyDisputeParticipants(dispute.id, userId, {
        type: 'PAYMENT_DISPUTE_OPENED',
        title: 'Payment dispute opened',
        message: 'A payment dispute has been opened for your agreement.',
      });

      return dispute;
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'An active dispute already exists for this agreement.',
        );
      }

      throw error;
    }
  }
  async getDispute(
    userId: string,
    role: UserRole,
    disputeId: string,
  ) {
    const dispute = await this.ensureDisputeParticipant(
      userId,
      role,
      disputeId,
    );

    return this.prisma.paymentDispute.findUnique({
      where: { id: dispute.id },
      include: {
        agreement: {
          include: {
            organization: {
              select: {
                id: true,
                name: true,
              },
            },
            freelancer: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
            installments: {
              select: {
                id: true,
                stage: true,
                amount: true,
                currency: true,
                status: true,
              },
            },
          },
        },
        openedBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            role: true,
          },
        },
        resolvedBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        evidence: {
          orderBy: {
            createdAt: 'asc',
          },
          include: {
            file: {
              select: {
                id: true,
                originalName: true,
                mimeType: true,
                sizeBytes: true,
                uploadedAt: true,
              },
            },
          },
        },
        activities: {
          orderBy: { createdAt: 'asc' },
          include: {
            actor: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                role: true,
              },
            },
          },
        },
      },
    });
  }

  async getMyDisputes(
    userId: string,
    role: UserRole,
    page = 1,
    limit = 20,
  ) {

              if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      throw new BadRequestException(
        'Page must be at least 1 and limit must be between 1 and 100.',
      );
    }

    let where: any;

    if (role === UserRole.FREELANCER) {
      where = {
        agreement: { freelancerId: userId },
      };
    } else if (role === UserRole.COMPANY) {
      where = {
        agreement: {
          organization: {
            members: {
              some: {
                userId,
                status: OrganizationMemberStatus.ACTIVE,
                role: {
                  in: [
                    OrganizationMemberRole.OWNER,
                    OrganizationMemberRole.ADMIN,
                    OrganizationMemberRole.MANAGER,
                  ],
                },
              },
            },
          },
        },
      };
    } else {
      throw new ForbiddenException(
        'Only freelancers and company members can access this resource.',
      );
    }

    const [data, total] = await Promise.all([
      this.prisma.paymentDispute.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          agreement: {
            select: {
              id: true,
              totalAmount: true,
              currency: true,
              status: true,
            },
          },
        },
      }),
      this.prisma.paymentDispute.count({ where }),
    ]);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async addMessage(
    userId: string,
    role: UserRole,
    disputeId: string,
    dto: PaymentDisputeMessageDto,
  ) {
    const dispute = await this.ensureDisputeParticipant(
      userId,
      role,
      disputeId,
    );

    if (!ACTIVE_DISPUTE_STATUSES.includes(dispute.status)) {
      throw new ConflictException(
        'Messages can only be added to an active dispute.',
      );
    }

    const activity = await this.prisma.paymentDisputeActivity.create({
      data: {
        disputeId,
        actorId: userId,
        action: 'MESSAGE_ADDED',
        description: dto.description.trim(),
      },
    });

    return activity;
  }

  async addEvidence(
    userId: string,
    role: UserRole,
    disputeId: string,
    dto: AttachPaymentDisputeEvidenceDto,
  ) {
    const dispute = await this.ensureDisputeParticipant(
      userId,
      role,
      disputeId,
    );

    if (!ACTIVE_DISPUTE_STATUSES.includes(dispute.status)) {
      throw new ConflictException(
        'Evidence can only be attached to an active dispute.',
      );
    }

    const file = await this.prisma.storedFile.findUnique({
      where: { id: dto.fileId },
      select: {
        id: true,
        ownerId: true,
        purpose: true,
        status: true,
        originalName: true,
      },
    });

    if (
      !file ||
      file.ownerId !== userId ||
      file.purpose !== StoredFilePurpose.DISPUTE_EVIDENCE ||
      file.status !== StoredFileStatus.AVAILABLE
    ) {
      throw new BadRequestException(
        'The evidence file is unavailable or does not belong to you.',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const currentDispute = await tx.paymentDispute.findFirst({
          where: {
            id: disputeId,
            status: { in: ACTIVE_DISPUTE_STATUSES },
          },
          select: { id: true },
        });

        if (!currentDispute) {
          throw new ConflictException(
            'Evidence can only be attached to an active dispute.',
          );
        }

        const currentFile = await tx.storedFile.findFirst({
          where: {
            id: dto.fileId,
            ownerId: userId,
            purpose: StoredFilePurpose.DISPUTE_EVIDENCE,
            status: StoredFileStatus.AVAILABLE,
          },
          select: { id: true },
        });

        if (!currentFile) {
          throw new BadRequestException(
            'The evidence file is unavailable or does not belong to you.',
          );
        }

        const evidence = await tx.paymentDisputeEvidence.create({
          data: {
            disputeId,
            fileId: dto.fileId,
            description: dto.description?.trim() || null,
          },
        });

        await tx.paymentDisputeActivity.create({
          data: {
            disputeId,
            actorId: userId,
            action: 'EVIDENCE_ATTACHED',
            description: `Evidence attached: ${file.originalName}`,
            metadata: {
              evidenceId: evidence.id,
              fileId: file.id,
            },
          },
        });

        return evidence;
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This file has already been attached as dispute evidence.',
        );
      }

      throw error;
    }
  }
  async getEvidenceDownloadLink(
    userId: string,
    role: UserRole,
    disputeId: string,
    evidenceId: string,
  ) {
    await this.ensureDisputeParticipant(
      userId,
      role,
      disputeId,
    );

    const evidence = await this.prisma.paymentDisputeEvidence.findFirst({
      where: {
        id: evidenceId,
        disputeId,
      },
      select: {
        fileId: true,
      },
    });

    if (!evidence) {
      throw new NotFoundException(
        'Dispute evidence was not found.',
      );
    }

    return this.storageService.getDisputeEvidenceDownloadUrl(
      evidence.fileId,
    );
  }

  async withdrawDispute(
    userId: string,
    role: UserRole,
    disputeId: string,
  ) {
    const dispute = await this.ensureDisputeParticipant(
      userId,
      role,
      disputeId,
    );

    if (dispute.openedById !== userId) {
      throw new ForbiddenException(
        'Only the person who opened the dispute can withdraw it.',
      );
    }

    if (dispute.status !== PaymentDisputeStatus.OPEN) {
      throw new ConflictException(
        'Only disputes that are still open can be withdrawn.',
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.paymentDispute.updateMany({
        where: {
          id: disputeId,
          status: PaymentDisputeStatus.OPEN,
        },
        data: {
          status: PaymentDisputeStatus.WITHDRAWN,
          closedAt: new Date(),
        },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          'This dispute is no longer open.',
        );
      }

      await tx.paymentAgreement.updateMany({
        where: {
          id: dispute.agreementId,
          status: PaymentAgreementStatus.DISPUTED,
        },
        data: {
          status:
            dispute.previousAgreementStatus ??
            PaymentAgreementStatus.ACTIVE,
        },
      });

      await tx.paymentDisputeActivity.create({
        data: {
          disputeId,
          actorId: userId,
          action: 'DISPUTE_WITHDRAWN',
          description: 'The dispute was withdrawn by its opener.',
        },
      });

      return tx.paymentDispute.findUnique({
        where: { id: disputeId },
      });
    });

    await this.notifyDisputeParticipants(disputeId, userId, {
      type: 'PAYMENT_DISPUTE_WITHDRAWN',
      title: 'Payment dispute withdrawn',
      message: 'A payment dispute involving your agreement has been withdrawn.',
    });

    return updated;
  }
  async listAllDisputes(
    adminId: string,
    page = 1,
    limit = 20,
    status?: PaymentDisputeStatus,
  ) {
    await this.ensureAdmin(adminId);

    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      throw new BadRequestException(
        'Page must be at least 1 and limit must be between 1 and 100.',
      );
    }

    const where = status ? { status } : {};

    const [data, total] = await Promise.all([
      this.prisma.paymentDispute.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          agreement: {
            include: {
              organization: {
                select: { id: true, name: true },
              },
              freelancer: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
          openedBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      }),
      this.prisma.paymentDispute.count({ where }),
    ]);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async reviewDispute(
    adminId: string,
    disputeId: string,
    status: PaymentDisputeStatus,
    description: string,
  ) {
    await this.ensureAdmin(adminId);

    if (
      status !== PaymentDisputeStatus.UNDER_REVIEW &&
      status !== PaymentDisputeStatus.AWAITING_RESPONSE
    ) {
      throw new BadRequestException(
        'Review status must be UNDER_REVIEW or AWAITING_RESPONSE.',
      );
    }

    const dispute = await this.prisma.paymentDispute.findUnique({
      where: { id: disputeId },
    });

    if (!dispute) {
      throw new NotFoundException('Payment dispute not found.');
    }

    if (!ACTIVE_DISPUTE_STATUSES.includes(dispute.status)) {
      throw new ConflictException('This dispute is no longer active.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.paymentDispute.updateMany({
        where: {
          id: disputeId,
          status: { in: ACTIVE_DISPUTE_STATUSES },
        },
        data: { status },
      });

      if (result.count !== 1) {
        throw new ConflictException('This dispute is no longer active.');
      }

      await tx.paymentDisputeActivity.create({
        data: {
          disputeId,
          actorId: adminId,
          action: 'DISPUTE_REVIEW_UPDATED',
          description,
          metadata: { status },
        },
      });

      return tx.paymentDispute.findUnique({
        where: { id: disputeId },
      });
    });

    await this.notifyDisputeParticipants(disputeId, adminId, {
      type: 'PAYMENT_DISPUTE_STATUS_UPDATED',
      title: 'Payment dispute status updated',
      message: `Your payment dispute status has been updated to ${status.replace(/_/g, ' ')}.`,
    });

    return updated;
  }
  
  async resolveDispute(
    adminId: string,
    disputeId: string,
    dto: ResolvePaymentDisputeDto,
  ) {
    await this.ensureAdmin(adminId);

    const dispute = await this.prisma.paymentDispute.findUnique({
      where: { id: disputeId },
    });

    if (!dispute) {
      throw new NotFoundException('Payment dispute not found.');
    }

    if (!ACTIVE_DISPUTE_STATUSES.includes(dispute.status)) {
      throw new ConflictException('This dispute is no longer active.');
    }

    const requiresAmount =
      dto.resolution === PaymentDisputeResolution.PARTIAL_REFUND ||
      dto.resolution === PaymentDisputeResolution.MUTUAL_SETTLEMENT;

    if (
      requiresAmount &&
      (dto.resolutionAmount === undefined ||
        !Number.isFinite(dto.resolutionAmount) ||
        dto.resolutionAmount <= 0)
    ) {
      throw new BadRequestException(
        'A positive resolution amount is required for partial refunds and mutual settlements.',
      );
    }

    if (requiresAmount) {
      const agreement = await this.prisma.paymentAgreement.findUnique({
        where: { id: dispute.agreementId },
        select: { totalAmount: true },
      });

      if (!agreement) {
        throw new NotFoundException('Payment agreement not found.');
      }

      if (
        Math.round(dto.resolutionAmount! * 100) >
        Math.round(Number(agreement.totalAmount) * 100)
      ) {
        throw new BadRequestException(
          'The resolution amount cannot exceed the payment agreement amount.',
        );
      }
    }

    const executionStatus =
      dto.resolution === PaymentDisputeResolution.NO_ACTION
        ? PaymentDisputeExecutionStatus.NOT_REQUIRED
        : PaymentDisputeExecutionStatus.PENDING;

    const now = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.paymentDispute.updateMany({
        where: {
          id: disputeId,
          status: { in: ACTIVE_DISPUTE_STATUSES },
        },
        data: {
          status: PaymentDisputeStatus.RESOLVED,
          resolution: dto.resolution,
          resolutionNotes: dto.resolutionNotes?.trim(),
          resolutionAmount: dto.resolutionAmount ?? null,
          resolutionExecutionStatus: executionStatus,
          executionReference: null,
          executionFailureMessage: null,
          executionStartedAt: null,
          executionCompletedAt: null,
          resolvedById: adminId,
          resolvedAt: now,
          closedAt: now,
        },
      });

      if (result.count !== 1) {
        throw new ConflictException('This dispute is no longer active.');
      }

      // Keep the agreement locked until the financial decision
      // has actually been executed and confirmed.
      if (executionStatus === PaymentDisputeExecutionStatus.NOT_REQUIRED) {
        await tx.paymentAgreement.updateMany({
          where: {
            id: dispute.agreementId,
            status: PaymentAgreementStatus.DISPUTED,
          },
          data: {
            status:
              dispute.previousAgreementStatus ??
              PaymentAgreementStatus.ACTIVE,
          },
        });
      }

      await tx.paymentDisputeActivity.create({
        data: {
          disputeId,
          actorId: adminId,
          action: 'DISPUTE_RESOLVED',
          description:
            dto.resolutionNotes?.trim() ||
            'An administrator resolved this payment dispute.',
          metadata: {
            resolution: dto.resolution,
            resolutionAmount: dto.resolutionAmount ?? null,
            executionStatus,
          },
        },
      });

      return tx.paymentDispute.findUnique({
        where: { id: disputeId },
      });
    });

    await this.notifyDisputeParticipants(disputeId, adminId, {
      type: 'PAYMENT_DISPUTE_RESOLVED',
      title: 'Payment dispute resolved',
      message:
        `Your payment dispute has been resolved. Outcome: ` +
        `${dto.resolution.replace(/_/g, ' ').toLowerCase()}. ` +
        (executionStatus === PaymentDisputeExecutionStatus.PENDING
          ? 'The financial outcome is awaiting execution.'
          : 'No financial execution is required.'),
    });

    return updated;
  }
  async rejectDispute(
    adminId: string,
    disputeId: string,
    dto: RejectPaymentDisputeDto,
  ) {
    await this.ensureAdmin(adminId);

    const dispute = await this.prisma.paymentDispute.findUnique({
      where: { id: disputeId },
    });

    if (!dispute) {
      throw new NotFoundException('Payment dispute not found.');
    }

    if (!ACTIVE_DISPUTE_STATUSES.includes(dispute.status)) {
      throw new ConflictException('This dispute is no longer active.');
    }

    const reason = dto.reason.trim();

    const rejected = await this.prisma.$transaction(async (tx) => {
      const result = await tx.paymentDispute.updateMany({
        where: {
          id: disputeId,
          status: { in: ACTIVE_DISPUTE_STATUSES },
        },
        data: {
          status: PaymentDisputeStatus.REJECTED,
          resolvedById: adminId,
          resolvedAt: new Date(),
          closedAt: new Date(),
          resolutionNotes: reason,
        },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          'This dispute is no longer active.',
        );
      }

      await tx.paymentAgreement.updateMany({
        where: {
          id: dispute.agreementId,
          status: PaymentAgreementStatus.DISPUTED,
        },
        data: {
          status:
            dispute.previousAgreementStatus ??
            PaymentAgreementStatus.ACTIVE,
        },
      });

      await tx.paymentDisputeActivity.create({
        data: {
          disputeId,
          actorId: adminId,
          action: 'DISPUTE_REJECTED',
          description: reason,
          metadata: {
            status: PaymentDisputeStatus.REJECTED,
          },
        },
      });

      return tx.paymentDispute.findUnique({
        where: { id: disputeId },
      });
    });

    await this.notifyDisputeParticipants(disputeId, adminId, {
      type: 'PAYMENT_DISPUTE_REJECTED',
      title: 'Payment dispute rejected',
      message: 'Your payment dispute has been rejected by an administrator.',
    });

    return rejected;
  }
  async getAdminDispute(
    adminId: string,
    disputeId: string,
  ) {
    await this.ensureAdmin(adminId);

    const dispute = await this.prisma.paymentDispute.findUnique({
      where: { id: disputeId },
      include: {
        agreement: {
          include: {
            organization: true,
            freelancer: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            installments: {
              include: {
                transactions: true,
              },
            },
          },
        },
        openedBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        resolvedBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
        evidence: {
          orderBy: {
            createdAt: 'asc',
          },
          include: {
            file: {
              select: {
                id: true,
                originalName: true,
                mimeType: true,
                sizeBytes: true,
                uploadedAt: true,
              },
            },
          },
        },
        activities: {
          orderBy: { createdAt: 'asc' },
          include: {
            actor: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                role: true,
              },
            },
          },
        },
      },
    });

    if (!dispute) {
      throw new NotFoundException('Payment dispute not found.');
    }

    return dispute;
  }
}







