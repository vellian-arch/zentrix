import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

const ZERO_DECIMAL_CURRENCIES = [
  'bif', 'clp', 'djf', 'gnf', 'jpy', 'kmf',
  'krw', 'mga', 'pyg', 'rwf', 'ugx', 'vnd',
  'vuv', 'xaf', 'xof', 'xpf',
];

const THREE_DECIMAL_CURRENCIES = [
  'bhd', 'jod', 'kwd', 'omr', 'tnd',
];

@Injectable()
export class PayoutService {
  constructor(private readonly prisma: PrismaService) {}

  private getCurrencyExponent(currency: string): number {
    const code = currency.toLowerCase();

    if (ZERO_DECIMAL_CURRENCIES.includes(code)) return 0;
    if (THREE_DECIMAL_CURRENCIES.includes(code)) return 3;

    return 2;
  }

  private toMinorUnits(value: unknown, currency: string): number {
    const amount = Number(value);
    const exponent = this.getCurrencyExponent(currency);
    const multiplier = 10 ** exponent;
    const result = Math.round(amount * multiplier);

    if (
      !Number.isFinite(amount) ||
      !Number.isSafeInteger(result) ||
      Math.abs(amount * multiplier - result) > 0.000001
    ) {
      throw new Error('Invalid monetary amount.');
    }

    return result;
  }

  private formatMinorUnits(amount: number, currency: string): string {
    const exponent = this.getCurrencyExponent(currency);
    return (amount / 10 ** exponent).toFixed(exponent);
  }

