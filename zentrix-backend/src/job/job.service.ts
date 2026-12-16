
import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { randomUUID } from 'node:crypto';

import { PrismaService } from '../prisma/prisma.service.js';
import { OrganizationActivityService } from '../organization/organization-activity.service.js';
import { JobEventNotificationService } from './job-event-notification.service.js';

import {
  UserRole,
  JobStatus,
  JobCompensationType,
  OrganizationActivityAction,
  OrganizationMemberRole,
  OrganizationMemberStatus,
} from '../generated/prisma/client.js';

import { CreateJobDto } from './dto/create-job.dto.js';
import { UpdateJobDto } from './dto/update-job.dto.js';

@Injectable()
export class JobService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityService: OrganizationActivityService,
    private readonly eventNotifications: JobEventNotificationService,
  ) {}

  // --------------------------------------------------
  // ORGANIZATION PERMISSION CHECK
  // --------------------------------------------------

  private async requireJobManager(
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
        'Only organization owners, administrators, and managers can manage jobs.',
      );
    }

    return membership;
  }

  // --------------------------------------------------
  // ORGANIZATION ACTIVITY LOGGING
  // --------------------------------------------------

  private async logActivity(
    organizationId: string,
    actorId: string,
    action: OrganizationActivityAction,
    description: string,
    jobId: string,
    metadata?: Record<string, unknown>,
  ) {
    try {
      await this.activityService.log({
        organizationId,
        actorId,
        action,
        description,
        entityType: 'JOB',
        entityId: jobId,
        metadata,
      });
    } catch (error) {
      console.error('Job activity logging failed:', error);
    }
  }

  // --------------------------------------------------
  // JOB SLUG GENERATION
  // --------------------------------------------------

  private createSlug(title: string) {
    const base = title
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 150);

    return `${base || 'job'}-${randomUUID().slice(0, 8)}`;
  }

  // --------------------------------------------------
  // COMPENSATION VALIDATION
  // --------------------------------------------------

  private validateCompensation(dto: {
    minimumBudget?: number;
    maximumBudget?: number;
    currency?: string;
  }) {
    if (
      dto.minimumBudget !== undefined &&
      dto.maximumBudget !== undefined &&
      dto.minimumBudget > dto.maximumBudget
    ) {
      throw new BadRequestException(
        'Minimum budget cannot exceed maximum budget.',
      );
    }

    if (
      (dto.minimumBudget !== undefined ||
        dto.maximumBudget !== undefined) &&
      !dto.currency
    ) {
      throw new BadRequestException(
        'Currency is required when a compensation amount is provided.',
      );
    }
  }

  // --------------------------------------------------
  // JOB PUBLICATION VALIDATION
  // --------------------------------------------------

  private validateJobForPublishing(job: {
    title: string;
    description: string;
    isRemote: boolean;
    location: string | null;
    city: string | null;
    applicationDeadline: Date | null;
    minimumBudget: unknown;
    maximumBudget: unknown;
    currency: string | null;
  }) {
    if (!job.title || job.title.trim().length < 3) {
      throw new BadRequestException(
        'A valid job title is required before publishing.',
      );
    }

    if (
      !job.description ||
      job.description.trim().length < 30
    ) {
      throw new BadRequestException(
        'A job description of at least 30 characters is required before publishing.',
      );
    }

    if (
      !job.isRemote &&
      !job.location?.trim() &&
      !job.city?.trim()
    ) {
      throw new BadRequestException(
        'A location is required for non-remote jobs.',
      );
    }

    if (
      job.applicationDeadline &&
      job.applicationDeadline <= new Date()
    ) {
      throw new BadRequestException(
        'A job with an expired application deadline cannot be published.',
      );
    }

    this.validateCompensation({
      ...(job.minimumBudget !== null
        ? { minimumBudget: Number(job.minimumBudget) }
        : {}),
      ...(job.maximumBudget !== null
        ? { maximumBudget: Number(job.maximumBudget) }
        : {}),
      currency: job.currency ?? undefined,
    });
  }

  // --------------------------------------------------
  // JOB SKILL DATA
  // --------------------------------------------------

  private buildSkillData(skills?: {
    name: string;
    requiredProficiency?: import('../generated/prisma/client.js').SkillProficiency;
  }[]) {
    if (!skills) {
      return undefined;
    }

    return skills.map((skill) => ({
      name: skill.name.trim(),
      requiredProficiency: skill.requiredProficiency ?? null,
    }));
  }

  // --------------------------------------------------
  // CREATE JOB
  // --------------------------------------------------

  async create(
    userId: string,
    organizationId: string,
    dto: CreateJobDto,
  ) {
    await this.requireJobManager(userId, organizationId);

    this.validateCompensation(dto);

    const slug = this.createSlug(dto.title);

    const job = await this.prisma.job.create({
      data: {
        organizationId,
        createdById: userId,
        title: dto.title.trim(),
        slug,
        summary: dto.summary?.trim(),
        description: dto.description,

        responsibilities: dto.responsibilities,
        qualifications: dto.qualifications,
        benefits: dto.benefits,
        applicationInstructions: dto.applicationInstructions,
        applicationMethod: dto.applicationMethod?.trim(),
        openings: dto.openings ?? 1,

        employmentType: dto.employmentType,
        workArrangement: dto.workArrangement,
        experienceLevel: dto.experienceLevel,
        countryCode: dto.countryCode?.toUpperCase(),
        city: dto.city?.trim(),
        location: dto.location?.trim(),
        isRemote: dto.isRemote ?? false,
        compensationType:
          dto.compensationType ?? JobCompensationType.NEGOTIABLE,
        minimumBudget: dto.minimumBudget,
        maximumBudget: dto.maximumBudget,
        currency: dto.currency?.toUpperCase(),
        salaryPeriod: dto.salaryPeriod,
        applicationDeadline: dto.applicationDeadline
          ? new Date(dto.applicationDeadline)
          : null,
        requiredSkills: dto.requiredSkills
          ? {
              create: this.buildSkillData(dto.requiredSkills),
            }
          : undefined,
      },
      include: {
        requiredSkills: true,
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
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

    await this.logActivity(
      organizationId,
      userId,
      OrganizationActivityAction.JOB_CREATED,
      `Created job: ${job.title}`,
      job.id,
      { title: job.title },
    );

    return {
      message: 'Job created successfully.',
      job,
    };
  }


  // --------------------------------------------------
  // CREATE INDIVIDUAL CLIENT JOB
  // --------------------------------------------------

  async createIndividualClientJob(
    userId: string,
    dto: CreateJobDto,
  ) {
    const client = await this.prisma.user.findFirst({
      where: {
        id: userId,
        role: UserRole.INDIVIDUAL_CLIENT,
        status: 'ACTIVE',
        emailVerified: true,
      },
      select: {
        id: true,
      },
    });

    if (!client) {
      throw new ForbiddenException(
        'An active, verified individual client account is required.',
      );
    }

    this.validateCompensation(dto);

    const slug = this.createSlug(dto.title);

    const job = await this.prisma.job.create({
      data: {
        organizationId: null,
        individualClientId: userId,
        createdById: userId,
        title: dto.title.trim(),
        slug,
        summary: dto.summary?.trim(),
        description: dto.description,
        responsibilities: dto.responsibilities,
        qualifications: dto.qualifications,
        benefits: dto.benefits,
        applicationInstructions: dto.applicationInstructions,
        applicationMethod: dto.applicationMethod?.trim(),
        openings: dto.openings ?? 1,
        employmentType: dto.employmentType,
        workArrangement: dto.workArrangement,
        experienceLevel: dto.experienceLevel,
        countryCode: dto.countryCode?.toUpperCase(),
        city: dto.city?.trim(),
        location: dto.location?.trim(),
        isRemote: dto.isRemote ?? false,
        compensationType:
          dto.compensationType ?? JobCompensationType.NEGOTIABLE,
        minimumBudget: dto.minimumBudget,
        maximumBudget: dto.maximumBudget,
        currency: dto.currency?.toUpperCase(),
        salaryPeriod: dto.salaryPeriod,
        applicationDeadline: dto.applicationDeadline
          ? new Date(dto.applicationDeadline)
          : null,
        requiredSkills: dto.requiredSkills
          ? {
              create: this.buildSkillData(dto.requiredSkills),
            }
          : undefined,
      },
      include: {
        requiredSkills: true,
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    return {
      message: 'Job created successfully.',
      job,
    };
  }
  // --------------------------------------------------
  // FIND ORGANIZATION JOBS
  // --------------------------------------------------

  async findOrganizationJobs(
    userId: string,
    organizationId: string,
    page = 1,
    limit = 20,
    status?: JobStatus,
  ) {
    await this.requireJobManager(userId, organizationId);

    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));

    const where = {
      organizationId,
      ...(status ? { status } : {}),
    };

    const [jobs, total] = await this.prisma.$transaction([
      this.prisma.job.findMany({
        where,
        include: {
          requiredSkills: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      }),
      this.prisma.job.count({ where }),
    ]);

    return {
      data: jobs,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }


  // --------------------------------------------------
  // FIND INDIVIDUAL CLIENT JOBS
  // --------------------------------------------------

  async findIndividualClientJobs(
    userId: string,
    page = 1,
    limit = 20,
    status?: JobStatus,
  ) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));

    const where = {
      individualClientId: userId,
      ...(status ? { status } : {}),
    };

    const [jobs, total] = await this.prisma.$transaction([
      this.prisma.job.findMany({
        where,
        include: {
          requiredSkills: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      }),
      this.prisma.job.count({ where }),
    ]);

    return {
      data: jobs,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }

  // --------------------------------------------------
  // FIND INDIVIDUAL CLIENT JOB
  // --------------------------------------------------

  async findIndividualClientJob(
    userId: string,
    jobId: string,
  ) {
    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        individualClientId: userId,
      },
      include: {
        requiredSkills: true,
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    if (!job) {
      throw new NotFoundException('Job not found.');
    }

    return {
      message: 'Job retrieved successfully.',
      job,
    };
  }
  // --------------------------------------------------
  // FIND SINGLE JOB
  // --------------------------------------------------

  async findOne(
    userId: string,
    organizationId: string,
    jobId: string,
  ) {
    await this.requireJobManager(userId, organizationId);

    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        organizationId,
      },
      include: {
        requiredSkills: true,
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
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

    if (!job) {
      throw new NotFoundException('Job not found.');
    }

    return {
      message: 'Job retrieved successfully.',
      job,
    };
  }

  // --------------------------------------------------
  // UPDATE JOB
  // --------------------------------------------------

  async update(
    userId: string,
    organizationId: string,
    jobId: string,
    dto: UpdateJobDto,
  ) {
    await this.requireJobManager(userId, organizationId);

    const existing = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        organizationId,
      },
    });

    if (!existing) {
      throw new NotFoundException('Job not found.');
    }

    if (
      existing.status === JobStatus.CLOSED ||
      existing.status === JobStatus.ARCHIVED
    ) {
      throw new BadRequestException(
        'Closed or archived jobs cannot be edited.',
      );
    }

    const effectiveMinimum =
      dto.minimumBudget !== undefined
        ? dto.minimumBudget
        : existing.minimumBudget !== null
          ? Number(existing.minimumBudget)
          : undefined;

    const effectiveMaximum =
      dto.maximumBudget !== undefined
        ? dto.maximumBudget
        : existing.maximumBudget !== null
          ? Number(existing.maximumBudget)
          : undefined;

    const effectiveCurrency =
      dto.currency !== undefined
        ? dto.currency.toUpperCase()
        : existing.currency ?? undefined;

    this.validateCompensation({
      ...(effectiveMinimum !== undefined
        ? { minimumBudget: effectiveMinimum }
        : {}),
      ...(effectiveMaximum !== undefined
        ? { maximumBudget: effectiveMaximum }
        : {}),
      currency: effectiveCurrency,
    });

    const effectiveDeadline =
      dto.applicationDeadline !== undefined
        ? new Date(dto.applicationDeadline)
        : existing.applicationDeadline;

    if (
      existing.status === JobStatus.PUBLISHED &&
      effectiveDeadline &&
      effectiveDeadline <= new Date()
    ) {
      throw new BadRequestException(
        'A published job cannot have an expired application deadline.',
      );
    }

    const skills = this.buildSkillData(dto.requiredSkills);

    const job = await this.prisma.$transaction(async (tx) => {
      if (skills !== undefined) {
        await tx.jobSkill.deleteMany({
          where: { jobId },
        });
      }

      return tx.job.update({
        where: { id: jobId },
        data: {
          ...(dto.title !== undefined
            ? { title: dto.title.trim() }
            : {}),
          ...(dto.summary !== undefined
            ? { summary: dto.summary.trim() }
            : {}),
          ...(dto.description !== undefined
            ? { description: dto.description }
            : {}),

          ...(dto.responsibilities !== undefined
            ? { responsibilities: dto.responsibilities }
            : {}),
          ...(dto.qualifications !== undefined
            ? { qualifications: dto.qualifications }
            : {}),
          ...(dto.benefits !== undefined
            ? { benefits: dto.benefits }
            : {}),
          ...(dto.applicationInstructions !== undefined
            ? { applicationInstructions: dto.applicationInstructions }
            : {}),
          ...(dto.applicationMethod !== undefined
            ? { applicationMethod: dto.applicationMethod.trim() }
            : {}),
          ...(dto.openings !== undefined
            ? { openings: dto.openings }
            : {}),

          ...(dto.employmentType !== undefined
            ? { employmentType: dto.employmentType }
            : {}),
          ...(dto.workArrangement !== undefined
            ? { workArrangement: dto.workArrangement }
            : {}),
          ...(dto.experienceLevel !== undefined
            ? { experienceLevel: dto.experienceLevel }
            : {}),
          ...(dto.countryCode !== undefined
            ? { countryCode: dto.countryCode.toUpperCase() }
            : {}),
          ...(dto.city !== undefined
            ? { city: dto.city.trim() }
            : {}),
          ...(dto.location !== undefined
            ? { location: dto.location.trim() }
            : {}),
          ...(dto.isRemote !== undefined
            ? { isRemote: dto.isRemote }
            : {}),
          ...(dto.compensationType !== undefined
            ? { compensationType: dto.compensationType }
            : {}),
          ...(dto.minimumBudget !== undefined
            ? { minimumBudget: dto.minimumBudget }
            : {}),
          ...(dto.maximumBudget !== undefined
            ? { maximumBudget: dto.maximumBudget }
            : {}),
          ...(dto.currency !== undefined
            ? { currency: dto.currency.toUpperCase() }
            : {}),
          ...(dto.salaryPeriod !== undefined
            ? { salaryPeriod: dto.salaryPeriod }
            : {}),
          ...(dto.applicationDeadline !== undefined
            ? {
                applicationDeadline: new Date(dto.applicationDeadline),
              }
            : {}),
          ...(skills !== undefined
            ? {
                requiredSkills: {
                  create: skills,
                },
              }
            : {}),
        },
        include: {
          requiredSkills: true,
        },
      });
    });

    await this.logActivity(
      organizationId,
      userId,
      OrganizationActivityAction.JOB_UPDATED,
      `Updated job: ${job.title}`,
      job.id,
    );

    return {
      message: 'Job updated successfully.',
      job,
    };
  }

  // --------------------------------------------------
  async updateIndividualClientJob(
    userId: string,
    jobId: string,
    dto: UpdateJobDto,
  ) {
    const existing = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        individualClientId: userId,
      },
    });

    if (!existing) {
      throw new NotFoundException('Job not found.');
    }

    if (
      existing.status === JobStatus.CLOSED ||
      existing.status === JobStatus.ARCHIVED
    ) {
      throw new BadRequestException(
        'Closed or archived jobs cannot be edited.',
      );
    }

    const effectiveMinimum =
      dto.minimumBudget !== undefined
        ? dto.minimumBudget
        : existing.minimumBudget !== null
          ? Number(existing.minimumBudget)
          : undefined;

    const effectiveMaximum =
      dto.maximumBudget !== undefined
        ? dto.maximumBudget
        : existing.maximumBudget !== null
          ? Number(existing.maximumBudget)
          : undefined;

    const effectiveCurrency =
      dto.currency !== undefined
        ? dto.currency.toUpperCase()
        : existing.currency ?? undefined;

    this.validateCompensation({
      ...(effectiveMinimum !== undefined
        ? { minimumBudget: effectiveMinimum }
        : {}),
      ...(effectiveMaximum !== undefined
        ? { maximumBudget: effectiveMaximum }
        : {}),
      currency: effectiveCurrency,
    });

    const effectiveDeadline =
      dto.applicationDeadline !== undefined
        ? new Date(dto.applicationDeadline)
        : existing.applicationDeadline;

    if (
      existing.status === JobStatus.PUBLISHED &&
      effectiveDeadline &&
      effectiveDeadline <= new Date()
    ) {
      throw new BadRequestException(
        'A published job cannot have an expired application deadline.',
      );
    }

    const skills = this.buildSkillData(dto.requiredSkills);

    const job = await this.prisma.$transaction(async (tx) => {
      if (skills !== undefined) {
        await tx.jobSkill.deleteMany({
          where: { jobId },
        });
      }

      return tx.job.update({
        where: { id: jobId },
        data: {
          ...(dto.title !== undefined
            ? { title: dto.title.trim() }
            : {}),
          ...(dto.summary !== undefined
            ? { summary: dto.summary.trim() }
            : {}),
          ...(dto.description !== undefined
            ? { description: dto.description }
            : {}),
          ...(dto.responsibilities !== undefined
            ? { responsibilities: dto.responsibilities }
            : {}),
          ...(dto.qualifications !== undefined
            ? { qualifications: dto.qualifications }
            : {}),
          ...(dto.benefits !== undefined
            ? { benefits: dto.benefits }
            : {}),
          ...(dto.applicationInstructions !== undefined
            ? { applicationInstructions: dto.applicationInstructions }
            : {}),
          ...(dto.applicationMethod !== undefined
            ? { applicationMethod: dto.applicationMethod.trim() }
            : {}),
          ...(dto.openings !== undefined
            ? { openings: dto.openings }
            : {}),
          ...(dto.employmentType !== undefined
            ? { employmentType: dto.employmentType }
            : {}),
          ...(dto.workArrangement !== undefined
            ? { workArrangement: dto.workArrangement }
            : {}),
          ...(dto.experienceLevel !== undefined
            ? { experienceLevel: dto.experienceLevel }
            : {}),
          ...(dto.countryCode !== undefined
            ? { countryCode: dto.countryCode.toUpperCase() }
            : {}),
          ...(dto.city !== undefined
            ? { city: dto.city.trim() }
            : {}),
          ...(dto.location !== undefined
            ? { location: dto.location.trim() }
            : {}),
          ...(dto.isRemote !== undefined
            ? { isRemote: dto.isRemote }
            : {}),
          ...(dto.compensationType !== undefined
            ? { compensationType: dto.compensationType }
            : {}),
          ...(dto.minimumBudget !== undefined
            ? { minimumBudget: dto.minimumBudget }
            : {}),
          ...(dto.maximumBudget !== undefined
            ? { maximumBudget: dto.maximumBudget }
            : {}),
          ...(dto.currency !== undefined
            ? { currency: dto.currency.toUpperCase() }
            : {}),
          ...(dto.salaryPeriod !== undefined
            ? { salaryPeriod: dto.salaryPeriod }
            : {}),
          ...(dto.applicationDeadline !== undefined
            ? {
                applicationDeadline: new Date(dto.applicationDeadline),
              }
            : {}),
          ...(skills !== undefined
            ? {
                requiredSkills: {
                  create: skills,
                },
              }
            : {}),
        },
        include: {
          requiredSkills: true,
        },
      });
    });

    return {
      message: 'Job updated successfully.',
      job,
    };
  }
  // PUBLISH, PAUSE, CLOSE, REOPEN AND ARCHIVE JOB
  // --------------------------------------------------

  async updateStatus(
    userId: string,
    organizationId: string,
    jobId: string,
    status: JobStatus,
  ) {
    await this.requireJobManager(userId, organizationId);

    const existing = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        organizationId,
      },
    });

    if (!existing) {
      throw new NotFoundException('Job not found.');
    }

    if (existing.status === status) {
      throw new BadRequestException(
        `Job is already ${status.toLowerCase()}.`,
      );
    }

    const allowedTransitions: Record<JobStatus, JobStatus[]> = {
      [JobStatus.DRAFT]: [
        JobStatus.PUBLISHED,
        JobStatus.ARCHIVED,
      ],
      [JobStatus.PUBLISHED]: [
        JobStatus.PAUSED,
        JobStatus.CLOSED,
        JobStatus.ARCHIVED,
      ],
      [JobStatus.PAUSED]: [
        JobStatus.PUBLISHED,
        JobStatus.CLOSED,
        JobStatus.ARCHIVED,
      ],
      [JobStatus.CLOSED]: [
        JobStatus.PUBLISHED,
        JobStatus.ARCHIVED,
      ],
      [JobStatus.ARCHIVED]: [],
    };

    if (!allowedTransitions[existing.status].includes(status)) {
      throw new BadRequestException(
        `Cannot change job status from ${existing.status} to ${status}.`,
      );
    }

    if (status === JobStatus.PUBLISHED) {
      this.validateJobForPublishing(existing);
    }

    const job = await this.prisma.job.update({
      where: { id: jobId },
      data: {
        status,
        ...(status === JobStatus.PUBLISHED
          ? {
              publishedAt: new Date(),
              closedAt: null,
            }
          : {}),
        ...(status === JobStatus.CLOSED
          ? {
              closedAt: new Date(),
            }
          : {}),
      },
      include: {
        requiredSkills: true,
      },
    });

    let action: OrganizationActivityAction;
    let description: string;

    switch (status) {
      case JobStatus.PUBLISHED:
        action =
          existing.status === JobStatus.CLOSED
            ? OrganizationActivityAction.JOB_REOPENED
            : OrganizationActivityAction.JOB_PUBLISHED;

        description = `Published job: ${job.title}`;
        break;

      case JobStatus.PAUSED:
        action = OrganizationActivityAction.JOB_PAUSED;
        description = `Paused job: ${job.title}`;
        break;

      case JobStatus.CLOSED:
        action = OrganizationActivityAction.JOB_CLOSED;
        description = `Closed job: ${job.title}`;
        break;

      case JobStatus.ARCHIVED:
        action = OrganizationActivityAction.JOB_ARCHIVED;
        description = `Archived job: ${job.title}`;
        break;

      default:
        throw new BadRequestException(
          'Unsupported job status.',
        );
    }

    await this.logActivity(
      organizationId,
      userId,
      action,
      description,
      job.id,
      {
        previousStatus: existing.status,
        newStatus: status,
      },
    );

    // Notify existing applicants about the job status change.
    await this.eventNotifications.notifyJobStatusChanged(
      job.id,
      status,
    );

    return {
      message: 'Job status updated successfully.',
      job,
    };
  }

  // --------------------------------------------------
  async updateIndividualClientJobStatus(
    userId: string,
    jobId: string,
    status: JobStatus,
  ) {
    const existing = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        individualClientId: userId,
      },
    });

    if (!existing) {
      throw new NotFoundException('Job not found.');
    }

    if (existing.status === status) {
      throw new BadRequestException(
        `Job is already ${status.toLowerCase()}.`,
      );
    }

    const allowedTransitions: Record<JobStatus, JobStatus[]> = {
      [JobStatus.DRAFT]: [
        JobStatus.PUBLISHED,
        JobStatus.ARCHIVED,
      ],
      [JobStatus.PUBLISHED]: [
        JobStatus.PAUSED,
        JobStatus.CLOSED,
        JobStatus.ARCHIVED,
      ],
      [JobStatus.PAUSED]: [
        JobStatus.PUBLISHED,
        JobStatus.CLOSED,
        JobStatus.ARCHIVED,
      ],
      [JobStatus.CLOSED]: [
        JobStatus.PUBLISHED,
        JobStatus.ARCHIVED,
      ],
      [JobStatus.ARCHIVED]: [],
    };

    if (!allowedTransitions[existing.status].includes(status)) {
      throw new BadRequestException(
        `Cannot change job status from ${existing.status} to ${status}.`,
      );
    }

    if (status === JobStatus.PUBLISHED) {
      this.validateJobForPublishing(existing);
    }

    const job = await this.prisma.job.update({
      where: { id: jobId },
      data: {
        status,
        ...(status === JobStatus.PUBLISHED
          ? {
              publishedAt: new Date(),
              closedAt: null,
            }
          : {}),
        ...(status === JobStatus.CLOSED
          ? {
              closedAt: new Date(),
            }
          : {}),
      },
      include: {
        requiredSkills: true,
      },
    });

    await this.eventNotifications.notifyJobStatusChanged(
      job.id,
      status,
    );

    return {
      message: 'Job status updated successfully.',
      job,
    };
  }
  // DELETE DRAFT JOB
  // --------------------------------------------------

  async delete(
    userId: string,
    organizationId: string,
    jobId: string,
  ) {
    await this.requireJobManager(userId, organizationId);

    const existing = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        organizationId,
      },
    });

    if (!existing) {
      throw new NotFoundException('Job not found.');
    }

    if (existing.status !== JobStatus.DRAFT) {
      throw new BadRequestException(
        'Only draft jobs can be permanently deleted. Archive published jobs instead.',
      );
    }

    await this.prisma.job.delete({
      where: { id: jobId },
    });

    await this.logActivity(
      organizationId,
      userId,
      OrganizationActivityAction.JOB_DELETED,
      `Deleted draft job: ${existing.title}`,
      jobId,
    );

    return {
      message: 'Draft job deleted successfully.',
    };
  }
  async deleteIndividualClientJob(
    userId: string,
    jobId: string,
  ) {
    const existing = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        individualClientId: userId,
      },
    });

    if (!existing) {
      throw new NotFoundException('Job not found.');
    }

    if (existing.status !== JobStatus.DRAFT) {
      throw new BadRequestException(
        'Only draft jobs can be permanently deleted. Archive published jobs instead.',
      );
    }

    await this.prisma.job.delete({
      where: { id: jobId },
    });

    return {
      message: 'Draft job deleted successfully.',
    };
  }
}
