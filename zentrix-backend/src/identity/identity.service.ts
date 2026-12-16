
import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  InternalServerErrorException,
  BadRequestException,
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';

import {
  createHash,
  randomBytes,
  randomUUID,
} from 'node:crypto';

import { PrismaService } from '../prisma/prisma.service.js';
import {
  UserRole,
  SecurityEventType,
} from '../generated/prisma/client.js';

import { SecurityEventsService } from './security-events.service.js';

import {
  RegisterDto,
  RegistrationRole,
} from './dto/register.dto.js';

import { LoginDto } from './dto/login.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';

import { ForgotPasswordDto } from './dto/forgot-password.dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto/reset-password.dto.js';
import { ChangeEmailDto } from './dto/account/change-email.dto.js';

import { EmailService } from '../email/email.service.js';

interface AuthRequestMetadata {
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class IdentityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
    private readonly securityEventsService: SecurityEventsService,
  ) {}

  private async recordSecurityEvent(
    userId: string,
    type: SecurityEventType,
  ): Promise<void> {
    try {
      await this.securityEventsService.logEvent(userId, type);
    } catch {
      // Audit logging must not interrupt authentication or account operations.
    }
  }

  private readonly refreshTokenLifetime =
    30 * 24 * 60 * 60 * 1000;

  private readonly passwordResetTokenLifetime =
    30 * 60 * 1000;

  private readonly emailChangeTokenLifetime =
    30 * 60 * 1000;

  async hashPassword(password: string): Promise<string> {
    return argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  }

  async verifyPassword(
    password: string,
    hashedPassword: string,
  ): Promise<boolean> {
    return argon2.verify(hashedPassword, password);
  }

  async generateAccessToken(user: {
    id: string;
    email: string;
    role: UserRole;
  }): Promise<string> {
    return this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
  }

  private hashToken(token: string): string {
    return createHash('sha256')
      .update(token)
      .digest('hex');
  }

  private generateRefreshToken(): string {
    return randomBytes(64).toString('hex');
  }

  private async createRefreshToken(
    userId: string,
    familyId: string,
  ): Promise<string> {
    const refreshToken = this.generateRefreshToken();
    const tokenHash = this.hashToken(refreshToken);

    const expiresAt = new Date(
      Date.now() + this.refreshTokenLifetime,
    );

    await this.prisma.refreshToken.create({
      data: {
        tokenHash,
        familyId,
        userId,
        expiresAt,
      },
    });

    return refreshToken;
  }

  // =====================================================
  // REGISTRATION
  // =====================================================

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException(
        'An account with this email already exists.',
      );
    }

    const passwordHash = await this.hashPassword(dto.password);

    let role: UserRole;

    switch (dto.role) {
      case RegistrationRole.FREELANCER:
        role = UserRole.FREELANCER;
        break;
      case RegistrationRole.COMPANY:
        role = UserRole.COMPANY;
        break;
      case RegistrationRole.INDIVIDUAL_CLIENT:
        role = UserRole.INDIVIDUAL_CLIENT;
        break;
      default:
        throw new BadRequestException('Invalid registration role.');
    }

    const skipEmailVerification =
  process.env.NODE_ENV === 'development' &&
  process.env.SKIP_EMAIL_VERIFICATION === 'true';

const verificationToken = skipEmailVerification
  ? null
  : randomBytes(32).toString('hex');

const tokenHash = verificationToken
  ? this.hashToken(verificationToken)
  : null;

