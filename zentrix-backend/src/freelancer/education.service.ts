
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

import { CreateEducationDto } from './education/dto/create-education.dto.js';
import { UpdateEducationDto } from './education/dto/update-education.dto.js';

@Injectable()
export class EducationService {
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
        'Only freelancer accounts can manage education history.',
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
    startDate?: Date | null,
    endDate?: Date | null,
  ) {
    if (
      startDate &&
      Number.isNaN(startDate.getTime())
    ) {
      throw new BadRequestException(
        'Invalid education start date.',
      );
    }

    if (
      endDate &&
      Number.isNaN(endDate.getTime())
    ) {
      throw new BadRequestException(
        'Invalid education end date.',
      );
    }

    if (
      startDate &&
      endDate &&
      endDate < startDate
    ) {
      throw new BadRequestException(
        'Education end date cannot be earlier than the start date.',
      );
    }
  }

  /**
   * Revoke active and previously approved verification submissions
   * linked to an education record while preserving their history.
   */
  private async revokeEducationVerifications(
    tx: any,
    educationId: string,
  ) {
    await tx.freelancerVerification.updateMany({
      where: {
        educationId,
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

  async createEducation(
    userId: string,
    dto: CreateEducationDto,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const institution = dto.institution.trim();
    const qualification = dto.qualification.trim();

    if (
      institution.length < 2 ||
      qualification.length < 2
    ) {
      throw new BadRequestException(
        'Institution and qualification must contain at least 2 characters.',
      );
    }

    const startDate = dto.startDate
      ? new Date(dto.startDate)
      : null;

    const endDate = dto.endDate
      ? new Date(dto.endDate)
      : null;

    this.validateDates(startDate, endDate);

    return this.prisma.freelancerEducation.create({
      data: {
        freelancerProfileId: profile.id,
        institution,
        qualification,
        educationLevel: dto.educationLevel,
        fieldOfStudy: dto.fieldOfStudy?.trim() || null,
        description: dto.description?.trim() || null,
        startDate,
        endDate,
        grade: dto.grade?.trim() || null,
        verificationStatus:
          FreelancerRecordVerificationStatus.SELF_REPORTED,
      },
    });
  }

  async getMyEducation(userId: string) {
    const profile = await this.getFreelancerProfile(userId);

    return this.prisma.freelancerEducation.findMany({
      where: {
        freelancerProfileId: profile.id,
      },
      orderBy: [
        { endDate: 'desc' },
        { startDate: 'desc' },
        { createdAt: 'desc' },
      ],
    });
  }

  async getEducation(
    userId: string,
    educationId: string,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const education =
      await this.prisma.freelancerEducation.findFirst({
        where: {
          id: educationId,
          freelancerProfileId: profile.id,
        },
      });

    if (!education) {
      throw new NotFoundException('Education record not found.');
    }

    return education;
  }

  async updateEducation(
    userId: string,
    educationId: string,
    dto: UpdateEducationDto,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const existing =
      await this.prisma.freelancerEducation.findFirst({
        where: {
          id: educationId,
          freelancerProfileId: profile.id,
        },
      });

    if (!existing) {
      throw new NotFoundException('Education record not found.');
    }

    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'At least one education field must be provided.',
      );
    }

    const startDate =
      dto.startDate !== undefined
        ? dto.startDate
          ? new Date(dto.startDate)
          : null
        : existing.startDate;

    const endDate =
      dto.endDate !== undefined
        ? dto.endDate
          ? new Date(dto.endDate)
          : null
        : existing.endDate;

    this.validateDates(startDate, endDate);

    const data: {
      institution?: string;
      qualification?: string;
      educationLevel?: UpdateEducationDto['educationLevel'];
      fieldOfStudy?: string | null;
      description?: string | null;
      startDate?: Date | null;
      endDate?: Date | null;
      grade?: string | null;
      verificationStatus?: FreelancerRecordVerificationStatus;
    } = {};

    if (dto.institution !== undefined) {
      const value = dto.institution.trim();

      if (value.length < 2) {
        throw new BadRequestException(
          'Institution must contain at least 2 characters.',
        );
      }

      data.institution = value;
    }

    if (dto.qualification !== undefined) {
      const value = dto.qualification.trim();

      if (value.length < 2) {
        throw new BadRequestException(
          'Qualification must contain at least 2 characters.',
        );
      }

      data.qualification = value;
    }

    if (dto.educationLevel !== undefined) {
      data.educationLevel = dto.educationLevel;
    }

    if (dto.fieldOfStudy !== undefined) {
      data.fieldOfStudy = dto.fieldOfStudy.trim() || null;
    }

    if (dto.description !== undefined) {
      data.description = dto.description.trim() || null;
    }

    if (dto.startDate !== undefined) {
      data.startDate = startDate;
    }

    if (dto.endDate !== undefined) {
      data.endDate = endDate;
    }

    if (dto.grade !== undefined) {
      data.grade = dto.grade.trim() || null;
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
      await this.revokeEducationVerifications(tx, educationId);

      const result = await tx.freelancerEducation.updateMany({
        where: {
          id: educationId,
          freelancerProfileId: profile.id,
          verificationStatus: existing.verificationStatus,
        },
        data,
      });

      if (result.count === 0) {
        throw new BadRequestException(
          'This education record changed during your update. Please reload and try again.',
        );
      }

      return tx.freelancerEducation.findFirstOrThrow({
        where: {
          id: educationId,
          freelancerProfileId: profile.id,
        },
      });
    });
  }

  async deleteEducation(
    userId: string,
    educationId: string,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const existing =
      await this.prisma.freelancerEducation.findFirst({
        where: {
          id: educationId,
          freelancerProfileId: profile.id,
        },
      });

    if (!existing) {
      throw new NotFoundException('Education record not found.');
    }

    await this.prisma.$transaction(async (tx) => {
      await this.revokeEducationVerifications(tx, educationId);

      const result = await tx.freelancerEducation.deleteMany({
        where: {
          id: educationId,
          freelancerProfileId: profile.id,
          verificationStatus: existing.verificationStatus,
        },
      });

      if (result.count === 0) {
        throw new BadRequestException(
          'This education record changed before it could be deleted. Please reload and try again.',
        );
      }
    });

    return {
      message: 'Education record deleted successfully.',
    };
  }
}
