import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import Stripe from 'stripe';

import {
  PaymentProvider,
  PaymentWebhookEventStatus,
  PaymentTransactionStatus,
  PaymentInstallmentStatus,
  PaymentRefundStatus,
  PaymentStage,
  ProjectDeliveryStatus,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';
import { AutomaticPayoutService } from './automatic-payout.service.js';

@Injectable()
export class PaymentWebhookService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly automaticPayouts: AutomaticPayoutService,
  ) {}

  private async tryAutomaticPayout(transactionId: string) {
    const transaction = await this.prisma.paymentTransaction.findUnique({
      where: { id: transactionId },
      select: { installment: { select: { agreementId: true } } },
    });
    const agreementId = transaction?.installment?.agreementId;
    if (agreementId) {
      return this.automaticPayouts.executeCompletedAgreement(agreementId);
    }
    return undefined;
  }

  // ============================================================
  // STRIPE WEBHOOK
  // ============================================================

  async handleStripeWebhook(rawBody: Buffer, signature: string) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    const apiKey = process.env.STRIPE_SECRET_KEY;

    if (!secret || !apiKey) {
      throw new InternalServerErrorException(
        'Stripe webhook configuration is incomplete.',
      );
    }

    let event: Stripe.Event;

    try {
      event = new Stripe(apiKey).webhooks.constructEvent(
        rawBody,
        signature,
        secret,
      );
    } catch {
      throw new BadRequestException(
        'Stripe webhook signature verification failed.',
      );
    }

    return this.processVerifiedEvent(
      PaymentProvider.STRIPE,
      event.id,
      event.type,
      () => this.processStripeEvent(event),
    );
  }

  // ============================================================
  // PAYPAL WEBHOOK
  // ============================================================

  async handlePayPalWebhook(
    rawBody: Buffer,
    headers: Record<string, string>,
  ) {
    const clientId = process.env.PAYPAL_CLIENT_ID;
    const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
    const webhookId = process.env.PAYPAL_WEBHOOK_ID;

    if (!clientId || !clientSecret || !webhookId) {
      throw new InternalServerErrorException(
        'PayPal webhook configuration is incomplete.',
      );
    }

    let event: any;

    try {
      event = JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw new BadRequestException(
        'Invalid PayPal webhook payload.',
      );
    }

    if (
      !event ||
      typeof event.id !== 'string' ||
      typeof event.event_type !== 'string'
    ) {
      throw new BadRequestException(
        'PayPal webhook event is missing required identifiers.',
      );
    }

    const requiredHeaders = [
      'paypal-auth-algo',
      'paypal-cert-url',
      'paypal-transmission-id',
      'paypal-transmission-sig',
      'paypal-transmission-time',
    ];

    for (const header of requiredHeaders) {
      if (!headers[header]) {
        throw new BadRequestException(
          `Missing PayPal header: ${header}`,
        );
      }
    }

    const environment =
      process.env.PAYPAL_ENVIRONMENT?.toLowerCase() || 'sandbox';

    if (environment !== 'sandbox' && environment !== 'live') {
      throw new InternalServerErrorException(
        'PAYPAL_ENVIRONMENT must be sandbox or live.',
      );
    }

    const baseUrl =
      environment === 'live'
        ? 'https://api-m.paypal.com'
        : 'https://api-m.sandbox.paypal.com';

    try {
      const credentials = Buffer.from(
        `${clientId}:${clientSecret}`,
      ).toString('base64');

      const tokenResponse = await fetch(
        `${baseUrl}/v1/oauth2/token`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${credentials}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: 'grant_type=client_credentials',
        },
      );

      if (!tokenResponse.ok) {
        throw new Error('PayPal authentication failed.');
      }

      const tokenData = (await tokenResponse.json()) as {
        access_token?: string;
      };

      if (!tokenData.access_token) {
        throw new Error('PayPal access token was not returned.');
      }

      const verificationResponse = await fetch(
        `${baseUrl}/v1/notifications/verify-webhook-signature`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            auth_algo: headers['paypal-auth-algo'],
            cert_url: headers['paypal-cert-url'],
            transmission_id: headers['paypal-transmission-id'],
            transmission_sig: headers['paypal-transmission-sig'],
            transmission_time: headers['paypal-transmission-time'],
            webhook_id: webhookId,
            webhook_event: event,
          }),
        },
      );

      if (!verificationResponse.ok) {
        throw new Error('PayPal webhook verification failed.');
      }

      const verification = (await verificationResponse.json()) as {
        verification_status?: string;
      };

      if (verification.verification_status !== 'SUCCESS') {
        throw new BadRequestException(
          'PayPal webhook signature verification failed.',
        );
      }
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Unable to verify the PayPal webhook.',
      );
    }

    return this.processVerifiedEvent(
      PaymentProvider.PAYPAL,
      event.id,
      event.event_type,
      () => this.processPayPalEvent(event),
    );
  }

  // ============================================================
  // WEBHOOK EVENT RECORDING AND DUPLICATE PROTECTION
  // ============================================================

  private async processVerifiedEvent(
    provider: PaymentProvider,
    eventId: string,
    eventType: string,
    processor: () => Promise<void>,
  ) {
    let savedEvent =
      await this.prisma.paymentWebhookEvent.findUnique({
        where: {
          provider_eventId: {
            provider,
            eventId,
          },
        },
      });

    if (!savedEvent) {
      try {
        savedEvent =
          await this.prisma.paymentWebhookEvent.create({
            data: {
              provider,
              eventId,
              eventType,
              status: PaymentWebhookEventStatus.RECEIVED,
            },
          });
      } catch {
        savedEvent =
          await this.prisma.paymentWebhookEvent.findUnique({
            where: {
              provider_eventId: {
                provider,
                eventId,
              },
            },
          });

        if (!savedEvent) {
          throw new InternalServerErrorException(
            'Unable to record the verified payment event.',
          );
        }
      }
    }

    if (savedEvent.eventType !== eventType) {
      throw new ConflictException(
        'Webhook event identifier does not match its recorded event type.',
      );
    }

    if (
      savedEvent.status === PaymentWebhookEventStatus.PROCESSED
    ) {
      return {
        received: true,
        duplicate: true,
        status: savedEvent.status,
      };
    }

    // Allow recovery when an earlier worker crashed while processing.
    // Events still processing within five minutes are left alone.
    const staleBefore = new Date(Date.now() - 5 * 60 * 1000);

    if (
      savedEvent.status === PaymentWebhookEventStatus.PROCESSING &&
      savedEvent.updatedAt >= staleBefore
    ) {
      return {
        received: true,
        duplicate: true,
        status: savedEvent.status,
      };
    }

    // Atomic claim prevents two workers from normally processing
    // the same event at the same time.
    const claim =
      await this.prisma.paymentWebhookEvent.updateMany({
        where: {
          id: savedEvent.id,
          OR: [
            {
              status: {
                in: [
                  PaymentWebhookEventStatus.RECEIVED,
                  PaymentWebhookEventStatus.FAILED,
                ],
              },
            },
            {
              status: PaymentWebhookEventStatus.PROCESSING,
              updatedAt: {
                lt: staleBefore,
              },
            },
          ],
        },
        data: {
          status: PaymentWebhookEventStatus.PROCESSING,
          attempts: {
            increment: 1,
          },
          lastError: null,
        },
      });

    if (claim.count === 0) {
      return {
        received: true,
        duplicate: true,
      };
    }

    try {
      await processor();

      await this.prisma.paymentWebhookEvent.update({
        where: {
          id: savedEvent.id,
        },
        data: {
          status: PaymentWebhookEventStatus.PROCESSED,
          processedAt: new Date(),
          lastError: null,
        },
      });

      return {
        received: true,
        duplicate: false,
        processed: true,
      };
    } catch (error) {
      await this.prisma.paymentWebhookEvent.update({
        where: {
          id: savedEvent.id,
        },
        data: {
          status: PaymentWebhookEventStatus.FAILED,
          lastError:
            error instanceof Error
              ? error.message.substring(0, 2000)
              : 'Unknown webhook processing error.',
        },
      });

      throw error;
    }
  }

  // ============================================================
  // STRIPE EVENT PROCESSING
  // ============================================================

  private async processStripeEvent(event: Stripe.Event) {
    const object = event.data.object as any;

    // Reconcile asynchronous Stripe refund updates.
    if (
      event.type === 'refund.created' ||
      event.type === 'refund.updated'
    ) {
      await this.applyProviderRefundUpdate(
        PaymentProvider.STRIPE,
        object.id,
        object.metadata?.refundId,
        object.status,
        object.amount,
        object.currency,
        object.failure_reason,
      );

      return;
    }

    // Successful Checkout payment.
    if (
      event.type === 'checkout.session.completed' ||
      event.type === 'checkout.session.async_payment_succeeded'
    ) {
      if (object.payment_status !== 'paid') {
        return;
      }

      const transactionId = object.metadata?.transactionId;

      if (!transactionId || !object.id) {
        throw new BadRequestException(
          'Stripe checkout event is missing transaction metadata.',
        );
      }

      const transaction =
        await this.prisma.paymentTransaction.findUnique({
          where: {
            id: transactionId,
          },
        });

      if (
        !transaction ||
        transaction.provider !== PaymentProvider.STRIPE
      ) {
        throw new NotFoundException(
          'Matching Stripe payment transaction was not found.',
        );
      }

      if (transaction.providerReference !== object.id) {
        throw new ConflictException(
          'Stripe checkout session does not match the stored transaction.',
        );
      }

      const expectedAmount = this.toMinorUnits(
        Number(transaction.amount),
        transaction.currency,
      );

      if (
        object.amount_total !== expectedAmount ||
        object.currency?.toLowerCase() !==
          transaction.currency.toLowerCase()
      ) {
        throw new ConflictException(
          'Stripe payment amount or currency does not match the installment.',
        );
      }

      await this.markTransactionSuccessful(
        transaction.id,
        PaymentProvider.STRIPE,
      );

      const stripeFee = await this.getStripeProcessingFee(
        object.payment_intent,
        transaction.currency,
      );

      if (stripeFee) {
        await this.saveProviderProcessingFee(
          transaction.id,
          stripeFee.currency,
          stripeFee.fee,
          stripeFee.net,
        );
      }
      await this.tryAutomaticPayout(transaction.id);

      return;
    }

    // Failed or expired Checkout session.
    if (
      event.type === 'checkout.session.async_payment_failed' ||
      event.type === 'checkout.session.expired'
    ) {
      const transactionId = object.metadata?.transactionId;

      if (!transactionId) {
        return;
      }

      const transaction =
        await this.prisma.paymentTransaction.findUnique({
          where: {
            id: transactionId,
          },
        });

      if (
        !transaction ||
        transaction.provider !== PaymentProvider.STRIPE
      ) {
        throw new NotFoundException(
          'Matching Stripe payment transaction was not found.',
        );
      }

      if (
        object.id &&
        transaction.providerReference !== object.id
      ) {
        throw new ConflictException(
          'Stripe checkout session does not match the stored transaction.',
        );
      }

      await this.markTransactionFailedOrCancelled(
        transactionId,
        PaymentProvider.STRIPE,
        event.type === 'checkout.session.expired'
          ? 'CANCELLED'
          : 'FAILED',
        event.type,
      );

      return;
    }

    // Failed PaymentIntent.
    if (event.type === 'payment_intent.payment_failed') {
      const transactionId = object.metadata?.transactionId;

      if (!transactionId) {
        return;
      }

      await this.markTransactionFailedOrCancelled(
        transactionId,
        PaymentProvider.STRIPE,
        'FAILED',
        event.type,
      );
    }
  }

  // ============================================================
  // PAYPAL EVENT PROCESSING
  // ============================================================

  private async processPayPalEvent(event: any) {
    const eventType = event.event_type;
    const resource = event.resource ?? {};

    if (eventType.startsWith('PAYMENT.PAYOUTS-ITEM.') || eventType.startsWith('PAYMENT.PAYOUTSBATCH.')) {
      await this.automaticPayouts.reconcilePayPalPayoutEvent(eventType, resource);
      return;
    }

    // Order approval is not proof of successful payment.
    if (eventType === 'CHECKOUT.ORDER.APPROVED') {
      return;
    }

    // PayPal refund events are reconciled using the provider refund ID.
    if (eventType === 'PAYMENT.CAPTURE.REFUNDED') {
      const refundCurrency = resource.amount?.currency_code;

      await this.applyProviderRefundUpdate(
        PaymentProvider.PAYPAL,
        resource.id,
        undefined,
        resource.status || 'COMPLETED',
        resource.amount?.value !== undefined && refundCurrency
          ? this.toMinorUnits(
              Number(resource.amount.value),
              refundCurrency,
            )
          : undefined,
        refundCurrency,
        resource.status_details?.reason,
      );

      return;
    }

    // Capture reversals are handled after transaction correlation below.
const supportedTypes = [
      'PAYMENT.CAPTURE.COMPLETED',
      'PAYMENT.CAPTURE.PENDING',
      'PAYMENT.CAPTURE.DENIED',
      'PAYMENT.CAPTURE.REFUNDED',
      'PAYMENT.CAPTURE.REVERSED',
    ];

    if (!supportedTypes.includes(eventType)) {
      return;
    }

    const transactionId =
      typeof resource.custom_id === 'string'
        ? resource.custom_id
        : undefined;

    const orderId =
      resource.supplementary_data?.related_ids?.order_id;

    let transaction = null;

    // Prefer the transaction ID if PayPal supplies custom_id.
    if (transactionId) {
      transaction =
        await this.prisma.paymentTransaction.findUnique({
          where: {
            id: transactionId,
          },
        });
    }

    // PayPal capture events may not include custom_id.
    // In that case, correlate using the stored PayPal order ID.
    if (!transaction && typeof orderId === 'string') {
      transaction =
        await this.prisma.paymentTransaction.findFirst({
          where: {
            provider: PaymentProvider.PAYPAL,
            providerReference: orderId,
          },
        });
    }

    if (
      !transaction ||
      transaction.provider !== PaymentProvider.PAYPAL
    ) {
      throw new NotFoundException(
        'Matching PayPal payment transaction was not found.',
      );
    }

    if (
      transactionId &&
      transaction.id !== transactionId
    ) {
      throw new ConflictException(
        'PayPal transaction reference does not match the stored transaction.',
      );
    }

    if (
      typeof orderId === 'string' &&
      transaction.providerReference !== orderId
    ) {
      throw new ConflictException(
        'PayPal order does not match the stored transaction.',
      );
    }

    // Successful capture.
    if (eventType === 'PAYMENT.CAPTURE.COMPLETED') {
      const expectedAmount = this.formatAmount(
        Number(transaction.amount),
        transaction.currency,
      );

      if (
        resource.status !== 'COMPLETED' ||
        resource.amount?.value !== expectedAmount ||
        resource.amount?.currency_code?.toLowerCase() !==
          transaction.currency.toLowerCase()
      ) {
        throw new ConflictException(
          'PayPal capture amount, currency, or status does not match the installment.',
        );
      }

      await this.markTransactionSuccessful(
        transaction.id,
        PaymentProvider.PAYPAL,
      );

      const breakdown = resource.seller_receivable_breakdown;
      const paypalFee = breakdown?.paypal_fee;
      const paypalNet = breakdown?.net_amount;

      const feeCurrency = paypalFee?.currency_code;
      const netCurrency = paypalNet?.currency_code;

      if (
        typeof paypalFee?.value === 'string' &&
        typeof feeCurrency === 'string' &&
        feeCurrency.toUpperCase() === transaction.currency.toUpperCase()
      ) {
        const netAmount =
          typeof paypalNet?.value === 'string' &&
          typeof netCurrency === 'string' &&
          netCurrency.toUpperCase() === transaction.currency.toUpperCase()
            ? paypalNet.value
            : undefined;

        await this.saveProviderProcessingFee(
          transaction.id,
          feeCurrency,
          paypalFee.value,
          netAmount,
        );
      }
      await this.tryAutomaticPayout(transaction.id);

      return;
    }

    // Pending capture is not yet successful.
    if (eventType === 'PAYMENT.CAPTURE.PENDING') {
      return;
    }

    // A reversal indicates that the captured payment was reversed.
    if (eventType === 'PAYMENT.CAPTURE.REVERSED') {
      await this.markTransactionReversed(
        transaction.id,
        transaction.installmentId,
        PaymentProvider.PAYPAL,
      );

      return;
    }

    // A refund event can represent a partial refund.
    // Do not mark the entire installment refunded without
    // checking the total refunded amount against the original capture.
    if (eventType === 'PAYMENT.CAPTURE.REFUNDED') {
      return;
    }

    // Denied capture.
    if (eventType === 'PAYMENT.CAPTURE.DENIED') {
      await this.markTransactionFailedOrCancelled(
        transaction.id,
        PaymentProvider.PAYPAL,
        'FAILED',
        eventType,
      );
    }
  }

  // ============================================================
  // MARK TRANSACTION SUCCESSFUL
  // ============================================================

  private async markTransactionSuccessful(
    transactionId: string,
    provider: PaymentProvider,
  ) {
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      const transaction =
        await tx.paymentTransaction.findUnique({
          where: {
            id: transactionId,
          },
        });

      if (!transaction || transaction.provider !== provider) {
        throw new NotFoundException(
          'Payment transaction was not found.',
        );
      }

      if (
        transaction.status === PaymentTransactionStatus.SUCCEEDED
      ) {
        return;
      }

      if (
        transaction.status === PaymentTransactionStatus.REFUNDED ||
        transaction.status === PaymentTransactionStatus.CANCELLED
      ) {
        throw new ConflictException(
          'This payment transaction can no longer be marked successful.',
        );
      }

      const updated =
        await tx.paymentTransaction.updateMany({
          where: {
            id: transactionId,
            provider,
            status: {
              in: [
                PaymentTransactionStatus.INITIATED,
                PaymentTransactionStatus.PENDING,
              ],
            },
          },
          data: {
            status: PaymentTransactionStatus.SUCCEEDED,
            completedAt: now,
          },
        });

      if (updated.count === 0) {
        const current =
          await tx.paymentTransaction.findUnique({
            where: {
              id: transactionId,
            },
          });

        if (
          current?.status !== PaymentTransactionStatus.SUCCEEDED
        ) {
          throw new ConflictException(
            'Payment transaction status changed before confirmation.',
          );
        }

        return;
      }

            await tx.paymentInstallment.update({
        where: {
          id: transaction.installmentId,
        },
        data: {
          status: PaymentInstallmentStatus.HELD,
          paidAt: now,
        },
      });

      const installment = await tx.paymentInstallment.findUniqueOrThrow({
        where: {
          id: transaction.installmentId,
        },
        select: {
          stage: true,
          agreementId: true,
        },
      });

      if (installment.stage === PaymentStage.UPFRONT_40) {
        const deliveryUpdate = await tx.projectDelivery.updateMany({
          where: {
            agreementId: installment.agreementId,
            status: ProjectDeliveryStatus.WAITING_FOR_UPFRONT_PAYMENT,
          },
          data: {
            status: ProjectDeliveryStatus.IN_PROGRESS,
            startedAt: now,
          },
        });

        if (deliveryUpdate.count !== 1) {
          const delivery = await tx.projectDelivery.findUnique({
            where: {
              agreementId: installment.agreementId,
            },
            select: {
              status: true,
            },
          });

          if (delivery?.status !== ProjectDeliveryStatus.IN_PROGRESS) {
            throw new ConflictException(
              'The upfront payment was confirmed, but project delivery could not be started.',
            );
          }
        }
      }   
      if (installment.stage === PaymentStage.COMPLETION_60) {
        const agreement = await tx.paymentAgreement.findUnique({
          where: {
            id: installment.agreementId,
          },
          select: {
            status: true,
          },
        });

        if (!agreement) {
          throw new NotFoundException(
            'The payment agreement associated with this installment was not found.',
          );
        }

        // Preserve provider-confirmed captures during disputes.
        // The installment remains HELD; delivery and agreement completion
        // must wait until the dispute is resolved.
        if (agreement.status === 'DISPUTED') {
          return;
        }

        if (agreement.status !== 'ACTIVE') {
          throw new ConflictException(
            'The payment agreement must be active before project completion.',
          );
        }

        const upfrontInstallment = await tx.paymentInstallment.findFirst({
          where: {
            agreementId: installment.agreementId,
            stage: PaymentStage.UPFRONT_40,
          },
          select: {
            status: true,
          },
        });

        if (upfrontInstallment?.status !== PaymentInstallmentStatus.HELD) {
          throw new ConflictException(
            'The upfront installment must remain held before project completion.',
          );
        }

        const deliveryUpdate = await tx.projectDelivery.updateMany({
          where: {
            agreementId: installment.agreementId,
            status: ProjectDeliveryStatus.APPROVED,
          },
          data: {
            status: ProjectDeliveryStatus.COMPLETED,
            completedAt: now,
          },
        });

        if (deliveryUpdate.count !== 1) {
          throw new ConflictException(
            'The approved project delivery could not be marked completed.',
          );
        }

        const agreementUpdate = await tx.paymentAgreement.updateMany({
          where: {
            id: installment.agreementId,
            status: 'ACTIVE',
          },
          data: {
            status: 'COMPLETED',
            completedAt: now,
          },
        });

        if (agreementUpdate.count !== 1) {
          throw new ConflictException(
            'The payment agreement could not be marked completed.',
          );
        }
      }
 });
  }

  private minorUnitsToDecimal(amount: number, currency: string): string {
    const digits =
      new Intl.NumberFormat("en", {
        style: "currency",
        currency: currency.toUpperCase(),
      }).resolvedOptions().maximumFractionDigits ?? 2;

    const absolute = Math.abs(amount);
    const divisor = 10 ** digits;
    const whole = Math.floor(absolute / divisor);
    const fraction = absolute % divisor;
    const sign = amount < 0 ? "-" : "";

    if (digits === 0) {
      return `${sign}${whole}`;
    }

    return `${sign}${whole}.${String(fraction).padStart(digits, "0")}`;
  }

  private async getStripeProcessingFee(
    paymentIntentValue: unknown,
    expectedCurrency: string,
  ): Promise<{ fee: string; net: string; currency: string } | null> {
    const paymentIntentId =
      typeof paymentIntentValue === "string"
        ? paymentIntentValue
        : paymentIntentValue &&
            typeof paymentIntentValue === "object" &&
            "id" in paymentIntentValue &&
            typeof paymentIntentValue.id === "string"
          ? paymentIntentValue.id
          : null;

    const secretKey = process.env.STRIPE_SECRET_KEY;

    if (!paymentIntentId || !secretKey) {
      return null;
    }

    try {
      const stripe = new Stripe(secretKey);

      const intent = await stripe.paymentIntents.retrieve(
        paymentIntentId,
        { expand: ["latest_charge.balance_transaction"] },
      );

      const charge =
        typeof intent.latest_charge === "string"
          ? null
          : intent.latest_charge;

      const balance =
        charge && typeof charge.balance_transaction !== "string"
          ? charge.balance_transaction
          : null;

      if (
        !balance ||
        typeof balance.fee !== "number" ||
        typeof balance.net !== "number"
      ) {
        return null;
      }

      const currency = balance.currency.toUpperCase();

      if (currency !== expectedCurrency.toUpperCase()) {
        return null;
      }

      return {
        fee: this.minorUnitsToDecimal(balance.fee, currency),
        net: this.minorUnitsToDecimal(balance.net, currency),
        currency,
      };
    } catch {
      // A fee lookup failure must never reverse a confirmed payment.
      return null;
    }
  }

  private async saveProviderProcessingFee(
    transactionId: string,
    currency: string,
    feeAmount: string,
    netAmount?: string,
  ): Promise<void> {
    const normalizedCurrency = currency.trim().toUpperCase();
    const normalizedFee = feeAmount.trim();
    const normalizedNet = netAmount?.trim();

    const isValidAmount = (value: string): boolean =>
      /^\d{1,10}(\.\d{1,2})?$/.test(value);

    const toMinorUnits = (value: string): bigint => {
      const [whole, fraction = ''] = value.split('.');
      return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
    };

    if (
      !/^[A-Z]{3}$/.test(normalizedCurrency) ||
      !isValidAmount(normalizedFee)
    ) {
      return;
    }

    if (
      normalizedNet !== undefined &&
      !isValidAmount(normalizedNet)
    ) {
      return;
    }

    const transaction =
      await this.prisma.paymentTransaction.findUnique({
        where: { id: transactionId },
        select: {
          id: true,
          currency: true,
          amount: true,
          status: true,
          provider: true,
        },
      });

    if (
      !transaction ||
      transaction.status !== PaymentTransactionStatus.SUCCEEDED ||
      (transaction.provider !== PaymentProvider.STRIPE &&
        transaction.provider !== PaymentProvider.PAYPAL) ||
      transaction.currency.toUpperCase() !== normalizedCurrency
    ) {
      return;
    }

    const grossMinorUnits = toMinorUnits(
      transaction.amount.toString(),
    );
    const feeMinorUnits = toMinorUnits(normalizedFee);

    if (
      feeMinorUnits > grossMinorUnits ||
      (normalizedNet !== undefined &&
        toMinorUnits(normalizedNet) > grossMinorUnits)
    ) {
      return;
    }

    await this.prisma.paymentTransaction.updateMany({
      where: {
        id: transactionId,
        status: PaymentTransactionStatus.SUCCEEDED,
        processingFeeAmount: null,
      },
      data: {
        processingFeeAmount: normalizedFee,
        processingFeeCurrency: normalizedCurrency,
        ...(normalizedNet !== undefined
          ? { providerNetAmount: normalizedNet }
          : {}),
      },
    });
  }
  // ============================================================
  // MARK TRANSACTION FAILED OR CANCELLED
  // ============================================================

  private async markTransactionFailedOrCancelled(
    transactionId: string,
    provider: PaymentProvider,
    status: 'FAILED' | 'CANCELLED',
    reason: string,
  ) {
    const transaction =
      await this.prisma.paymentTransaction.findUnique({
        where: {
          id: transactionId,
        },
      });

    if (!transaction || transaction.provider !== provider) {
      throw new NotFoundException(
        'Payment transaction was not found.',
      );
    }

    await this.prisma.paymentTransaction.updateMany({
      where: {
        id: transactionId,
        provider,
        status: {
          in: [
            PaymentTransactionStatus.INITIATED,
            PaymentTransactionStatus.PENDING,
          ],
        },
      },
      data: {
        status:
          status === 'CANCELLED'
            ? PaymentTransactionStatus.CANCELLED
            : PaymentTransactionStatus.FAILED,
        failureCode: reason.substring(0, 100),
        failureMessage: `Payment provider event: ${reason}`,
        completedAt: new Date(),
      },
    });
  }

  // ============================================================
  // MARK TRANSACTION REFUNDED OR REVERSED
  // ============================================================

  private async markTransactionReversed(
    transactionId: string,
    installmentId: string,
    provider: PaymentProvider,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const transactionUpdate =
        await tx.paymentTransaction.updateMany({
          where: {
            id: transactionId,
            provider,
            status: PaymentTransactionStatus.SUCCEEDED,
          },
          data: {
            status: PaymentTransactionStatus.REVERSED,
            completedAt: new Date(),
          },
        });

      if (transactionUpdate.count === 0) {
        return;
      }

      await tx.paymentInstallment.updateMany({
        where: {
          id: installmentId,
          status: {
            in: [
              PaymentInstallmentStatus.HELD,
              PaymentInstallmentStatus.RELEASED,
            ],
          },
        },
        data: {
          status: PaymentInstallmentStatus.REVERSED,
        },
      });
    });
  }

  // ============================================================
  // ============================================================
  // PROVIDER REFUND RECONCILIATION
  // ============================================================

  private async applyProviderRefundUpdate(
    provider: PaymentProvider,
    providerRefundId: string | undefined,
    internalRefundId: string | undefined,
    providerStatus: string | undefined,
    amountMinor: number | undefined,
    currency: string | undefined,
    failureReason?: string,
  ) {
    if (!providerRefundId && !internalRefundId) {
      return;
    }

    const refund = await this.prisma.paymentRefund.findFirst({
      where: {
        provider,
        OR: [
          ...(providerRefundId ? [{ providerRefundId }] : []),
          ...(internalRefundId ? [{ id: internalRefundId }] : []),
        ],
      },
    });

    // Unknown provider events must not alter payment records.
    if (!refund) {
      return;
    }

    if (
      amountMinor !== undefined &&
      this.toMinorUnits(Number(refund.amount), refund.currency) !==
        amountMinor
    ) {
      throw new ConflictException(
        'Provider refund amount does not match the stored refund.',
      );
    }

    if (
      currency &&
      refund.currency.toLowerCase() !== currency.toLowerCase()
    ) {
      throw new ConflictException(
        'Provider refund currency does not match the stored refund.',
      );
    }

    let nextStatus: PaymentRefundStatus;
    const normalizedStatus = providerStatus?.toLowerCase();

    if (
      normalizedStatus === 'succeeded' ||
      normalizedStatus === 'completed'
    ) {
      nextStatus = PaymentRefundStatus.SUCCEEDED;
    } else if (
      normalizedStatus === 'failed' ||
      normalizedStatus === 'denied'
    ) {
      nextStatus = PaymentRefundStatus.FAILED;
    } else if (
      normalizedStatus === 'canceled' ||
      normalizedStatus === 'cancelled'
    ) {
      nextStatus = PaymentRefundStatus.CANCELLED;
    } else {
      nextStatus = PaymentRefundStatus.PROCESSING;
    }

    await this.prisma.$transaction(async (tx) => {
      const statusUpdateWhere =
        nextStatus === PaymentRefundStatus.SUCCEEDED
          ? {
              id: refund.id,
              status: {
                in: [
                  PaymentRefundStatus.REQUESTED,
                  PaymentRefundStatus.PROCESSING,
                ],
              },
            }
          : {
              id: refund.id,
              status: {
                in: [
                  PaymentRefundStatus.REQUESTED,
                  PaymentRefundStatus.PROCESSING,
                ],
              },
            };

      await tx.paymentRefund.updateMany({
        where: statusUpdateWhere,
        data: {
          status: nextStatus,
          providerRefundId:
            providerRefundId || refund.providerRefundId,
          failureCode:
            nextStatus === PaymentRefundStatus.FAILED
              ? String(
                  failureReason || 'PROVIDER_REFUND_FAILED',
                ).substring(0, 100)
              : null,
          failureMessage:
            nextStatus === PaymentRefundStatus.FAILED
              ? String(
                  failureReason ||
                    'The provider reported a refund failure.',
                ).substring(0, 1000)
              : null,
          completedAt:
            nextStatus === PaymentRefundStatus.SUCCEEDED ||
            nextStatus === PaymentRefundStatus.FAILED ||
            nextStatus === PaymentRefundStatus.CANCELLED
              ? new Date()
              : null,
        },
      });
      if (nextStatus !== PaymentRefundStatus.SUCCEEDED) {
        return;
      }

      const transaction =
        await tx.paymentTransaction.findUnique({
          where: { id: refund.transactionId },
        });

      if (!transaction) {
        throw new NotFoundException(
          'Refund transaction was not found during reconciliation.',
        );
      }

      const successfulRefunds =
        await tx.paymentRefund.findMany({
          where: {
            transactionId: refund.transactionId,
            status: PaymentRefundStatus.SUCCEEDED,
          },
          select: {
            amount: true,
          },
        });

      const totalRefundedMinor = successfulRefunds.reduce(
        (total, item) =>
          total +
          this.toMinorUnits(
            Number(item.amount),
            transaction.currency,
          ),
        0,
      );

      const originalAmountMinor = this.toMinorUnits(
        Number(transaction.amount),
        transaction.currency,
      );

      // Only mark the original transaction fully refunded when
      // successful refunds cover its complete amount.
      if (totalRefundedMinor >= originalAmountMinor) {
        await tx.paymentTransaction.updateMany({
          where: {
            id: transaction.id,
            status: PaymentTransactionStatus.SUCCEEDED,
          },
          data: {
            status: PaymentTransactionStatus.REFUNDED,
          },
        });

        await tx.paymentInstallment.updateMany({
          where: {
            id: transaction.installmentId,
            status: {
              in: [
                PaymentInstallmentStatus.HELD,
                PaymentInstallmentStatus.RELEASED,
              ],
            },
          },
          data: {
            status: PaymentInstallmentStatus.REFUNDED,
          },
        });
      }
    });
  }
  // CURRENCY HELPERS
  // ============================================================

  private toMinorUnits(amount: number, currency: string) {
    return Math.round(
      amount *
        10 ** this.getCurrencyExponent(currency.toLowerCase()),
    );
  }

  private formatAmount(amount: number, currency: string) {
    return amount.toFixed(
      this.getCurrencyExponent(currency.toLowerCase()),
    );
  }

  private getCurrencyExponent(currency: string) {
    const zeroDecimalCurrencies = [
      'bif',
      'clp',
      'djf',
      'gnf',
      'jpy',
      'kmf',
      'krw',
      'mga',
      'pyg',
      'rwf',
      'ugx',
      'vnd',
      'vuv',
      'xaf',
      'xof',
      'xpf',
    ];

    const threeDecimalCurrencies = [
      'bhd',
      'jod',
      'kwd',
      'omr',
      'tnd',
    ];

    if (zeroDecimalCurrencies.includes(currency)) {
      return 0;
    }

    if (threeDecimalCurrencies.includes(currency)) {
      return 3;
    }

    return 2;
  }
}

