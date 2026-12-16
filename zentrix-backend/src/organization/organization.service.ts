
import {
  Injectable,
  ConflictException,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import {
  randomUUID,
  randomBytes,
  createHash,
} from 'node:crypto';

import { PrismaService } from '../prisma/prisma.service.js';
import { EmailService } from '../email/email.service.js';

import { CreateOrganizationDto } from './dto/create-organization.dto.js';
import { UpdateOrganizationDto } from './dto/update-organization.dto.js';
import { InviteOrganizationMemberDto } from './dto/invite-organization-member.dto.js';
import { PublicOrganizationQueryDto } from './dto/public-organization-query.dto.js';
import { UpdateOrganizationSettingsDto } from './dto/update-organization-settings.dto.js';
import { UpdateOrganizationHiringPreferencesDto } from './dto/update-organization-hiring-preferences.dto.js';

import { OrganizationActivityService } from './organization-activity.service.js';

import {
  OrganizationActivityAction,
  OrganizationMemberRole,
  OrganizationMemberStatus,
  UserRole,
} from '../generated/prisma/client.js';

@Injectable()
export class OrganizationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly activityService: OrganizationActivityService,
  ) {}

  // --------------------------------------------------
  // ACTIVITY LOGGING HELPER
  // --------------------------------------------------

  private async logActivity(
    organizationId: string,
    actorId: string | null,
    action: OrganizationActivityAction,
    description: string,
    entityType?: string,
    entityId?: string,
    metadata?: Record<string, unknown>,
  ) {
    try {
      await this.activityService.log({
        organizationId,
        actorId,
        action,
        description,
        entityType,
        entityId,
        metadata,
      });
    } catch (error) {
      console.error(
        'Organization activity logging failed:',
        error,
      );
    }
  }

  // --------------------------------------------------
  // CREATE ORGANIZATION
  // --------------------------------------------------

  async create(userId: string, dto: CreateOrganizationDto) {
        const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    if (user.role !== UserRole.COMPANY) {
      throw new ForbiddenException(
        'Only company accounts can create organizations.',
      );
    }
const baseSlug =
      dto.name
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'organization';

    const slug = `${baseSlug}-${randomUUID().slice(0, 8)}`;

    try {
      const organization = await this.prisma.$transaction(async (tx) => {
        const createdOrganization = await tx.organization.create({
          data: {
            name: dto.name.trim(),
            slug,
            createdById: userId,

            ...(dto.legalName !== undefined && {
              legalName: dto.legalName,
            }),
            ...(dto.tagline !== undefined && {
              tagline: dto.tagline,
            }),
            ...(dto.description !== undefined && {
              description: dto.description,
            }),
            ...(dto.website !== undefined && {
              website: dto.website,
            }),
            ...(dto.logoUrl !== undefined && {
              logoUrl: dto.logoUrl,
            }),

            ...(dto.linkedInUrl !== undefined && {
              linkedInUrl: dto.linkedInUrl,
            }),
            ...(dto.githubUrl !== undefined && {
              githubUrl: dto.githubUrl,
            }),
            ...(dto.xUrl !== undefined && {
              xUrl: dto.xUrl,
            }),
            ...(dto.facebookUrl !== undefined && {
              facebookUrl: dto.facebookUrl,
            }),
            ...(dto.instagramUrl !== undefined && {
              instagramUrl: dto.instagramUrl,
            }),
            ...(dto.youtubeUrl !== undefined && {
              youtubeUrl: dto.youtubeUrl,
            }),

            ...(dto.countryCode !== undefined && {
              countryCode: dto.countryCode.toUpperCase(),
            }),
            ...(dto.city !== undefined && {
              city: dto.city,
            }),
            ...(dto.businessAddress !== undefined && {
              businessAddress: dto.businessAddress,
            }),
            ...(dto.industry !== undefined && {
              industry: dto.industry,
            }),
            ...(dto.companySize !== undefined && {
              companySize: dto.companySize,
            }),
            ...(dto.contactEmail !== undefined && {
              contactEmail: dto.contactEmail.trim().toLowerCase(),
            }),
            ...(dto.contactPhone !== undefined && {
              contactPhone: dto.contactPhone,
            }),
            ...(dto.isPublic !== undefined && {
              isPublic: dto.isPublic,
            }),
            ...(dto.isHiring !== undefined && {
              isHiring: dto.isHiring,
            }),
            ...(dto.type !== undefined && {
              type: dto.type,
            }),
          },
        });

        await tx.organizationMember.create({
          data: {
            organizationId: createdOrganization.id,
            userId,
            role: OrganizationMemberRole.OWNER,
            status: OrganizationMemberStatus.ACTIVE,
          },
        });

        return createdOrganization;
      });

      await this.logActivity(
        organization.id,
        userId,
        OrganizationActivityAction.ORGANIZATION_CREATED,
        `Created organization "${organization.name}".`,
        'ORGANIZATION',
        organization.id,
      );

      return organization;
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'An organization with conflicting details already exists.',
        );
      }

      throw error;
    }
  }

  // --------------------------------------------------
  // ORGANIZATION MEMBERSHIPS
  // --------------------------------------------------

  async findMyOrganizations(userId: string) {
    return this.prisma.organizationMember.findMany({
      where: {
        userId,
        status: OrganizationMemberStatus.ACTIVE,
      },
      include: {
        organization: true,
      },
      orderBy: {
        joinedAt: 'desc',
      },
    });
  }

  async findOne(userId: string, organizationId: string) {
    const membership = await this.prisma.organizationMember.findFirst({
      where: {
        userId,
        organizationId,
        status: OrganizationMemberStatus.ACTIVE,
      },
      include: {
        organization: true,
      },
    });

    if (!membership) {
      throw new NotFoundException(
        'Organization not found or you do not have access to it.',
      );
    }

    return {
      ...membership.organization,
      membershipRole: membership.role,
    };
  }

  // --------------------------------------------------
  // ORGANIZATION ACCESS HELPERS
  // --------------------------------------------------

  private async requireActiveMembership(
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

    return membership;
  }

  private async requireOrganizationTeamManager(
    userId: string,
    organizationId: string,
  ) {
    const membership = await this.requireActiveMembership(
      userId,
      organizationId,
    );

    if (
      membership.role !== OrganizationMemberRole.OWNER &&
      membership.role !== OrganizationMemberRole.ADMIN &&
      membership.role !== OrganizationMemberRole.MANAGER
    ) {
      throw new ForbiddenException(
        'You do not have permission to manage organization members.',
      );
    }

    return membership;
  }

  private assertCanManageTarget(
    actorRole: OrganizationMemberRole,
    targetRole: OrganizationMemberRole,
    action: string,
  ) {
    if (targetRole === OrganizationMemberRole.OWNER) {
      throw new ForbiddenException(
        `The organization owner cannot be ${action}.`,
      );
    }

    if (
      actorRole === OrganizationMemberRole.MANAGER &&
      targetRole !== OrganizationMemberRole.MEMBER
    ) {
      throw new ForbiddenException(
        'Managers can only manage ordinary members.',
      );
    }

    if (
      actorRole === OrganizationMemberRole.ADMIN &&
      targetRole === OrganizationMemberRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Administrators cannot manage other administrators.',
      );
    }
  }

  // --------------------------------------------------
  // COMPANY SETTINGS
  // --------------------------------------------------

  async getSettings(userId: string, organizationId: string) {
    await this.requireActiveMembership(userId, organizationId);

    const organization = await this.prisma.organization.findUnique({
      where: {
        id: organizationId,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        isPublic: true,
        isHiring: true,
        verificationStatus: true,
        updatedAt: true,
      },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found.');
    }

    return {
      message: 'Organization settings retrieved successfully.',
      settings: organization,
    };
  }

  async updateSettings(
    userId: string,
    organizationId: string,
    dto: UpdateOrganizationSettingsDto,
  ) {
    const membership = await this.requireActiveMembership(
      userId,
      organizationId,
    );

    if (
      membership.role !== OrganizationMemberRole.OWNER &&
      membership.role !== OrganizationMemberRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Only organization owners and administrators can update organization settings.',
      );
    }

    if (!Object.values(dto).some((value) => value !== undefined)) {
      throw new BadRequestException(
        'Provide at least one setting to update.',
      );
    }

    const settings = await this.prisma.organization.update({
      where: {
        id: organizationId,
      },
      data: {
        ...(dto.isPublic !== undefined && {
          isPublic: dto.isPublic,
        }),
        ...(dto.isHiring !== undefined && {
          isHiring: dto.isHiring,
        }),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        isPublic: true,
        isHiring: true,
        verificationStatus: true,
        updatedAt: true,
      },
    });

    await this.logActivity(
      organizationId,
      userId,
      OrganizationActivityAction.SETTINGS_UPDATED,
      'Updated organization settings.',
      'ORGANIZATION',
      organizationId,
      {
        isPublic: dto.isPublic,
        isHiring: dto.isHiring,
      },
    );

    return {
      message: 'Organization settings updated successfully.',
      settings,
    };
  }

  // --------------------------------------------------
  // ORGANIZATION HIRING PREFERENCES
  // --------------------------------------------------

  async getHiringPreferences(
    userId: string,
    organizationId: string,
  ) {
    await this.requireActiveMembership(userId, organizationId);

    const preferences =
      await this.prisma.organizationHiringPreference.findUnique({
        where: {
          organizationId,
        },
      });

    return {
      message: 'Organization hiring preferences retrieved successfully.',
      preferences,
    };
  }

  async updateHiringPreferences(
    userId: string,
    organizationId: string,
    dto: UpdateOrganizationHiringPreferencesDto,
  ) {
    const membership = await this.requireActiveMembership(
      userId,
      organizationId,
    );

    if (
      membership.role !== OrganizationMemberRole.OWNER &&
      membership.role !== OrganizationMemberRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Only organization owners and administrators can update hiring preferences.',
      );
    }

    if (!Object.values(dto).some((value) => value !== undefined)) {
      throw new BadRequestException(
        'Provide at least one hiring preference to update.',
      );
    }

    const existing =
      await this.prisma.organizationHiringPreference.findUnique({
        where: {
          organizationId,
        },
      });

    const minimumSalary =
      dto.minimumSalary !== undefined
        ? dto.minimumSalary
        : existing?.minimumSalary?.toNumber() ?? null;

    const maximumSalary =
      dto.maximumSalary !== undefined
        ? dto.maximumSalary
        : existing?.maximumSalary?.toNumber() ?? null;

    if (
      minimumSalary !== null &&
      maximumSalary !== null &&
      minimumSalary > maximumSalary
    ) {
      throw new BadRequestException(
        'Minimum salary cannot exceed maximum salary.',
      );
    }

    const normalizeArray = (values: string[]) =>
      [
        ...new Set(
          values
            .map((value) => value.trim())
            .filter((value) => value.length > 0),
        ),
      ];

    const data = {
      ...(dto.employmentTypes !== undefined && {
        employmentTypes: dto.employmentTypes,
      }),

      ...(dto.workArrangements !== undefined && {
        workArrangements: dto.workArrangements,
      }),

      ...(dto.experienceLevels !== undefined && {
        experienceLevels: normalizeArray(dto.experienceLevels),
      }),

      ...(dto.requiredSkills !== undefined && {
        requiredSkills: normalizeArray(dto.requiredSkills),
      }),

      ...(dto.preferredCountries !== undefined && {
        preferredCountries: normalizeArray(dto.preferredCountries),
      }),

      ...(dto.preferredCities !== undefined && {
        preferredCities: normalizeArray(dto.preferredCities),
      }),

      ...(dto.minimumSalary !== undefined && {
        minimumSalary: dto.minimumSalary,
      }),

      ...(dto.maximumSalary !== undefined && {
        maximumSalary: dto.maximumSalary,
      }),

      ...(dto.salaryCurrency !== undefined && {
        salaryCurrency: dto.salaryCurrency,
      }),

      ...(dto.salaryPeriod !== undefined && {
        salaryPeriod: dto.salaryPeriod,
      }),

      ...(dto.requirePortfolio !== undefined && {
        requirePortfolio: dto.requirePortfolio,
      }),

      ...(dto.requireVerifiedFreelancer !== undefined && {
        requireVerifiedFreelancer: dto.requireVerifiedFreelancer,
      }),

      ...(dto.hiringNotes !== undefined && {
        hiringNotes: dto.hiringNotes.trim(),
      }),
    };

    const preferences =
      await this.prisma.organizationHiringPreference.upsert({
        where: {
          organizationId,
        },
        create: {
          organizationId,
          ...data,
        },
        update: data,
      });

    await this.logActivity(
      organizationId,
      userId,
      OrganizationActivityAction.SETTINGS_UPDATED,
      'Updated organization hiring preferences.',
      'HIRING_PREFERENCES',
      preferences.id,
      {
        updatedFields: Object.keys(dto),
      },
    );

    return {
      message: 'Organization hiring preferences updated successfully.',
      preferences,
    };
  }

  // --------------------------------------------------
  // UPDATE ORGANIZATION
  // --------------------------------------------------

  async update(
    userId: string,
    organizationId: string,
    dto: UpdateOrganizationDto,
  ) {
    const membership = await this.requireActiveMembership(
      userId,
      organizationId,
    );

    if (
      membership.role !== OrganizationMemberRole.OWNER &&
      membership.role !== OrganizationMemberRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Only organization owners and administrators can update organization details.',
      );
    }

    if (!Object.values(dto).some((value) => value !== undefined)) {
      throw new BadRequestException(
        'Provide at least one organization field to update.',
      );
    }

    const organization = await this.prisma.organization.update({
      where: {
        id: organizationId,
      },
      data: {
        ...(dto.name !== undefined && {
          name: dto.name.trim(),
        }),
        ...(dto.legalName !== undefined && {
          legalName: dto.legalName,
        }),
        ...(dto.tagline !== undefined && {
          tagline: dto.tagline,
        }),
        ...(dto.description !== undefined && {
          description: dto.description,
        }),
        ...(dto.website !== undefined && {
          website: dto.website,
        }),
        ...(dto.logoUrl !== undefined && {
          logoUrl: dto.logoUrl,
        }),

        ...(dto.linkedInUrl !== undefined && {
          linkedInUrl: dto.linkedInUrl,
        }),
        ...(dto.githubUrl !== undefined && {
          githubUrl: dto.githubUrl,
        }),
        ...(dto.xUrl !== undefined && {
          xUrl: dto.xUrl,
        }),
        ...(dto.facebookUrl !== undefined && {
          facebookUrl: dto.facebookUrl,
        }),
        ...(dto.instagramUrl !== undefined && {
          instagramUrl: dto.instagramUrl,
        }),
        ...(dto.youtubeUrl !== undefined && {
          youtubeUrl: dto.youtubeUrl,
        }),

        ...(dto.countryCode !== undefined && {
          countryCode: dto.countryCode.toUpperCase(),
        }),
        ...(dto.city !== undefined && {
          city: dto.city,
        }),
        ...(dto.businessAddress !== undefined && {
          businessAddress: dto.businessAddress,
        }),
        ...(dto.industry !== undefined && {
          industry: dto.industry,
        }),
        ...(dto.companySize !== undefined && {
          companySize: dto.companySize,
        }),
        ...(dto.contactEmail !== undefined && {
          contactEmail: dto.contactEmail.trim().toLowerCase(),
        }),
        ...(dto.contactPhone !== undefined && {
          contactPhone: dto.contactPhone,
        }),
        ...(dto.isPublic !== undefined && {
          isPublic: dto.isPublic,
        }),
        ...(dto.isHiring !== undefined && {
          isHiring: dto.isHiring,
        }),
        ...(dto.type !== undefined && {
          type: dto.type,
        }),
      },
    });

    await this.logActivity(
      organizationId,
      userId,
      OrganizationActivityAction.ORGANIZATION_UPDATED,
      `Updated organization "${organization.name}".`,
      'ORGANIZATION',
      organizationId,
    );

    return organization;
  }

  // --------------------------------------------------
  // ORGANIZATION INVITATIONS
  // --------------------------------------------------

  async inviteMember(
    userId: string,
    organizationId: string,
    dto: InviteOrganizationMemberDto,
  ) {
    const inviterMembership =
      await this.requireOrganizationTeamManager(userId, organizationId);

    const invitedEmail = dto.invitedEmail.trim().toLowerCase();
    const role = dto.role ?? OrganizationMemberRole.MEMBER;

    if (role === OrganizationMemberRole.OWNER) {
      throw new BadRequestException(
        'The OWNER role cannot be assigned through an invitation.',
      );
    }

    if (
      inviterMembership.role === OrganizationMemberRole.MANAGER &&
      role !== OrganizationMemberRole.MEMBER
    ) {
      throw new ForbiddenException(
        'Managers can only invite ordinary members.',
      );
    }

    if (
      inviterMembership.role === OrganizationMemberRole.ADMIN &&
      role === OrganizationMemberRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Only the organization owner can invite administrators.',
      );
    }

    const organization = await this.prisma.organization.findUnique({
      where: {
        id: organizationId,
      },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found.');
    }

    const existingUser = await this.prisma.user.findUnique({
      where: {
        email: invitedEmail,
      },
      select: {
        id: true,
      },
    });

    if (existingUser) {
      const existingMembership =
        await this.prisma.organizationMember.findUnique({
          where: {
            organizationId_userId: {
              organizationId,
              userId: existingUser.id,
            },
          },
        });

      if (existingMembership) {
        throw new ConflictException(
          'This user already has a membership record in the organization.',
        );
      }
    }

    const now = new Date();

    const existingInvitation =
      await this.prisma.organizationInvitation.findFirst({
        where: {
          organizationId,
          invitedEmail,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: {
            gt: now,
          },
        },
      });

    if (existingInvitation) {
      throw new ConflictException(
        'A pending invitation already exists for this email address.',
      );
    }

    const rawToken = randomBytes(32).toString('hex');

    const tokenHash = createHash('sha256')
      .update(rawToken)
      .digest('hex');

    const expiresAt = new Date(
      now.getTime() + 7 * 24 * 60 * 60 * 1000,
    );

    const invitation = await this.prisma.organizationInvitation.create({
      data: {
        organizationId,
        invitedById: userId,
        invitedEmail,
        role,
        tokenHash,
        expiresAt,
      },
    });

    const inviter = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        firstName: true,
        lastName: true,
      },
    });

    const inviterName = inviter
      ? `${inviter.firstName} ${inviter.lastName}`
      : 'A ZENTRIX organization administrator';

    const frontendUrl = (
      process.env.FRONTEND_URL || 'http://localhost:3001'
    ).replace(/\/+$/, '');

    const invitationLink =
      `${frontendUrl}/organization-invitations/accept?token=${rawToken}`;

    try {
      await this.emailService.sendOrganizationInvitationEmail(
        invitedEmail,
        organization.name,
        inviterName,
        role,
        invitationLink,
      );
    } catch (error) {
      await this.prisma.organizationInvitation.update({
        where: {
          id: invitation.id,
        },
        data: {
          revokedAt: new Date(),
        },
      });

      throw error;
    }

    await this.logActivity(
      organizationId,
      userId,
      OrganizationActivityAction.MEMBER_INVITED,
      `Invited ${invitedEmail} as ${role}.`,
      'INVITATION',
      invitation.id,
      {
        invitedEmail,
        role,
      },
    );

    return {
      message: 'Organization invitation sent successfully.',
      invitation: {
        id: invitation.id,
        organizationId: invitation.organizationId,
        organizationName: organization.name,
        invitedEmail: invitation.invitedEmail,
        role: invitation.role,
        expiresAt: invitation.expiresAt,
        createdAt: invitation.createdAt,
      },
    };
  }

  async acceptInvitation(userId: string, rawToken: string) {
    if (!rawToken || !/^[a-f0-9]{64}$/i.test(rawToken)) {
      throw new BadRequestException(
        'Invalid organization invitation token.',
      );
    }

    const tokenHash = createHash('sha256')
      .update(rawToken)
      .digest('hex');

    const result = await this.prisma.$transaction(async (tx) => {
      const now = new Date();

      const invitation = await tx.organizationInvitation.findUnique({
        where: {
          tokenHash,
        },
        include: {
          organization: true,
        },
      });

      if (!invitation) {
        throw new NotFoundException(
          'Organization invitation not found.',
        );
      }

      if (
        invitation.revokedAt ||
        invitation.acceptedAt ||
        invitation.expiresAt <= now
      ) {
        throw new BadRequestException(
          'This organization invitation is no longer valid.',
        );
      }

      const user = await tx.user.findUnique({
        where: {
          id: userId,
        },
        select: {
          id: true,
          email: true,
        },
      });

      if (!user) {
        throw new NotFoundException('User account not found.');
      }

      if (
        user.email.trim().toLowerCase() !==
        invitation.invitedEmail.toLowerCase()
      ) {
        throw new ForbiddenException(
          'This invitation was sent to a different email address.',
        );
      }

      const existingMembership =
        await tx.organizationMember.findUnique({
          where: {
            organizationId_userId: {
              organizationId: invitation.organizationId,
              userId,
            },
          },
        });

      if (existingMembership) {
        throw new ConflictException(
          'You already have a membership record in this organization.',
        );
      }

      const claimedInvitation =
        await tx.organizationInvitation.updateMany({
          where: {
            id: invitation.id,
            acceptedAt: null,
            revokedAt: null,
            expiresAt: {
              gt: now,
            },
          },
          data: {
            acceptedAt: now,
          },
        });

      if (claimedInvitation.count !== 1) {
        throw new ConflictException(
          'This invitation has already been used or is no longer valid.',
        );
      }

      await tx.organizationMember.create({
        data: {
          organizationId: invitation.organizationId,
          userId,
          role: invitation.role,
          status: OrganizationMemberStatus.ACTIVE,
        },
      });

      return {
        message: 'Organization invitation accepted successfully.',
        organization: {
          id: invitation.organization.id,
          name: invitation.organization.name,
          slug: invitation.organization.slug,
        },
        membership: {
          role: invitation.role,
          status: OrganizationMemberStatus.ACTIVE,
        },
      };
    });

    await this.logActivity(
      result.organization.id,
      userId,
      OrganizationActivityAction.MEMBER_JOINED,
      'Accepted an organization invitation and joined the team.',
      'MEMBER',
      userId,
      {
        role: result.membership.role,
      },
    );

    return result;
  }

  async findPendingInvitations(
    userId: string,
    organizationId: string,
  ) {
    await this.requireOrganizationTeamManager(userId, organizationId);

    return this.prisma.organizationInvitation.findMany({
      where: {
        organizationId,
        acceptedAt: null,
        revokedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
      select: {
        id: true,
        invitedEmail: true,
        role: true,
        expiresAt: true,
        createdAt: true,
        invitedBy: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async revokeInvitation(
    userId: string,
    organizationId: string,
    invitationId: string,
  ) {
    const actor = await this.requireOrganizationTeamManager(
      userId,
      organizationId,
    );

    const invitation =
      await this.prisma.organizationInvitation.findFirst({
        where: {
          id: invitationId,
          organizationId,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: {
            gt: new Date(),
          },
        },
      });

    if (!invitation) {
      throw new NotFoundException(
        'Pending invitation not found or it is no longer valid.',
      );
    }

    if (invitation.role === OrganizationMemberRole.OWNER) {
      throw new ForbiddenException(
        'An owner invitation cannot be revoked through this operation.',
      );
    }

    if (
      actor.role === OrganizationMemberRole.MANAGER &&
      invitation.role !== OrganizationMemberRole.MEMBER
    ) {
      throw new ForbiddenException(
        'Managers can only revoke invitations for ordinary members.',
      );
    }

    if (
      actor.role === OrganizationMemberRole.ADMIN &&
      invitation.role === OrganizationMemberRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Administrators cannot revoke administrator invitations.',
      );
    }

    await this.prisma.organizationInvitation.update({
      where: {
        id: invitation.id,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    await this.logActivity(
      organizationId,
      userId,
      OrganizationActivityAction.INVITATION_REVOKED,
      `Revoked the invitation for ${invitation.invitedEmail}.`,
      'INVITATION',
      invitation.id,
      {
        invitedEmail: invitation.invitedEmail,
        role: invitation.role,
      },
    );

    return {
      message: 'Organization invitation revoked successfully.',
    };
  }

  // --------------------------------------------------
  // TEAM MANAGEMENT
  // --------------------------------------------------

  async findMembers(userId: string, organizationId: string) {
    await this.requireActiveMembership(userId, organizationId);

    return this.prisma.organizationMember.findMany({
      where: {
        organizationId,
      },
      select: {
        id: true,
        userId: true,
        role: true,
        status: true,
        joinedAt: true,
        updatedAt: true,
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
      orderBy: [
        {
          role: 'asc',
        },
        {
          joinedAt: 'asc',
        },
      ],
    });
  }

  async updateMemberRole(
    userId: string,
    organizationId: string,
    memberId: string,
    role: OrganizationMemberRole,
  ) {
    const actor = await this.requireOrganizationTeamManager(
      userId,
      organizationId,
    );

    if (actor.role === OrganizationMemberRole.MANAGER) {
      throw new ForbiddenException(
        'Managers cannot change organization member roles.',
      );
    }

    if (role === OrganizationMemberRole.OWNER) {
      throw new BadRequestException(
        'Ownership cannot be transferred through this operation.',
      );
    }

    if (
      actor.role === OrganizationMemberRole.ADMIN &&
      role === OrganizationMemberRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Only the organization owner can assign the administrator role.',
      );
    }

    const target = await this.prisma.organizationMember.findFirst({
      where: {
        id: memberId,
        organizationId,
      },
    });

    if (!target) {
      throw new NotFoundException('Organization member not found.');
    }

    if (target.role === OrganizationMemberRole.OWNER) {
      throw new ForbiddenException(
        'The organization owner role cannot be changed here.',
      );
    }

    if (
      actor.role === OrganizationMemberRole.ADMIN &&
      target.role === OrganizationMemberRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Administrators cannot change another administrator role.',
      );
    }

    if (target.status !== OrganizationMemberStatus.ACTIVE) {
      throw new BadRequestException(
        'Only active members can have their roles changed.',
      );
    }

    const updatedMember = await this.prisma.organizationMember.update({
      where: {
        id: memberId,
      },
      data: {
        role,
      },
      select: {
        id: true,
        userId: true,
        role: true,
        status: true,
        joinedAt: true,
        updatedAt: true,
      },
    });

    await this.logActivity(
      organizationId,
      userId,
      OrganizationActivityAction.MEMBER_ROLE_UPDATED,
      `Changed a team member's role from ${target.role} to ${role}.`,
      'MEMBER',
      memberId,
      {
        previousRole: target.role,
        newRole: role,
      },
    );

    return updatedMember;
  }

  async suspendMember(
    userId: string,
    organizationId: string,
    memberId: string,
  ) {
    const actor = await this.requireOrganizationTeamManager(
      userId,
      organizationId,
    );

    const target = await this.prisma.organizationMember.findFirst({
      where: {
        id: memberId,
        organizationId,
      },
    });

    if (!target) {
      throw new NotFoundException('Organization member not found.');
    }

    this.assertCanManageTarget(
      actor.role,
      target.role,
      'suspended',
    );

    if (target.status !== OrganizationMemberStatus.ACTIVE) {
      throw new BadRequestException(
        'Only active members can be suspended.',
      );
    }

    const updatedMember = await this.prisma.organizationMember.update({
      where: {
        id: memberId,
      },
      data: {
        status: OrganizationMemberStatus.SUSPENDED,
      },
      select: {
        id: true,
        userId: true,
        role: true,
        status: true,
        updatedAt: true,
      },
    });

    await this.logActivity(
      organizationId,
      userId,
      OrganizationActivityAction.MEMBER_SUSPENDED,
      'Suspended an organization member.',
      'MEMBER',
      memberId,
      {
        role: target.role,
      },
    );

    return updatedMember;
  }

  async reactivateMember(
    userId: string,
    organizationId: string,
    memberId: string,
  ) {
    const actor = await this.requireOrganizationTeamManager(
      userId,
      organizationId,
    );

    const target = await this.prisma.organizationMember.findFirst({
      where: {
        id: memberId,
        organizationId,
      },
    });

    if (!target) {
      throw new NotFoundException('Organization member not found.');
    }

    this.assertCanManageTarget(
      actor.role,
      target.role,
      'reactivated',
    );

    if (target.status !== OrganizationMemberStatus.SUSPENDED) {
      throw new BadRequestException(
        'Only suspended members can be reactivated.',
      );
    }

    const updatedMember = await this.prisma.organizationMember.update({
      where: {
        id: memberId,
      },
      data: {
        status: OrganizationMemberStatus.ACTIVE,
      },
      select: {
        id: true,
        userId: true,
        role: true,
        status: true,
        updatedAt: true,
      },
    });

    await this.logActivity(
      organizationId,
      userId,
      OrganizationActivityAction.MEMBER_REACTIVATED,
      'Reactivated an organization member.',
      'MEMBER',
      memberId,
      {
        role: target.role,
      },
    );

    return updatedMember;
  }

  async removeMember(
    userId: string,
    organizationId: string,
    memberId: string,
  ) {
    const actor = await this.requireOrganizationTeamManager(
      userId,
      organizationId,
    );

    const target = await this.prisma.organizationMember.findFirst({
      where: {
        id: memberId,
        organizationId,
      },
    });

    if (!target) {
      throw new NotFoundException('Organization member not found.');
    }

    this.assertCanManageTarget(
      actor.role,
      target.role,
      'removed',
    );

    await this.prisma.organizationMember.delete({
      where: {
        id: memberId,
      },
    });

    await this.logActivity(
      organizationId,
      userId,
      OrganizationActivityAction.MEMBER_REMOVED,
      'Removed an organization member.',
      'MEMBER',
      memberId,
      {
        role: target.role,
      },
    );

    return {
      message: 'Organization member removed successfully.',
      memberId,
    };
  }

  // --------------------------------------------------
  // PUBLIC COMPANY DIRECTORY
  // --------------------------------------------------

  async findPublicOrganizations(dto: PublicOrganizationQueryDto) {
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 20;
    const skip = (page - 1) * limit;
    const search = dto.search?.trim();

    const where = {
      isPublic: true,

      ...(dto.industry?.trim() && {
        industry: {
          contains: dto.industry.trim(),
          mode: 'insensitive' as const,
        },
      }),

      ...(dto.countryCode?.trim() && {
        countryCode: dto.countryCode.trim().toUpperCase(),
      }),

      ...(dto.city?.trim() && {
        city: {
          contains: dto.city.trim(),
          mode: 'insensitive' as const,
        },
      }),

      ...(dto.isHiring !== undefined && {
        isHiring: dto.isHiring,
      }),

      ...(search && {
        OR: [
          {
            name: {
              contains: search,
              mode: 'insensitive' as const,
            },
          },
          {
            tagline: {
              contains: search,
              mode: 'insensitive' as const,
            },
          },
          {
            description: {
              contains: search,
              mode: 'insensitive' as const,
            },
          },
          {
            industry: {
              contains: search,
              mode: 'insensitive' as const,
            },
          },
          {
            city: {
              contains: search,
              mode: 'insensitive' as const,
            },
          },
        ],
      }),
    };

    const [organizations, total] = await Promise.all([
      this.prisma.organization.findMany({
        where,
        select: {
          id: true,
          name: true,
          slug: true,
          tagline: true,
          description: true,
          website: true,
          logoUrl: true,

          linkedInUrl: true,
          githubUrl: true,
          xUrl: true,
          facebookUrl: true,
          instagramUrl: true,
          youtubeUrl: true,

          countryCode: true,
          city: true,
          industry: true,
          companySize: true,
          type: true,
          verificationStatus: true,
          isHiring: true,
          createdAt: true,
        },
        orderBy: [
          {
            verificationStatus: 'asc',
          },
          {
            name: 'asc',
          },
        ],
        skip,
        take: limit,
      }),

      this.prisma.organization.count({
        where,
      }),
    ]);

    return {
      message: 'Public organizations retrieved successfully.',
      data: organizations,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: skip + organizations.length < total,
        hasPreviousPage: page > 1,
      },
    };
  }

  async findPublicOrganizationBySlug(slug: string) {
    const organization = await this.prisma.organization.findFirst({
      where: {
        slug,
        isPublic: true,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        tagline: true,
        description: true,
        website: true,
        logoUrl: true,

        linkedInUrl: true,
        githubUrl: true,
        xUrl: true,
        facebookUrl: true,
        instagramUrl: true,
        youtubeUrl: true,

        countryCode: true,
        city: true,
        industry: true,
        companySize: true,
        type: true,
        verificationStatus: true,
        isHiring: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!organization) {
      throw new NotFoundException(
        'Public organization not found.',
      );
    }

    return {
      message: 'Public organization retrieved successfully.',
      organization,
    };
  }

  // --------------------------------------------------
  // COMPANY DASHBOARD
  // --------------------------------------------------

  async getDashboard(userId: string, organizationId: string) {
    const membership = await this.prisma.organizationMember.findFirst({
      where: {
        organizationId,
        userId,
        status: OrganizationMemberStatus.ACTIVE,
      },
      select: {
        role: true,
      },
    });

    if (!membership) {
      throw new ForbiddenException(
        'You must be an active organization member to access this dashboard.',
      );
    }

    const organization = await this.prisma.organization.findUnique({
      where: {
        id: organizationId,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        legalName: true,
        tagline: true,
        description: true,
        website: true,
        logoUrl: true,

        linkedInUrl: true,
        githubUrl: true,
        xUrl: true,
        facebookUrl: true,
        instagramUrl: true,
        youtubeUrl: true,

        countryCode: true,
        city: true,
        industry: true,
        companySize: true,
        contactEmail: true,
        contactPhone: true,
        type: true,
        verificationStatus: true,
        isPublic: true,
        isHiring: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found.');
    }

    const now = new Date();

    const [
      activeMembers,
      suspendedMembers,
      pendingInvitations,
      publishedReviewStats,
      pendingReviews,
      totalReviews,
      latestVerification,
    ] = await Promise.all([
      this.prisma.organizationMember.count({
        where: {
          organizationId,
          status: OrganizationMemberStatus.ACTIVE,
        },
      }),

      this.prisma.organizationMember.count({
        where: {
          organizationId,
          status: OrganizationMemberStatus.SUSPENDED,
        },
      }),

      this.prisma.organizationInvitation.count({
        where: {
          organizationId,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: {
            gt: now,
          },
        },
      }),

      this.prisma.organizationReview.aggregate({
        where: {
          organizationId,
          status: 'PUBLISHED',
        },
        _avg: {
          rating: true,
        },
        _count: {
          _all: true,
        },
      }),

      this.prisma.organizationReview.count({
        where: {
          organizationId,
          status: 'PENDING',
        },
      }),

      this.prisma.organizationReview.count({
        where: {
          organizationId,
        },
      }),

      this.prisma.organizationVerification.findFirst({
        where: {
          organizationId,
        },
        orderBy: {
          submittedAt: 'desc',
        },
        select: {
          id: true,
          status: true,
          submittedAt: true,
          reviewedAt: true,
          reviewNotes: true,
        },
      }),
    ]);

    const profileFields = [
      organization.name,
      organization.legalName,
      organization.tagline,
      organization.description,
      organization.website,
      organization.logoUrl,

      organization.linkedInUrl,
      organization.githubUrl,
      organization.xUrl,
      organization.facebookUrl,
      organization.instagramUrl,
      organization.youtubeUrl,

      organization.countryCode,
      organization.city,
      organization.industry,
      organization.companySize,
      organization.contactEmail,
      organization.contactPhone,
    ];

    const completedFields = profileFields.filter(
      (value) =>
        value !== null &&
        value !== undefined &&
        value !== '',
    ).length;

    const profileCompletion = Math.round(
      (completedFields / profileFields.length) * 100,
    );

    return {
      message: 'Organization dashboard retrieved successfully.',
      dashboard: {
        organization,

        membership: {
          role: membership.role,
        },

        team: {
          activeMembers,
          suspendedMembers,
          pendingInvitations,
          totalMembers: activeMembers + suspendedMembers,
        },

        verification: {
          organizationStatus: organization.verificationStatus,
          latestSubmission: latestVerification,
        },

        reviews: {
          total: totalReviews,
          published: publishedReviewStats._count._all,
          pending: pendingReviews,
          averageRating:
            publishedReviewStats._avg.rating === null
              ? null
              : Number(
                  publishedReviewStats._avg.rating.toFixed(2),
                ),
        },

        hiring: {
          isHiring: organization.isHiring,
          isPublic: organization.isPublic,
        },

        profile: {
          completionPercentage: profileCompletion,
          completedFields,
          totalFields: profileFields.length,
        },
      },
    };
  }
}