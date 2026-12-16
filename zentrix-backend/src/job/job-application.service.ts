import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import {
  JobApplicationStatus,
  JobStatus,
  UserRole,
  Prisma,
  OrganizationVerificationStatus,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreateJobApplicationDto } from './dto/create-job-application.dto.js';
import { JobEventNotificationService } from './job-event-notification.service.js';

@Injectable()
export class JobApplicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventNotifications: JobEventNotificationService,
  ) {}

  private requireFreelancer(role: UserRole): void {
    if (role !== UserRole.FREELANCER) {
      throw new ForbiddenException(
        'Only freelancers can submit or withdraw job applications.',
      );
    }
  }

  private readonly applicationInclude = {
    job: {
      select: {
        id: true,
        organizationId: true,
        individualClientId: true,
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
        requiredSkills: {
          select: {
            id: true,
            name: true,
            requiredProficiency: true,
          },
          orderBy: {
            name: 'asc' as const,
          },
        },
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
            companySize: true,
            type: true,
          },
        },
      },
    },
  } satisfies Prisma.JobApplicationInclude;

  async submitApplication(
    userId: string,
    role: UserRole,
    jobId: string,
    dto: CreateJobApplicationDto,
  ) {
    this.requireFreelancer(role);

    if (
      dto.proposedBudget !== undefined &&
      dto.currency === undefined
    ) {
      throw new BadRequestException(
        'Currency is required when providing a proposed budget.',
      );
    }

    const profile = await this.prisma.freelancerProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        availability: true,
      },
    });

    if (!profile) {
      throw new BadRequestException(
        'Complete your freelancer profile before applying for jobs.',
      );
    }

    if (!profile.availability) {
      throw new ForbiddenException(
        'Your freelancer profile is currently unavailable for work.',
      );
    }

    const now = new Date();

    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        status: JobStatus.PUBLISHED,
        OR: [
          {
            individualClientId: {
              not: null,
            },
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
        ],
        AND: [
          {
            OR: [
              { applicationDeadline: null },
              { applicationDeadline: { gte: now } },
            ],
          },
        ],
      },
      select: {
        id: true,
        title: true,
        openings: true,
      },
    });

    if (!job) {
      throw new NotFoundException(
        'Job not found or is no longer accepting applications.',
      );
    }

    if (job.openings < 1) {
      throw new ConflictException(
        'This job is no longer accepting applications.',
      );
    }

    const existing = await this.prisma.jobApplication.findUnique({
      where: {
        userId_jobId: {
          userId,
          jobId,
        },
      },
      select: {
        id: true,
        status: true,
      },
    });

    const applicationData = {
      coverLetter: dto.coverLetter,
      proposedBudget:
        dto.proposedBudget === undefined
          ? null
          : new Prisma.Decimal(dto.proposedBudget),
      currency: dto.currency ?? null,
      status: JobApplicationStatus.PENDING,
      submittedAt: now,
      withdrawnAt: null,
    };

    if (
      existing &&
      existing.status !== JobApplicationStatus.WITHDRAWN
    ) {
      throw new ConflictException(
        'You have already applied for this job.',
      );
    }

    try {
      let application;

      if (existing) {
        const result = await this.prisma.jobApplication.updateMany({
          where: {
            id: existing.id,
            userId,
            jobId,
            status: JobApplicationStatus.WITHDRAWN,
          },
          data: applicationData,
        });

        if (result.count !== 1) {
          throw new ConflictException(
            'This application has changed. Refresh and try again.',
          );
        }

        application = await this.prisma.jobApplication.findUnique({
          where: {
            id: existing.id,
          },
          include: this.applicationInclude,
        });

        if (!application) {
          throw new NotFoundException(
            'The resubmitted application could not be found.',
          );
        }
      } else {
        application = await this.prisma.jobApplication.create({
          data: {
            userId,
            jobId,
            ...applicationData,
          },
          include: this.applicationInclude,
        });
      }

      const applicant = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          firstName: true,
          lastName: true,
        },
      });

      const applicantName =
        `${applicant?.firstName ?? ''} ${applicant?.lastName ?? ''}`.trim() ||
        'A freelancer';

      await this.eventNotifications.notifyNewApplication({
        applicationId: application.id,
        jobId: application.job.id,
        jobTitle: application.job.title,
        organizationId: application.job.organizationId,
        individualClientId: application.job.individualClientId,
        applicantName,
        submittedAt: application.submittedAt,
      });

      return {
        message: existing
          ? 'Your application has been submitted again successfully.'
          : 'Your job application has been submitted successfully.',
        application,
      };
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'You have already applied for this job.',
        );
      }

      throw error;
    }
  }

  async withdrawApplication(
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
      select: {
        id: true,
        status: true,
      },
    });

    if (!application) {
      throw new NotFoundException('Job application not found.');
    }

    if (application.status === JobApplicationStatus.WITHDRAWN) {
      return {
        message: 'This application has already been withdrawn.',
        withdrawn: false,
      };
    }

    if (
      application.status === JobApplicationStatus.ACCEPTED ||
      application.status === JobApplicationStatus.REJECTED
    ) {
      throw new ConflictException(
        'An accepted or rejected application cannot be withdrawn.',
      );
    }

    const result = await this.prisma.jobApplication.updateMany({
            where: {
        id: application.id,
        userId,
        status: {
          in: [
            JobApplicationStatus.PENDING,
            JobApplicationStatus.UNDER_REVIEW,
            JobApplicationStatus.SHORTLISTED,
            JobApplicationStatus.INTERVIEW,
          ],
        },
      },
      data: {
        status: JobApplicationStatus.WITHDRAWN,
        withdrawnAt: new Date(),
      },
    });

    if (result.count !== 1) {
      const current = await this.prisma.jobApplication.findFirst({
        where: {
          id: application.id,
          userId,
        },
        select: {
          status: true,
        },
      });

      if (current?.status === JobApplicationStatus.WITHDRAWN) {
        return {
          message: 'This application has already been withdrawn.',
          withdrawn: false,
        };
      }

      throw new ConflictException(
        'This application has changed and can no longer be withdrawn.',
      );
    }

    return {
      message: 'Your job application has been withdrawn successfully.',
      withdrawn: true,
    };
  }
}