
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';

import { IdentityController } from './identity.controller.js';
import { IdentityService } from './identity.service.js';
import { SecurityEventsService } from './security-events.service.js';

import { JwtStrategy } from './strategies/jwt.strategy.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';

import { EmailModule } from '../email/email.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

@Module({
  imports: [
    EmailModule,
    NotificationsModule,

    PassportModule.register({
      defaultStrategy: 'jwt',
    }),

    JwtModule.register({
      global: true,
      secret: process.env.JWT_ACCESS_SECRET,
      signOptions: {
        expiresIn: '15m',
      },
    }),
  ],

  controllers: [IdentityController],

  providers: [
    IdentityService,
    SecurityEventsService,
    JwtStrategy,
    JwtAuthGuard,
  ],

  exports: [
    IdentityService,
    SecurityEventsService,
    JwtAuthGuard,
    PassportModule,
  ],
})
export class IdentityModule {}
