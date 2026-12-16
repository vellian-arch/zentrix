
import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

import { PaymentController } from './payment.controller.js';
import { PaymentWebhookController } from './payment-webhook.controller.js';
import { PaymentDisputeController } from './payment-dispute.controller.js';
import { ProjectDeliveryController } from './project-delivery.controller.js';
import { PayoutAccountController } from './payout-account.controller.js';
import { PayoutController } from './payout.controller.js';
import { PaymentFeeReconciliationController } from './payment-fee-reconciliation.controller.js';

import { PaymentService } from './payment.service.js';
import { PaymentWebhookService } from './payment-webhook.service.js';
import { PaymentDisputeService } from './payment-dispute.service.js';
import { ProjectDeliveryService } from './project-delivery.service.js';
import { PayoutAccountService } from './payout-account.service.js';
import { PayoutService } from './payout.service.js';
import { AutomaticPayoutService } from './automatic-payout.service.js';
import { PaymentFeeReconciliationService } from './payment-fee-reconciliation.service.js';
import { PaymentAgreementService } from './payment-agreement.service.js';
@Module({
  imports: [
    PrismaModule,
    StorageModule,
    NotificationsModule,
  ],
  controllers: [
    PaymentController,
    PaymentWebhookController,
    PaymentDisputeController,
    ProjectDeliveryController,
    PayoutAccountController,
    PayoutController,
    PaymentFeeReconciliationController,
  ],
  providers: [
    PaymentService,
    PaymentWebhookService,
    PaymentDisputeService,
    ProjectDeliveryService,
    PayoutAccountService,
    PayoutService,
    AutomaticPayoutService,
    PaymentFeeReconciliationService,
    PaymentAgreementService,
  ],
  exports: [
    PaymentService,
    PaymentWebhookService,
    PaymentDisputeService,
    ProjectDeliveryService,
    PayoutAccountService,
    PayoutService,
    AutomaticPayoutService,
    PaymentFeeReconciliationService,
    PaymentAgreementService,
  ],
})
export class PaymentModule {}





