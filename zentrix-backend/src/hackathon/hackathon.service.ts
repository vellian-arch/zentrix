
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { randomBytes } from 'node:crypto';

import {
  HackathonParticipationType,
  HackathonStatus,
  OrganizationMemberRole,
  OrganizationMemberStatus,
  Prisma,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';

import { CreateHackathonDto } from './dto/create-hackathon.dto.js';

@Injectable()
export class HackathonService {
  constructor(private readonly prisma: PrismaService) {}

  private async requireOrganizationManager(
    userId: string,
    organizationId: string,
  ): Promise<void> {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found.');
    }

    const membership = await this.prisma.organizationMember.findFirst({
      where: {
        userId,
        organizationId,
        status: OrganizationMemberStatus.ACTIVE,
      },
      select: {
        role: true,
      },
    });

    if (!membership) {
      throw new ForbiddenException(
        'You must be an active organization member to create a hackathon.',
      );
    }

    const allowedRoles: OrganizationMemberRole[] = [
      OrganizationMemberRole.OWNER,
      OrganizationMemberRole.ADMIN,
      OrganizationMemberRole.MANAGER,
    ];

    if (!allowedRoles.includes(membership.role)) {
      throw new ForbiddenException(
        'Only organization owners, administrators, and managers can create hackathons.',
      );
    }
  }

  private validateHackathonDates(dto: CreateHackathonDto): void {
    const registrationOpensAt = new Date(dto.registrationOpensAt);
    const registrationClosesAt = new Date(dto.registrationClosesAt);
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    const submissionDeadline = new Date(dto.submissionDeadline);

    if (
      registrationOpensAt >= registrationClosesAt
    ) {
      throw new BadRequestException(
        'Registration opening time must be before registration closing time.',
      );
    }

    if (registrationClosesAt > startsAt) {
      throw new BadRequestException(
        'Registration must close before the hackathon starts.',
      );
    }

    if (startsAt >= endsAt) {
      throw new BadRequestException(
        'Hackathon start time must be before its end time.',
      );
    }

    if (
      submissionDeadline < startsAt ||
      submissionDeadline > endsAt
    ) {
      throw new BadRequestException(
        'Submission deadline must fall within the hackathon event period.',
      );
    }
  }

  private validateParticipationRules(
    dto: CreateHackathonDto,
  ): { minTeamSize: number; maxTeamSize: number } {
    if (
      dto.participationType ===
      HackathonParticipationType.INDIVIDUAL
    ) {
      if (
        (dto.minTeamSize !== undefined && dto.minTeamSize !== 1) ||
        (dto.maxTeamSize !== undefined && dto.maxTeamSize !== 1)
      ) {
        throw new BadRequestException(
          'Individual hackathons must have a team size of exactly one.',
        );
      }

      return {
        minTeamSize: 1,
        maxTeamSize: 1,
      };
    }

    const minTeamSize = dto.minTeamSize;
    const maxTeamSize = dto.maxTeamSize;

    if (minTeamSize === undefined || maxTeamSize === undefined) {
      throw new BadRequestException(
        'Team hackathons must specify both minimum and maximum team sizes.',
      );
    }

    if (minTeamSize < 2) {
      throw new BadRequestException(
        'Team hackathons must require at least two members per team.',
      );
    }

    if (maxTeamSize < minTeamSize) {
      throw new BadRequestException(
        'Maximum team size cannot be smaller than minimum team size.',
      );
    }

    return {
      minTeamSize,
      maxTeamSize,
    };
  }

  private validatePrizeRules(dto: CreateHackathonDto): void {
    if (
      (dto.prizePool !== undefined && dto.currency === undefined) ||
      (dto.prizePool === undefined && dto.currency !== undefined)
    ) {
      throw new BadRequestException(
        'Prize pool and currency must be provided together.',
      );
    }
  }

  private createSlug(title: string): string {
    const base = title
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 180);

    const suffix = randomBytes(4).toString('hex');

    return `${base || 'hackathon'}-${suffix}`;
  }

  async create(
    userId: string,
    organizationId: string,
    dto: CreateHackathonDto,
  ) {
    await this.requireOrganizationManager(userId, organizationId);

    this.validateHackathonDates(dto);

    const teamRules = this.validateParticipationRules(dto);

    this.validatePrizeRules(dto);

    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        return await this.prisma.hackathon.create({
          data: {
            organizationId,
            createdById: userId,

            title: dto.title.trim(),
            slug: this.createSlug(dto.title),
            description: dto.description.trim(),
            rules: dto.rules?.trim(),
            bannerUrl: dto.bannerUrl,

            status: HackathonStatus.DRAFT,
            participationType: dto.participationType,

            maxParticipants: dto.maxParticipants,
            minTeamSize: teamRules.minTeamSize,
            maxTeamSize: teamRules.maxTeamSize,

            registrationOpensAt: new Date(dto.registrationOpensAt),
            registrationClosesAt: new Date(dto.registrationClosesAt),
            startsAt: new Date(dto.startsAt),
            endsAt: new Date(dto.endsAt),
            submissionDeadline: new Date(dto.submissionDeadline),

            prizeDescription: dto.prizeDescription?.trim(),
            prizePool: dto.prizePool,
            currency: dto.currency,
          },
          select: {
            id: true,
            organizationId: true,
            createdById: true,
            title: true,
            slug: true,
            description: true,
            rules: true,
            bannerUrl: true,
            status: true,
            participationType: true,
            maxParticipants: true,
            minTeamSize: true,
            maxTeamSize: true,
            registrationOpensAt: true,
            registrationClosesAt: true,
            startsAt: true,
            endsAt: true,
            submissionDeadline: true,
            prizeDescription: true,
            prizePool: true,
            currency: true,
            createdAt: true,
            updatedAt: true,
          },
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          continue;
        }

        throw error;
      }
    }

    throw new ConflictException(
      'Could not generate a unique hackathon slug. Please try again.',
    );
  }
}