  private async ensureFreelancer(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        status: true,
        emailVerified: true,
      },
    });

    if (
      !user ||
      user.role !== 'FREELANCER' ||
      user.status !== 'ACTIVE' ||
      !user.emailVerified
    ) {
      throw new ForbiddenException(
        'An active, verified freelancer account is required.',
      );
    }

    return user;
  }

  async getPayoutQuote(userId: string, agreementId: string) {
    await this.ensureFreelancer(userId);

    const agreement = await this.prisma.paymentAgreement.findFirst({
      where: {
        id: agreementId,
        freelancerId: userId,
      },
      include: {
        installments: {
          include: {
            transactions: {
              include: {
                refunds: true,
              },
            },
          },
        },
        projectDelivery: true,
        disputes: true,
      },
    });

    if (!agreement) {
      throw new NotFoundException(
        'Payment agreement was not found.',
      );
    }

    const blockers: string[] = [];
    const currency = agreement.currency.toUpperCase();

    if (agreement.status !== 'COMPLETED') {
      blockers.push('The payment agreement is not completed.');
    }

    if (agreement.projectDelivery?.status !== 'COMPLETED') {
      blockers.push('Project delivery has not been completed.');
    }

    if (agreement.installments.length !== 2) {
      blockers.push('The agreement does not have the expected two installments.');
    }

    const activeDisputes = agreement.disputes.filter((dispute) =>
      ['OPEN', 'UNDER_REVIEW', 'AWAITING_RESPONSE'].includes(dispute.status),
    );

    if (activeDisputes.length > 0) {
      blockers.push('An active payment dispute is preventing payout.');
    }

    const unresolvedDisputeExecutions = agreement.disputes.filter(
      (dispute) =>
        dispute.status === 'RESOLVED' &&
        (
          dispute.resolutionExecutionStatus === null ||
          ['PENDING', 'PROCESSING', 'FAILED'].includes(
            dispute.resolutionExecutionStatus,
          )
        ),
    );

    if (unresolvedDisputeExecutions.length > 0) {
      blockers.push(
        'A dispute resolution payment action is not successfully completed.',
      );
    }

    const totalMinor = this.toMinorUnits(
      agreement.totalAmount,
      currency,
    );

    const freelancerGrossMinor = this.toMinorUnits(
      agreement.freelancerGrossAmount,
      currency,
    );

    const installmentAmounts = agreement.installments.map((installment) => ({
      installment,
      amountMinor: this.toMinorUnits(installment.amount, currency),
    }));

    const installmentTotalMinor = installmentAmounts.reduce(
      (sum, item) => sum + item.amountMinor,
      0,
    );

    if (installmentTotalMinor !== totalMinor) {
      blockers.push(
        'Installment amounts do not reconcile with the agreement total.',
      );
    }

    const orderedInstallments = [...installmentAmounts].sort((a, b) => {
      const order = { UPFRONT_40: 0, COMPLETION_60: 1 };
      return order[a.installment.stage] - order[b.installment.stage];
    });

    let totalProcessingFeeMinor = 0;
    let allProcessingFeesKnown = true;
    let totalSuccessfulTransactionMinor = 0;

    const installmentData = orderedInstallments.map(
      ({ installment, amountMinor }) => {
        if (installment.status !== 'RELEASED') {
          blockers.push(
            `${installment.stage} installment has not been released.`,
          );
        }

        const successfulTransactions =
          installment.transactions.filter(
            (transaction) => transaction.status === 'SUCCEEDED',
          );

        if (successfulTransactions.length === 0) {
          allProcessingFeesKnown = false;
          blockers.push(
            `${installment.stage} has no confirmed successful payment transaction.`,
          );
        }

        let successfulAmountMinor = 0;
        let processingFeeMinor = 0;
        let processingFeeKnown = successfulTransactions.length > 0;

        for (const transaction of successfulTransactions) {
          const transactionCurrency = transaction.currency.toUpperCase();

          if (transactionCurrency !== currency) {
            blockers.push(
              `${installment.stage} contains a transaction with a mismatched currency.`,
            );
          }

          successfulAmountMinor += this.toMinorUnits(
            transaction.amount,
            currency,
          );

          if (
            transaction.processingFeeAmount === null ||
            transaction.processingFeeCurrency?.toUpperCase() !== currency
          ) {
            processingFeeKnown = false;
            allProcessingFeesKnown = false;
          } else {
            processingFeeMinor += this.toMinorUnits(
              transaction.processingFeeAmount,
              currency,
            );
          }

          const pendingOrCompletedRefunds =
            transaction.refunds.filter((refund) =>
              ['REQUESTED', 'PROCESSING', 'SUCCEEDED'].includes(
                refund.status,
              ),
            );

          if (pendingOrCompletedRefunds.length > 0) {
            blockers.push(
              `${installment.stage} has a requested, processing, or completed refund. Payout is held until refund allocation rules are resolved.`,
            );
          }
        }

        totalSuccessfulTransactionMinor += successfulAmountMinor;
        totalProcessingFeeMinor += processingFeeMinor;

        if (successfulAmountMinor !== amountMinor) {
          blockers.push(
            `${installment.stage} successful payment total does not match its installment amount.`,
          );
        }

        return {
          installment,
          amountMinor,
          successfulTransactions,
          successfulAmountMinor,
          processingFeeMinor,
          processingFeeKnown,
        };
      },
    );

    if (allProcessingFeesKnown && totalProcessingFeeMinor > freelancerGrossMinor) {
      blockers.push(
        'Total incoming processing fees exceed the freelancer gross entitlement. Admin review is required.',
      );
    }

    if (freelancerGrossMinor <= 0) {
      blockers.push(
        'The freelancer gross entitlement must be greater than zero.',
      );
    }

    let remainingGrossMinor = freelancerGrossMinor;
    let remainingFeeMinor = totalProcessingFeeMinor;

    const installmentQuotes = installmentData.map((item, index) => {
      const grossShareMinor =
        index === installmentData.length - 1
          ? remainingGrossMinor
          : Math.round(
              freelancerGrossMinor * item.amountMinor / totalMinor,
            );

      remainingGrossMinor -= grossShareMinor;

      const feeAllocationMinor =
        (!allProcessingFeesKnown || freelancerGrossMinor <= 0)
          ? null
          : index === installmentData.length - 1
            ? remainingFeeMinor
            : Math.round(
                totalProcessingFeeMinor *
                  grossShareMinor /
                  freelancerGrossMinor,
              );

      if (feeAllocationMinor !== null) {
        remainingFeeMinor -= feeAllocationMinor;
      }

      const amountAfterIncomingFeesMinor =
        feeAllocationMinor === null
          ? null
          : grossShareMinor - feeAllocationMinor;

      return {
        installmentId: item.installment.id,
        stage: item.installment.stage,
        status: item.installment.status,
        grossEntitlement: this.formatMinorUnits(
          grossShareMinor,
          currency,
        ),
        successfulTransactionCount: item.successfulTransactions.length,
        incomingProcessingFees:
          feeAllocationMinor === null
            ? null
            : this.formatMinorUnits(feeAllocationMinor, currency),
        amountAfterIncomingProcessingFees:
          amountAfterIncomingFeesMinor !== null &&
          amountAfterIncomingFeesMinor >= 0
            ? this.formatMinorUnits(
                amountAfterIncomingFeesMinor,
                currency,
              )
            : null,
        processingFeeStatus: allProcessingFeesKnown
          ? 'KNOWN'
          : 'REQUIRES_RECONCILIATION',
      };
    });

    if (totalSuccessfulTransactionMinor !== totalMinor) {
      blockers.push(
        'Successful payment transactions do not reconcile with the full agreement amount.',
      );
    }

    if (!allProcessingFeesKnown) {
      blockers.push(
        'One or more actual incoming payment-processing fees are unknown. Reconcile them before payout.',
      );
    }

    if (
      allProcessingFeesKnown &&
      totalProcessingFeeMinor > freelancerGrossMinor
    ) {
      blockers.push(
        'Total incoming processing fees exceed the freelancer gross entitlement. Admin review is required.',
      );
    }

    const payoutAccounts =
      await this.prisma.freelancerPayoutAccount.findMany({
        where: { userId },
        select: {
          id: true,
          provider: true,
          status: true,
          country: true,
          currency: true,
          payoutsEnabled: true,
          detailsSubmitted: true,
          recipientEmail: true,
        },
      });

    const eligibleAccounts = payoutAccounts.filter(
      (account) =>
        account.status === 'ENABLED' &&
        account.payoutsEnabled === true &&
        account.detailsSubmitted === true &&
        ((account.provider === 'STRIPE') ||
          (account.provider === 'PAYPAL' && Boolean(account.recipientEmail))) &&
        (!account.currency ||
          account.currency.toUpperCase() === currency),
    );

    if (eligibleAccounts.length === 0) {
      blockers.push(
        'No enabled Stripe Connect or PayPal payout destination is available for this currency.',
      );
    }

    const amountAfterIncomingFeesMinor = allProcessingFeesKnown
      ? freelancerGrossMinor - totalProcessingFeeMinor
      : null;

    return {
      agreementId: agreement.id,
      currency,
      agreementStatus: agreement.status,
      deliveryStatus: agreement.projectDelivery?.status ?? null,

      financialBreakdown: {
        projectTotal: this.formatMinorUnits(totalMinor, currency),
        platformCommission: this.formatMinorUnits(
          this.toMinorUnits(agreement.platformCommissionAmount, currency),
          currency,
        ),
        freelancerGrossEntitlement: this.formatMinorUnits(
          freelancerGrossMinor,
          currency,
        ),
        incomingProcessingFees: allProcessingFeesKnown
          ? this.formatMinorUnits(totalProcessingFeeMinor, currency)
          : null,
        amountAfterIncomingProcessingFees:
          amountAfterIncomingFeesMinor !== null &&
          amountAfterIncomingFeesMinor >= 0
            ? this.formatMinorUnits(
                amountAfterIncomingFeesMinor,
                currency,
              )
            : null,
        outgoingPayoutProviderFee: null,
        finalPayoutAmount: null,
      },

      installments: installmentQuotes,

      payoutAccounts: {
        eligible: eligibleAccounts,
        registered: payoutAccounts.length,
      },

      payoutEligibility: {
        eligible:
          blockers.length === 0 &&
          amountAfterIncomingFeesMinor !== null &&
          amountAfterIncomingFeesMinor >= 0,
        blockers: [...new Set(blockers)],
      },

      importantNote:
        'This is a calculation preview only. No payout has been created or transferred. The outgoing payout-provider fee and final payout amount remain unknown until the provider reports the actual fee.',
    };
  }
}




