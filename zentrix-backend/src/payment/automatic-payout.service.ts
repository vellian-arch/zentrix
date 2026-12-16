import { Injectable, NotFoundException } from '@nestjs/common';
import Stripe from 'stripe';
import { createHash } from 'node:crypto';
import {
  PaymentInstallmentStatus,
  PaymentPayoutStatus,
  PaymentProvider,
  PaymentStage,
  Prisma,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const ZERO_DECIMAL = new Set([
  'bif', 'clp', 'djf', 'gnf', 'jpy', 'kmf', 'krw', 'mga', 'pyg',
  'rwf', 'ugx', 'vnd', 'vuv', 'xaf', 'xof', 'xpf',
]);
const THREE_DECIMAL = new Set(['bhd', 'jod', 'kwd', 'omr', 'tnd']);

type PayoutStatus = 'PENDING' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED';

@Injectable()
export class AutomaticPayoutService {
  constructor(private readonly prisma: PrismaService) {}

  private exponent(currency: string): number {
    const code = currency.toLowerCase();
    return ZERO_DECIMAL.has(code) ? 0 : THREE_DECIMAL.has(code) ? 3 : 2;
  }

  private minor(value: unknown, currency: string): number {
    const amount = Number(value);
    const factor = 10 ** this.exponent(currency);
    const result = Math.round(amount * factor);
    if (!Number.isFinite(amount) || !Number.isSafeInteger(result) || Math.abs(amount * factor - result) > 0.000001) {
      throw new Error('Invalid amount in automatic payout calculation.');
    }
    return result;
  }

  private decimal(value: number, currency: string): string {
    return (value / 10 ** this.exponent(currency)).toFixed(this.exponent(currency));
  }

  private hash(value: string, length = 32): string {
    return createHash('sha256').update(value).digest('hex').slice(0, length);
  }

  async executeCompletedAgreement(agreementId: string) {
    if (process.env.PAYMENT_AUTOMATIC_PAYOUTS_ENABLED !== 'true') {
      return { status: 'DISABLED' as const, payouts: [] };
    }

    const agreement = await this.prisma.paymentAgreement.findUnique({
      where: { id: agreementId },
      include: {
        installments: {
          include: {
            transactions: { include: { refunds: true } },
          },
        },
        projectDelivery: true,
        disputes: true,
      },
    });

    if (!agreement) throw new NotFoundException('Payment agreement was not found.');
    if (agreement.status !== 'COMPLETED' || agreement.projectDelivery?.status !== 'COMPLETED') {
      return { status: 'WAITING_FOR_COMPLETION' as const, payouts: [] };
    }
    if (agreement.installments.length !== 2) {
      return { status: 'HELD' as const, reason: 'The agreement does not have its two required installments.', payouts: [] };
    }
    if (agreement.disputes.some((item) =>
      ['OPEN', 'UNDER_REVIEW', 'AWAITING_RESPONSE'].includes(item.status) ||
      (item.status === 'RESOLVED' && item.resolutionExecutionStatus !== 'SUCCEEDED'),
    )) {
      return { status: 'HELD' as const, reason: 'A payment dispute blocks payout.', payouts: [] };
    }

    const currency = agreement.currency.toUpperCase();
    const total = this.minor(agreement.totalAmount, currency);
    const commission = this.minor(agreement.platformCommissionAmount, currency);
    const freelancerGross = this.minor(agreement.freelancerGrossAmount, currency);
    if (commission + freelancerGross !== total || freelancerGross <= 0) {
      return { status: 'HELD' as const, reason: 'The commission and freelancer split does not reconcile to the project total.', payouts: [] };
    }

    const installments = [...agreement.installments].sort((a, b) =>
      (a.stage === PaymentStage.UPFRONT_40 ? 0 : 1) - (b.stage === PaymentStage.UPFRONT_40 ? 0 : 1),
    );
    if (installments[0]?.stage !== PaymentStage.UPFRONT_40 || installments[1]?.stage !== PaymentStage.COMPLETION_60) {
      return { status: 'HELD' as const, reason: 'The installment stages are invalid.', payouts: [] };
    }

    let installmentTotal = 0;
    let incomingFees = 0;
    const plans: Array<{
      installment: (typeof installments)[number];
      transaction: (typeof installments)[number]['transactions'][number];
      grossMinor: number;
      feeMinor: number;
      netMinor: number;
    }> = [];
    let remainingGross = freelancerGross;

    for (let installmentIndex = 0; installmentIndex < installments.length; installmentIndex += 1) {
      const installment = installments[installmentIndex];
      const amountMinor = this.minor(installment.amount, currency);
      installmentTotal += amountMinor;
      if (installment.currency.toUpperCase() !== currency) {
        return { status: 'HELD' as const, reason: 'Installment currency does not match the agreement.', payouts: [] };
      }
      if (installment.status !== PaymentInstallmentStatus.HELD && installment.status !== PaymentInstallmentStatus.RELEASED) {
        return { status: 'HELD' as const, reason: `${installment.stage} payment has not been confirmed.`, payouts: [] };
      }
      const successful = installment.transactions.filter((transaction) => transaction.status === 'SUCCEEDED');
      const successfulAmount = successful.reduce((sum, transaction) => sum + this.minor(transaction.amount, currency), 0);
      if (successful.length === 0 || successfulAmount !== amountMinor) {
        return { status: 'HELD' as const, reason: `${installment.stage} transactions do not reconcile to the installment.`, payouts: [] };
      }

      const stageGross = installmentIndex === installments.length - 1
        ? remainingGross
        : Math.round(freelancerGross * amountMinor / total);
      remainingGross -= stageGross;
      let stageGrossRemaining = stageGross;
      for (let transactionIndex = 0; transactionIndex < successful.length; transactionIndex += 1) {
        const transaction = successful[transactionIndex];
        if (transaction.currency.toUpperCase() !== currency) {
          return { status: 'HELD' as const, reason: `${installment.stage} transaction currency does not match.`, payouts: [] };
        }
        if (
          transaction.processingFeeAmount === null ||
          transaction.processingFeeCurrency?.toUpperCase() !== currency
        ) {
          return { status: 'WAITING_FOR_FEE_RECONCILIATION' as const, payouts: [] };
        }
        if (transaction.refunds.some((refund) => ['REQUESTED', 'PROCESSING', 'SUCCEEDED'].includes(refund.status))) {
          return { status: 'HELD' as const, reason: `${installment.stage} has a refund that blocks payout.`, payouts: [] };
        }

        const transactionMinor = this.minor(transaction.amount, currency);
        const grossMinor = transactionIndex === successful.length - 1
          ? stageGrossRemaining
          : Math.round(stageGross * transactionMinor / amountMinor);
        stageGrossRemaining -= grossMinor;
        const feeMinor = this.minor(transaction.processingFeeAmount, currency);
        const netMinor = grossMinor - feeMinor;
        if (netMinor < 0) {
          return { status: 'HELD' as const, reason: 'Processing fees exceed the freelancer share for an installment.', payouts: [] };
        }
        incomingFees += feeMinor;
        plans.push({ installment, transaction, grossMinor, feeMinor, netMinor });
      }
    }

    if (installmentTotal !== total || incomingFees > freelancerGross) {
      return { status: 'HELD' as const, reason: 'Project payment amounts or fees do not reconcile.', payouts: [] };
    }

    const results = [];
    for (const plan of plans) {
      if (plan.netMinor === 0) {
        return { status: 'HELD' as const, reason: 'A payout amount is zero after processing fees.', payouts: results };
      }
      if (plan.transaction.provider !== PaymentProvider.STRIPE && plan.transaction.provider !== PaymentProvider.PAYPAL) {
        return { status: 'HELD' as const, reason: 'The payment provider does not support automatic payouts.', payouts: results };
      }
      const account = await this.prisma.freelancerPayoutAccount.findUnique({
        where: { userId_provider: { userId: agreement.freelancerId, provider: plan.transaction.provider } },
      });
      if (!account || (account.currency && account.currency.toUpperCase() !== currency)) {
        return { status: 'WAITING_FOR_PAYOUT_ACCOUNT' as const, payouts: results };
      }
      if (account.provider === PaymentProvider.STRIPE && (
        account.status !== 'ENABLED' || !account.providerAccountId ||
        !account.payoutsEnabled || !account.detailsSubmitted
      )) {
        return { status: 'WAITING_FOR_PAYOUT_ACCOUNT' as const, payouts: results };
      }
      if (account.provider === PaymentProvider.PAYPAL && (
        account.status !== 'ENABLED' || !account.recipientEmail || !account.payoutsEnabled || !account.detailsSubmitted
      )) {
        return { status: 'WAITING_FOR_PAYOUT_ACCOUNT' as const, payouts: results };
      }

      const key = `zentrix-auto-${plan.transaction.id}-v1`;
      const payout = await this.prisma.paymentPayout.upsert({
        where: { idempotencyKey: key },
        update: {},
        create: {
          freelancerId: agreement.freelancerId,
          installmentId: plan.installment.id,
          sourceTransactionId: plan.transaction.id,
          payoutAccountId: account.id,
          provider: plan.transaction.provider,
          status: PaymentPayoutStatus.PENDING,
          amount: this.decimal(plan.grossMinor, currency),
          currency,
          providerFeeAmount: null,
          netAmount: this.decimal(plan.netMinor, currency),
          idempotencyKey: key,
          processedAt: new Date(),
          requestData: {
            agreementId,
            installmentId: plan.installment.id,
            sourceTransactionId: plan.transaction.id,
            grossEntitlement: this.decimal(plan.grossMinor, currency),
            incomingProcessingFee: this.decimal(plan.feeMinor, currency),
            netAmount: this.decimal(plan.netMinor, currency),
          } as Prisma.InputJsonValue,
        },
      });
      if (
        payout.status === PaymentPayoutStatus.SUCCEEDED ||
        (payout.status === PaymentPayoutStatus.PROCESSING && payout.providerReference)
      ) {
        results.push(payout);
        continue;
      }
      await this.prisma.paymentPayout.update({
        where: { id: payout.id },
        data: {
          status: PaymentPayoutStatus.PROCESSING,
          processedAt: new Date(),
          failureCode: null,
          failureMessage: null,
        },
      });

      try {
        const next = plan.transaction.provider === PaymentProvider.STRIPE
          ? await this.createStripeTransfer(payout, plan.transaction, account.providerAccountId!, plan.netMinor, currency)
          : await this.createPayPalPayout(payout, account.recipientEmail!, plan.netMinor, currency);
        results.push(next);
        if (next.status === PaymentPayoutStatus.FAILED) {
          return { status: 'FAILED' as const, payouts: results };
        }
      } catch (error) {
        await this.prisma.paymentPayout.update({
          where: { id: payout.id },
          data: {
            status: PaymentPayoutStatus.FAILED,
            failureCode: 'PROVIDER_PAYOUT_FAILED',
            failureMessage: error instanceof Error ? error.message.slice(0, 500) : 'Payout provider request failed.',
            responseData: { retryRequired: true } as Prisma.InputJsonValue,
          },
        });
        throw error;
      }
    }

    await this.prisma.paymentInstallment.updateMany({
      where: {
        agreementId,
        status: PaymentInstallmentStatus.HELD,
      },
      data: { status: PaymentInstallmentStatus.RELEASED, releasedAt: new Date() },
    });
    return { status: 'SUBMITTED' as const, payouts: results };
  }

  private async createStripeTransfer(
    payout: any,
    transaction: any,
    destination: string,
    amount: number,
    currency: string,
  ) {
    const apiKey = process.env.STRIPE_SECRET_KEY;
    if (!apiKey) throw new Error('Stripe secret key is not configured for payouts.');
    const stripe = new Stripe(apiKey);
    if (!transaction.providerReference) throw new Error('Stripe checkout reference is missing.');
    const session = await stripe.checkout.sessions.retrieve(transaction.providerReference, { expand: ['payment_intent'] });
    let intent = session.payment_intent;
    if (typeof intent === 'string') intent = await stripe.paymentIntents.retrieve(intent, { expand: ['latest_charge'] });
    if (!intent || typeof intent === 'string' || intent.status !== 'succeeded' || intent.currency.toUpperCase() !== currency) {
      throw new Error('Stripe payment is not in a transferable state.');
    }
    const latestCharge = intent.latest_charge;
    const chargeId = typeof latestCharge === 'string' ? latestCharge : latestCharge?.id;
    if (!chargeId) throw new Error('Stripe charge reference is missing for the confirmed payment.');

    const transfer = await stripe.transfers.create({
      amount,
      currency: currency.toLowerCase(),
      destination,
      source_transaction: chargeId,
      transfer_group: `zentrix-${payout.installmentId}`,
      metadata: {
        zentrixPayoutId: payout.id,
        zentrixAgreementId: String((payout.requestData as any)?.agreementId ?? ''),
        zentrixSourceTransactionId: transaction.id,
      },
    }, { idempotencyKey: payout.idempotencyKey });

    return this.prisma.paymentPayout.update({
      where: { id: payout.id },
      data: {
        status: PaymentPayoutStatus.SUCCEEDED,
        providerReference: transfer.id,
        netAmount: this.decimal(amount, currency),
        failureCode: null,
        failureMessage: null,
        responseData: { transferId: transfer.id, transferStatus: 'created' } as Prisma.InputJsonValue,
        completedAt: new Date(),
      },
    });
  }

  private async createPayPalPayout(payout: any, recipientEmail: string, amount: number, currency: string) {
    const clientId = process.env.PAYPAL_CLIENT_ID;
    const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
    if (!clientId || !clientSecret) throw new Error('PayPal credentials are not configured for payouts.');
    const environment = process.env.PAYPAL_ENVIRONMENT?.toLowerCase() || 'sandbox';
    if (environment !== 'sandbox' && environment !== 'live') throw new Error('PAYPAL_ENVIRONMENT must be sandbox or live.');
    const baseUrl = environment === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const tokenResponse = await fetch(`${baseUrl}/v1/oauth2/token`, {
      method: 'POST',
      headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=client_credentials',
    });
    const tokenData = await tokenResponse.json() as { access_token?: string };
    if (!tokenResponse.ok || !tokenData.access_token) throw new Error('PayPal payout authentication failed.');

    const requestId = this.hash(payout.idempotencyKey, 32);
    const senderBatchId = this.hash(`batch:${payout.idempotencyKey}`, 30);
    const response = await fetch(`${baseUrl}/v1/payments/payouts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        'Content-Type': 'application/json',
        'PayPal-Request-Id': requestId,
        Prefer: 'return=representation',
      },
      body: JSON.stringify({
        sender_batch_header: {
          sender_batch_id: senderBatchId,
          email_subject: 'You have a ZENTRIX freelancer payout',
          email_message: 'Your approved project payout has been sent by ZENTRIX.',
        },
        items: [{
          recipient_type: 'EMAIL',
          receiver: recipientEmail,
          amount: { value: this.decimal(amount, currency), currency: currency.toUpperCase() },
          note: 'Approved ZENTRIX project payout',
          sender_item_id: payout.id,
        }],
      }),
    });
    const result = await response.json() as {
      name?: string;
      message?: string;
      batch_header?: { payout_batch_id?: string; batch_status?: string };
      items?: Array<{ payout_item_id?: string; transaction_status?: string; payout_item_fee?: { value?: string; currency?: string } }>;
    };
    const batch = result.batch_header;
    if (!response.ok || !batch?.payout_batch_id) {
      throw new Error(result.message || result.name || 'PayPal payout request failed.');
    }

    const firstItem = result.items?.[0];
    const providerStatus = (firstItem?.transaction_status ?? batch.batch_status)?.toUpperCase();
    const mapped: PayoutStatus = providerStatus === 'SUCCESS' || providerStatus === 'SUCCEEDED'
      ? 'SUCCEEDED'
      : ['DENIED', 'CANCELED', 'CANCELLED', 'FAILED', 'RETURNED', 'REFUNDED'].includes(providerStatus ?? '')
        ? 'FAILED'
        : 'PROCESSING';
    return this.prisma.paymentPayout.update({
      where: { id: payout.id },
      data: {
        status: mapped,
        providerReference: batch.payout_batch_id,
        providerFeeAmount: firstItem?.payout_item_fee?.value ?? null,
        providerFeeCurrency: firstItem?.payout_item_fee?.currency?.toUpperCase() ?? null,
        netAmount: this.decimal(amount, currency),
        failureCode: mapped === 'FAILED' ? providerStatus : null,
        failureMessage: mapped === 'FAILED' ? 'PayPal declined the payout batch.' : null,
        responseData: {
          payoutBatchId: batch.payout_batch_id,
          payoutItemId: firstItem?.payout_item_id ?? null,
          providerStatus,
        } as Prisma.InputJsonValue,
        completedAt: mapped === 'SUCCEEDED' ? new Date() : null,
      },
    });
  }

  async reconcilePayPalPayoutEvent(eventType: string, resource: any) {
    const batchId = resource?.payout_batch_id ?? resource?.batch_header?.payout_batch_id ?? resource?.id;
    const itemId = resource?.payout_item_id ?? resource?.id;
    const senderItemId = resource?.payout_item?.sender_item_id ?? resource?.sender_item_id;

    let payout = typeof batchId === 'string'
      ? await this.prisma.paymentPayout.findFirst({
          where: { provider: PaymentProvider.PAYPAL, providerReference: batchId },
        })
      : null;
    if (!payout && typeof senderItemId === 'string') {
      payout = await this.prisma.paymentPayout.findUnique({ where: { id: senderItemId } });
    }
    if (!payout && typeof itemId === 'string') {
      const pending = await this.prisma.paymentPayout.findMany({
        where: {
          provider: PaymentProvider.PAYPAL,
          status: { in: [PaymentPayoutStatus.PENDING, PaymentPayoutStatus.PROCESSING] },
        },
      });
      payout = pending.find((item: any) => (item.responseData as any)?.payoutItemId === itemId) ?? null;
    }
    if (!payout) return;

    let providerStatus = eventType.split('.').at(-1)?.toUpperCase();
    let fee = resource?.payout_item_fee;
    if (eventType.startsWith('PAYMENT.PAYOUTSBATCH.')) {
      const clientId = process.env.PAYPAL_CLIENT_ID;
      const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
      const environment = process.env.PAYPAL_ENVIRONMENT?.toLowerCase() || 'sandbox';
      if (!clientId || !clientSecret || !batchId) {
        throw new Error('PayPal payout status cannot be reconciled without credentials and a batch ID.');
      }
      const baseUrl = environment === 'live'
        ? 'https://api-m.paypal.com'
        : 'https://api-m.sandbox.paypal.com';
      const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
      const tokenResponse = await fetch(`${baseUrl}/v1/oauth2/token`, {
        method: 'POST',
        headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'grant_type=client_credentials',
      });
      const tokenData = await tokenResponse.json() as { access_token?: string };
      if (!tokenResponse.ok || !tokenData.access_token) {
        throw new Error('PayPal payout status authentication failed.');
      }
      const statusResponse = await fetch(`${baseUrl}/v1/payments/payouts/${encodeURIComponent(batchId)}`, {
        headers: { Authorization: `Bearer ${tokenData.access_token}`, 'Content-Type': 'application/json' },
      });
      const batchDetails = await statusResponse.json() as any;
      if (!statusResponse.ok) throw new Error('PayPal payout batch status could not be retrieved.');
      const item = batchDetails.items?.find((candidate: any) => candidate.payout_item?.sender_item_id === payout.id)
        ?? batchDetails.items?.[0];
      providerStatus = item?.transaction_status ?? batchDetails.batch_header?.batch_status;
      fee = item?.payout_item_fee ?? fee;
    }

    const normalized = providerStatus?.toUpperCase();
    const mapped: PayoutStatus = normalized === 'SUCCEEDED' || normalized === 'SUCCESS'
      ? 'SUCCEEDED'
      : ['FAILED', 'DENIED', 'CANCELED', 'CANCELLED', 'RETURNED', 'REFUNDED'].includes(normalized ?? '')
        ? 'FAILED'
        : 'PROCESSING';
    await this.prisma.paymentPayout.update({
      where: { id: payout.id },
      data: {
        status: mapped,
        ...(typeof fee?.value === 'string' ? { providerFeeAmount: fee.value } : {}),
        ...(typeof (fee?.currency ?? fee?.currency_code) === 'string'
          ? { providerFeeCurrency: (fee.currency ?? fee.currency_code).toUpperCase() }
          : {}),
        ...(mapped === 'SUCCEEDED' ? { completedAt: new Date() } : {}),
        ...(mapped === 'FAILED' ? {
          failureCode: normalized ?? 'PAYOUT_FAILED',
          failureMessage: 'PayPal reported that the payout did not complete.',
        } : {}),
        responseData: {
          ...(typeof payout.responseData === 'object' && payout.responseData ? payout.responseData as object : {}),
          lastWebhookEvent: eventType,
          lastProviderStatus: normalized,
        } as Prisma.InputJsonValue,
      },
    });
    if (mapped === 'FAILED') {
      await this.prisma.paymentInstallment.updateMany({
        where: { id: payout.installmentId, status: PaymentInstallmentStatus.RELEASED },
        data: { status: PaymentInstallmentStatus.HELD, releasedAt: null },
      });
    }
  }
}
