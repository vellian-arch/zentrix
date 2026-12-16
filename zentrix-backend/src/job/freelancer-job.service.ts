
import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import {
  Prisma,
  JobStatus,
  SkillProficiency,
  JobExperienceLevel,
  FreelancerEmploymentType,
  FreelancerWorkArrangement,
  OrganizationVerificationStatus,
  UserRole,
} from '../generated/prisma/client.js';

type DiscoveryFilters = {
  page: number;
  limit: number;
  search?: string;
  countryCode?: string;
  city?: string;
  employmentType?: string;
  workArrangement?: string;
  experienceLevel?: string;
  skill?: string;
  sortBy?: string;
};

type SkillData = {
  name: string;
  proficiency: SkillProficiency;
};

type MatchJob = {
  id: string;
  title: string;
  summary: string | null;
  description: string;
  employmentType: FreelancerEmploymentType;
  workArrangement: FreelancerWorkArrangement;
  experienceLevel: JobExperienceLevel;
  countryCode: string | null;
  city: string | null;
  isRemote: boolean;
  compensationType: string;
  minimumBudget: Prisma.Decimal | null;
  maximumBudget: Prisma.Decimal | null;
  currency: string | null;
  applicationDeadline: Date | null;
  publishedAt: Date | null;
  requiredSkills: {
    name: string;
    requiredProficiency: SkillProficiency | null;
  }[];
  organization: {
    id: string;
    name: string;
    slug: string;
  };
};

