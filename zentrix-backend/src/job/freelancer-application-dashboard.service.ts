import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import {
  JobApplicationStatus,
  UserRole,
  Prisma,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class FreelancerApplicationDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private requireFreelancer(role: UserRole): void {
    if (role !== UserRole.FREELANCER) {
      throw new ForbiddenException(
        'Only freelancers can access this resource.',
      );
    }
  }

  async findMyApplications(
    userId: string,
    role: UserRole,
    page = 1,
    limit = 20,
    status?: JobApplicationStatus,
    search?: string,
  ) {
    this.requireFreelancer(role);

    if (
      !Number.isSafeInteger(page) ||
      !Number.isSafeInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      throw new BadRequestException('Invalid pagination parameters.');
    }

    if (
      status &&
      !Object.values(JobApplicationStatus).includes(status)
    ) {
      throw new BadRequestException('Invalid application status.');
    }

    if (search !== undefined && search.length > 100) {
      throw new BadRequestException('Search term is too long.');
    }

    const skip = (page - 1) * limit;

    if (!Number.isSafeInteger(skip)) {
      throw new BadRequestException('Invalid pagination parameters.');
    }

    const normalizedSearch = search?.trim();

    const where: Prisma.JobApplicationWhereInput = {
      userId,
      ...(status ? { status } : {}),
      ...(normalizedSearch
        ? {
            OR: [
              {
                job: {
                  title: {
                    contains: normalizedSearch,
                    mode: 'insensitive',
                  },
                },
              },
              {
                job: {
                  organization: {
                    name: {
                      contains: normalizedSearch,
                      mode: 'insensitive',
                    },
                  },
                },
              },
              {
                job: {
                  individualClient: {
                    firstName: {
                      contains: normalizedSearch,
                      mode: 'insensitive',
                    },
                  },
                },
              },
              {
                job: {
                  individualClient: {
                    lastName: {
                      contains: normalizedSearch,
                      mode: 'insensitive',
                    },
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.jobApplication.findMany({
        where,
        orderBy: {
          submittedAt: 'desc',
        },
        skip,
        take: limit,
        include: {
          job: {
            include: {
              organization: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  description: true,
                  tagline: true,
                  website: true,
                  logoUrl: true,
                  countryCode: true,
                  city: true,
                  industry: true,
                },
              },
              individualClient: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                },
              },
              requiredSkills: true,
            },
          },
        },
      }),

      this.prisma.jobApplication.count({
        where,
      }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findMyApplication(
    userId: string,
    role: UserRole,
    applicationId: string,
  ) {
    this.requireFreelancer(role);

    const application = await this.prisma.jobApplication.findFirst({
      where: {
        id: applicationId,
        userId,
      },
      include: {
        job: {
          include: {
            organization: {
              select: {
                id: true,
                name: true,
                slug: true,
                description: true,
                tagline: true,
                website: true,
                logoUrl: true,
                countryCode: true,
                city: true,
                industry: true,
              },
            },
              individualClient: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                },
              },
            requiredSkills: true,
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found.');
    }

    return application;
  }
}


