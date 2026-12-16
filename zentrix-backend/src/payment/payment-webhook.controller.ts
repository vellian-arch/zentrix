
import {
  Controller,
  Post,
  Req,
  Headers,
  BadRequestException,
} from '@nestjs/common';

import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';

import { PaymentWebhookService } from './payment-webhook.service.js';

@Controller('payments/webhook')
export class PaymentWebhookController {
  constructor(
    private readonly paymentWebhookService: PaymentWebhookService,
  ) {}

  @Post('stripe')
  handleStripeWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    if (!req.rawBody || !signature) {
      throw new BadRequestException(
        'Stripe webhook body or signature is missing.',
      );
    }

    return this.paymentWebhookService.handleStripeWebhook(
      req.rawBody,
      signature,
    );
  }

  @Post('paypal')
  handlePayPalWebhook(
    @Req() req: RawBodyRequest<Request>,
  ) {
    if (!req.rawBody) {
      throw new BadRequestException(
        'PayPal webhook body is missing.',
      );
    }

    const headers: Record<string, string> = {};

    for (const name of [
      'paypal-auth-algo',
      'paypal-cert-url',
      'paypal-transmission-id',
      'paypal-transmission-sig',
      'paypal-transmission-time',
    ]) {
      const value = req.headers[name];

      if (typeof value === 'string') {
        headers[name] = value;
      }
    }

    return this.paymentWebhookService.handlePayPalWebhook(
      req.rawBody,
      headers,
    );
  }
}