@Injectable()
export class FreelancerJobService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  private validateEnum<T extends string>(
    value: string | undefined,
    allowed: readonly T[],
    field: string,
  ): T | undefined {
    if (!value) return undefined;

    if (!allowed.includes(value as T)) {
      throw new BadRequestException(
        `Invalid ${field} filter.`,
      );
    }

    return value as T;
  }

  private proficiencyRank(
    proficiency: SkillProficiency,
  ): number {
    const ranks: Record<SkillProficiency, number> = {
      [SkillProficiency.BEGINNER]: 1,
      [SkillProficiency.INTERMEDIATE]: 2,
      [SkillProficiency.ADVANCED]: 3,
      [SkillProficiency.EXPERT]: 4,
    };

    return ranks[proficiency];
  }

  private experienceRank(
    level: JobExperienceLevel,
  ): number {
    const ranks: Record<JobExperienceLevel, number> = {
      [JobExperienceLevel.ENTRY_LEVEL]: 1,
      [JobExperienceLevel.JUNIOR]: 2,
      [JobExperienceLevel.INTERMEDIATE]: 3,
      [JobExperienceLevel.SENIOR]: 4,
      [JobExperienceLevel.EXPERT]: 5,
    };

    return ranks[level];
  }

  private calculateSkillMatch(
    freelancerSkills: SkillData[],
    requiredSkills: MatchJob['requiredSkills'],
  ) {
    if (requiredSkills.length === 0) {
      return {
        score: 100,
        matched: [] as string[],
        missing: [] as string[],
      };
    }

    if (freelancerSkills.length === 0) {
      return {
        score: 0,
        matched: [] as string[],
        missing: requiredSkills.map((s) => s.name),
      };
    }

    const skillMap = new Map(
      freelancerSkills.map((skill) => [
        skill.name.trim().toLowerCase(),
        skill,
      ]),
    );

    let earned = 0;
    let possible = 0;

    const matched: string[] = [];
    const missing: string[] = [];

    for (const required of requiredSkills) {
      const weight = required.requiredProficiency
        ? this.proficiencyRank(required.requiredProficiency)
        : 1;

      possible += weight;

      const freelancerSkill = skillMap.get(
        required.name.trim().toLowerCase(),
      );

      if (!freelancerSkill) {
        missing.push(required.name);
        continue;
      }

      const freelancerRank = this.proficiencyRank(
        freelancerSkill.proficiency,
      );

      const requiredRank = required.requiredProficiency
        ? this.proficiencyRank(required.requiredProficiency)
        : 1;

      const contribution = Math.min(
        freelancerRank / requiredRank,
        1,
      );

      earned += weight * contribution;
      matched.push(required.name);
    }

    return {
      score: Math.round((earned / possible) * 100),
      matched,
      missing,
    };
  }

  private calculateExperienceMatch(
    yearsOfExperience: number | null,
    level: JobExperienceLevel,
  ): number {
    if (yearsOfExperience === null) {
      return 50;
    }

    const minimumYears: Record<JobExperienceLevel, number> = {
      [JobExperienceLevel.ENTRY_LEVEL]: 0,
      [JobExperienceLevel.JUNIOR]: 1,
      [JobExperienceLevel.INTERMEDIATE]: 2,
      [JobExperienceLevel.SENIOR]: 5,
      [JobExperienceLevel.EXPERT]: 8,
    };

    const required = minimumYears[level];

    if (yearsOfExperience >= required) {
      return 100;
    }

    if (required === 0) {
      return 100;
    }

    return Math.round(
      (yearsOfExperience / required) * 100,
    );
  }

  private calculatePreferenceMatch(
    job: MatchJob,
    preferences: {
      engagementTypes: string[];
      workArrangements: FreelancerWorkArrangement[];
      minimumHourlyRate: Prisma.Decimal | null;
      currency: string | null;
    } | null,
  ) {
    if (!preferences) {
      return {
        score: 50,
        reasons: [] as string[],
      };
    }

    const scores: number[] = [];
    const reasons: string[] = [];

    if (preferences.engagementTypes.length > 0) {
      const matches = preferences.engagementTypes.includes(
        job.employmentType,
      );

      scores.push(matches ? 100 : 0);

      if (matches) {
        reasons.push('Matches your preferred employment type');
      }
    }

    if (preferences.workArrangements.length > 0) {
      const matches = preferences.workArrangements.includes(
        job.workArrangement,
      );

      scores.push(matches ? 100 : 0);

      if (matches) {
        reasons.push('Matches your preferred work arrangement');
      }
    }

    if (
      preferences.minimumHourlyRate &&
      job.minimumBudget &&
      job.currency &&
      preferences.currency
    ) {
      const sameCurrency =
        preferences.currency.toUpperCase() ===
        job.currency.toUpperCase();

      if (sameCurrency) {
        const minimumRate = Number(
          preferences.minimumHourlyRate,
        );

        const jobMaximum = Number(
          job.maximumBudget ?? job.minimumBudget,
        );

        const matches = jobMaximum >= minimumRate;

        scores.push(matches ? 100 : 0);

        if (matches) {
          reasons.push('Compensation meets your minimum rate');
        }
      }
    }

    return {
      score: scores.length > 0
        ? Math.round(
            scores.reduce((sum, score) => sum + score, 0) /
            scores.length,
          )
        : 50,
      reasons,
    };
  }

  private calculateLocationMatch(
    job: MatchJob,
    profile: {
      country: string | null;
      city: string | null;
      willingToRelocate: boolean;
    },
  ) {
    if (job.isRemote) {
      return {
        score: 100,
        reason: 'Remote opportunity',
      };
    }

    if (!profile.country && !profile.city) {
      return {
        score: 50,
        reason: null,
      };
    }

    const jobCountry = job.countryCode?.toLowerCase();
    const freelancerCountry = profile.country?.toLowerCase();

    const countryMatches =
      !!jobCountry &&
      !!freelancerCountry &&
      jobCountry === freelancerCountry;

    const cityMatches =
      !!job.city &&
      !!profile.city &&
      job.city.toLowerCase() === profile.city.toLowerCase();

    if (cityMatches && countryMatches) {
      return {
        score: 100,
        reason: 'Located in your city',
      };
    }

    if (countryMatches) {
      return {
        score: 80,
        reason: 'Located in your country',
      };
    }

    if (profile.willingToRelocate) {
      return {
        score: 60,
        reason: 'Relocation may be possible',
      };
    }

    return {
      score: 20,
      reason: null,
    };
  }

  private calculateMatch(
    job: MatchJob,
    profile: {
      skills: SkillData[];
      yearsOfExperience: number | null;
      country: string | null;
      city: string | null;
      workPreference: {
        engagementTypes: string[];
        workArrangements: FreelancerWorkArrangement[];
        minimumHourlyRate: Prisma.Decimal | null;
        currency: string | null;
        willingToRelocate: boolean;
      } | null;
    },
  ) {
    const skills = this.calculateSkillMatch(
      profile.skills,
      job.requiredSkills,
    );

    const experience = this.calculateExperienceMatch(
      profile.yearsOfExperience,
      job.experienceLevel,
    );

    const preferences = this.calculatePreferenceMatch(
      job,
      profile.workPreference,
    );

    const location = this.calculateLocationMatch(
      job,
      {
        country: profile.country,
        city: profile.city,
        willingToRelocate:
          profile.workPreference?.willingToRelocate ?? false,
      },
    );

    const score = Math.round(
      skills.score * 0.50 +
      experience * 0.20 +
      preferences.score * 0.20 +
      location.score * 0.10,
    );

    const reasons: string[] = [];

    if (skills.matched.length > 0) {
      reasons.push(
        `Matches ${skills.matched.length} required skill(s)`,
      );
    }

    if (experience >= 80) {
      reasons.push('Experience level is compatible');
    }

    reasons.push(...preferences.reasons);

    if (location.reason) {
      reasons.push(location.reason);
    }

    return {
      score,
      matchedSkills: skills.matched,
      missingSkills: skills.missing,
      reasons,
      breakdown: {
        skills: skills.score,
        experience,
        preferences: preferences.score,
        location: location.score,
      },
    };
  }

  async discover(
    userId: string,
    filters: DiscoveryFilters,
  ) {
    const profile = await this.prisma.freelancerProfile.findUnique({
      where: {
        userId,
      },
      select: {
        id: true,
        country: true,
        city: true,
        yearsOfExperience: true,
        availability: true,
        profileVisibility: true,
        skills: {
          select: {
            name: true,
            proficiency: true,
          },
        },
        workPreference: {
          select: {
            engagementTypes: true,
            workArrangements: true,
            minimumHourlyRate: true,
            currency: true,
            willingToRelocate: true,
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException(
        'Create your freelancer profile before discovering jobs.',
      );
    }

    if (!profile.availability) {
      throw new BadRequestException(
        'Your freelancer profile is currently unavailable for work.',
      );
    }

    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(
      100,
      Math.max(1, filters.limit || 20),
    );

    const employmentType = this.validateEnum(
      filters.employmentType,
      Object.values(FreelancerEmploymentType),
      'employment type',
    );

    const workArrangement = this.validateEnum(
      filters.workArrangement,
      Object.values(FreelancerWorkArrangement),
      'work arrangement',
    );

    const experienceLevel = this.validateEnum(
      filters.experienceLevel,
      Object.values(JobExperienceLevel),
      'experience level',
    );

    const sortBy = filters.sortBy ?? 'best_match';

    if (!['best_match', 'newest', 'deadline'].includes(sortBy)) {
      throw new BadRequestException(
        'sortBy must be best_match, newest or deadline.',
      );
    }

    const conditions: Prisma.JobWhereInput[] = [
      {
        status: JobStatus.PUBLISHED,
      },
      {
        OR: [
          {
            organization: {
              is: {
                isPublic: true,
                verificationStatus:
                  OrganizationVerificationStatus.VERIFIED,
              },
            },
          },
          {
            individualClient: {
              is: {
                role: UserRole.INDIVIDUAL_CLIENT,
                status: 'ACTIVE',
                emailVerified: true,
              },
            },
          },
        ],
      },
      {
        OR: [
          {
            applicationDeadline: null,
          },
          {
            applicationDeadline: {
              gt: new Date(),
            },
          },
        ],
      },
    ];

    if (filters.search?.trim()) {
      const search = filters.search.trim();

      conditions.push({
        OR: [
          {
            title: {
              contains: search,
              mode: 'insensitive',
            },
          },
          {
            summary: {
              contains: search,
              mode: 'insensitive',
            },
          },
          {
            description: {
              contains: search,
              mode: 'insensitive',
            },
          },
          {
            organization: {
              is: {
                name: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
            },
          },
        ],
      });
    }

    if (filters.countryCode?.trim()) {
      conditions.push({
        countryCode: filters.countryCode.trim().toUpperCase(),
      });
    }

    if (filters.city?.trim()) {
      conditions.push({
        city: {
          contains: filters.city.trim(),
          mode: 'insensitive',
        },
      });
    }

    if (employmentType) {
      conditions.push({
        employmentType,
      });
    }

    if (workArrangement) {
      conditions.push({
        workArrangement,
      });
    }

    if (experienceLevel) {
      conditions.push({
        experienceLevel,
      });
    }

    if (filters.skill?.trim()) {
      conditions.push({
        requiredSkills: {
          some: {
            name: {
              contains: filters.skill.trim(),
              mode: 'insensitive',
            },
          },
        },
      });
    }

    const jobs = await this.prisma.job.findMany({
      where: {
        AND: conditions,
      },
      select: {
        id: true,
        title: true,
        summary: true,
        description: true,
        employmentType: true,
        workArrangement: true,
        experienceLevel: true,
        countryCode: true,
        city: true,
        isRemote: true,
        compensationType: true,
        minimumBudget: true,
        maximumBudget: true,
        currency: true,
        applicationDeadline: true,
        publishedAt: true,
        requiredSkills: {
          select: {
            name: true,
            requiredProficiency: true,
          },
        },
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    });

    const matchedJobs = jobs.map((job) => {
      const match = this.calculateMatch(
        job as MatchJob,
        {
          skills: profile.skills,
          yearsOfExperience: profile.yearsOfExperience,
          country: profile.country,
          city: profile.city,
          workPreference: profile.workPreference,
        },
      );

      return {
        ...job,
        match,
      };
    });

    if (sortBy === 'best_match') {
      matchedJobs.sort(
        (a, b) =>
          b.match.score - a.match.score ||
          new Date(b.publishedAt ?? 0).getTime() -
          new Date(a.publishedAt ?? 0).getTime(),
      );
    } else if (sortBy === 'newest') {
      matchedJobs.sort(
        (a, b) =>
          new Date(b.publishedAt ?? 0).getTime() -
          new Date(a.publishedAt ?? 0).getTime(),
      );
    } else {
      matchedJobs.sort((a, b) => {
        if (!a.applicationDeadline) return 1;
        if (!b.applicationDeadline) return -1;

        return (
          new Date(a.applicationDeadline).getTime() -
          new Date(b.applicationDeadline).getTime()
        );
      });
    }

    const total = matchedJobs.length;
    const start = (page - 1) * limit;
    const data = matchedJobs.slice(start, start + limit);

    return {
      message: 'Freelancer job discovery completed successfully.',
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
      matching: {
        weights: {
          skills: 50,
          experience: 20,
          preferences: 20,
          location: 10,
        },
        sortBy,
      },
    };
  }
}

