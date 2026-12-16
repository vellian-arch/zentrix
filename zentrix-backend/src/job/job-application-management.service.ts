import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import {
  JobApplicationStatus,
  OrganizationMemberRole,
  OrganizationMemberStatus,
  Prisma,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class JobApplicationManagementService {
  constructor(private readonly prisma: PrismaService) {}

  private async requireApplicationManager(
    userId: string,
    organizationId: string,
  ) {
    const membership = await this.prisma.organizationMember.findFirst({
      where: {
        userId,
        organizationId,
        status: OrganizationMemberStatus.ACTIVE,
      },
    });

    if (!membership) {
      throw new NotFoundException(
        'Organization not found or you do not have access to it.',
      );
    }

    if (
      membership.role !== OrganizationMemberRole.OWNER &&
      membership.role !== OrganizationMemberRole.ADMIN &&
      membership.role !== OrganizationMemberRole.MANAGER
    ) {
      throw new ForbiddenException(
        'Only organization owners, administrators, and managers can manage applications.',
      );
    }

    return membership;
  }

  private async requireOrganizationJob(
    organizationId: string,
    jobId: string,
  ) {
    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        organizationId,
      },
      select: {
        id: true,
        title: true,
        status: true,
      },
    });

    if (!job) {
      throw new NotFoundException('Job not found.');
    }

    return job;
  }

  private async attachFreelancerProfiles<T extends { userId: string }>(
    applications: T[],
  ) {
    const userIds = [...new Set(applications.map((item) => item.userId))];

    if (userIds.length === 0) {
      return applications.map((application) => ({
        ...application,
        freelancerProfile: null,
      }));
    }

    const profiles = await this.prisma.freelancerProfile.findMany({
      where: {
        userId: {
          in: userIds,
        },
      },
      select: {
        id: true,
        userId: true,
        headline: true,
        bio: true,
        professionalTitle: true,
        country: true,
        city: true,
        timezone: true,
        profilePhotoUrl: true,
        coverImageUrl: true,
        website: true,
        linkedInUrl: true,
        githubUrl: true,
        yearsOfExperience: true,
        hourlyRate: true,
        currency: true,
        skills: {
          orderBy: {
            name: 'asc',
          },
          select: {
            id: true,
            name: true,
            proficiency: true,
            yearsOfExperience: true,
          },
        },
        portfolioItems: {
          where: {
            isPublished: true,
          },
          orderBy: [
            { isFeatured: 'desc' },
            { sortOrder: 'asc' },
            { createdAt: 'desc' },
          ],
          select: {
            id: true,
            title: true,
            description: true,
            role: true,
            technologies: true,
            projectUrl: true,
            githubUrl: true,
            coverImageUrl: true,
            mediaUrls: true,
            startedAt: true,
            completedAt: true,
            isFeatured: true,
            createdAt: true,
          },
        },
      },
    });

    const profileMap = new Map(
      profiles.map((profile) => [profile.userId, profile]),
    );

    return applications.map((application) => ({
      ...application,
      freelancerProfile:
        profileMap.get(application.userId) ?? null,
    }));
  }

  async findJobApplications(
    userId: string,
    organizationId: string,
    jobId: string,
    page = 1,
    limit = 20,
    status?: JobApplicationStatus,
    search?: string,
  ) {
    await this.requireApplicationManager(userId, organizationId);

    const job = await this.requireOrganizationJob(
      organizationId,
      jobId,
    );

    if (
      status &&
      !Object.values(JobApplicationStatus).includes(status)
    ) {
      throw new BadRequestException('Invalid application status.');
    }

    if (
      !Number.isSafeInteger(page) ||
      !Number.isSafeInteger(limit) ||
      page < 1 ||
      limit < 1
    ) {
      throw new BadRequestException(
        'Page and limit must be positive integers.',
      );
    }

    if (search !== undefined && search.length > 100) {
      throw new BadRequestException('Search term is too long.');
    }

    const safeLimit = Math.min(limit, 100);
    const skip = (page - 1) * safeLimit;

    if (!Number.isSafeInteger(skip)) {
      throw new BadRequestException('Invalid pagination parameters.');
    }

    const normalizedSearch = search?.trim();

    const where: Prisma.JobApplicationWhereInput = {
      jobId,
      ...(status ? { status } : {}),
      ...(normalizedSearch
        ? {
            OR: [
              {
                coverLetter: {
                  contains: normalizedSearch,
                  mode: 'insensitive',
                },
              },
              {
                user: {
                  is: {
                    firstName: {
                      contains: normalizedSearch,
                      mode: 'insensitive',
                    },
                  },
                },
              },
              {
                user: {
                  is: {
                    lastName: {
                      contains: normalizedSearch,
                      mode: 'insensitive',
                    },
                  },
                },
              },
              {
                user: {
                  is: {
                    email: {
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

    const [applications, total] = await Promise.all([
      this.prisma.jobApplication.findMany({
        where,
        skip,
        take: safeLimit,
        orderBy: {
          submittedAt: 'desc',
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
      }),

      this.prisma.jobApplication.count({ where }),
    ]);

    const items = await this.attachFreelancerProfiles(applications);

    return {
      job,
      items,
      pagination: {
        page,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
        hasNextPage: page * safeLimit < total,
        hasPreviousPage: page > 1,
      },
    };
  }

  async findJobApplication(
    userId: string,
    organizationId: string,
    jobId: string,
    applicationId: string,
  ) {
    await this.requireApplicationManager(userId, organizationId);

    const job = await this.requireOrganizationJob(
      organizationId,
      jobId,
    );

    const application = await this.prisma.jobApplication.findFirst({
      where: {
        id: applicationId,
        jobId,
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        paymentAgreement: {
          select: {
            id: true,
            status: true,
            totalAmount: true,
            upfrontAmount: true,
            completionAmount: true,
            platformCommissionPercentage: true,
            freelancerPercentage: true,
            platformCommissionAmount: true,
            freelancerGrossAmount: true,
            currency: true,
            companyConfirmedAt: true,
            freelancerConfirmedAt: true,
            agreedAt: true,
            createdAt: true,
            installments: {
              orderBy: { stage: 'asc' },
              select: {
                id: true,
                stage: true,
                amount: true,
                currency: true,
                status: true,
                dueAt: true,
                paidAt: true,
                releasedAt: true,
              },
            },
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException(
        'Application not found for this job.',
      );
    }

    const [applicationWithProfile] =
      await this.attachFreelancerProfiles([application]);

    return {
      job,
      application: applicationWithProfile,
    };
  }
  private async requireIndividualClientJob(
    userId: string,
    jobId: string,
  ) {
    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        individualClientId: userId,
      },
      select: {
        id: true,
        title: true,
        status: true,
      },
    });

    if (!job) {
      throw new NotFoundException('Job not found.');
    }

    return job;
  }

  async findIndividualClientJobApplications(
    userId: string,
    jobId: string,
    page = 1,
    limit = 20,
    status?: JobApplicationStatus,
    search?: string,
  ) {
    const job = await this.requireIndividualClientJob(userId, jobId);

    if (
      status &&
      !Object.values(JobApplicationStatus).includes(status)
    ) {
      throw new BadRequestException('Invalid application status.');
    }

    if (
      !Number.isSafeInteger(page) ||
      !Number.isSafeInteger(limit) ||
      page < 1 ||
      limit < 1
    ) {
      throw new BadRequestException(
        'Page and limit must be positive integers.',
      );
    }

    if (search !== undefined && search.length > 100) {
      throw new BadRequestException('Search term is too long.');
    }

    const safeLimit = Math.min(limit, 100);
    const skip = (page - 1) * safeLimit;

    if (!Number.isSafeInteger(skip)) {
      throw new BadRequestException('Invalid pagination parameters.');
    }

    const normalizedSearch = search?.trim();

    const where: Prisma.JobApplicationWhereInput = {
      jobId,
      ...(status ? { status } : {}),
      ...(normalizedSearch
        ? {
            OR: [
              {
                coverLetter: {
                  contains: normalizedSearch,
                  mode: 'insensitive',
                },
              },
              {
                user: {
                  is: {
                    firstName: {
                      contains: normalizedSearch,
                      mode: 'insensitive',
                    },
                  },
                },
              },
              {
                user: {
                  is: {
                    lastName: {
                      contains: normalizedSearch,
                      mode: 'insensitive',
                    },
                  },
                },
              },
              {
                user: {
                  is: {
                    email: {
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

    const [applications, total] = await Promise.all([
      this.prisma.jobApplication.findMany({
        where,
        skip,
        take: safeLimit,
        orderBy: {
          submittedAt: 'desc',
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
      }),
      this.prisma.jobApplication.count({ where }),
    ]);

    const items = await this.attachFreelancerProfiles(applications);

    return {
      job,
      items,
      pagination: {
        page,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
        hasNextPage: page * safeLimit < total,
        hasPreviousPage: page > 1,
      },
    };
  }

    async findIndividualClientJobApplication(
    userId: string,
    jobId: string,
    applicationId: string,
  ) {
    // Verify that this job belongs to the individual client.
    const job = await this.requireIndividualClientJob(userId, jobId);

    const application = await this.prisma.jobApplication.findFirst({
      where: {
        id: applicationId,
        jobId,
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        paymentAgreement: {
          select: {
            id: true,
            status: true,
            totalAmount: true,
            upfrontAmount: true,
            completionAmount: true,
            platformCommissionPercentage: true,
            freelancerPercentage: true,
            platformCommissionAmount: true,
            freelancerGrossAmount: true,
            currency: true,
            companyConfirmedAt: true,
            freelancerConfirmedAt: true,
            agreedAt: true,
            createdAt: true,
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException(
        'Application not found for this job.',
      );
    }

    const [applicationWithProfile] =
      await this.attachFreelancerProfiles([application]);

    return {
      job,
      application: applicationWithProfile,
    };
  }
}