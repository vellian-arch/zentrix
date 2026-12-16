
import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { OrganizationModule } from '../organization/organization.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

import { HackathonController } from './hackathon.controller.js';
import { HackathonService } from './hackathon.service.js';

@Module({
  imports: [
    PrismaModule,
    IdentityModule,
    OrganizationModule,
    NotificationsModule,
  ],
  controllers: [HackathonController],
  providers: [HackathonService],
  exports: [HackathonService],
})
export class HackathonModule {}