const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const createdUser = await tx.user.create({
          data: {
            email,
            passwordHash,
            firstName: dto.firstName.trim(),
            lastName: dto.lastName.trim(),
            role,
            ...(skipEmailVerification
              ? {
                  emailVerified: true,
                  status: 'ACTIVE',
                }
              : {}),
          },
        });

        if (tokenHash) {
          await tx.verificationToken.create({
            data: {
              tokenHash,
              userId: createdUser.id,
              expiresAt,
            },
          });
        }

        return createdUser;
      });

      let verificationEmailSent = false;
      let verificationLink: string | null = null;

      if (!skipEmailVerification) {
        const apiUrl =
          process.env.API_BASE_URL || 'http://localhost:3000';

        verificationLink =
          `${apiUrl}/identity/verify-email?token=${encodeURIComponent(verificationToken!)}`;

        if (this.emailService.isConfigured()) {
          await this.emailService.sendVerificationEmail(
            user.email,
            user.firstName,
            verificationLink,
          );

          verificationEmailSent = true;
        } else if (process.env.NODE_ENV !== 'development') {
          throw new InternalServerErrorException(
            'Email service must be configured before registration.',
          );
        }
      }

      return {
        message: skipEmailVerification
          ? 'Registration successful. Email verification is disabled in development.'
          : verificationEmailSent
            ? 'Registration successful. Please check your email to verify your account.'
            : 'Registration successful. Use the development verification link to activate your account.',

        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          status: user.status,
          emailVerified: user.emailVerified,
          createdAt: user.createdAt,
        },

        ...(process.env.NODE_ENV === 'development' &&
        !verificationEmailSent
          ? { developmentVerificationLink: verificationLink }
          : {}),
      };
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'An account with this email already exists.',
        );
      }

      throw error;
    }
  }

  // =====================================================
  // EMAIL VERIFICATION
  // =====================================================

  async verifyEmail(token: string) {
    const tokenHash = this.hashToken(token);

    const verificationRecord =
      await this.prisma.verificationToken.findUnique({
        where: { tokenHash },
      });

    if (
      !verificationRecord ||
      verificationRecord.usedAt ||
      verificationRecord.expiresAt <= new Date()
    ) {
      throw new UnauthorizedException(
        'Verification link is invalid or has expired.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      const now = new Date();

      const tokenUpdate =
        await tx.verificationToken.updateMany({
          where: {
            id: verificationRecord.id,
            usedAt: null,
            expiresAt: { gt: now },
          },
          data: {
            usedAt: now,
          },
        });

      if (tokenUpdate.count !== 1) {
        throw new UnauthorizedException(
          'Verification link is invalid or has expired.',
        );
      }

      await tx.user.update({
        where: { id: verificationRecord.userId },
        data: {
          emailVerified: true,
          status: 'ACTIVE',
        },
      });
    });

    return {
      message:
        'Your email has been verified successfully. You can now log in.',
    };
  }

  // =====================================================
  // EMAIL ADDRESS CHANGE
  // =====================================================

  async requestEmailChange(
    userId: string,
    dto: ChangeEmailDto,
  ) {
    const newEmail = dto.newEmail.trim().toLowerCase();

    if (!newEmail || newEmail.length > 255) {
      throw new BadRequestException(
        'A valid new email address is required.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        passwordHash: true,
        status: true,
        emailVerified: true,
      },
    });

    if (
      !user ||
      user.status !== 'ACTIVE' ||
      !user.emailVerified
    ) {
      throw new UnauthorizedException(
        'An active, verified account is required.',
      );
    }

    const passwordMatches = await this.verifyPassword(
      dto.currentPassword,
      user.passwordHash,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException(
        'Your current password is incorrect.',
      );
    }

    if (newEmail === user.email.toLowerCase()) {
      throw new BadRequestException(
        'The new email address is already your current email address.',
      );
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email: newEmail },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictException(
        'An account with this email address already exists.',
      );
    }

    if (
      !this.emailService.isConfigured() &&
      process.env.NODE_ENV !== 'development'
    ) {
      throw new InternalServerErrorException(
        'Email service is not configured.',
      );
    }

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const now = new Date();

    const expiresAt = new Date(
      now.getTime() + this.emailChangeTokenLifetime,
    );

    try {
      await this.prisma.$transaction(async (tx) => {
        const existingEmailToken =
          await tx.emailChangeToken.findUnique({
            where: { newEmail },
          });

        if (existingEmailToken) {
          const isActive =
            existingEmailToken.usedAt === null &&
            existingEmailToken.expiresAt > now;

          if (
            isActive &&
            existingEmailToken.userId !== userId
          ) {
            throw new ConflictException(
              'A pending email-change request already exists for this address.',
            );
          }

          await tx.emailChangeToken.delete({
            where: { id: existingEmailToken.id },
          });
        }

        await tx.emailChangeToken.deleteMany({
          where: { userId },
        });

        await tx.emailChangeToken.create({
          data: {
            tokenHash,
            userId,
            newEmail,
            expiresAt,
          },
        });
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This email address is already being used or requested.',
        );
      }

      throw error;
    }

    await this.recordSecurityEvent(
      userId,
      SecurityEventType.EMAIL_CHANGE_REQUESTED,
    );

    const frontendUrl =
      process.env.FRONTEND_URL || 'http://localhost:3001';

    const confirmationLink =
      `${frontendUrl}/confirm-email-change?token=${encodeURIComponent(rawToken)}`;

    if (this.emailService.isConfigured()) {
      try {
        await this.emailService.sendEmailChangeVerificationEmail(
          newEmail,
          user.firstName,
          newEmail,
          confirmationLink,
        );
      } catch (error) {
        await this.prisma.emailChangeToken.deleteMany({
          where: {
            tokenHash,
            userId,
          },
        });

        throw error;
      }

      try {
        await this.emailService.sendEmailChangeNoticeEmail(
          user.email,
          user.firstName,
          newEmail,
        );
      } catch {
        // Notification failure does not invalidate verification.
      }

      return {
        message:
          'A confirmation link has been sent to your new email address. A security notification was sent to your current address where possible. Your account email has not changed yet.',
      };
    }

    if (process.env.NODE_ENV === 'development') {
      return {
        message:
          'Email service is not configured. Use the development confirmation link.',
        developmentConfirmationLink: confirmationLink,
      };
    }

    return {
      message:
        'A confirmation link has been sent to your new email address.',
    };
  }

  // =====================================================
  // CONFIRM EMAIL CHANGE
  // =====================================================

  async confirmEmailChange(token: string) {
    if (
      !token ||
      token.length < 32 ||
      token.length > 256
    ) {
      throw new UnauthorizedException(
        'Email-change link is invalid or has expired.',
      );
    }

    const tokenHash = this.hashToken(token);
    const now = new Date();

    const tokenRecord =
      await this.prisma.emailChangeToken.findUnique({
        where: { tokenHash },
      });

    if (
      !tokenRecord ||
      tokenRecord.usedAt ||
      tokenRecord.expiresAt <= now
    ) {
      throw new UnauthorizedException(
        'Email-change link is invalid or has expired.',
      );
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        const claimed =
          await tx.emailChangeToken.updateMany({
            where: {
              id: tokenRecord.id,
              tokenHash,
              usedAt: null,
              expiresAt: { gt: now },
            },
            data: {
              usedAt: now,
            },
          });

        if (claimed.count !== 1) {
          throw new UnauthorizedException(
            'Email-change link is invalid or has expired.',
          );
        }

        const updatedUser = await tx.user.updateMany({
          where: {
            id: tokenRecord.userId,
            email: { not: tokenRecord.newEmail },
            status: 'ACTIVE',
            emailVerified: true,
          },
          data: {
            email: tokenRecord.newEmail,
            emailVerified: true,
          },
        });

        if (updatedUser.count !== 1) {
          throw new ConflictException(
            'The account could not be updated. The email address may already be in use.',
          );
        }

        await tx.refreshToken.updateMany({
          where: {
            userId: tokenRecord.userId,
            revokedAt: null,
          },
          data: {
            revokedAt: now,
          },
        });

        await tx.passwordResetToken.updateMany({
          where: {
            userId: tokenRecord.userId,
            usedAt: null,
          },
          data: {
            usedAt: now,
          },
        });

        await tx.emailChangeToken.delete({
          where: { id: tokenRecord.id },
        });
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This email address is already associated with another account.',
        );
      }

      throw error;
    }

    await this.recordSecurityEvent(
      tokenRecord.userId,
      SecurityEventType.EMAIL_CHANGED,
    );

    return {
      message:
        'Your email address has been changed successfully. All existing sessions have been revoked. Please log in again.',
    };
  }

  // =====================================================
  // PASSWORD RESET
  // =====================================================

  async forgotPassword(dto: ForgotPasswordDto) {
    const genericResponse = {
      message:
        'If an account with that email exists, password reset instructions will be sent.',
    };

    const email = dto.email.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return genericResponse;
    }

    const resetToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(resetToken);

    const expiresAt = new Date(
      Date.now() + this.passwordResetTokenLifetime,
    );

    await this.prisma.passwordResetToken.updateMany({
      where: {
        userId: user.id,
        usedAt: null,
      },
      data: {
        usedAt: new Date(),
      },
    });

    await this.prisma.passwordResetToken.create({
      data: {
        tokenHash,
        userId: user.id,
        expiresAt,
      },
    });

    const frontendUrl =
      process.env.FRONTEND_URL || 'http://localhost:3001';

    const resetLink =
      `${frontendUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;

    if (this.emailService.isConfigured()) {
      await this.emailService.sendPasswordResetEmail(
        user.email,
        user.firstName,
        resetLink,
      );

      return genericResponse;
    }

    if (process.env.NODE_ENV === 'development') {
      return {
        ...genericResponse,
        developmentResetLink: resetLink,
      };
    }

    throw new InternalServerErrorException(
      'Password reset email service is unavailable.',
    );
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = this.hashToken(dto.token);
    const now = new Date();

    const resetRecord =
      await this.prisma.passwordResetToken.findUnique({
        where: { tokenHash },
      });

    if (
      !resetRecord ||
      resetRecord.usedAt ||
      resetRecord.expiresAt <= now
    ) {
      throw new UnauthorizedException(
        'Password reset link is invalid or has expired.',
      );
    }

    const passwordHash = await this.hashPassword(
      dto.newPassword,
    );

    const resetSuccessful = await this.prisma.$transaction(
      async (tx) => {
        const tokenUpdate =
          await tx.passwordResetToken.updateMany({
            where: {
              id: resetRecord.id,
              usedAt: null,
              expiresAt: { gt: now },
            },
            data: {
              usedAt: now,
            },
          });

        if (tokenUpdate.count !== 1) {
          return false;
        }

        await tx.user.update({
          where: { id: resetRecord.userId },
          data: {
            passwordHash,
            passwordChangedAt: now,
          },
        });

        await tx.refreshToken.updateMany({
          where: {
            userId: resetRecord.userId,
            revokedAt: null,
          },
          data: {
            revokedAt: now,
          },
        });

        await tx.passwordResetToken.updateMany({
          where: {
            userId: resetRecord.userId,
            usedAt: null,
          },
          data: {
            usedAt: now,
          },
        });

        return true;
      },
    );

    if (!resetSuccessful) {
      throw new UnauthorizedException(
        'Password reset link is invalid or has expired.',
      );
    }

    await this.recordSecurityEvent(
      resetRecord.userId,
      SecurityEventType.PASSWORD_RESET,
    );

    return {
      message:
        'Your password has been reset successfully. Please log in with your new password.',
    };
  }

  // =====================================================
  // LOGIN
  // =====================================================

  async login(
    dto: LoginDto,
    metadata: AuthRequestMetadata = {},
  ) {
    const email = dto.email.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException(
        'Invalid email or password.',
      );
    }

    const passwordMatches = await this.verifyPassword(
      dto.password,
      user.passwordHash,
    );

    if (!passwordMatches) {
      await this.recordSecurityEvent(
        user.id,
        SecurityEventType.LOGIN_FAILED,
      );

      throw new UnauthorizedException(
        'Invalid email or password.',
      );
    }

    if (
      user.status !== 'ACTIVE' ||
      !user.emailVerified
    ) {
      await this.recordSecurityEvent(
        user.id,
        SecurityEventType.LOGIN_FAILED,
      );

      throw new UnauthorizedException(
        'Please verify your email before logging in.',
      );
    }

    const accessToken = await this.generateAccessToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    const familyId = randomUUID();

    const refreshToken = await this.createRefreshToken(
      user.id,
      familyId,
    );

    await this.recordSecurityEvent(
      user.id,
      SecurityEventType.LOGIN_SUCCESS,
    );

    return {
      message: 'Login successful.',
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: 900,
      refreshTokenExpiresIn: 2592000,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
    };
  }

  // =====================================================
  // REFRESH TOKEN
  // =====================================================

  async refresh(dto: RefreshTokenDto) {
    const tokenHash = this.hashToken(dto.refreshToken);

    const existingToken =
      await this.prisma.refreshToken.findUnique({
        where: { tokenHash },
      });

    if (!existingToken) {
      throw new UnauthorizedException(
        'Invalid refresh token.',
      );
    }

    const now = new Date();

    if (existingToken.expiresAt <= now) {
      throw new UnauthorizedException(
        'Refresh token has expired. Please log in again.',
      );
    }

    const outcome = await this.prisma.$transaction(
      async (tx) => {
        if (existingToken.revokedAt) {
          await tx.refreshToken.updateMany({
            where: {
              familyId: existingToken.familyId,
              revokedAt: null,
            },
            data: { revokedAt: now },
          });

          return { status: 'REUSED' as const };
        }

        const revoked = await tx.refreshToken.updateMany({
          where: {
            id: existingToken.id,
            revokedAt: null,
            expiresAt: { gt: now },
          },
          data: { revokedAt: now },
        });

        if (revoked.count !== 1) {
          await tx.refreshToken.updateMany({
            where: {
              familyId: existingToken.familyId,
              revokedAt: null,
            },
            data: { revokedAt: now },
          });

          return { status: 'REUSED' as const };
        }

        const user = await tx.user.findUnique({
          where: { id: existingToken.userId },
        });

        if (
          !user ||
          user.status !== 'ACTIVE' ||
          !user.emailVerified
        ) {
          await tx.refreshToken.updateMany({
            where: {
              familyId: existingToken.familyId,
              revokedAt: null,
            },
            data: { revokedAt: now },
          });

          return { status: 'INACTIVE' as const };
        }

        const newRefreshToken = this.generateRefreshToken();
        const newTokenHash = this.hashToken(newRefreshToken);

        await tx.refreshToken.create({
          data: {
            tokenHash: newTokenHash,
            familyId: existingToken.familyId,
            userId: existingToken.userId,
            expiresAt: new Date(
              now.getTime() + this.refreshTokenLifetime,
            ),
          },
        });

        return {
          status: 'SUCCESS' as const,
          user,
          refreshToken: newRefreshToken,
        };
      },
    );

    if (outcome.status === 'REUSED') {
      throw new UnauthorizedException(
        'Refresh token reuse detected. This session has been revoked. Please log in again.',
      );
    }

    if (outcome.status === 'INACTIVE') {
      throw new UnauthorizedException(
        'Your account is inactive. Please contact support.',
      );
    }

    const accessToken = await this.generateAccessToken({
      id: outcome.user.id,
      email: outcome.user.email,
      role: outcome.user.role,
    });

    return {
      message: 'Access token refreshed successfully.',
      accessToken,
      refreshToken: outcome.refreshToken,
      tokenType: 'Bearer',
      expiresIn: 900,
      refreshTokenExpiresIn: 2592000,
    };
  }

  // =====================================================
  // LOGOUT
  // =====================================================

  async logout(
    dto: RefreshTokenDto,
    metadata: AuthRequestMetadata = {},
  ) {
    const tokenHash = this.hashToken(dto.refreshToken);

    const token = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });

    if (!token || token.revokedAt) {
      throw new UnauthorizedException(
        'Invalid or already revoked refresh token.',
      );
    }

    await this.prisma.refreshToken.updateMany({
      where: {
        id: token.id,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    await this.recordSecurityEvent(
      token.userId,
      SecurityEventType.LOGOUT,
    );

    return {
      message: 'You have been logged out successfully.',
    };
  }

  // =====================================================
  // ACCOUNT SETTINGS
  // =====================================================

  async getAccountDetails(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        status: true,
        emailVerified: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException(
        'Account could not be found.',
      );
    }

    return {
      message: 'Account details retrieved successfully.',
      user,
    };
  }

  async updateAccountDetails(
    userId: string,
    dto: {
      firstName: string;
      lastName: string;
    },
  ) {
    const firstName = dto.firstName.trim();
    const lastName = dto.lastName.trim();

    if (
      !firstName ||
      !lastName ||
      firstName.length > 100 ||
      lastName.length > 100
    ) {
      throw new BadRequestException(
        'Valid first and last names are required.',
      );
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        firstName,
        lastName,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        updatedAt: true,
      },
    });

    return {
      message: 'Account details updated successfully.',
      user,
    };
  }

  async changePassword(
    userId: string,
    dto: {
      currentPassword: string;
      newPassword: string;
    },
  ) {
    if (
      !dto.currentPassword ||
      !dto.newPassword ||
      dto.newPassword.length < 8 ||
      dto.newPassword.length > 128
    ) {
      throw new BadRequestException(
        'A valid new password of at least 8 characters is required.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        passwordHash: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException(
        'Account could not be found.',
      );
    }

    const passwordMatches = await this.verifyPassword(
      dto.currentPassword,
      user.passwordHash,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException(
        'Your current password is incorrect.',
      );
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        'Your new password must be different from your current password.',
      );
    }

    const passwordHash = await this.hashPassword(
      dto.newPassword,
    );

    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          passwordHash,
          passwordChangedAt: now,
        },
      });

      await tx.refreshToken.updateMany({
        where: {
          userId,
          revokedAt: null,
        },
        data: { revokedAt: now },
      });

      await tx.passwordResetToken.updateMany({
        where: {
          userId,
          usedAt: null,
        },
        data: { usedAt: now },
      });
    });

    await this.recordSecurityEvent(
      userId,
      SecurityEventType.PASSWORD_CHANGED,
    );

    return {
      message:
        'Password changed successfully. Please log in again on all devices.',
    };
  }

  // =====================================================
  // SESSION MANAGEMENT
  // =====================================================

  async getActiveSessions(userId: string) {
    const now = new Date();

    const tokens = await this.prisma.refreshToken.findMany({
      where: { userId },
      select: {
        familyId: true,
        createdAt: true,
        expiresAt: true,
        revokedAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    const sessions = new Map<
      string,
      {
        sessionId: string;
        createdAt: Date;
        expiresAt: Date;
        active: boolean;
      }
    >();

    for (const token of tokens) {
      const existing = sessions.get(token.familyId);

      if (!existing) {
        sessions.set(token.familyId, {
          sessionId: token.familyId,
          createdAt: token.createdAt,
          expiresAt: token.expiresAt,
          active:
            token.revokedAt === null &&
            token.expiresAt > now,
        });

        continue;
      }

      if (token.createdAt < existing.createdAt) {
        existing.createdAt = token.createdAt;
      }

      if (
        token.revokedAt === null &&
        token.expiresAt > now
      ) {
        existing.active = true;

        if (token.expiresAt > existing.expiresAt) {
          existing.expiresAt = token.expiresAt;
        }
      }
    }

    const activeSessions = Array.from(
      sessions.values(),
    ).filter((session) => session.active);

    return {
      message: 'Active sessions retrieved successfully.',
      total: activeSessions.length,
      sessions: activeSessions,
    };
  }

  async revokeSession(
    userId: string,
    sessionId: string,
  ) {
    const now = new Date();

    const result = await this.prisma.refreshToken.updateMany({
      where: {
        userId,
        familyId: sessionId,
        revokedAt: null,
      },
      data: { revokedAt: now },
    });

    if (result.count === 0) {
      throw new UnauthorizedException(
        'Session not found or already revoked.',
      );
    }

    await this.recordSecurityEvent(
      userId,
      SecurityEventType.SESSION_REVOKED,
    );

    return {
      message: 'Login session revoked successfully.',
    };
  }

  async revokeAllSessions(userId: string) {
    const now = new Date();

    const result = await this.prisma.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: { revokedAt: now },
    });

    if (result.count > 0) {
      await this.recordSecurityEvent(
        userId,
        SecurityEventType.SESSION_REVOKED,
      );
    }

    return {
      message: 'All login sessions have been revoked.',
      sessionsRevoked: result.count,
    };
  }
}



