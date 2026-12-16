
import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';

import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';

import { EmailModule } from '../email/email.module.js';
import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';

@Module({
  imports: [
    EmailModule,
    PassportModule.register({
      defaultStrategy: 'jwt',
    }),
  ],

  controllers: [NotificationsController],

  providers: [
    NotificationsService,
    JwtAuthGuard,
  ],

  exports: [NotificationsService],
})
export class NotificationsModule {}
