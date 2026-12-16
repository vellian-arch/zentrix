
import { Module } from '@nestjs/common';

import { JobController } from './job.controller.js';
import { IndividualClientJobController } from './individual-client-job.controller.js';
import { PublicJobController } from './public-job.controller.js';
import { FreelancerJobController } from './freelancer-job.controller.js';
import { JobBookmarkController } from './job-bookmark.controller.js';
import { JobApplicationController } from './job-application.controller.js';
import { JobApplicationManagementController } from './job-application-management.controller.js';
import { JobApplicationStatusController } from './job-application-status.controller.js';
import { IndividualClientApplicationStatusController } from './individual-client-application-status.controller.js';
import { IndividualClientApplicationManagementController } from './individual-client-application-management.controller.js';
import { FreelancerApplicationDashboardController } from './freelancer-application-dashboard.controller.js';
import { CompanyHiringDashboardController } from './company-hiring-dashboard.controller.js';
import { IndividualClientHiringDashboardController } from './individual-client-hiring-dashboard.controller.js';
import { JobActivityController } from './job-activity.controller.js';
import { PaymentModule } from '../payment/payment.module.js';

import { JobService } from './job.service.js';
import { PublicJobService } from './public-job.service.js';
import { FreelancerJobService } from './freelancer-job.service.js';
import { JobBookmarkService } from './job-bookmark.service.js';
import { JobApplicationService } from './job-application.service.js';
import { JobApplicationManagementService } from './job-application-management.service.js';
import { JobApplicationStatusService } from './job-application-status.service.js';
import { FreelancerApplicationDashboardService } from './freelancer-application-dashboard.service.js';
import { CompanyHiringDashboardService } from './company-hiring-dashboard.service.js';
import { IndividualClientHiringDashboardService } from './individual-client-hiring-dashboard.service.js';
import { JobEventNotificationService } from './job-event-notification.service.js';
import { JobActivityService } from './job-activity.service.js';

import { PrismaModule } from '../prisma/prisma.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { OrganizationModule } from '../organization/organization.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

@Module({
  imports: [
    PrismaModule,
    IdentityModule,
    OrganizationModule,
    NotificationsModule,
    PaymentModule,
  ],
  controllers: [
    JobController,
    IndividualClientJobController,
    PublicJobController,
    FreelancerJobController,
    JobBookmarkController,
    JobApplicationController,
    JobApplicationManagementController,
    JobApplicationStatusController,
    IndividualClientApplicationStatusController,
    IndividualClientApplicationManagementController,
    FreelancerApplicationDashboardController,
    CompanyHiringDashboardController,
    IndividualClientHiringDashboardController,
    JobActivityController,
  ],
  providers: [
    JobService,
    PublicJobService,
    FreelancerJobService,
    JobBookmarkService,
    JobApplicationService,
    JobApplicationManagementService,
    JobApplicationStatusService,
    FreelancerApplicationDashboardService,
    CompanyHiringDashboardService,
    IndividualClientHiringDashboardService,
    JobEventNotificationService,
    JobActivityService,
  ],
  exports: [
    JobService,
    PublicJobService,
    FreelancerJobService,
    JobBookmarkService,
    JobApplicationService,
    JobApplicationManagementService,
    JobApplicationStatusService,
    FreelancerApplicationDashboardService,
    CompanyHiringDashboardService,
    IndividualClientHiringDashboardService,
    JobEventNotificationService,
    JobActivityService,
  ],
})
export class JobModule {}


