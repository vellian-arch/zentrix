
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

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';

import { OrganizationPortfolioService } from './organization-portfolio.service.js';

import { CreateOrganizationPortfolioItemDto } from './dto/create-organization-portfolio-item.dto.js';
import { UpdateOrganizationPortfolioItemDto } from './dto/update-organization-portfolio-item.dto.js';
import { AttachOrganizationPortfolioMediaDto } from './dto/attach-organization-portfolio-media.dto.js';

@Controller('organization/:organizationId/portfolio')
@UseGuards(JwtAuthGuard)
export class OrganizationPortfolioController {
  constructor(
    private readonly portfolioService: OrganizationPortfolioService,
  ) {}

  @Get()
  findPortfolio(
    @Request() req: { user: { userId: string } },
    @Param('organizationId') organizationId: string,
  ) {
    return this.portfolioService.findOrganizationPortfolio(
      req.user.userId,
      organizationId,
    );
  }

  @Post()
  createPortfolioItem(
    @Request() req: { user: { userId: string } },
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateOrganizationPortfolioItemDto,
  ) {
    return this.portfolioService.createPortfolioItem(
      req.user.userId,
      organizationId,
      dto,
    );
  }

  @Get(':itemId')
  findPortfolioItem(
    @Request() req: { user: { userId: string } },
    @Param('organizationId') organizationId: string,
    @Param('itemId') itemId: string,
  ) {
    return this.portfolioService.findOrganizationPortfolioItem(
      req.user.userId,
      organizationId,
      itemId,
    );
  }

  @Put(':itemId')
  updatePortfolioItem(
    @Request() req: { user: { userId: string } },
    @Param('organizationId') organizationId: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateOrganizationPortfolioItemDto,
  ) {
    return this.portfolioService.updatePortfolioItem(
      req.user.userId,
      organizationId,
      itemId,
      dto,
    );
  }

  @Delete(':itemId')
  deletePortfolioItem(
    @Request() req: { user: { userId: string } },
    @Param('organizationId') organizationId: string,
    @Param('itemId') itemId: string,
  ) {
    return this.portfolioService.deletePortfolioItem(
      req.user.userId,
      organizationId,
      itemId,
    );
  }

  @Post(':itemId/media')
  attachPortfolioMedia(
    @Request() req: { user: { userId: string } },
    @Param('organizationId') organizationId: string,
    @Param('itemId') itemId: string,
    @Body() dto: AttachOrganizationPortfolioMediaDto,
  ) {
    return this.portfolioService.attachPortfolioMedia(
      req.user.userId,
      organizationId,
      itemId,
      dto,
    );
  }

  @Delete(':itemId/media/:mediaId')
  removePortfolioMedia(
    @Request() req: { user: { userId: string } },
    @Param('organizationId') organizationId: string,
    @Param('itemId') itemId: string,
    @Param('mediaId') mediaId: string,
  ) {
    return this.portfolioService.removePortfolioMedia(
      req.user.userId,
      organizationId,
      itemId,
      mediaId,
    );
  }
}
