import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';
import { PaymentFeeReconciliationService } from './payment-fee-reconciliation.service.js';
import { ReconcilePaymentFeeDto } from './dto/reconcile-payment-fee.dto.js';

@Controller('admin/payments/transactions')
@UseGuards(JwtAuthGuard)
export class PaymentFeeReconciliationController {
  constructor(
    private readonly reconciliationService: PaymentFeeReconciliationService,
  ) {}

  @Post(':transactionId/reconcile-fee')
  reconcileFee(
    @Req() req: any,
    @Param('transactionId', ParseUUIDPipe) transactionId: string,
    @Body() dto: ReconcilePaymentFeeDto,
  ) {
    const adminId = req.user?.userId ?? req.user?.id;

    if (!adminId) {
      throw new UnauthorizedException(
        'Authenticated administrator information is missing.',
      );
    }

    return this.reconciliationService.reconcile(
      adminId,
      transactionId,
      dto,
    );
  }
}
