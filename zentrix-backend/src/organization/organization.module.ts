
import { Module } from '@nestjs/common';

import { OrganizationController } from './organization.controller.js';
import { PublicOrganizationController } from './public-organization.controller.js';
import { OrganizationReviewController } from './organization-review.controller.js';
import { OrganizationPortfolioController } from './organization-portfolio.controller.js';
import { PublicOrganizationPortfolioController } from './public-organization-portfolio.controller.js';
import { OrganizationAnalyticsController } from './organization-analytics.controller.js';
import { OrganizationAdminController } from './organization-admin.controller.js';

import { OrganizationService } from './organization.service.js';
import { OrganizationReviewService } from './organization-review.service.js';
import { OrganizationActivityService } from './organization-activity.service.js';
import { OrganizationPortfolioService } from './organization-portfolio.service.js';
import { OrganizationAnalyticsService } from './organization-analytics.service.js';
import { OrganizationAdminService } from './organization-admin.service.js';

import { OrganizationVerificationController } from './verification/organization-verification.controller.js';
import { OrganizationVerificationService } from './verification/organization-verification.service.js';

import { PrismaModule } from '../prisma/prisma.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { EmailModule } from '../email/email.module.js';

@Module({
  imports: [
    PrismaModule,
    IdentityModule,
    EmailModule,
  ],
  controllers: [
    OrganizationController,
    PublicOrganizationController,
    OrganizationVerificationController,
    OrganizationReviewController,
    OrganizationPortfolioController,
    PublicOrganizationPortfolioController,
    OrganizationAnalyticsController,
    OrganizationAdminController,
  ],
  providers: [
    OrganizationService,
    OrganizationVerificationService,
    OrganizationReviewService,
    OrganizationActivityService,
    OrganizationPortfolioService,
    OrganizationAnalyticsService,
    OrganizationAdminService,
  ],
  exports: [
    OrganizationService,
    OrganizationVerificationService,
    OrganizationReviewService,
    OrganizationActivityService,
    OrganizationPortfolioService,
    OrganizationAnalyticsService,
    OrganizationAdminService,
  ],
})
export class OrganizationModule {}
