
import {
  Controller,
  Post,
  Body,
  Get,
  Put,
  Delete,
  Query,
  Param,
  ParseUUIDPipe,
  BadRequestException,
  UseGuards,
  Request,
} from '@nestjs/common';

import { Throttle } from '@nestjs/throttler';

import { IdentityService } from './identity.service.js';
import { SecurityEventsService } from './security-events.service.js';

import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';

import { ForgotPasswordDto } from './dto/forgot-password.dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto/reset-password.dto.js';

import { UpdateAccountDto } from './dto/account/update-account.dto.js';
import { ChangePasswordDto } from './dto/account/change-password.dto.js';
import { ChangeEmailDto } from './dto/account/change-email.dto.js';

import { JwtAuthGuard } from './guards/jwt-auth.guard.js';

@Controller('identity')
export class IdentityController {
  constructor(
    private readonly identityService: IdentityService,
    private readonly securityEventsService: SecurityEventsService,
  ) {}

  // REGISTER
  @Throttle({ default: { limit: 3, ttl: 3600000 } })
  @Post('register')
  async register(@Body() registerDto: RegisterDto) {
    return this.identityService.register(registerDto);
  }

  // LOGIN
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('login')
  async login(
    @Body() loginDto: LoginDto,
    @Request() req: any,
  ) {
    return this.identityService.login(loginDto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  // REFRESH ACCESS TOKEN
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('refresh')
  async refresh(@Body() dto: RefreshTokenDto) {
    return this.identityService.refresh(dto);
  }

  // LOGOUT
  @Post('logout')
  async logout(
    @Body() dto: RefreshTokenDto,
    @Request() req: any,
  ) {
    return this.identityService.logout(dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  // FORGOT PASSWORD
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Post('forgot-password')
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.identityService.forgotPassword(dto);
  }

  // RESET PASSWORD
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('reset-password')
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.identityService.resetPassword(dto);
  }

  // VERIFY REGISTRATION EMAIL
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Get('verify-email')
  async verifyEmail(@Query('token') token: string) {
    if (!token) {
      throw new BadRequestException(
        'Verification token is required.',
      );
    }

    return this.identityService.verifyEmail(token);
  }

  // REQUEST EMAIL CHANGE
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Post('change-email')
  async requestEmailChange(
    @Request() req: any,
    @Body() dto: ChangeEmailDto,
  ) {
    return this.identityService.requestEmailChange(
      req.user.id,
      dto,
    );
  }

  // CONFIRM EMAIL CHANGE
  // POST prevents automated link scanners from consuming tokens.
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('confirm-email-change')
  async confirmEmailChange(
    @Body('token') token: string,
  ) {
    if (
      typeof token !== 'string' ||
      token.length < 32 ||
      token.length > 256
    ) {
      throw new BadRequestException(
        'A valid email-change confirmation token is required.',
      );
    }

    return this.identityService.confirmEmailChange(token);
  }

  // AUTHENTICATED PROFILE
  @UseGuards(JwtAuthGuard)
  @Get('profile')
  async getProfile(@Request() req: any) {
    return this.identityService.getAccountDetails(
      req.user.id,
    );
  }

  // GET ACCOUNT DETAILS
  @UseGuards(JwtAuthGuard)
  @Get('account')
  async getAccountDetails(@Request() req: any) {
    return this.identityService.getAccountDetails(
      req.user.id,
    );
  }

  // UPDATE ACCOUNT DETAILS
  @UseGuards(JwtAuthGuard)
  @Put('account')
  async updateAccountDetails(
    @Request() req: any,
    @Body() dto: UpdateAccountDto,
  ) {
    return this.identityService.updateAccountDetails(
      req.user.id,
      dto,
    );
  }

  // CHANGE PASSWORD
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Put('change-password')
  async changePassword(
    @Request() req: any,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.identityService.changePassword(
      req.user.id,
      dto,
    );
  }

  // GET ACTIVE SESSIONS
  @UseGuards(JwtAuthGuard)
  @Get('sessions')
  async getActiveSessions(@Request() req: any) {
    return this.identityService.getActiveSessions(
      req.user.id,
    );
  }

  // REVOKE ALL SESSIONS
  @UseGuards(JwtAuthGuard)
  @Delete('sessions')
  async revokeAllSessions(@Request() req: any) {
    return this.identityService.revokeAllSessions(
      req.user.id,
    );
  }

  // REVOKE A SPECIFIC SESSION
  @UseGuards(JwtAuthGuard)
  @Delete('sessions/:sessionId')
  async revokeSession(
    @Request() req: any,
    @Param(
      'sessionId',
      new ParseUUIDPipe({ version: '4' }),
    )
    sessionId: string,
  ) {
    return this.identityService.revokeSession(
      req.user.id,
      sessionId,
    );
  }

  // GET SECURITY EVENT HISTORY
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @Get('security-history')
  async getSecurityHistory(
    @Request() req: any,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const pageNumber = page === undefined ? 1 : Number(page);
    const limitNumber = limit === undefined ? 20 : Number(limit);

    if (
      !Number.isInteger(pageNumber) ||
      pageNumber < 1 ||
      !Number.isInteger(limitNumber) ||
      limitNumber < 1 ||
      limitNumber > 100
    ) {
      throw new BadRequestException(
        'Page must be a positive integer and limit must be between 1 and 100.',
      );
    }

    return this.securityEventsService.getUserHistory(
      req.user.id,
      pageNumber,
      limitNumber,
    );
  }
}
