
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Request,
  UseGuards,
} from '@nestjs/common';

import { OrganizationService } from './organization.service.js';

import { CreateOrganizationDto } from './dto/create-organization.dto.js';
import { UpdateOrganizationDto } from './dto/update-organization.dto.js';
import { InviteOrganizationMemberDto } from './dto/invite-organization-member.dto.js';
import { UpdateOrganizationMemberDto } from './dto/update-organization-member.dto.js';
import { AcceptOrganizationInvitationDto } from './dto/accept-organization-invitation.dto/accept-organization-invitation.dto.js';
import { UpdateOrganizationHiringPreferencesDto } from './dto/update-organization-hiring-preferences.dto.js';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';

@Controller('organization')
@UseGuards(JwtAuthGuard)
export class OrganizationController {
  constructor(
    private readonly organizationService: OrganizationService,
  ) {}

  // --------------------------------------------------
  // CREATE ORGANIZATION
  // --------------------------------------------------

  @Post()
  async create(
    @Request() req: { user: { userId: string } },
    @Body() dto: CreateOrganizationDto,
  ) {
    const organization = await this.organizationService.create(
      req.user.userId,
      dto,
    );

    return {
      message: 'Organization created successfully.',
      organization,
    };
  }

  // --------------------------------------------------
  // MY ORGANIZATIONS
  // --------------------------------------------------

  @Get('mine')
  async findMyOrganizations(
    @Request() req: { user: { userId: string } },
  ) {
    const organizations =
      await this.organizationService.findMyOrganizations(
        req.user.userId,
      );

    return {
      message: 'Your organizations retrieved successfully.',
      organizations,
    };
  }

  // --------------------------------------------------
  // ORGANIZATION DASHBOARD
  // --------------------------------------------------

  @Get(':id/dashboard')
  async getDashboard(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
  ) {
    return this.organizationService.getDashboard(
      req.user.userId,
      id,
    );
  }

  // --------------------------------------------------
  // ORGANIZATION SETTINGS
  // --------------------------------------------------

  @Get(':id/settings')
  async getSettings(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
  ) {
    return this.organizationService.getSettings(
      req.user.userId,
      id,
    );
  }

  @Put(':id/settings')
  async updateSettings(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
    @Body() dto: UpdateOrganizationDto,
  ) {
    return this.organizationService.updateSettings(
      req.user.userId,
      id,
      dto,
    );
  }

  // --------------------------------------------------
  // ORGANIZATION HIRING PREFERENCES
  // --------------------------------------------------

  @Get(':id/hiring-preferences')
  async getHiringPreferences(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
  ) {
    return this.organizationService.getHiringPreferences(
      req.user.userId,
      id,
    );
  }

  @Put(':id/hiring-preferences')
  async updateHiringPreferences(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
    @Body() dto: UpdateOrganizationHiringPreferencesDto,
  ) {
    return this.organizationService.updateHiringPreferences(
      req.user.userId,
      id,
      dto,
    );
  }

  // --------------------------------------------------
  // ORGANIZATION MEMBERS
  // --------------------------------------------------

  @Get(':id/members')
  async findMembers(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
  ) {
    const members = await this.organizationService.findMembers(
      req.user.userId,
      id,
    );

    return {
      message: 'Organization members retrieved successfully.',
      members,
    };
  }

  @Put(':id/members/:memberId/role')
  async updateMemberRole(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateOrganizationMemberDto,
  ) {
    return this.organizationService.updateMemberRole(
      req.user.userId,
      id,
      memberId,
      dto.role,
    );
  }

  @Post(':id/members/:memberId/suspend')
  async suspendMember(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
    @Param('memberId') memberId: string,
  ) {
    return this.organizationService.suspendMember(
      req.user.userId,
      id,
      memberId,
    );
  }

  @Post(':id/members/:memberId/reactivate')
  async reactivateMember(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
    @Param('memberId') memberId: string,
  ) {
    return this.organizationService.reactivateMember(
      req.user.userId,
      id,
      memberId,
    );
  }

  @Delete(':id/members/:memberId')
  async removeMember(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
    @Param('memberId') memberId: string,
  ) {
    return this.organizationService.removeMember(
      req.user.userId,
      id,
      memberId,
    );
  }

  // --------------------------------------------------
  // ORGANIZATION DETAILS
  // --------------------------------------------------

  @Get(':id')
  async findOne(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
  ) {
    const organization = await this.organizationService.findOne(
      req.user.userId,
      id,
    );

    return {
      message: 'Organization retrieved successfully.',
      organization,
    };
  }

  @Put(':id')
  async update(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
    @Body() dto: UpdateOrganizationDto,
  ) {
    const organization = await this.organizationService.update(
      req.user.userId,
      id,
      dto,
    );

    return {
      message: 'Organization updated successfully.',
      organization,
    };
  }

  // --------------------------------------------------
  // ORGANIZATION INVITATIONS
  // --------------------------------------------------

  @Post(':id/invitations')
  async inviteMember(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
    @Body() dto: InviteOrganizationMemberDto,
  ) {
    return this.organizationService.inviteMember(
      req.user.userId,
      id,
      dto,
    );
  }

  @Get(':id/invitations')
  async findPendingInvitations(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
  ) {
    const invitations =
      await this.organizationService.findPendingInvitations(
        req.user.userId,
        id,
      );

    return {
      message: 'Pending organization invitations retrieved successfully.',
      invitations,
    };
  }

  @Delete(':id/invitations/:invitationId')
  async revokeInvitation(
    @Request() req: { user: { userId: string } },
    @Param('id') id: string,
    @Param('invitationId') invitationId: string,
  ) {
    return this.organizationService.revokeInvitation(
      req.user.userId,
      id,
      invitationId,
    );
  }

  @Post('invitations/accept')
  async acceptInvitation(
    @Request() req: { user: { userId: string } },
    @Body() dto: AcceptOrganizationInvitationDto,
  ) {
    return this.organizationService.acceptInvitation(
      req.user.userId,
      dto.token,
    );
  }
}
