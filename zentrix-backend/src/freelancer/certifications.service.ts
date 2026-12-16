
import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import {
  UserRole,
  FreelancerRecordVerificationStatus,
  FreelancerVerificationStatus,
} from '../generated/prisma/client.js';

import { CreateCertificationDto } from './certifications/dto/create-certification.dto.js';
import { UpdateCertificationDto } from './certifications/dto/update-certification.dto.js';

@Injectable()
export class CertificationsService {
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

    if (user.role !== UserRole.FREELANCER) {
      throw new ForbiddenException(
        'Only freelancer accounts can manage certifications.',
      );
    }

    if (user.status !== 'ACTIVE' || !user.emailVerified) {
      throw new ForbiddenException(
        'Your account must be active and email-verified.',
      );
    }

    if (!user.freelancerProfile) {
      throw new NotFoundException(
        'Freelancer profile not found. Create your profile first.',
      );
    }

    return user.freelancerProfile;
  }

  private validateDates(
    issuedAt?: Date | null,
    expiresAt?: Date | null,
  ) {
    if (
      issuedAt &&
      Number.isNaN(issuedAt.getTime())
    ) {
      throw new BadRequestException(
        'Invalid certification issue date.',
      );
    }

    if (
      expiresAt &&
      Number.isNaN(expiresAt.getTime())
    ) {
      throw new BadRequestException(
        'Invalid certification expiry date.',
      );
    }

    if (
      issuedAt &&
      expiresAt &&
      expiresAt <= issuedAt
    ) {
      throw new BadRequestException(
        'Certification expiry date must be later than its issue date.',
      );
    }
  }

  /**
   * Revoke active and previously approved verification submissions
   * linked to a certification, preserving the historical submissions.
   */
  private async revokeCertificationVerifications(
    tx: any,
    certificationId: string,
  ) {
    await tx.freelancerVerification.updateMany({
      where: {
        certificationId,
        status: {
          in: [
            FreelancerVerificationStatus.PENDING,
            FreelancerVerificationStatus.UNDER_REVIEW,
            FreelancerVerificationStatus.APPROVED,
          ],
        },
      },
      data: {
        status: FreelancerVerificationStatus.REVOKED,
      },
    });
  }

  async createCertification(
    userId: string,
    dto: CreateCertificationDto,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const name = dto.name.trim();
    const issuingOrganization = dto.issuingOrganization.trim();

    if (name.length < 2 || issuingOrganization.length < 2) {
      throw new BadRequestException(
        'Certification name and issuing organization must contain at least 2 characters.',
      );
    }

    const issuedAt = dto.issuedAt
      ? new Date(dto.issuedAt)
      : null;

    const expiresAt = dto.expiresAt
      ? new Date(dto.expiresAt)
      : null;

    this.validateDates(issuedAt, expiresAt);

    return this.prisma.freelancerCertification.create({
      data: {
        freelancerProfileId: profile.id,
        name,
        issuingOrganization,
        credentialId: dto.credentialId?.trim() || null,
        credentialUrl: dto.credentialUrl?.trim() || null,
        issuedAt,
        expiresAt,
        verificationStatus:
          FreelancerRecordVerificationStatus.SELF_REPORTED,
      },
    });
  }

  async getMyCertifications(userId: string) {
    const profile = await this.getFreelancerProfile(userId);

    return this.prisma.freelancerCertification.findMany({
      where: {
        freelancerProfileId: profile.id,
      },
      orderBy: [
        { issuedAt: 'desc' },
        { createdAt: 'desc' },
      ],
    });
  }

  async getCertification(
    userId: string,
    certificationId: string,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const certification =
      await this.prisma.freelancerCertification.findFirst({
        where: {
          id: certificationId,
          freelancerProfileId: profile.id,
        },
      });

    if (!certification) {
      throw new NotFoundException('Certification not found.');
    }

    return certification;
  }

  async updateCertification(
    userId: string,
    certificationId: string,
    dto: UpdateCertificationDto,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const existing =
      await this.prisma.freelancerCertification.findFirst({
        where: {
          id: certificationId,
          freelancerProfileId: profile.id,
        },
      });

    if (!existing) {
      throw new NotFoundException('Certification not found.');
    }

    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'At least one certification field must be provided.',
      );
    }

    const issuedAt =
      dto.issuedAt !== undefined
        ? dto.issuedAt
          ? new Date(dto.issuedAt)
          : null
        : existing.issuedAt;

    const expiresAt =
      dto.expiresAt !== undefined
        ? dto.expiresAt
          ? new Date(dto.expiresAt)
          : null
        : existing.expiresAt;

    this.validateDates(issuedAt, expiresAt);

    const data: {
      name?: string;
      issuingOrganization?: string;
      credentialId?: string | null;
      credentialUrl?: string | null;
      issuedAt?: Date | null;
      expiresAt?: Date | null;
      verificationStatus?: FreelancerRecordVerificationStatus;
    } = {};

    if (dto.name !== undefined) {
      const value = dto.name.trim();

      if (value.length < 2) {
        throw new BadRequestException(
          'Certification name must contain at least 2 characters.',
        );
      }

      data.name = value;
    }

    if (dto.issuingOrganization !== undefined) {
      const value = dto.issuingOrganization.trim();

      if (value.length < 2) {
        throw new BadRequestException(
          'Issuing organization must contain at least 2 characters.',
        );
      }

      data.issuingOrganization = value;
    }

    if (dto.credentialId !== undefined) {
      data.credentialId = dto.credentialId?.trim() || null;
    }

    if (dto.credentialUrl !== undefined) {
      data.credentialUrl = dto.credentialUrl?.trim() || null;
    }

    if (dto.issuedAt !== undefined) {
      data.issuedAt = issuedAt;
    }

    if (dto.expiresAt !== undefined) {
      data.expiresAt = expiresAt;
    }

    const hasChanges = Object.entries(data).some(([key, value]) => {
      const current =
        existing[key as keyof typeof existing];

      if (value instanceof Date && current instanceof Date) {
        return value.getTime() !== current.getTime();
      }

      return value !== current;
    });

    if (!hasChanges) {
      return existing;
    }

    if (
      existing.verificationStatus !==
      FreelancerRecordVerificationStatus.SELF_REPORTED
    ) {
      data.verificationStatus =
        FreelancerRecordVerificationStatus.SELF_REPORTED;
    }

    return this.prisma.$transaction(async (tx) => {
      await this.revokeCertificationVerifications(
        tx,
        certificationId,
      );

      const result =
        await tx.freelancerCertification.updateMany({
          where: {
            id: certificationId,
            freelancerProfileId: profile.id,
            verificationStatus: existing.verificationStatus,
          },
          data,
        });

      if (result.count === 0) {
        throw new BadRequestException(
          'This certification changed during your update. Please reload and try again.',
        );
      }

      return tx.freelancerCertification.findFirstOrThrow({
        where: {
          id: certificationId,
          freelancerProfileId: profile.id,
        },
      });
    });
  }

  async deleteCertification(
    userId: string,
    certificationId: string,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const existing =
      await this.prisma.freelancerCertification.findFirst({
        where: {
          id: certificationId,
          freelancerProfileId: profile.id,
        },
      });

    if (!existing) {
      throw new NotFoundException('Certification not found.');
    }

    await this.prisma.$transaction(async (tx) => {
      await this.revokeCertificationVerifications(
        tx,
        certificationId,
      );

      const result =
        await tx.freelancerCertification.deleteMany({
          where: {
            id: certificationId,
            freelancerProfileId: profile.id,
            verificationStatus: existing.verificationStatus,
          },
        });

      if (result.count === 0) {
        throw new BadRequestException(
          'This certification changed before it could be deleted. Please reload and try again.',
        );
      }
    });

    return {
      message: 'Certification deleted successfully.',
    };
  }
}
