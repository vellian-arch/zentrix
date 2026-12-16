
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import {
  HackathonParticipationType,
  OrganizationMemberRole,
  OrganizationMemberStatus,
} from '../generated/prisma/client.js';

import { HackathonService } from './hackathon.service.js';

describe('HackathonService', () => {
  let service: HackathonService;

  const prisma = {
    organization: {
      findUnique: vi.fn(),
    },
    organizationMember: {
      findFirst: vi.fn(),
    },
    hackathon: {
      create: vi.fn(),
    },
  };

  const userId = 'user-uuid';
  const organizationId = 'organization-uuid';

  const validDto = {
    title: 'Global Developer Challenge',
    description:
      'A global hackathon where developers build innovative technology solutions.',
    participationType: HackathonParticipationType.INDIVIDUAL,
    registrationOpensAt: '2027-01-01T09:00:00.000Z',
    registrationClosesAt: '2027-01-10T09:00:00.000Z',
    startsAt: '2027-01-11T09:00:00.000Z',
    endsAt: '2027-01-15T18:00:00.000Z',
    submissionDeadline: '2027-01-15T17:00:00.000Z',
  };

  const mockOrganization = () => {
    prisma.organization.findUnique.mockResolvedValue({
      id: organizationId,
    });

    prisma.organizationMember.findFirst.mockResolvedValue({
      role: OrganizationMemberRole.OWNER,
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();

    service = new HackathonService(prisma as any);

    mockOrganization();

    prisma.hackathon.create.mockImplementation(
      async ({ data }) => ({
        id: 'hackathon-uuid',
        ...data,
      }),
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should create a hackathon successfully', async () => {
    const result = await service.create(
      userId,
      organizationId,
      validDto,
    );

    expect(result.title).toBe(validDto.title);
    expect(result.organizationId).toBe(organizationId);
    expect(result.createdById).toBe(userId);
    expect(result.status).toBe('DRAFT');
    expect(result.slug).toContain('global-developer-challenge');

    expect(prisma.hackathon.create).toHaveBeenCalledOnce();
  });

  it('should reject creation when the organization does not exist', async () => {
    prisma.organization.findUnique.mockResolvedValue(null);

    await expect(
      service.create(userId, organizationId, validDto),
    ).rejects.toThrow(NotFoundException);

    expect(prisma.hackathon.create).not.toHaveBeenCalled();
  });

  it('should reject a user without active organization membership', async () => {
    prisma.organizationMember.findFirst.mockResolvedValue(null);

    await expect(
      service.create(userId, organizationId, validDto),
    ).rejects.toThrow(ForbiddenException);

    expect(prisma.organizationMember.findFirst).toHaveBeenCalledWith({
      where: {
        userId,
        organizationId,
        status: OrganizationMemberStatus.ACTIVE,
      },
      select: {
        role: true,
      },
    });
  });

  it('should reject an ordinary organization member', async () => {
    prisma.organizationMember.findFirst.mockResolvedValue({
      role: OrganizationMemberRole.MEMBER,
    });

    await expect(
      service.create(userId, organizationId, validDto),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should reject registration closing after the event starts', async () => {
    const dto = {
      ...validDto,
      registrationClosesAt: '2027-01-12T09:00:00.000Z',
    };

    await expect(
      service.create(userId, organizationId, dto),
    ).rejects.toThrow(BadRequestException);
  });

  it('should reject an event ending before it starts', async () => {
    const dto = {
      ...validDto,
      endsAt: '2027-01-10T09:00:00.000Z',
    };

    await expect(
      service.create(userId, organizationId, dto),
    ).rejects.toThrow(BadRequestException);
  });

  it('should reject a submission deadline outside the event period', async () => {
    const dto = {
      ...validDto,
      submissionDeadline: '2027-01-16T09:00:00.000Z',
    };

    await expect(
      service.create(userId, organizationId, dto),
    ).rejects.toThrow(BadRequestException);
  });

  it('should reject individual hackathons with team sizes greater than one', async () => {
    const dto = {
      ...validDto,
      minTeamSize: 2,
      maxTeamSize: 4,
    };

    await expect(
      service.create(userId, organizationId, dto),
    ).rejects.toThrow(BadRequestException);
  });

  it('should require team size limits for team hackathons', async () => {
    const dto = {
      ...validDto,
      participationType: HackathonParticipationType.TEAM,
    };

    await expect(
      service.create(userId, organizationId, dto),
    ).rejects.toThrow(BadRequestException);
  });

  it('should reject a maximum team size smaller than the minimum', async () => {
    const dto = {
      ...validDto,
      participationType: HackathonParticipationType.TEAM,
      minTeamSize: 5,
      maxTeamSize: 3,
    };

    await expect(
      service.create(userId, organizationId, dto),
    ).rejects.toThrow(BadRequestException);
  });

  it('should create a valid team hackathon', async () => {
    const dto = {
      ...validDto,
      participationType: HackathonParticipationType.TEAM,
      minTeamSize: 2,
      maxTeamSize: 5,
    };

    const result = await service.create(
      userId,
      organizationId,
      dto,
    );

    expect(result.minTeamSize).toBe(2);
    expect(result.maxTeamSize).toBe(5);
    expect(result.participationType).toBe(
      HackathonParticipationType.TEAM,
    );
  });

  it('should require prize pool and currency together', async () => {
    const dto = {
      ...validDto,
      prizePool: 5000,
    };

    await expect(
      service.create(userId, organizationId, dto),
    ).rejects.toThrow(BadRequestException);
  });

  it('should reject currency without a prize pool', async () => {
    const dto = {
      ...validDto,
      currency: 'USD',
    };

    await expect(
      service.create(userId, organizationId, dto),
    ).rejects.toThrow(BadRequestException);
  });

  it('should accept a valid prize pool and currency', async () => {
    const dto = {
      ...validDto,
      prizePool: 5000,
      currency: 'USD',
    };

    const result = await service.create(
      userId,
      organizationId,
      dto,
    );

    expect(result.prizePool).toBe(5000);
    expect(result.currency).toBe('USD');
  });
});
