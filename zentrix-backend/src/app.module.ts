
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  ThrottlerModule,
  ThrottlerGuard,
} from '@nestjs/throttler';

import { NotificationsModule } from './notifications/notifications.module.js';
import { createObserveModule } from '@nestjs/observe';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { IdentityModule } from './identity/identity.module.js';
import { EmailModule } from './email/email.module.js';
import { OrganizationModule } from './organization/organization.module.js';
import { JobModule } from './job/job.module.js';
import { FreelancerModule } from './freelancer/freelancer.module.js';
import { StorageModule } from './storage/storage.module.js';
import { PaymentModule } from './payment/payment.module.js';
import { HackathonModule } from './hackathon/hackathon.module.js';
export const { ObserveModule, ObserveInstrument } =
  createObserveModule();

@Module({
  imports: [
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'zentrix-backend',
    }),

    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 100,
      },
    ]),

    PrismaModule,
    IdentityModule,
    EmailModule,
    NotificationsModule,
    OrganizationModule,
    JobModule,
    FreelancerModule,
    StorageModule,
    PaymentModule,
    HackathonModule,
  ],

  controllers: [AppController],

  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
