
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

import { CreateExperienceDto } from './experience/dto/create-experience.dto.js';
import { UpdateExperienceDto } from './experience/dto/update-experience.dto.js';

@Injectable()
export class ExperienceService {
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
        'Only freelancer accounts can manage experience records.',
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
    startedAt: Date,
    completedAt?: Date | null,
  ) {
    if (Number.isNaN(startedAt.getTime())) {
      throw new BadRequestException(
        'Invalid project start date.',
      );
    }

    if (
      completedAt &&
      Number.isNaN(completedAt.getTime())
    ) {
      throw new BadRequestException(
        'Invalid project completion date.',
      );
    }

    if (
      completedAt &&
      completedAt < startedAt
    ) {
      throw new BadRequestException(
        'Project completion date cannot be earlier than its start date.',
      );
    }

    if (startedAt > new Date()) {
      throw new BadRequestException(
        'Project start date cannot be in the future.',
      );
    }

    if (completedAt && completedAt > new Date()) {
      throw new BadRequestException(
        'Project completion date cannot be in the future.',
      );
    }
  }

  private normalizeTechnologies(
    technologies?: string[],
  ): string[] {
    if (!technologies) {
      return [];
    }

    const normalized = technologies
      .map((technology) => technology.trim())
      .filter((technology) => technology.length > 0);

    return [
      ...new Set(
        normalized.map((technology) =>
          technology.toLowerCase(),
        ),
      ),
    ].map((normalizedTechnology) => {
      return normalized.find(
        (technology) =>
          technology.toLowerCase() === normalizedTechnology,
      )!;
    });
  }

  /**
   * Revoke active and previously approved verification submissions
   * linked to an experience record while preserving their history.
   */
  private async revokeExperienceVerifications(
    tx: any,
    experienceId: string,
  ) {
    await tx.freelancerVerification.updateMany({
      where: {
        experienceId,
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

  async createExperience(
    userId: string,
    dto: CreateExperienceDto,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const projectTitle = dto.projectTitle.trim();

    if (projectTitle.length < 2) {
      throw new BadRequestException(
        'Project title must contain at least 2 characters.',
      );
    }

    const startedAt = new Date(dto.startedAt);

    const completedAt = dto.completedAt
      ? new Date(dto.completedAt)
      : null;

    this.validateDates(startedAt, completedAt);

    return this.prisma.freelancerExperienceRecord.create({
      data: {
        freelancerProfileId: profile.id,
        projectTitle,
        clientName: dto.clientName?.trim() || null,
        description: dto.description?.trim() || null,
        technologies: this.normalizeTechnologies(dto.technologies),
        projectReference: dto.projectReference?.trim() || null,
        startedAt,
        completedAt,
        verificationStatus:
          FreelancerRecordVerificationStatus.SELF_REPORTED,
        verifiedAt: null,
      },
    });
  }

  async getMyExperience(userId: string) {
    const profile = await this.getFreelancerProfile(userId);

    return this.prisma.freelancerExperienceRecord.findMany({
      where: {
        freelancerProfileId: profile.id,
      },
      orderBy: [
        { startedAt: 'desc' },
        { createdAt: 'desc' },
      ],
    });
  }

  async getExperience(
    userId: string,
    experienceId: string,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const experience =
      await this.prisma.freelancerExperienceRecord.findFirst({
        where: {
          id: experienceId,
          freelancerProfileId: profile.id,
        },
      });

    if (!experience) {
      throw new NotFoundException(
        'Experience record not found.',
      );
    }

    return experience;
  }

  async updateExperience(
    userId: string,
    experienceId: string,
    dto: UpdateExperienceDto,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const existing =
      await this.prisma.freelancerExperienceRecord.findFirst({
        where: {
          id: experienceId,
          freelancerProfileId: profile.id,
        },
      });

    if (!existing) {
      throw new NotFoundException(
        'Experience record not found.',
      );
    }

    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'At least one experience field must be provided.',
      );
    }

    const startedAt =
      dto.startedAt !== undefined
        ? new Date(dto.startedAt)
        : existing.startedAt;

    const completedAt =
      dto.completedAt !== undefined
        ? dto.completedAt
          ? new Date(dto.completedAt)
          : null
        : existing.completedAt;

    this.validateDates(startedAt, completedAt);

    const data: {
      projectTitle?: string;
      clientName?: string | null;
      description?: string | null;
      technologies?: string[];
      projectReference?: string | null;
      startedAt?: Date;
      completedAt?: Date | null;
      verificationStatus?: FreelancerRecordVerificationStatus;
      verifiedAt?: Date | null;
    } = {};

    if (dto.projectTitle !== undefined) {
      const value = dto.projectTitle.trim();

      if (value.length < 2) {
        throw new BadRequestException(
          'Project title must contain at least 2 characters.',
        );
      }

      data.projectTitle = value;
    }

    if (dto.clientName !== undefined) {
      data.clientName = dto.clientName?.trim() || null;
    }

    if (dto.description !== undefined) {
      data.description = dto.description?.trim() || null;
    }

    if (dto.technologies !== undefined) {
      data.technologies = this.normalizeTechnologies(
        dto.technologies,
      );
    }

    if (dto.projectReference !== undefined) {
      data.projectReference =
        dto.projectReference?.trim() || null;
    }

    if (dto.startedAt !== undefined) {
      data.startedAt = startedAt;
    }

    if (dto.completedAt !== undefined) {
      data.completedAt = completedAt;
    }

    const hasChanges = Object.entries(data).some(([key, value]) => {
      const current =
        existing[key as keyof typeof existing];

      if (value instanceof Date && current instanceof Date) {
        return value.getTime() !== current.getTime();
      }

      if (Array.isArray(value) && Array.isArray(current)) {
        return (
          value.length !== current.length ||
          value.some((item, index) => item !== current[index])
        );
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

      data.verifiedAt = null;
    }

    return this.prisma.$transaction(async (tx) => {
      await this.revokeExperienceVerifications(
        tx,
        experienceId,
      );

      const result =
        await tx.freelancerExperienceRecord.updateMany({
          where: {
            id: experienceId,
            freelancerProfileId: profile.id,
            verificationStatus: existing.verificationStatus,
          },
          data,
        });

      if (result.count === 0) {
        throw new BadRequestException(
          'This experience record changed during your update. Please reload and try again.',
        );
      }

      return tx.freelancerExperienceRecord.findFirstOrThrow({
        where: {
          id: experienceId,
          freelancerProfileId: profile.id,
        },
      });
    });
  }

  async deleteExperience(
    userId: string,
    experienceId: string,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const existing =
      await this.prisma.freelancerExperienceRecord.findFirst({
        where: {
          id: experienceId,
          freelancerProfileId: profile.id,
        },
      });

    if (!existing) {
      throw new NotFoundException(
        'Experience record not found.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await this.revokeExperienceVerifications(
        tx,
        experienceId,
      );

      const result =
        await tx.freelancerExperienceRecord.deleteMany({
          where: {
            id: experienceId,
            freelancerProfileId: profile.id,
            verificationStatus: existing.verificationStatus,
          },
        });

      if (result.count === 0) {
        throw new BadRequestException(
          'This experience record changed before it could be deleted. Please reload and try again.',
        );
      }
    });

    return {
      message: 'Experience record deleted successfully.',
    };
  }

  async getVerifiedExperience(userId: string) {
    const profile = await this.getFreelancerProfile(userId);

    const records =
      await this.prisma.freelancerExperienceRecord.findMany({
        where: {
          freelancerProfileId: profile.id,
          verificationStatus:
            FreelancerRecordVerificationStatus.VERIFIED,
          verifiedAt: {
            not: null,
          },
          completedAt: {
            not: null,
          },
        },
        select: {
          id: true,
          startedAt: true,
          completedAt: true,
          verifiedAt: true,
        },
        orderBy: {
          startedAt: 'asc',
        },
      });

    return {
      totalVerifiedProjects: records.length,
      records,
    };
  }
}
