
import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import {
  UserRole,
  FreelancerWorkPreference,
  FreelancerEngagementType,
  FreelancerWorkArrangement,
  FreelancerWorkingHours,
  Prisma,
} from '../generated/prisma/client.js';

import { CreateWorkPreferencesDto } from './work-preferences/dto/create-work-preferences.dto.js';
import { UpdateWorkPreferencesDto } from './work-preferences/dto/update-work-preferences.dto.js';

@Injectable()
export class WorkPreferencesService {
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
        'Only freelancer accounts can manage work preferences.',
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

  private validateRateAndCurrency(
    rate: number | null | undefined,
    currency: string | null | undefined,
  ) {
    if (rate !== null && rate !== undefined && !currency) {
      throw new BadRequestException(
        'A currency is required when a minimum hourly rate is provided.',
      );
    }

    if (currency !== null && currency !== undefined) {
      const normalizedCurrency = currency.trim().toUpperCase();

      if (!/^[A-Z]{3}$/.test(normalizedCurrency)) {
        throw new BadRequestException(
          'Currency must be a valid three-letter currency code.',
        );
      }
    }
  }

  private normalizeCurrency(
    currency: string | null | undefined,
  ): string | null | undefined {
    if (currency === undefined) {
      return undefined;
    }

    if (currency === null || currency.trim() === '') {
      return null;
    }

    return currency.trim().toUpperCase();
  }

  async createOrUpdatePreferences(
    userId: string,
    dto: CreateWorkPreferencesDto,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const rate = dto.minimumHourlyRate ?? null;
    const currency = this.normalizeCurrency(dto.currency) ?? null;

    this.validateRateAndCurrency(rate, currency);

    const data = {
      engagementTypes: dto.engagementTypes ?? [],
      workArrangements: dto.workArrangements ?? [],
      workingHours: dto.workingHours ?? FreelancerWorkingHours.FLEXIBLE,
      minimumHourlyRate: dto.minimumHourlyRate ?? null,
      currency,
      willingToRelocate: dto.willingToRelocate ?? false,
      availableFrom: dto.availableFrom
        ? new Date(dto.availableFrom)
        : null,
    };

    return this.prisma.freelancerWorkPreference.upsert({
      where: {
        freelancerProfileId: profile.id,
      },
      create: {
        freelancerProfileId: profile.id,
        ...data,
      },
      update: data,
    });
  }

  async getMyPreferences(userId: string) {
    const profile = await this.getFreelancerProfile(userId);

    const preferences =
      await this.prisma.freelancerWorkPreference.findUnique({
        where: {
          freelancerProfileId: profile.id,
        },
      });

    return preferences;
  }

  async updatePreferences(
    userId: string,
    dto: UpdateWorkPreferencesDto,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const existing =
      await this.prisma.freelancerWorkPreference.findUnique({
        where: {
          freelancerProfileId: profile.id,
        },
      });

    if (!existing) {
      throw new NotFoundException(
        'Work preferences not found. Create them first.',
      );
    }

    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'At least one work preference field must be provided.',
      );
    }

    const rate =
      dto.minimumHourlyRate !== undefined
        ? dto.minimumHourlyRate
        : existing.minimumHourlyRate?.toNumber() ?? null;

    const currency =
      dto.currency !== undefined
        ? this.normalizeCurrency(dto.currency) ?? null
        : existing.currency;

    this.validateRateAndCurrency(rate, currency);

    const data: Prisma.FreelancerWorkPreferenceUpdateInput = {};

    if (dto.engagementTypes !== undefined) {
      data.engagementTypes = {
        set: dto.engagementTypes as FreelancerEngagementType[],
      };
    }

    if (dto.workArrangements !== undefined) {
      data.workArrangements = {
        set: dto.workArrangements as FreelancerWorkArrangement[],
      };
    }

    if (dto.workingHours !== undefined) {
      data.workingHours = dto.workingHours as FreelancerWorkingHours;
    }

    if (dto.minimumHourlyRate !== undefined) {
      data.minimumHourlyRate = dto.minimumHourlyRate;
    }

    if (dto.currency !== undefined) {
      data.currency = this.normalizeCurrency(dto.currency) ?? null;
    }

    if (dto.willingToRelocate !== undefined) {
      data.willingToRelocate = dto.willingToRelocate;
    }

    if (dto.availableFrom !== undefined) {
      data.availableFrom = dto.availableFrom
        ? new Date(dto.availableFrom)
        : null;
    }

    return this.prisma.freelancerWorkPreference.update({
      where: {
        freelancerProfileId: profile.id,
      },
      data,
    });
  }

  async deletePreferences(userId: string) {
    const profile = await this.getFreelancerProfile(userId);

    const result =
      await this.prisma.freelancerWorkPreference.deleteMany({
        where: {
          freelancerProfileId: profile.id,
        },
      });

    if (result.count === 0) {
      throw new NotFoundException(
        'Work preferences not found.',
      );
    }

    return {
      message: 'Work preferences deleted successfully.',
    };
  }
}
