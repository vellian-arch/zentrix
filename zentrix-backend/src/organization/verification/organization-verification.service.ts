
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  AccountStatus,
  OrganizationMemberRole,
  OrganizationMemberStatus,
  OrganizationVerificationStatus,
  OrganizationVerificationSubmissionStatus,
  StoredFilePurpose,
  StoredFileStatus,
  UserRole,
  Prisma,
} from '../../generated/prisma/client.js';

import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateOrganizationVerificationDto } from './dto/create-organization-verification.dto.js';
import { ReviewOrganizationVerificationDto } from './dto/review-organization-verification.dto.js';

@Injectable()
export class OrganizationVerificationService {
  constructor(private readonly prisma: PrismaService) {}

  private async getOrganizationAccess(
    userId: string,
    organizationId: string,
    requireManager = false,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        status: true,
        emailVerified: true,
      },
    });

    if (
      !user ||
      user.status !== AccountStatus.ACTIVE ||
      !user.emailVerified
    ) {
      throw new ForbiddenException(
        'An active, email-verified account is required.',
      );
    }

    const membership = await this.prisma.organizationMember.findFirst({
      where: {
        organizationId,
        userId,
        status: OrganizationMemberStatus.ACTIVE,
      },
      include: {
        organization: true,
      },
    });

    if (!membership) {
      throw new ForbiddenException(
        'You do not have access to this organization.',
      );
    }

    if (
      requireManager &&
      membership.role !== OrganizationMemberRole.OWNER &&
      membership.role !== OrganizationMemberRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Only organization owners and administrators can manage verification.',
      );
    }

    return membership;
  }

  private async ensureAdmin(adminId: string) {
    const admin = await this.prisma.user.findUnique({
      where: { id: adminId },
      select: {
        id: true,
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
        'Active, email-verified administrator access is required.',
      );
    }

    return admin;
  }

  private async validateEvidenceFiles(
    tx: Prisma.TransactionClient,
    userId: string,
    evidenceFileIds: string[],
  ) {
    if (
      !Array.isArray(evidenceFileIds) ||
      evidenceFileIds.length === 0
    ) {
      throw new BadRequestException(
        'At least one company document must be provided.',
      );
    }

    if (
      evidenceFileIds.length > 10 ||
      new Set(evidenceFileIds).size !== evidenceFileIds.length
    ) {
      throw new BadRequestException(
        'Provide between 1 and 10 unique document files.',
      );
    }

    const sortedIds = [...evidenceFileIds].sort();

    for (const fileId of sortedIds) {
      const locked = await tx.storedFile.updateMany({
        where: {
          id: fileId,
          ownerId: userId,
          purpose: StoredFilePurpose.ORGANIZATION_DOCUMENT,
          status: StoredFileStatus.AVAILABLE,
        },
        data: {
          updatedAt: new Date(),
        },
      });

      if (locked.count !== 1) {
        throw new BadRequestException(
          'One or more documents are unavailable, invalid, or do not belong to your account.',
        );
      }
    }

    const files = await tx.storedFile.findMany({
      where: {
        id: { in: sortedIds },
        ownerId: userId,
        purpose: StoredFilePurpose.ORGANIZATION_DOCUMENT,
        status: StoredFileStatus.AVAILABLE,
      },
      include: {
        organizationVerificationEvidence: true,
      },
    });

    if (files.length !== sortedIds.length) {
      throw new BadRequestException(
        'One or more documents could not be validated.',
      );
    }

    if (
      files.some(
        (file) => file.organizationVerificationEvidence.length > 0,
      )
    ) {
      throw new BadRequestException(
        'A document is already attached to another company verification submission.',
      );
    }

    return files;
  }

  async create(
    userId: string,
    organizationId: string,
    dto: CreateOrganizationVerificationDto,
  ) {
    await this.getOrganizationAccess(userId, organizationId, true);

    return this.prisma.$transaction(async (tx) => {
      const organization = await tx.organization.findUnique({
        where: { id: organizationId },
        select: {
          id: true,
          verificationStatus: true,
        },
      });

      if (!organization) {
        throw new NotFoundException('Organization not found.');
      }

      if (
        organization.verificationStatus ===
        OrganizationVerificationStatus.VERIFIED
      ) {
        throw new BadRequestException(
          'This organization is already verified.',
        );
      }

      const existing = await tx.organizationVerification.findFirst({
        where: {
          organizationId,
          status: {
            in: [
              OrganizationVerificationSubmissionStatus.PENDING,
              OrganizationVerificationSubmissionStatus.UNDER_REVIEW,
            ],
          },
        },
        select: { id: true },
      });

      if (existing) {
        throw new BadRequestException(
          'This organization already has an active verification submission.',
        );
      }

      await this.validateEvidenceFiles(
        tx,
        userId,
        dto.evidenceFileIds,
      );

      const verification = await tx.organizationVerification.create({
        data: {
          organizationId,
          submittedById: userId,
          registrationNumber: dto.registrationNumber?.trim() || null,
          registrationCountry: dto.registrationCountry?.trim() || null,
          status: OrganizationVerificationSubmissionStatus.PENDING,
          evidenceFiles: {
            create: dto.evidenceFileIds.map((fileId) => ({
              fileId,
            })),
          },
        },
        include: {
          evidenceFiles: {
            include: {
              file: {
                select: {
                  id: true,
                  originalName: true,
                  mimeType: true,
                  sizeBytes: true,
                  purpose: true,
                  status: true,
                  uploadedAt: true,
                },
              },
            },
          },
        },
      });

      await tx.organization.update({
        where: { id: organizationId },
        data: {
          verificationStatus: OrganizationVerificationStatus.PENDING,
        },
      });

      return verification;
    });
  }

  async findMine(userId: string, organizationId: string) {
    await this.getOrganizationAccess(userId, organizationId);

    return this.prisma.organizationVerification.findMany({
      where: { organizationId },
      orderBy: { submittedAt: 'desc' },
      include: {
        submittedBy: {
          select: {
            id: true,
            email: true,
          },
        },
        reviewer: {
          select: {
            id: true,
            email: true,
          },
        },
        evidenceFiles: {
          include: {
            file: {
              select: {
                id: true,
                originalName: true,
                mimeType: true,
                sizeBytes: true,
                purpose: true,
                status: true,
                uploadedAt: true,
              },
            },
          },
        },
      },
    });
  }

  async findOne(
    userId: string,
    organizationId: string,
    verificationId: string,
  ) {
    await this.getOrganizationAccess(userId, organizationId);

    const verification =
      await this.prisma.organizationVerification.findFirst({
        where: {
          id: verificationId,
          organizationId,
        },
        include: {
          submittedBy: {
            select: {
              id: true,
              email: true,
            },
          },
          reviewer: {
            select: {
              id: true,
              email: true,
            },
          },
          evidenceFiles: {
            include: {
              file: {
                select: {
                  id: true,
                  originalName: true,
                  mimeType: true,
                  sizeBytes: true,
                  purpose: true,
                  status: true,
                  uploadedAt: true,
                },
              },
            },
          },
        },
      });

    if (!verification) {
      throw new NotFoundException(
        'Organization verification submission not found.',
      );
    }

    return verification;
  }

  async cancel(
    userId: string,
    organizationId: string,
    verificationId: string,
  ) {
    await this.getOrganizationAccess(userId, organizationId, true);

    return this.prisma.$transaction(async (tx) => {
      const verification = await tx.organizationVerification.findFirst({
        where: {
          id: verificationId,
          organizationId,
        },
      });

      if (!verification) {
        throw new NotFoundException(
          'Organization verification submission not found.',
        );
      }

      if (
        verification.submittedById !== userId &&
        verification.status !==
          OrganizationVerificationSubmissionStatus.PENDING
      ) {
        throw new ForbiddenException(
          'Only the original submitter can cancel this submission.',
        );
      }

      if (
        verification.status !==
          OrganizationVerificationSubmissionStatus.PENDING &&
        verification.status !==
          OrganizationVerificationSubmissionStatus.UNDER_REVIEW
      ) {
        throw new BadRequestException(
          'Only pending or under-review submissions can be cancelled.',
        );
      }

      const updated = await tx.organizationVerification.update({
        where: { id: verificationId },
        data: {
          status: OrganizationVerificationSubmissionStatus.CANCELLED,
        },
      });

      const otherApproved = await tx.organizationVerification.findFirst({
        where: {
          organizationId,
          id: { not: verificationId },
          status: OrganizationVerificationSubmissionStatus.APPROVED,
        },
        select: { id: true },
      });

      await tx.organization.update({
        where: { id: organizationId },
        data: {
          verificationStatus: otherApproved
            ? OrganizationVerificationStatus.VERIFIED
            : OrganizationVerificationStatus.UNVERIFIED,
        },
      });

      return updated;
    });
  }

  async findAllForAdmin(
    adminId: string,
    page = 1,
    limit = 20,
    status?: OrganizationVerificationSubmissionStatus,
  ) {
    await this.ensureAdmin(adminId);

    const safePage = Math.max(1, page);
    const safeLimit = Math.min(50, Math.max(1, limit));

    const where: Prisma.OrganizationVerificationWhereInput = status
      ? { status }
      : {};

    const [items, total] = await this.prisma.$transaction([
      this.prisma.organizationVerification.findMany({
        where,
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
        orderBy: { submittedAt: 'asc' },
        include: {
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
              countryCode: true,
              verificationStatus: true,
            },
          },
          submittedBy: {
            select: {
              id: true,
              email: true,
            },
          },
          evidenceFiles: {
            include: {
              file: {
                select: {
                  id: true,
                  originalName: true,
                  mimeType: true,
                  sizeBytes: true,
                  purpose: true,
                  status: true,
                  uploadedAt: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.organizationVerification.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }

  async review(
    adminId: string,
    verificationId: string,
    dto: ReviewOrganizationVerificationDto,
  ) {
    await this.ensureAdmin(adminId);

    if (
      dto.status !== OrganizationVerificationSubmissionStatus.APPROVED &&
      dto.status !== OrganizationVerificationSubmissionStatus.REJECTED
    ) {
      throw new BadRequestException(
        'A submission can only be approved or rejected.',
      );
    }

    if (
      dto.status === OrganizationVerificationSubmissionStatus.REJECTED &&
      !dto.reviewNotes?.trim()
    ) {
      throw new BadRequestException(
        'Review notes are required when rejecting a submission.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const verification = await tx.organizationVerification.findUnique({
        where: { id: verificationId },
      });

      if (!verification) {
        throw new NotFoundException(
          'Organization verification submission not found.',
        );
      }

      if (
        verification.status !==
          OrganizationVerificationSubmissionStatus.PENDING &&
        verification.status !==
          OrganizationVerificationSubmissionStatus.UNDER_REVIEW
      ) {
        throw new BadRequestException(
          'This submission has already been reviewed or cancelled.',
        );
      }

      const claimed = await tx.organizationVerification.updateMany({
        where: {
          id: verificationId,
          status: {
            in: [
              OrganizationVerificationSubmissionStatus.PENDING,
              OrganizationVerificationSubmissionStatus.UNDER_REVIEW,
            ],
          },
        },
        data: {
          status: dto.status,
          reviewerId: adminId,
          reviewNotes: dto.reviewNotes?.trim() || null,
          reviewedAt: new Date(),
        },
      });

      if (claimed.count !== 1) {
        throw new BadRequestException(
          'This submission has already been processed.',
        );
      }

      await tx.organization.update({
        where: { id: verification.organizationId },
        data: {
          verificationStatus:
            dto.status ===
            OrganizationVerificationSubmissionStatus.APPROVED
              ? OrganizationVerificationStatus.VERIFIED
              : OrganizationVerificationStatus.REJECTED,
        },
      });

      return tx.organizationVerification.findUnique({
        where: { id: verificationId },
        include: {
          organization: true,
          submittedBy: {
            select: {
              id: true,
              email: true,
            },
          },
          reviewer: {
            select: {
              id: true,
              email: true,
            },
          },
          evidenceFiles: {
            include: {
              file: {
                select: {
                  id: true,
                  originalName: true,
                  mimeType: true,
                  sizeBytes: true,
                  purpose: true,
                  status: true,
                  uploadedAt: true,
                },
              },
            },
          },
        },
      });
    });
  }
}
