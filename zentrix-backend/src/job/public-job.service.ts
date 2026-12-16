
import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import {
  Prisma,
  JobStatus,
  OrganizationVerificationStatus,
  FreelancerEmploymentType,
  FreelancerWorkArrangement,
  JobExperienceLevel,
} from '../generated/prisma/client.js';

type PublicJobFilters = {
  page: number;
  limit: number;
  search?: string;
  countryCode?: string;
  city?: string;
  employmentType?: string;
  workArrangement?: string;
  experienceLevel?: string;
  isRemote?: string;
  organizationId?: string;
  skill?: string;
};

@Injectable()
export class PublicJobService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // --------------------------------------------------
  // ENUM VALIDATION
  // --------------------------------------------------

  private validateEnum<T extends string>(
    value: string | undefined,
    allowedValues: readonly T[],
    fieldName: string,
  ): T | undefined {
    if (!value) {
      return undefined;
    }

    if (!allowedValues.includes(value as T)) {
      throw new BadRequestException(
        `Invalid ${fieldName} filter.`,
      );
    }

    return value as T;
  }

  // --------------------------------------------------
  // PUBLIC JOB VISIBILITY CONDITIONS
  // --------------------------------------------------

  private buildPublicJobConditions(): Prisma.JobWhereInput[] {
    return [
      {
        status: JobStatus.PUBLISHED,
      },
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
  }

  // --------------------------------------------------
  // PUBLIC JOB LISTINGS AND SEARCH
  // --------------------------------------------------

  async findAll(filters: PublicJobFilters) {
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

    let isRemote: boolean | undefined;

    if (filters.isRemote !== undefined) {
      if (
        filters.isRemote !== 'true' &&
        filters.isRemote !== 'false'
      ) {
        throw new BadRequestException(
          'isRemote must be either true or false.',
        );
      }

      isRemote = filters.isRemote === 'true';
    }

    const conditions = this.buildPublicJobConditions();

    // General text search.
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
            responsibilities: {
              contains: search,
              mode: 'insensitive',
            },
          },
          {
            qualifications: {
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

    // Country filter.
    if (filters.countryCode?.trim()) {
      conditions.push({
        countryCode: filters.countryCode
          .trim()
          .toUpperCase(),
      });
    }

    // City filter.
    if (filters.city?.trim()) {
      conditions.push({
        city: {
          contains: filters.city.trim(),
          mode: 'insensitive',
        },
      });
    }

    // Employment type filter.
    if (employmentType) {
      conditions.push({
        employmentType,
      });
    }

    // Work arrangement filter.
    if (workArrangement) {
      conditions.push({
        workArrangement,
      });
    }

    // Experience level filter.
    if (experienceLevel) {
      conditions.push({
        experienceLevel,
      });
    }

    // Remote work filter.
    if (isRemote !== undefined) {
      conditions.push({
        isRemote,
      });
    }

    // Organization filter.
    if (filters.organizationId?.trim()) {
      conditions.push({
        organizationId: filters.organizationId.trim(),
      });
    }

    // Required skill filter.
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

    const where: Prisma.JobWhereInput = {
      AND: conditions,
    };

    const [jobs, total] = await this.prisma.$transaction([
      this.prisma.job.findMany({
        where,
        select: {
          id: true,
          title: true,
          slug: true,
          summary: true,
          description: true,
          responsibilities: true,
          qualifications: true,
          benefits: true,
          applicationInstructions: true,
          applicationMethod: true,
          openings: true,
          status: true,
          employmentType: true,
          workArrangement: true,
          experienceLevel: true,
          countryCode: true,
          city: true,
          location: true,
          isRemote: true,
          compensationType: true,
          minimumBudget: true,
          maximumBudget: true,
          currency: true,
          salaryPeriod: true,
          applicationDeadline: true,
          publishedAt: true,
          createdAt: true,
          updatedAt: true,
          requiredSkills: true,
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
        orderBy: [
          {
            publishedAt: 'desc',
          },
          {
            createdAt: 'desc',
          },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),

      this.prisma.job.count({
        where,
      }),
    ], {
      maxWait: 10000,
      timeout: 20000,
    });

    return {
      message: 'Public jobs retrieved successfully.',
      data: jobs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
    };
  }

  // --------------------------------------------------
  // PUBLIC JOB DETAILS
  // --------------------------------------------------

  async findOne(jobId: string) {
    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        AND: this.buildPublicJobConditions(),
      },
      select: {
        id: true,
        title: true,
        slug: true,
        summary: true,
        description: true,
        responsibilities: true,
        qualifications: true,
        benefits: true,
        applicationInstructions: true,
        applicationMethod: true,
        openings: true,
        status: true,
        employmentType: true,
        workArrangement: true,
        experienceLevel: true,
        countryCode: true,
        city: true,
        location: true,
        isRemote: true,
        compensationType: true,
        minimumBudget: true,
        maximumBudget: true,
        currency: true,
        salaryPeriod: true,
        applicationDeadline: true,
        publishedAt: true,
        createdAt: true,
        updatedAt: true,
        requiredSkills: true,
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    });

    if (!job) {
      throw new NotFoundException(
        'Job not found or is no longer publicly available.',
      );
    }

    return {
      message: 'Public job retrieved successfully.',
      job,
    };
  }
}
