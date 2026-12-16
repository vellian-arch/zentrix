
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

import { CreateEmploymentDto } from './employment/dto/create-employment.dto.js';
import { UpdateEmploymentDto } from './employment/dto/update-employment.dto.js';

@Injectable()
export class EmploymentService {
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
        'Only freelancer accounts can manage employment history.',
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

  private validateEmploymentDates(
    startDate: string,
    endDate?: string | null,
    isCurrent = false,
  ) {
    const start = new Date(startDate);

    if (Number.isNaN(start.getTime())) {
      throw new BadRequestException('Invalid employment start date.');
    }

    if (isCurrent && endDate) {
      throw new BadRequestException(
        'Current employment cannot have an end date.',
      );
    }

    if (!isCurrent && !endDate) {
      throw new BadRequestException(
        'An end date is required for past employment.',
      );
    }

    if (endDate) {
      const end = new Date(endDate);

      if (Number.isNaN(end.getTime()) || end < start) {
        throw new BadRequestException(
          'Employment end date cannot be earlier than the start date.',
        );
      }
    }
  }

  /**
   * Invalidates active and previously approved verification submissions
   * associated with an employment record.
   *
   * Historical rejected and cancelled submissions remain unchanged.
   */
  private async revokeEmploymentVerifications(
    tx: Parameters<
      Parameters<PrismaService['$transaction']>[0]
    >[0],
    employmentId: string,
  ) {
    await tx.freelancerVerification.updateMany({
      where: {
        employmentId,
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

  async createEmployment(
    userId: string,
    dto: CreateEmploymentDto,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const companyName = dto.companyName.trim();
    const jobTitle = dto.jobTitle.trim();
    const isCurrent = dto.isCurrent ?? false;

    if (companyName.length < 2 || jobTitle.length < 2) {
      throw new BadRequestException(
        'Company name and job title must contain at least 2 characters.',
      );
    }

    this.validateEmploymentDates(
      dto.startDate,
      dto.endDate,
      isCurrent,
    );

    return this.prisma.freelancerEmployment.create({
      data: {
        freelancerProfileId: profile.id,
        companyName,
        jobTitle,
        employmentType: dto.employmentType,
        location: dto.location?.trim() || null,
        description: dto.description?.trim() || null,
        startDate: new Date(dto.startDate),
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        isCurrent,
        verificationStatus:
          FreelancerRecordVerificationStatus.SELF_REPORTED,
      },
    });
  }

  async getMyEmployment(userId: string) {
    const profile = await this.getFreelancerProfile(userId);

    return this.prisma.freelancerEmployment.findMany({
      where: {
        freelancerProfileId: profile.id,
      },
      orderBy: [
        { isCurrent: 'desc' },
        { startDate: 'desc' },
      ],
    });
  }

  async getEmployment(
    userId: string,
    employmentId: string,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const employment =
      await this.prisma.freelancerEmployment.findFirst({
        where: {
          id: employmentId,
          freelancerProfileId: profile.id,
        },
      });

    if (!employment) {
      throw new NotFoundException('Employment record not found.');
    }

    return employment;
  }

  async updateEmployment(
    userId: string,
    employmentId: string,
    dto: UpdateEmploymentDto,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const existing =
      await this.prisma.freelancerEmployment.findFirst({
        where: {
          id: employmentId,
          freelancerProfileId: profile.id,
        },
      });

    if (!existing) {
      throw new NotFoundException('Employment record not found.');
    }

    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'At least one employment field must be provided.',
      );
    }

    const startDate = dto.startDate
      ? new Date(dto.startDate)
      : existing.startDate;

    const endDate =
      dto.endDate !== undefined
        ? dto.endDate
          ? new Date(dto.endDate)
          : null
        : existing.endDate;

    const isCurrent = dto.isCurrent ?? existing.isCurrent;

    if (Number.isNaN(startDate.getTime())) {
      throw new BadRequestException('Invalid employment start date.');
    }

    if (isCurrent && endDate) {
      throw new BadRequestException(
        'Current employment cannot have an end date.',
      );
    }

    if (!isCurrent && !endDate) {
      throw new BadRequestException(
        'An end date is required for past employment.',
      );
    }

    if (endDate && endDate < startDate) {
      throw new BadRequestException(
        'Employment end date cannot be earlier than the start date.',
      );
    }

    const data: {
      companyName?: string;
      jobTitle?: string;
      employmentType?: UpdateEmploymentDto['employmentType'];
      location?: string | null;
      description?: string | null;
      startDate?: Date;
      endDate?: Date | null;
      isCurrent?: boolean;
      verificationStatus?: FreelancerRecordVerificationStatus;
    } = {};

    if (dto.companyName !== undefined) {
      const value = dto.companyName.trim();

      if (value.length < 2) {
        throw new BadRequestException(
          'Company name must contain at least 2 characters.',
        );
      }

      data.companyName = value;
    }

    if (dto.jobTitle !== undefined) {
      const value = dto.jobTitle.trim();

      if (value.length < 2) {
        throw new BadRequestException(
          'Job title must contain at least 2 characters.',
        );
      }

      data.jobTitle = value;
    }

    if (dto.employmentType !== undefined) {
      data.employmentType = dto.employmentType;
    }

    if (dto.location !== undefined) {
      data.location = dto.location.trim() || null;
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

    if (dto.isCurrent !== undefined) {
      data.isCurrent = isCurrent;
    }

    // Only materially changed fields should invalidate verification.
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
      // Revoke historical approval and outstanding submissions.
      await this.revokeEmploymentVerifications(tx, employmentId);

      // Ensure the record has not changed concurrently.
      const result = await tx.freelancerEmployment.updateMany({
        where: {
          id: employmentId,
          freelancerProfileId: profile.id,
          verificationStatus: existing.verificationStatus,
        },
        data,
      });

      if (result.count === 0) {
        throw new BadRequestException(
          'This employment record changed during your update. Please reload and try again.',
        );
      }

      return tx.freelancerEmployment.findFirstOrThrow({
        where: {
          id: employmentId,
          freelancerProfileId: profile.id,
        },
      });
    });
  }

  async deleteEmployment(
    userId: string,
    employmentId: string,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const existing =
      await this.prisma.freelancerEmployment.findFirst({
        where: {
          id: employmentId,
          freelancerProfileId: profile.id,
        },
      });

    if (!existing) {
      throw new NotFoundException('Employment record not found.');
    }

    await this.prisma.$transaction(async (tx) => {
      // Preserve the verification history but invalidate its result.
      await this.revokeEmploymentVerifications(tx, employmentId);

      const result = await tx.freelancerEmployment.deleteMany({
        where: {
          id: employmentId,
          freelancerProfileId: profile.id,
          verificationStatus: existing.verificationStatus,
        },
      });

      if (result.count === 0) {
        throw new BadRequestException(
          'This employment record changed before it could be deleted. Please reload and try again.',
        );
      }
    });

    return {
      message: 'Employment record deleted successfully.',
    };
  }
}
