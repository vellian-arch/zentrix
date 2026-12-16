
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Request,
  UseGuards,
} from '@nestjs/common';

import { PortfolioService } from './portfolio.service.js';

import { CreatePortfolioItemDto } from './dto/create-portfolio-item.dto.js';
import { UpdatePortfolioItemDto } from './dto/update-portfolio-item.dto.js';

import { JwtAuthGuard } from '../../identity/guards/jwt-auth.guard.js';

@Controller('freelancer/portfolio')
@UseGuards(JwtAuthGuard)
export class PortfolioController {
  constructor(
    private readonly portfolioService: PortfolioService,
  ) {}

  @Post()
  createPortfolioItem(
    @Request() req: any,
    @Body() dto: CreatePortfolioItemDto,
  ) {
    return this.portfolioService.createPortfolioItem(
      req.user.id,
      dto,
    );
  }

  @Get()
  getMyPortfolio(@Request() req: any) {
    return this.portfolioService.getMyPortfolio(
      req.user.id,
    );
  }

  @Get(':itemId')
  getPortfolioItem(
    @Request() req: any,
    @Param('itemId') itemId: string,
  ) {
    return this.portfolioService.getPortfolioItem(
      req.user.id,
      itemId,
    );
  }

  @Put(':itemId')
  updatePortfolioItem(
    @Request() req: any,
    @Param('itemId') itemId: string,
    @Body() dto: UpdatePortfolioItemDto,
  ) {
    return this.portfolioService.updatePortfolioItem(
      req.user.id,
      itemId,
      dto,
    );
  }

  @Delete(':itemId')
  deletePortfolioItem(
    @Request() req: any,
    @Param('itemId') itemId: string,
  ) {
    return this.portfolioService.deletePortfolioItem(
      req.user.id,
      itemId,
    );
  }
}
