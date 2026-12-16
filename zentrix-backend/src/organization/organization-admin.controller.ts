
import {
  Controller,
  Get,
  Patch,
  Param,
  Query,
  Body,
  Req,
  UseGuards,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';

import {
  UserRole,
  AccountStatus,
} from '../generated/prisma/client.js';

import { OrganizationAdminService } from './organization-admin.service.js';

interface AuthenticatedRequest {
  user: {
    userId: string;
  };
}

@Controller('admin/organizations')
@UseGuards(JwtAuthGuard)
export class OrganizationAdminController {
  constructor(
    private readonly adminService: OrganizationAdminService,
    private readonly prisma: PrismaService,
  ) {}

  private async ensureAdmin(userId: string) {
    const admin = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        status: true,
        emailVerified: true,
      },
    });

    if (
      !admin ||
      admin.role !== UserRole.ADMIN ||
      admin.status !== AccountStatus.ACTIVE ||
      !admin.emailVerified
    ) {
      throw new ForbiddenException(
        'Only active, verified administrators can access this resource.',
      );
    }
  }

  @Get()
  async listOrganizations(
    @Req() req: AuthenticatedRequest,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    await this.ensureAdmin(req.user.userId);

    return this.adminService.listOrganizations(
      page === undefined ? 1 : Number(page),
      limit === undefined ? 20 : Number(limit),
      search,
    );
  }

  @Get(':organizationId')
  async getOrganizationDetails(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId') organizationId: string,
  ) {
    await this.ensureAdmin(req.user.userId);

    return this.adminService.getOrganizationDetails(organizationId);
  }

  @Patch(':organizationId/visibility')
  async updatePublicVisibility(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId') organizationId: string,
    @Body() body: { isPublic: boolean },
  ) {
    await this.ensureAdmin(req.user.userId);

    if (typeof body?.isPublic !== 'boolean') {
      throw new BadRequestException(
        'isPublic must be a boolean value.',
      );
    }

    return this.adminService.updatePublicVisibility(
      organizationId,
      body.isPublic,
    );
  }

  @Patch(':organizationId/hiring-status')
  async updateHiringStatus(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId') organizationId: string,
    @Body() body: { isHiring: boolean },
  ) {
    await this.ensureAdmin(req.user.userId);

    if (typeof body?.isHiring !== 'boolean') {
      throw new BadRequestException(
        'isHiring must be a boolean value.',
      );
    }

    return this.adminService.updateHiringStatus(
      organizationId,
      body.isHiring,
    );
  }
}