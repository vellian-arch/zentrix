import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  PaymentAgreementStatus,
  ProjectDeliveryStatus,
  ProjectDeliverySubmissionStatus,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';

const DES_WEIGHTS = {
  experience: 20,
  reliability: 25,
  feedback: 25,
  skills: 15,
  portfolio: 15,
} as const;

const SCORING_VERSION = '1.2-provisional';

type ExperienceInterval = {
  start: number;
  end: number;
};

type ReliabilityDelivery = {
  agreedDeadline: Date | null;
  companyDeadlineConfirmedAt: Date | null;
  freelancerDeadlineConfirmedAt: Date | null;
  agreement: {
    freelancerId: string;
    status: PaymentAgreementStatus;
  };
  submissions: Array<{
    submittedAt: Date;
    submittedById: string;
    status: ProjectDeliverySubmissionStatus;
  }>;
};

@Injectable()
export class DesService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async calculateScore(userId: string) {
    const profile =
      await this.prisma.freelancerProfile.findUnique({
        where: { userId },
        include: {
          experienceRecords: true,
          portfolioItems: {
            where: { isPublished: true },
          },
        },
      });

    if (!profile) {
      throw new NotFoundException(
        'Freelancer profile not found.',
      );
    }

    const reliabilityDeliveries =
      await this.prisma.projectDelivery.findMany({
        where: {
          status: ProjectDeliveryStatus.COMPLETED,
          agreedDeadline: { not: null },
          companyDeadlineConfirmedAt: { not: null },
          freelancerDeadlineConfirmedAt: { not: null },
          agreement: {
            is: {
              freelancerId: userId,
              status: PaymentAgreementStatus.COMPLETED,
            },
          },
          submissions: {
            some: {
              status: ProjectDeliverySubmissionStatus.APPROVED,
              submittedById: userId,
            },
          },
        },
        select: {
          agreedDeadline: true,
          companyDeadlineConfirmedAt: true,
          freelancerDeadlineConfirmedAt: true,
          agreement: {
            select: {
              freelancerId: true,
              status: true,
            },
          },
          submissions: {
            where: {
              status: ProjectDeliverySubmissionStatus.APPROVED,
              submittedById: userId,
            },
            orderBy: [
              { submittedAt: 'desc' },
              { id: 'desc' },
            ],
            take: 1,
            select: {
              submittedAt: true,
              submittedById: true,
              status: true,
            },
          },
        },
      });

    const experienceScore =
      this.calculateExperienceScore(
        profile.experienceRecords,
      );

    const reliabilityScore =
      this.calculateReliabilityScore(
        reliabilityDeliveries,
        userId,
      );

    const portfolioScore =
      this.calculatePortfolioScore(
        profile.portfolioItems,
      );

    const feedbackScore = 0;
    const skillsScore = 0;

    const availableWeight =
      DES_WEIGHTS.experience +
      DES_WEIGHTS.reliability +
      DES_WEIGHTS.portfolio;

    const weightedTotal =
      experienceScore * DES_WEIGHTS.experience +
      reliabilityScore * DES_WEIGHTS.reliability +
      portfolioScore * DES_WEIGHTS.portfolio;

    const totalScore =
      availableWeight > 0
        ? this.roundScore(
            weightedTotal / availableWeight,
          )
        : 0;

    const snapshot =
      await this.prisma.freelancerScoreSnapshot.create({
        data: {
          freelancerProfileId: profile.id,
          experienceScore,
          reliabilityScore,
          feedbackScore,
          skillsScore,
          portfolioScore,
          totalScore,
          scoringVersion: SCORING_VERSION,
        },
      });

