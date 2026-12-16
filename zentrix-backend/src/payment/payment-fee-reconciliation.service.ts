import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import {
  UserRole,
  AccountStatus,
  PaymentProvider,
  PaymentTransactionStatus,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';
import { ReconcilePaymentFeeDto } from './dto/reconcile-payment-fee.dto.js';
import { AutomaticPayoutService } from './automatic-payout.service.js';

@Injectable()
export class PaymentFeeReconciliationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly automaticPayouts: AutomaticPayoutService,
  ) {}

  private toMinorUnits(value: string): bigint {
    const normalized = value.trim();
    const [whole, fraction = ''] = normalized.split('.');
    return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  }

  private async ensureAdmin(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    adminId: string,
  ): Promise<void> {
    const admin = await tx.user.findUnique({
      where: { id: adminId },
      select: {
        role: true,
        status: true,
        emailVerified: true,
      },
    });

    if (
      !admin ||
      admin.role !== UserRole.ADMIN ||
      admin.status !== AccountStatus.ACTIVE ||
      !admin.emailVerified
    ) {
      throw new ForbiddenException(
        'Only active, verified administrators can reconcile payment fees.',
      );
    }
  }

  async reconcile(
    adminId: string,
    transactionId: string,
    dto: ReconcilePaymentFeeDto,
  ) {
    const currency = dto.currency.trim().toUpperCase();
    const feeAmount = dto.feeAmount.trim();
    const netAmount = dto.netAmount?.trim();
    const effectiveNetAmount: string | null = netAmount ?? null;
    const reason = dto.reason.trim();

    if (!reason) {
      throw new BadRequestException(
        'Reconciliation reason cannot be empty.',
      );
    }

    if (!adminId) {
      throw new ForbiddenException('Administrator identity is missing.');
    }

    if (this.toMinorUnits(feeAmount) < 0n) {
      throw new BadRequestException('Fee amount cannot be negative.');
    }

    if (netAmount !== undefined && this.toMinorUnits(netAmount) < 0n) {
      throw new BadRequestException('Provider net amount cannot be negative.');
    }

    let agreementId: string | undefined;
    const result = await this.prisma.$transaction(async (tx) => {
      await this.ensureAdmin(tx, adminId);

      const transaction = await tx.paymentTransaction.findUnique({
        where: { id: transactionId },
        select: {
          id: true,
          provider: true,
          status: true,
          amount: true,
          currency: true,
          processingFeeAmount: true,
          processingFeeCurrency: true,
          providerNetAmount: true,
          installment: { select: { agreementId: true } },
        },
      });

      agreementId = transaction?.installment?.agreementId;
      if (!transaction) {
        throw new NotFoundException('Payment transaction was not found.');
      }

      if (transaction.status !== PaymentTransactionStatus.SUCCEEDED) {
        throw new BadRequestException(
          'Only successful payment transactions can be reconciled.',
        );
      }

      if (
        transaction.provider !== PaymentProvider.STRIPE &&
        transaction.provider !== PaymentProvider.PAYPAL
      ) {
        throw new BadRequestException(
          'Only Stripe and PayPal transactions can be reconciled.',
        );
      }

      if (transaction.processingFeeAmount !== null) {
        throw new ConflictException(
          'This transaction already has a recorded processing fee. A separate audited correction workflow is required to change it.',
        );
      }

      if (currency !== transaction.currency.toUpperCase()) {
        throw new BadRequestException(
          'Reconciliation currency must match the transaction currency.',
        );
      }

      const transactionMinorUnits = this.toMinorUnits(
        transaction.amount.toString(),
      );
      const feeMinorUnits = this.toMinorUnits(feeAmount);

      if (feeMinorUnits > transactionMinorUnits) {
        throw new BadRequestException(
          'Processing fee cannot exceed the transaction amount.',
        );
      }

      if (
        netAmount !== undefined &&
        this.toMinorUnits(netAmount) > transactionMinorUnits
      ) {
        throw new BadRequestException(
          'Provider net amount cannot exceed the transaction amount.',
        );
      }

      const update = await tx.paymentTransaction.updateMany({
        where: {
          id: transactionId,
          status: PaymentTransactionStatus.SUCCEEDED,
          processingFeeAmount: null,
        },
        data: {
          processingFeeAmount: feeAmount,
          processingFeeCurrency: currency,
          ...(netAmount !== undefined
            ? { providerNetAmount: netAmount }
            : {}),
        },
      });

      if (update.count !== 1) {
        throw new ConflictException(
          'The transaction was reconciled by another operation. Refresh and try again.',
        );
      }

      const audit = await tx.paymentFeeReconciliation.create({
        data: {
          transactionId,
          adminId,
          currency,
          previousFeeAmount: transaction.processingFeeAmount,
          previousNetAmount: transaction.providerNetAmount,
          newFeeAmount: feeAmount,
          newNetAmount: effectiveNetAmount,
          reason,
        },
      });

      return {
        message: 'Payment processing fee reconciled successfully.',
        transactionId,
        reconciliationId: audit.id,
        provider: transaction.provider,
        currency,
        feeAmount,
        netAmount: effectiveNetAmount,
        reconciledAt: audit.createdAt,
      };
    });

    if (agreementId) {
      await this.automaticPayouts.executeCompletedAgreement(agreementId);
    }
    return result;
  }
}


