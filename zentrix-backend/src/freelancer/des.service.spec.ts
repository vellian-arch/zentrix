import { NotFoundException } from '@nestjs/common';
import { vi } from 'vitest';

import { DesService } from './des.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  PaymentAgreementStatus,
  ProjectDeliverySubmissionStatus,
} from '../generated/prisma/client.js';

describe('DesService', () => {
  let service: DesService;

  const prismaMock = {
    freelancerProfile: {
      findUnique: vi.fn(),
    },
    freelancerScoreSnapshot: {
      create: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    projectDelivery: {
      findMany: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  const day = 24 * 60 * 60 * 1000;

  const createProfile = (
    experienceRecords: any[] = [],
    portfolioItems: any[] = [],
  ) => ({
    id: 'profile-1',
    experienceRecords,
    portfolioItems,
  });

  const createVerifiedExperience = (
    startedAt: Date,
    completedAt: Date,
    verificationStatus = 'VERIFIED',
  ) => ({
    startedAt,
    completedAt,
    verificationStatus,
  });

  const createCompletePortfolioItem = () => ({
    title: 'Full-stack application',
    description: 'A'.repeat(250),
    role: 'Full-stack developer',
    technologies: ['Node.js', 'React', 'PostgreSQL'],
    projectUrl: 'https://example.com/project',
    githubUrl: 'https://github.com/example/project',
    coverImageUrl: 'https://example.com/cover.png',
    mediaUrls: ['https://example.com/image.png'],
    startedAt: new Date('2025-01-01'),
    completedAt: new Date('2025-06-01'),
  });

  const createReliabilityDelivery = (
    submittedAt: Date,
    deadline = new Date('2026-01-10T12:00:00.000Z'),
  ) => ({
    agreedDeadline: deadline,
    companyDeadlineConfirmedAt: new Date('2026-01-01'),
    freelancerDeadlineConfirmedAt: new Date('2026-01-01'),
    agreement: {
      freelancerId: 'user-1',
      status: PaymentAgreementStatus.COMPLETED,
    },
    submissions: [
      {
        submittedAt,
        submittedById: 'user-1',
        status: ProjectDeliverySubmissionStatus.APPROVED,
      },
    ],
  });

  beforeEach(() => {
    vi.clearAllMocks();

    prismaMock.freelancerProfile.findUnique.mockResolvedValue(
      createProfile(),
    );

    prismaMock.projectDelivery.findMany.mockResolvedValue([]);

    prismaMock.freelancerScoreSnapshot.create.mockImplementation(
      async ({ data }: { data: Record<string, any> }) => ({
        id: 'snapshot-1',
        ...data,
      }),
    );

    prismaMock.freelancerScoreSnapshot.findFirst.mockResolvedValue({
      id: 'snapshot-1',
      totalScore: 75,
    });

    prismaMock.freelancerScoreSnapshot.findMany.mockResolvedValue([
      { id: 'snapshot-1', totalScore: 75 },
    ]);

    prismaMock.freelancerScoreSnapshot.count.mockResolvedValue(1);

    prismaMock.$transaction.mockImplementation(
      async (operations: any[]) => Promise.all(operations),
    );

    service = new DesService(
      prismaMock as unknown as PrismaService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('experience scoring', () => {
    it('should calculate zero experience for unverified records', async () => {
      prismaMock.freelancerProfile.findUnique.mockResolvedValue(
        createProfile([
          createVerifiedExperience(
            new Date(Date.now() - 365 * day),
            new Date(Date.now() - 100 * day),
            'SELF_REPORTED',
          ),
        ]),
      );

      const result = await service.calculateScore('user-1');

      expect(result.score.categories.experience.score).toBe(0);
      expect(result.snapshot.experienceScore).toBe(0);
    });

    it('should ignore verified experience records that have not been completed', async () => {
      prismaMock.freelancerProfile.findUnique.mockResolvedValue(
        createProfile([
          {
            startedAt: new Date(Date.now() - 365 * day),
            completedAt: null,
            verificationStatus: 'VERIFIED',
          },
        ]),
      );

      const result = await service.calculateScore('user-1');

      expect(result.score.categories.experience.score).toBe(0);
    });

    it('should merge overlapping verified experience periods', async () => {
      const now = Date.now();

      prismaMock.freelancerProfile.findUnique.mockResolvedValue(
        createProfile([
          createVerifiedExperience(
            new Date(now - 730 * day),
            new Date(now - 365 * day),
          ),
          createVerifiedExperience(
            new Date(now - 500 * day),
            new Date(now - 100 * day),
          ),
        ]),
      );

      const result = await service.calculateScore('user-1');

      const expected =
        Math.round(((630 / 365.25 / 10) * 100) * 100) / 100;

      expect(result.score.categories.experience.score).toBe(expected);
    });

    it('should count adjacent experience periods without double counting', async () => {
      const now = Date.now();

      prismaMock.freelancerProfile.findUnique.mockResolvedValue(
        createProfile([
          createVerifiedExperience(
            new Date(now - 730 * day),
            new Date(now - 365 * day),
          ),
          createVerifiedExperience(
            new Date(now - 365 * day),
            new Date(now - 100 * day),
          ),
        ]),
      );

      const result = await service.calculateScore('user-1');

      const expected =
        Math.round(((630 / 365.25 / 10) * 100) * 100) / 100;

      expect(result.score.categories.experience.score).toBe(expected);
    });

    it('should ignore invalid experience periods', async () => {
      const now = Date.now();

      prismaMock.freelancerProfile.findUnique.mockResolvedValue(
        createProfile([
          createVerifiedExperience(
            new Date(now - 100 * day),
            new Date(now - 200 * day),
          ),
          createVerifiedExperience(
            new Date(now - 100 * day),
            new Date(now + 100 * day),
          ),
        ]),
      );

      const result = await service.calculateScore('user-1');

      expect(result.score.categories.experience.score).toBe(0);
    });

    it('should reach approximately 100 after ten years of verified experience', async () => {
      const now = Date.now();

      prismaMock.freelancerProfile.findUnique.mockResolvedValue(
        createProfile([
          createVerifiedExperience(
            new Date(now - 10 * 365.25 * day),
            new Date(now - day),
          ),
        ]),
      );

      const result = await service.calculateScore('user-1');

      expect(
        result.score.categories.experience.score,
      ).toBeGreaterThanOrEqual(99.9);

      expect(
        result.score.categories.experience.score,
      ).toBeLessThanOrEqual(100);
    });
  });

  describe('reliability scoring', () => {
    it('should give 100 for a completed project submitted on time', async () => {
      prismaMock.projectDelivery.findMany.mockResolvedValue([
        createReliabilityDelivery(
          new Date('2026-01-10T12:00:00.000Z'),
        ),
      ]);

      const result = await service.calculateScore('user-1');

      expect(result.score.categories.reliability.score).toBe(100);
      expect(result.score.categories.reliability.available).toBe(true);
      expect(result.score.categories.reliability.qualifyingProjects).toBe(1);
      expect(result.snapshot.reliabilityScore).toBe(100);
    });

    it('should give zero for a completed project submitted late', async () => {
      prismaMock.projectDelivery.findMany.mockResolvedValue([
        createReliabilityDelivery(
          new Date('2026-01-11T12:00:00.000Z'),
        ),
      ]);

      const result = await service.calculateScore('user-1');

      expect(result.score.categories.reliability.score).toBe(0);
      expect(result.snapshot.reliabilityScore).toBe(0);
    });

    it('should calculate the percentage of projects submitted on time', async () => {
      prismaMock.projectDelivery.findMany.mockResolvedValue([
        createReliabilityDelivery(
          new Date('2026-01-09T12:00:00.000Z'),
        ),
        createReliabilityDelivery(
          new Date('2026-01-11T12:00:00.000Z'),
        ),
      ]);

      const result = await service.calculateScore('user-1');

      expect(result.score.categories.reliability.score).toBe(50);
    });

    it('should return zero reliability when there are no qualifying projects', async () => {
      const result = await service.calculateScore('user-1');

      expect(result.score.categories.reliability.score).toBe(0);
      expect(result.score.categories.reliability.available).toBe(true);
      expect(result.score.categories.reliability.qualifyingProjects).toBe(0);
    });

    it('should query only completed deliveries with mutually confirmed deadlines and approved freelancer submissions', async () => {
      await service.calculateScore('user-1');

      expect(
        prismaMock.projectDelivery.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            agreedDeadline: { not: null },
            companyDeadlineConfirmedAt: { not: null },
            freelancerDeadlineConfirmedAt: { not: null },
            agreement: {
              is: {
                freelancerId: 'user-1',
                status: PaymentAgreementStatus.COMPLETED,
              },
            },
          }),
        }),
      );
    });
  });

  describe('portfolio scoring', () => {
    it('should calculate 100 for three complete published portfolio items', async () => {
      prismaMock.freelancerProfile.findUnique.mockResolvedValue(
        createProfile([], [
          createCompletePortfolioItem(),
          createCompletePortfolioItem(),
          createCompletePortfolioItem(),
        ]),
      );

      const result = await service.calculateScore('user-1');

      expect(result.score.categories.portfolio.score).toBe(100);
      expect(result.snapshot.portfolioScore).toBe(100);
    });

    it('should return zero when there are no published portfolio items', async () => {
      prismaMock.freelancerProfile.findUnique.mockResolvedValue(
        createProfile([], []),
      );

      const result = await service.calculateScore('user-1');

      expect(result.score.categories.portfolio.score).toBe(0);
    });
  });

  describe('provisional scoring', () => {
    it('should include available categories and exclude unavailable categories from the provisional total', async () => {
      prismaMock.freelancerProfile.findUnique.mockResolvedValue(
        createProfile([], [
          createCompletePortfolioItem(),
          createCompletePortfolioItem(),
          createCompletePortfolioItem(),
        ]),
      );

      const result = await service.calculateScore('user-1');

      expect(result.score.categories.reliability.available).toBe(true);
      expect(result.score.categories.feedback.available).toBe(false);
      expect(result.score.categories.skills.available).toBe(false);

      expect(result.score.categories.reliability.score).toBe(0);
      expect(result.score.categories.feedback.score).toBe(0);
      expect(result.score.categories.skills.score).toBe(0);

      expect(result.score.total).toBe(25);
      expect(result.score.evidenceCoverage).toBe(60);
      expect(result.score.evidenceCoveragePercentage).toBe(60);
      expect(result.score.status).toBe('PROVISIONAL');
    });

    it('should save a snapshot with the updated provisional scoring version', async () => {
      await service.calculateScore('user-1');

      expect(
        prismaMock.freelancerScoreSnapshot.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          freelancerProfileId: 'profile-1',
          scoringVersion: '1.2-provisional',
        }),
      });
    });

    it('should throw NotFoundException when the profile does not exist', async () => {
      prismaMock.freelancerProfile.findUnique.mockResolvedValue(null);

      await expect(
        service.calculateScore('unknown-user'),
      ).rejects.toThrow(NotFoundException);

      expect(
        prismaMock.freelancerScoreSnapshot.create,
      ).not.toHaveBeenCalled();

      expect(
        prismaMock.projectDelivery.findMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('latest score', () => {
    it('should return the latest snapshot for the freelancer', async () => {
      const snapshot = {
        id: 'snapshot-1',
        totalScore: 75,
      };

      prismaMock.freelancerScoreSnapshot.findFirst.mockResolvedValue(
        snapshot,
      );

      const result = await service.getLatestScore('user-1');

      expect(result).toEqual(snapshot);

      expect(
        prismaMock.freelancerScoreSnapshot.findFirst,
      ).toHaveBeenCalledWith({
        where: {
          freelancerProfileId: 'profile-1',
        },
        orderBy: {
          calculatedAt: 'desc',
        },
      });
    });

    it('should throw NotFoundException if the profile does not exist', async () => {
      prismaMock.freelancerProfile.findUnique.mockResolvedValue(null);

      await expect(
        service.getLatestScore('unknown-user'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('score history', () => {
    it('should return paginated score history', async () => {
      const snapshots = [
        { id: 'snapshot-1', totalScore: 75 },
      ];

      prismaMock.freelancerScoreSnapshot.findMany.mockResolvedValue(
        snapshots,
      );

      prismaMock.freelancerScoreSnapshot.count.mockResolvedValue(21);

      const result = await service.getScoreHistory(
        'user-1',
        2,
        10,
      );

      expect(result.data).toEqual(snapshots);

      expect(result.pagination).toEqual({
        page: 2,
        limit: 10,
        total: 21,
        totalPages: 3,
      });

      expect(
        prismaMock.freelancerScoreSnapshot.findMany,
      ).toHaveBeenCalledWith({
        where: {
          freelancerProfileId: 'profile-1',
        },
        orderBy: {
          calculatedAt: 'desc',
        },
        skip: 10,
        take: 10,
      });
    });

    it('should cap the history limit at 100', async () => {
      await service.getScoreHistory(
        'user-1',
        1,
        500,
      );

      expect(
        prismaMock.freelancerScoreSnapshot.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 100,
        }),
      );
    });

    it('should normalize invalid pagination values', async () => {
      await service.getScoreHistory(
        'user-1',
        -5,
        0,
      );

      expect(
        prismaMock.freelancerScoreSnapshot.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 1,
        }),
      );
    });

    it('should throw NotFoundException if the profile does not exist', async () => {
      prismaMock.freelancerProfile.findUnique.mockResolvedValue(null);

      await expect(
        service.getScoreHistory('unknown-user'),
      ).rejects.toThrow(NotFoundException);

      expect(
        prismaMock.freelancerScoreSnapshot.findMany,
      ).not.toHaveBeenCalled();
    });
  });
});