    return {
      snapshot,
      score: {
        total: totalScore,
        maximum: 100,
        status: 'PROVISIONAL',
        evidenceCoverage: availableWeight,
        evidenceCoveragePercentage:
          this.roundScore(availableWeight),
        scoringVersion: SCORING_VERSION,
        categories: {
          experience: {
            score: experienceScore,
            weight: DES_WEIGHTS.experience,
            available: true,
          },
          reliability: {
            score: reliabilityScore,
            weight: DES_WEIGHTS.reliability,
            available: true,
            qualifyingProjects:
              reliabilityDeliveries.length,
            methodology:
              'Percentage of completed projects submitted by the assigned freelancer on or before the final mutually confirmed deadline. Only approved submissions and successfully completed agreements qualify.',
            reason:
              reliabilityDeliveries.length === 0
                ? 'No qualifying completed projects with mutually confirmed deadlines and approved freelancer submissions yet.'
                : undefined,
          },
          feedback: {
            score: feedbackScore,
            weight: DES_WEIGHTS.feedback,
            available: false,
            reason:
              'A verified client-to-freelancer review system is not yet implemented.',
          },
          skills: {
            score: skillsScore,
            weight: DES_WEIGHTS.skills,
            available: false,
            reason:
              'Verified technical assessment records are not yet implemented.',
          },
          portfolio: {
            score: portfolioScore,
            weight: DES_WEIGHTS.portfolio,
            available: true,
            methodology:
              'Published portfolio completeness.',
          },
        },
      },
    };
  }

  private calculateReliabilityScore(
    deliveries: ReliabilityDelivery[],
    userId: string,
  ): number {
    if (deliveries.length === 0) {
      return 0;
    }

    let onTimeProjects = 0;
    let qualifyingProjects = 0;

    for (const delivery of deliveries) {
      const deadline = delivery.agreedDeadline;

      if (
        !deadline ||
        !delivery.companyDeadlineConfirmedAt ||
        !delivery.freelancerDeadlineConfirmedAt ||
        delivery.agreement.freelancerId !== userId ||
        delivery.agreement.status !==
          PaymentAgreementStatus.COMPLETED
      ) {
        continue;
      }

      const approvedSubmission =
        delivery.submissions[0];

      if (
        !approvedSubmission ||
        approvedSubmission.status !==
          ProjectDeliverySubmissionStatus.APPROVED ||
        approvedSubmission.submittedById !== userId
      ) {
        continue;
      }

      const deadlineTime = deadline.getTime();
      const submittedTime =
        approvedSubmission.submittedAt.getTime();

      if (
        !Number.isFinite(deadlineTime) ||
        !Number.isFinite(submittedTime)
      ) {
        continue;
      }

      qualifyingProjects++;

      if (submittedTime <= deadlineTime) {
        onTimeProjects++;
      }
    }

    if (qualifyingProjects === 0) {
      return 0;
    }

    return this.roundScore(
      (onTimeProjects / qualifyingProjects) * 100,
    );
  }

  private calculateExperienceScore(
    records: Array<{
      startedAt: Date;
      completedAt: Date | null;
      verificationStatus: string;
    }>,
  ): number {
    const now = Date.now();
    const intervals: ExperienceInterval[] = [];

    for (const record of records) {
      if (
        record.verificationStatus !== 'VERIFIED' ||
        !record.completedAt
      ) {
        continue;
      }

      const start = record.startedAt.getTime();
      const end = record.completedAt.getTime();

      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start >= end ||
        end > now
      ) {
        continue;
      }

      intervals.push({ start, end });
    }

    if (intervals.length === 0) {
      return 0;
    }

    intervals.sort((a, b) => a.start - b.start);

    let mergedDuration = 0;
    let currentStart = intervals[0].start;
    let currentEnd = intervals[0].end;

    for (let i = 1; i < intervals.length; i++) {
      const interval = intervals[i];

      if (interval.start <= currentEnd) {
        currentEnd = Math.max(
          currentEnd,
          interval.end,
        );
      } else {
        mergedDuration += currentEnd - currentStart;
        currentStart = interval.start;
        currentEnd = interval.end;
      }
    }

    mergedDuration += currentEnd - currentStart;

    const days =
      mergedDuration / (1000 * 60 * 60 * 24);

    const years = days / 365.25;

    return this.roundScore(
      Math.min(100, (years / 10) * 100),
    );
  }

  private calculatePortfolioScore(
    items: Array<{
      title: string;
      description: string;
      role: string | null;
      technologies: string[];
      projectUrl: string | null;
      githubUrl: string | null;
      coverImageUrl: string | null;
      mediaUrls: string[];
      startedAt: Date | null;
      completedAt: Date | null;
    }>,
  ): number {
    if (items.length === 0) {
      return 0;
    }

    let totalItemScore = 0;

    for (const item of items) {
      let itemScore = 0;

      if (item.description.trim().length >= 200) {
        itemScore += 25;
      } else if (item.description.trim().length >= 80) {
        itemScore += 15;
      } else if (item.description.trim().length > 0) {
        itemScore += 5;
      }

      if (item.role?.trim()) {
        itemScore += 15;
      }

      const technologies = [
        ...new Set(
          item.technologies
            .map((technology) => technology.trim())
            .filter(Boolean),
        ),
      ];

      if (technologies.length >= 3) {
        itemScore += 20;
      } else if (technologies.length > 0) {
        itemScore += 10;
      }

      if (item.projectUrl || item.githubUrl) {
        itemScore += 20;
      }

      if (
        item.coverImageUrl ||
        item.mediaUrls.length > 0
      ) {
        itemScore += 10;
      }

      if (
        item.startedAt &&
        item.completedAt &&
        item.completedAt >= item.startedAt
      ) {
        itemScore += 10;
      }

      totalItemScore += itemScore;
    }

    const averageItemScore =
      totalItemScore / items.length;

    const portfolioCountFactor =
      Math.min(items.length / 3, 1);

    return this.roundScore(
      averageItemScore * portfolioCountFactor,
    );
  }

  async getLatestScore(userId: string) {
    const profile =
      await this.prisma.freelancerProfile.findUnique({
        where: { userId },
        select: { id: true },
      });

    if (!profile) {
      throw new NotFoundException(
        'Freelancer profile not found.',
      );
    }

    return this.prisma.freelancerScoreSnapshot.findFirst({
      where: {
        freelancerProfileId: profile.id,
      },
      orderBy: {
        calculatedAt: 'desc',
      },
    });
  }

  async getScoreHistory(
    userId: string,
    page = 1,
    limit = 20,
  ) {
    const profile =
      await this.prisma.freelancerProfile.findUnique({
        where: { userId },
        select: { id: true },
      });

    if (!profile) {
      throw new NotFoundException(
        'Freelancer profile not found.',
      );
    }

    const safePage = Math.max(1, Math.floor(page));
    const safeLimit = Math.min(
      100,
      Math.max(1, Math.floor(limit)),
    );

    const [snapshots, total] =
      await this.prisma.$transaction([
        this.prisma.freelancerScoreSnapshot.findMany({
          where: {
            freelancerProfileId: profile.id,
          },
          orderBy: {
            calculatedAt: 'desc',
          },
          skip: (safePage - 1) * safeLimit,
          take: safeLimit,
        }),

        this.prisma.freelancerScoreSnapshot.count({
          where: {
            freelancerProfileId: profile.id,
          },
        }),
      ]);

    return {
      data: snapshots,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }

  private roundScore(value: number): number {
    return Math.round(
      Math.max(0, Math.min(100, value)) * 100,
    ) / 100;
  }
}