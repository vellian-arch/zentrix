
import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';

import {
  AccountStatus,
  FreelancerRecordVerificationStatus,
  FreelancerVerificationStatus,
  FreelancerVerificationType,
  Prisma,
  StoredFilePurpose,
  StoredFileStatus,
  UserRole,
} from '../../generated/prisma/client.js';

import { CreateVerificationDto } from './dto/create-verification.dto.js';
import { UpdateVerificationDto } from './dto/update-verification.dto.js';
import { ReviewVerificationDto } from './dto/review-verification.dto.js';

@Injectable()
export class VerificationService {
  constructor(private readonly prisma: PrismaService) {}

  private async getFreelancerProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        status: true,
        emailVerified: true,
        freelancerProfile: {
          select: { id: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User account not found.');
    }

    if (
      user.role !== UserRole.FREELANCER ||
      user.status !== AccountStatus.ACTIVE ||
      !user.emailVerified
    ) {
      throw new ForbiddenException(
        'Only active, email-verified freelancers can manage verification submissions.',
      );
    }

    if (!user.freelancerProfile) {
      throw new BadRequestException(
        'Create your freelancer profile before submitting verification documents.',
      );
    }

    return user.freelancerProfile;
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
        'Only active, email-verified administrators can review verification submissions.',
      );
    }

    return admin;
  }

  private validateDates(
    issuedAt?: string | Date | null,
    expiresAt?: string | Date | null,
  ) {
    if (issuedAt) {
      const issued = new Date(issuedAt);

      if (Number.isNaN(issued.getTime())) {
        throw new BadRequestException(
          'Invalid verification issue date.',
        );
      }
    }

    if (expiresAt) {
      const expires = new Date(expiresAt);

      if (Number.isNaN(expires.getTime())) {
        throw new BadRequestException(
          'Invalid verification expiry date.',
        );
      }
    }

    if (issuedAt && expiresAt) {
      const issued = new Date(issuedAt);
      const expires = new Date(expiresAt);

      if (expires <= issued) {
        throw new BadRequestException(
          'The expiry date must be later than the issue date.',
        );
      }
    }
  }

  /**
   * Validates and locks evidence files before attaching them.
   * Files are locked in sorted order to reduce deadlock risk.
   *
   * When updating a submission, evidence already attached
   * to that same submission is allowed.
   */
  private async validateEvidenceFiles(
    tx: Prisma.TransactionClient,
    userId: string,
    evidenceFileIds: string[],
    verificationId?: string,
  ) {
    if (evidenceFileIds.length > 10) {
      throw new BadRequestException(
        'A maximum of 10 evidence files is allowed.',
      );
    }

    if (
      new Set(evidenceFileIds).size !== evidenceFileIds.length
    ) {
      throw new BadRequestException(
        'Duplicate evidence file IDs are not allowed.',
      );
    }

    if (evidenceFileIds.length === 0) {
      return;
    }

    const sortedFileIds = [...evidenceFileIds].sort();

    for (const fileId of sortedFileIds) {
      // Acquire a database row lock through an update.
      // The lock remains held until this transaction finishes.
      const locked = await tx.storedFile.updateMany({
        where: {
          id: fileId,
          ownerId: userId,
          purpose: StoredFilePurpose.VERIFICATION_EVIDENCE,
          status: StoredFileStatus.AVAILABLE,
        },
        data: {
          updatedAt: new Date(),
        },
      });

      if (locked.count !== 1) {
        const file = await tx.storedFile.findUnique({
          where: { id: fileId },
          select: {
            id: true,
            ownerId: true,
            purpose: true,
            status: true,
          },
        });

        if (!file) {
          throw new NotFoundException(
            'An evidence file was not found.',
          );
        }

        if (file.ownerId !== userId) {
          throw new ForbiddenException(
            'You can only use evidence files belonging to your account.',
          );
        }

        if (
          file.purpose !== StoredFilePurpose.VERIFICATION_EVIDENCE
        ) {
          throw new BadRequestException(
            'An evidence file has an invalid purpose.',
          );
        }

        throw new BadRequestException(
          'An evidence file is unavailable or being deleted.',
        );
      }

      // Check existing associations after acquiring the lock.
      const file = await tx.storedFile.findUnique({
        where: { id: fileId },
        include: {
          profilePhotoFor: {
            select: { id: true },
          },
          profileCoverFor: {
            select: { id: true },
          },
          portfolioCoverFor: {
            select: { id: true },
          },
          portfolioMedia: {
            select: { id: true },
          },
          verificationEvidence: {
            select: {
              id: true,
              verificationId: true,
            },
          },
        },
      });

      if (!file) {
        throw new NotFoundException(
          'An evidence file was not found.',
        );
      }

      const attachedElsewhere =
        file.profilePhotoFor !== null ||
        file.profileCoverFor !== null ||
        file.portfolioCoverFor !== null ||
        file.portfolioMedia.length > 0 ||
        file.verificationEvidence.some(
          (evidence) =>
            evidence.verificationId !== verificationId,
        );

      if (attachedElsewhere) {
        throw new BadRequestException(
          'An evidence file is already attached to another resource or verification submission.',
        );
      }
    }
  }

  private readonly verificationInclude = {
    evidenceFiles: {
      select: {
        id: true,
        createdAt: true,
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
    employmentRecord: {
      select: {
        id: true,
        companyName: true,
        jobTitle: true,
        verificationStatus: true,
      },
    },
    educationRecord: {
      select: {
        id: true,
        institution: true,
        qualification: true,
        verificationStatus: true,
      },
    },
    certificationRecord: {
      select: {
        id: true,
        name: true,
        issuingOrganization: true,
        verificationStatus: true,
      },
    },
    experienceRecord: {
      select: {
        id: true,
        projectTitle: true,
        clientName: true,
        verificationStatus: true,
        verifiedAt: true,
      },
    },
  };

  /**
   * Validates the target record, claims it for verification,
   * and returns the appropriate foreign-key field.
   */
  private async prepareTargetRecord(
    tx: Prisma.TransactionClient,
    profileId: string,
    type: FreelancerVerificationType,
    recordId?: string,
  ): Promise<{
    employmentId?: string;
    educationId?: string;
    certificationId?: string;
    experienceId?: string;
  }> {
    if (type === FreelancerVerificationType.IDENTITY) {
      if (recordId) {
        throw new BadRequestException(
          'Identity verification must not reference a freelancer record.',
        );
      }

      return {};
    }

    if (!recordId) {
      throw new BadRequestException(
        'A recordId is required for this verification type.',
      );
    }

    const claimableStatuses = [
      FreelancerRecordVerificationStatus.SELF_REPORTED,
      FreelancerRecordVerificationStatus.REJECTED,
    ];

    if (type === FreelancerVerificationType.EMPLOYMENT) {
      const record = await tx.freelancerEmployment.findFirst({
        where: {
          id: recordId,
          freelancerProfileId: profileId,
        },
        select: {
          id: true,
          verificationStatus: true,
        },
      });

      if (!record) {
        throw new NotFoundException(
          'The employment record was not found in your freelancer profile.',
        );
      }

      if (
        record.verificationStatus ===
        FreelancerRecordVerificationStatus.VERIFIED
      ) {
        throw new BadRequestException(
          'This employment record is already verified.',
        );
      }

      const claimed = await tx.freelancerEmployment.updateMany({
        where: {
          id: recordId,
          freelancerProfileId: profileId,
          verificationStatus: { in: claimableStatuses },
        },
        data: {
          verificationStatus:
            FreelancerRecordVerificationStatus.PENDING,
        },
      });

      if (claimed.count !== 1) {
        throw new BadRequestException(
          'This employment record already has an active verification submission.',
        );
      }

      return { employmentId: recordId };
    }

    if (type === FreelancerVerificationType.EDUCATION) {
      const record = await tx.freelancerEducation.findFirst({
        where: {
          id: recordId,
          freelancerProfileId: profileId,
        },
        select: {
          id: true,
          verificationStatus: true,
        },
      });

      if (!record) {
        throw new NotFoundException(
          'The education record was not found in your freelancer profile.',
        );
      }

      if (
        record.verificationStatus ===
        FreelancerRecordVerificationStatus.VERIFIED
      ) {
        throw new BadRequestException(
          'This education record is already verified.',
        );
      }

      const claimed = await tx.freelancerEducation.updateMany({
        where: {
          id: recordId,
          freelancerProfileId: profileId,
          verificationStatus: { in: claimableStatuses },
        },
        data: {
          verificationStatus:
            FreelancerRecordVerificationStatus.PENDING,
        },
      });

      if (claimed.count !== 1) {
        throw new BadRequestException(
          'This education record already has an active verification submission.',
        );
      }

      return { educationId: recordId };
    }

    if (
      type ===
      FreelancerVerificationType.PROFESSIONAL_CERTIFICATION
    ) {
      const record = await tx.freelancerCertification.findFirst({
        where: {
          id: recordId,
          freelancerProfileId: profileId,
        },
        select: {
          id: true,
          verificationStatus: true,
        },
      });

      if (!record) {
        throw new NotFoundException(
          'The certification record was not found in your freelancer profile.',
        );
      }

      if (
        record.verificationStatus ===
        FreelancerRecordVerificationStatus.VERIFIED
      ) {
        throw new BadRequestException(
          'This certification record is already verified.',
        );
      }

      const claimed = await tx.freelancerCertification.updateMany({
        where: {
          id: recordId,
          freelancerProfileId: profileId,
          verificationStatus: { in: claimableStatuses },
        },
        data: {
          verificationStatus:
            FreelancerRecordVerificationStatus.PENDING,
        },
      });

      if (claimed.count !== 1) {
        throw new BadRequestException(
          'This certification record already has an active verification submission.',
        );
      }

      return { certificationId: recordId };
    }

    if (
      type === FreelancerVerificationType.PROJECT_EXPERIENCE
    ) {
      const record = await tx.freelancerExperienceRecord.findFirst({
        where: {
          id: recordId,
          freelancerProfileId: profileId,
        },
        select: {
          id: true,
          completedAt: true,
          verificationStatus: true,
        },
      });

      if (!record) {
        throw new NotFoundException(
          'The project experience record was not found in your freelancer profile.',
        );
      }

      if (!record.completedAt) {
        throw new BadRequestException(
          'Only completed project experience records can be verified.',
        );
      }

      if (
        record.verificationStatus ===
        FreelancerRecordVerificationStatus.VERIFIED
      ) {
        throw new BadRequestException(
          'This project experience record is already verified.',
        );
      }

      const claimed = await tx.freelancerExperienceRecord.updateMany({
        where: {
          id: recordId,
          freelancerProfileId: profileId,
          verificationStatus: { in: claimableStatuses },
        },
        data: {
          verificationStatus:
            FreelancerRecordVerificationStatus.PENDING,
          verifiedAt: null,
        },
      });

      if (claimed.count !== 1) {
        throw new BadRequestException(
          'This project experience record already has an active verification submission.',
        );
      }

      return { experienceId: recordId };
    }

    throw new BadRequestException(
      'Unsupported freelancer verification type.',
    );
  }

  async create(userId: string, dto: CreateVerificationDto) {
    const profile = await this.getFreelancerProfile(userId);

    this.validateDates(dto.issuedAt, dto.expiresAt);

    const evidenceFileIds = dto.evidenceFileIds ?? [];

    return this.prisma.$transaction(async (tx) => {
      await this.validateEvidenceFiles(
        tx,
        userId,
        evidenceFileIds,
      );

      const recordLink = await this.prepareTargetRecord(
        tx,
        profile.id,
        dto.type,
        dto.recordId,
      );

      return tx.freelancerVerification.create({
        data: {
          freelancerProfileId: profile.id,
          ...recordLink,
          type: dto.type,
          level: dto.level,
          title: dto.title.trim(),
          description: dto.description?.trim(),
          issuingOrganization: dto.issuingOrganization?.trim(),
          credentialNumber: dto.credentialNumber?.trim(),
          credentialUrl: dto.credentialUrl,

          issuedAt: dto.issuedAt
            ? new Date(dto.issuedAt)
            : null,

          expiresAt: dto.expiresAt
            ? new Date(dto.expiresAt)
            : null,

          evidenceFiles: {
            create: evidenceFileIds.map((fileId) => ({
              file: {
                connect: { id: fileId },
              },
            })),
          },
        },
        include: this.verificationInclude,
      });
    });
  }

  async findMine(userId: string) {
    const profile = await this.getFreelancerProfile(userId);

    return this.prisma.freelancerVerification.findMany({
      where: {
        freelancerProfileId: profile.id,
      },
      include: this.verificationInclude,
      orderBy: {
        submittedAt: 'desc',
      },
    });
  }

  async findOne(userId: string, verificationId: string) {
    const profile = await this.getFreelancerProfile(userId);

    const verification =
      await this.prisma.freelancerVerification.findFirst({
        where: {
          id: verificationId,
          freelancerProfileId: profile.id,
        },
        include: this.verificationInclude,
      });

    if (!verification) {
      throw new NotFoundException(
        'Verification submission not found.',
      );
    }

    return verification;
  }

  async update(
    userId: string,
    verificationId: string,
    dto: UpdateVerificationDto,
  ) {
    const verification = await this.findOne(
      userId,
      verificationId,
    );

    if (
      verification.status !==
      FreelancerVerificationStatus.PENDING
    ) {
      throw new BadRequestException(
        'Only pending verification submissions can be updated.',
      );
    }

    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'Provide at least one field to update.',
      );
    }

    if (
      dto.type !== undefined &&
      dto.type !== verification.type
    ) {
      throw new BadRequestException(
        'The verification type cannot be changed after submission.',
      );
    }

    const existingRecordId =
      verification.employmentId ??
      verification.educationId ??
      verification.certificationId ??
      verification.experienceId ??
      undefined;

    if (
      dto.recordId !== undefined &&
      dto.recordId !== existingRecordId
    ) {
      throw new BadRequestException(
        'The linked freelancer record cannot be changed after submission.',
      );
    }

    const issuedAt =
      dto.issuedAt !== undefined
        ? dto.issuedAt
        : verification.issuedAt;

    const expiresAt =
      dto.expiresAt !== undefined
        ? dto.expiresAt
        : verification.expiresAt;

    this.validateDates(issuedAt, expiresAt);

    return this.prisma.$transaction(async (tx) => {
      if (dto.evidenceFileIds !== undefined) {
        await this.validateEvidenceFiles(
          tx,
          userId,
          dto.evidenceFileIds,
          verification.id,
        );

        await tx.freelancerVerificationEvidence.deleteMany({
          where: {
            verificationId: verification.id,
          },
        });

        if (dto.evidenceFileIds.length > 0) {
          await tx.freelancerVerificationEvidence.createMany({
            data: dto.evidenceFileIds.map((fileId) => ({
              verificationId: verification.id,
              fileId,
            })),
          });
        }
      }

      const updated = await tx.freelancerVerification.updateMany({
        where: {
          id: verification.id,
          freelancerProfileId: verification.freelancerProfileId,
          status: FreelancerVerificationStatus.PENDING,
        },
        data: {
          ...(dto.level !== undefined && {
            level: dto.level,
          }),

          ...(dto.title !== undefined && {
            title: dto.title.trim(),
          }),

          ...(dto.description !== undefined && {
            description: dto.description.trim(),
          }),

          ...(dto.issuingOrganization !== undefined && {
            issuingOrganization: dto.issuingOrganization.trim(),
          }),

          ...(dto.credentialNumber !== undefined && {
            credentialNumber: dto.credentialNumber.trim(),
          }),

          ...(dto.credentialUrl !== undefined && {
            credentialUrl: dto.credentialUrl,
          }),

          ...(dto.issuedAt !== undefined && {
            issuedAt: dto.issuedAt
              ? new Date(dto.issuedAt)
              : null,
          }),

          ...(dto.expiresAt !== undefined && {
            expiresAt: dto.expiresAt
              ? new Date(dto.expiresAt)
              : null,
          }),
        },
      });

      if (updated.count !== 1) {
        throw new BadRequestException(
          'This verification submission is no longer pending.',
        );
      }

      return tx.freelancerVerification.findUniqueOrThrow({
        where: { id: verification.id },
        include: this.verificationInclude,
      });
    });
  }

  async cancel(userId: string, verificationId: string) {
    const verification = await this.findOne(
      userId,
      verificationId,
    );

    if (
      verification.status !==
      FreelancerVerificationStatus.PENDING
    ) {
      throw new BadRequestException(
        'Only pending verification submissions can be cancelled.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const cancelled = await tx.freelancerVerification.updateMany({
        where: {
          id: verification.id,
          freelancerProfileId: verification.freelancerProfileId,
          status: FreelancerVerificationStatus.PENDING,
        },
        data: {
          status: FreelancerVerificationStatus.CANCELLED,
        },
      });

      if (cancelled.count !== 1) {
        throw new BadRequestException(
          'This verification submission is no longer pending.',
        );
      }

      await this.updateLinkedRecordStatus(
        tx,
        verification,
        FreelancerRecordVerificationStatus.SELF_REPORTED,
        null,
      );

      return tx.freelancerVerification.findUniqueOrThrow({
        where: { id: verification.id },
        include: this.verificationInclude,
      });
    });
  }

  private async updateLinkedRecordStatus(
    tx: Prisma.TransactionClient,
    verification: {
      type: FreelancerVerificationType;
      freelancerProfileId: string;
      employmentId: string | null;
      educationId: string | null;
      certificationId: string | null;
      experienceId: string | null;
    },
    status: FreelancerRecordVerificationStatus,
    verifiedAt: Date | null,
  ) {
    const linkedIds = [
      verification.employmentId,
      verification.educationId,
      verification.certificationId,
      verification.experienceId,
    ].filter((id): id is string => Boolean(id));

    if (verification.type === FreelancerVerificationType.IDENTITY) {
      if (linkedIds.length !== 0) {
        throw new BadRequestException(
          'Identity verification cannot reference a freelancer record.',
        );
      }

      return;
    }

    const expectedRecordId =
      verification.type === FreelancerVerificationType.EMPLOYMENT
        ? verification.employmentId
        : verification.type === FreelancerVerificationType.EDUCATION
          ? verification.educationId
          : verification.type ===
              FreelancerVerificationType.PROFESSIONAL_CERTIFICATION
            ? verification.certificationId
            : verification.type ===
                FreelancerVerificationType.PROJECT_EXPERIENCE
              ? verification.experienceId
              : null;

    if (!expectedRecordId || linkedIds.length !== 1) {
      throw new BadRequestException(
        'This verification submission has an invalid or missing linked freelancer record.',
      );
    }

    if (verification.employmentId) {
      const result = await tx.freelancerEmployment.updateMany({
        where: {
          id: verification.employmentId,
          freelancerProfileId: verification.freelancerProfileId,
          verificationStatus:
            FreelancerRecordVerificationStatus.PENDING,
        },
        data: { verificationStatus: status },
      });

      if (result.count !== 1) {
        throw new BadRequestException(
          'The linked employment record is no longer awaiting verification.',
        );
      }
    }

    if (verification.educationId) {
      const result = await tx.freelancerEducation.updateMany({
        where: {
          id: verification.educationId,
          freelancerProfileId: verification.freelancerProfileId,
          verificationStatus:
            FreelancerRecordVerificationStatus.PENDING,
        },
        data: { verificationStatus: status },
      });

      if (result.count !== 1) {
        throw new BadRequestException(
          'The linked education record is no longer awaiting verification.',
        );
      }
    }

    if (verification.certificationId) {
      const result = await tx.freelancerCertification.updateMany({
        where: {
          id: verification.certificationId,
          freelancerProfileId: verification.freelancerProfileId,
          verificationStatus:
            FreelancerRecordVerificationStatus.PENDING,
        },
        data: { verificationStatus: status },
      });

      if (result.count !== 1) {
        throw new BadRequestException(
          'The linked certification record is no longer awaiting verification.',
        );
      }
    }

    if (verification.experienceId) {
      const result = await tx.freelancerExperienceRecord.updateMany({
        where: {
          id: verification.experienceId,
          freelancerProfileId: verification.freelancerProfileId,
          verificationStatus:
            FreelancerRecordVerificationStatus.PENDING,
        },
        data: {
          verificationStatus: status,
          verifiedAt:
            status === FreelancerRecordVerificationStatus.VERIFIED
              ? verifiedAt
              : null,
        },
      });

      if (result.count !== 1) {
        throw new BadRequestException(
          'The linked project experience record is no longer awaiting verification.',
        );
      }
    }
  }

  async findAllForAdmin(
    adminId: string,
    status?: FreelancerVerificationStatus,
    page = 1,
    limit = 20,
  ) {
    await this.ensureAdmin(adminId);

    const safePage = Math.max(1, page);
    const safeLimit = Math.min(50, Math.max(1, limit));

    const where = status ? { status } : {};

    const [items, total] = await this.prisma.$transaction([
      this.prisma.freelancerVerification.findMany({
        where,
        include: {
          ...this.verificationInclude,
          freelancerProfile: {
            select: {
              id: true,
              headline: true,
              professionalTitle: true,
              country: true,
              city: true,
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
        },
        orderBy: {
          submittedAt: 'asc',
        },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      }),

      this.prisma.freelancerVerification.count({ where }),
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
    dto: ReviewVerificationDto,
  ) {
    await this.ensureAdmin(adminId);

    if (
      dto.status !== FreelancerVerificationStatus.APPROVED &&
      dto.status !== FreelancerVerificationStatus.REJECTED
    ) {
      throw new BadRequestException(
        'An administrator can only approve or reject a verification submission.',
      );
    }

    if (
      dto.status === FreelancerVerificationStatus.REJECTED &&
      !dto.reviewNotes?.trim()
    ) {
      throw new BadRequestException(
        'A rejection explanation is required.',
      );
    }

    const verification =
      await this.prisma.freelancerVerification.findUnique({
        where: { id: verificationId },
      });

    if (!verification) {
      throw new NotFoundException(
        'Verification submission not found.',
      );
    }

    const now = new Date();

    const recordStatus =
      dto.status === FreelancerVerificationStatus.APPROVED
        ? FreelancerRecordVerificationStatus.VERIFIED
        : FreelancerRecordVerificationStatus.REJECTED;

    return this.prisma.$transaction(async (tx) => {
      const reviewed = await tx.freelancerVerification.updateMany({
        where: {
          id: verification.id,
          status: {
            in: [
              FreelancerVerificationStatus.PENDING,
              FreelancerVerificationStatus.UNDER_REVIEW,
            ],
          },
        },
        data: {
          status: dto.status,
          reviewerId: adminId,
          reviewNotes: [
            dto.reviewNotes?.trim(),
            dto.additionalNotes?.trim(),
          ]
            .filter(Boolean)
            .join('\n\n') || null,
          reviewedAt: now,
        },
      });

      if (reviewed.count !== 1) {
        throw new BadRequestException(
          'This verification submission has already been processed.',
        );
      }

      await this.updateLinkedRecordStatus(
        tx,
        verification,
        recordStatus,
        dto.status === FreelancerVerificationStatus.APPROVED
          ? now
          : null,
      );

      return tx.freelancerVerification.findUniqueOrThrow({
        where: { id: verification.id },
        include: this.verificationInclude,
      });
    });
  }
}
