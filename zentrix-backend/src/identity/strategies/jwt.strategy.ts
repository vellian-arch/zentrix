
import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

import { PrismaService } from '../../prisma/prisma.service.js';

import { UserRole } from '../../generated/prisma/client.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly prisma: PrismaService,
  ) {
    const secret = process.env.JWT_ACCESS_SECRET;

    if (!secret) {
      throw new Error(
        'JWT_ACCESS_SECRET is not configured',
      );
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: {
    sub: string;
    email: string;
    role: UserRole;
    iat?: number;
  }) {
    if (
      !payload.sub ||
      !payload.email ||
      !payload.role ||
      !payload.iat
    ) {
      throw new UnauthorizedException(
        'Invalid authentication token.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: {
        id: payload.sub,
      },

      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        emailVerified: true,
        passwordChangedAt: true,
      },
    });

    if (
      !user ||
      user.status !== 'ACTIVE' ||
      !user.emailVerified ||
      user.email !== payload.email ||
      user.role !== payload.role
    ) {
      throw new UnauthorizedException(
        'Your account is inactive or your authentication is no longer valid.',
      );
    }

    // Reject access tokens issued before the password changed.
    if (
      user.passwordChangedAt &&
      payload.iat * 1000 <=
        user.passwordChangedAt.getTime()
    ) {
      throw new UnauthorizedException(
        'Your authentication session is no longer valid. Please log in again.',
      );
    }

    // Return both properties for compatibility with
    // existing controllers and services.
    return {
      id: user.id,
      userId: user.id,
      email: user.email,
      role: user.role,
    };
  }
}
