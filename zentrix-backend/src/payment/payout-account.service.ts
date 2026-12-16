
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';

import Stripe from 'stripe';

import {
  AccountStatus,
  PayoutAccountStatus,
  PaymentProvider,
  UserRole,
  Prisma,
} from '../generated/prisma/client.js';

import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterPayoutAccountDto } from './dto/register-payout-account.dto.js';

@Injectable()
export class PayoutAccountService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureFreelancer(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        emailVerified: true,
      },
    });

    if (!user || user.role !== UserRole.FREELANCER) {
      throw new ForbiddenException('Only freelancers can register payout accounts.');
    }

    if (user.status !== AccountStatus.ACTIVE || !user.emailVerified) {
      throw new ForbiddenException(
        'Your account must be active and email-verified before registering a payout account.',
      );
    }

    return user;
  }

  private getStripe(): Stripe {
    const secretKey = process.env.STRIPE_SECRET_KEY;

    if (!secretKey) {
      throw new InternalServerErrorException(
        'Stripe secret key is not configured.',
      );
    }

    return new Stripe(secretKey);
  }

  private getFrontendUrl(): string {
    const configuredUrl = process.env.FRONTEND_URL;

    if (!configuredUrl) {
      throw new InternalServerErrorException(
        'FRONTEND_URL is not configured.',
      );
    }

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(configuredUrl);
    } catch {
      throw new InternalServerErrorException(
        'FRONTEND_URL must be a valid absolute URL.',
      );
    }

    if (
      parsedUrl.protocol !== 'https:' &&
      parsedUrl.hostname !== 'localhost' &&
      parsedUrl.hostname !== '127.0.0.1'
    ) {
      throw new InternalServerErrorException(
        'FRONTEND_URL must use HTTPS outside local development.',
      );
    }

    return configuredUrl.replace(/\/+$/, '');
  }

  async registerPayoutAccount(
    userId: string,
    dto: RegisterPayoutAccountDto,
  ) {
    const user = await this.ensureFreelancer(userId);

    if (dto.provider !== PaymentProvider.STRIPE &&
        dto.provider !== PaymentProvider.PAYPAL) {
      throw new BadRequestException(
        'Only Stripe and PayPal payout accounts are currently supported.',
      );
    }

    if (dto.provider === PaymentProvider.PAYPAL) {
      if (!dto.recipientEmail) {
        throw new BadRequestException(
          'A PayPal recipient email address is required.',
        );
      }
      if (dto.recipientEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
        throw new BadRequestException(
          'The PayPal payout email must match your verified ZENTRIX account email.',
        );
      }

      const account = await this.prisma.freelancerPayoutAccount.upsert({
        where: {
          userId_provider: {
            userId,
            provider: PaymentProvider.PAYPAL,
          },
        },
        create: {
          userId,
          provider: PaymentProvider.PAYPAL,
          recipientEmail: dto.recipientEmail.toLowerCase().trim(),
          country: dto.country,
          currency: dto.currency,
          status: PayoutAccountStatus.ENABLED,
          detailsSubmitted: true,
          payoutsEnabled: true,
        },
        update: {
          recipientEmail: dto.recipientEmail.toLowerCase().trim(),
          country: dto.country,
          currency: dto.currency,
          status: PayoutAccountStatus.ENABLED,
          detailsSubmitted: true,
          payoutsEnabled: true,
          lastSyncedAt: new Date(),
        },
      });

      return {
        message:
          'Your verified ZENTRIX email is ready as a PayPal payout destination. PayPal will confirm each payout through its payout status events.',
        account,
      };
    }

    if (!dto.country) {
      throw new BadRequestException(
        'A two-letter country code is required for Stripe Connect.',
      );
    }

    const existing = await this.prisma.freelancerPayoutAccount.findUnique({
      where: {
        userId_provider: {
          userId,
          provider: PaymentProvider.STRIPE,
        },
      },
    });

    if (existing?.providerAccountId && existing.country !== dto.country) {
      throw new ConflictException(
        'The country of an existing Stripe connected account cannot be changed here.',
      );
    }

    const accountRecord = await this.prisma.freelancerPayoutAccount.upsert({
      where: {
        userId_provider: {
          userId,
          provider: PaymentProvider.STRIPE,
        },
      },
      create: {
        userId,
        provider: PaymentProvider.STRIPE,
        country: dto.country,
        currency: dto.currency,
        status: PayoutAccountStatus.PENDING,
      },
      update: {
        country: existing?.country ?? dto.country,
        currency: dto.currency ?? existing?.currency,
      },
    });

    const stripe = this.getStripe();

    let connectedAccountId = accountRecord.providerAccountId;

    if (!connectedAccountId) {
      let connectedAccount: Stripe.Account;

      try {
        connectedAccount = await stripe.accounts.create(
          {
            type: 'express',
            country: dto.country,
            email: user.email,
            capabilities: {
              transfers: { requested: true },
            },
            metadata: {
              userId,
              zentrixPayoutAccountId: accountRecord.id,
            },
          },
          {
            idempotencyKey: `zentrix-connect-${userId}-${dto.country}`,
          },
        );
      } catch {
        throw new BadRequestException(
          'Stripe could not create a connected account for the selected country. Check Stripe Connect availability for your platform account and country.',
        );
      }

      connectedAccountId = connectedAccount.id;

      await this.prisma.freelancerPayoutAccount.update({
        where: { id: accountRecord.id },
        data: {
          providerAccountId: connectedAccountId,
          status: PayoutAccountStatus.ONBOARDING,
          detailsSubmitted: connectedAccount.details_submitted ?? false,
          payoutsEnabled: connectedAccount.payouts_enabled ?? false,
        },
      });
    }

    const syncedAccount = await this.syncStripeAccount(userId);

    if (
      syncedAccount.status === PayoutAccountStatus.ENABLED
    ) {
      return {
        message: 'Your Stripe payout account is already enabled.',
        account: syncedAccount,
        onboardingUrl: null,
      };
    }

    let onboardingLink: Stripe.AccountLink;

    try {
      const frontendUrl = this.getFrontendUrl();

      onboardingLink = await stripe.accountLinks.create({
        account: connectedAccountId,
        refresh_url: `${frontendUrl}/settings/payouts/stripe/refresh`,
        return_url: `${frontendUrl}/settings/payouts/stripe/return`,
        type: 'account_onboarding',
      });
    } catch {
      throw new InternalServerErrorException(
        'Stripe onboarding link could not be created. Your connected account has been saved; you can retry onboarding.',
      );
    }

    return {
      message: 'Complete Stripe Connect onboarding to enable payouts.',
      account: syncedAccount,
      onboardingUrl: onboardingLink.url,
      expiresAt: onboardingLink.expires_at,
    };
  }

  async syncStripeAccount(userId: string) {
    await this.ensureFreelancer(userId);

    const account = await this.prisma.freelancerPayoutAccount.findUnique({
      where: {
        userId_provider: {
          userId,
          provider: PaymentProvider.STRIPE,
        },
      },
    });

    if (!account || !account.providerAccountId) {
      throw new NotFoundException(
        'No Stripe connected account has been registered.',
      );
    }

    const stripe = this.getStripe();

    let providerAccount: Stripe.Account;

    try {
      providerAccount = await stripe.accounts.retrieve(
        account.providerAccountId,
      ) as Stripe.Account;
    } catch {
      throw new BadRequestException(
        'Stripe account status could not be retrieved.',
      );
    }

    const detailsSubmitted = providerAccount.details_submitted ?? false;
    const payoutsEnabled = providerAccount.payouts_enabled ?? false;
    const transfersActive =
      providerAccount.capabilities?.transfers === 'active';

    let status: PayoutAccountStatus = PayoutAccountStatus.ONBOARDING;

    if (detailsSubmitted && payoutsEnabled && transfersActive) {
      status = PayoutAccountStatus.ENABLED;
    } else if (providerAccount.requirements?.disabled_reason) {
      status = PayoutAccountStatus.RESTRICTED;
    }

    const updated = await this.prisma.freelancerPayoutAccount.update({
      where: { id: account.id },
      data: {
        status,
        detailsSubmitted,
        payoutsEnabled,
        country: providerAccount.country ?? account.country,
        currency:
          providerAccount.default_currency?.toUpperCase() ??
          account.currency,
        requirementsDue:
          (providerAccount.requirements?.currently_due ??
            []) as Prisma.InputJsonValue,
        onboardingCompletedAt:
          status === PayoutAccountStatus.ENABLED
            ? account.onboardingCompletedAt ?? new Date()
            : null,
        lastSyncedAt: new Date(),
      },
    });

    return updated;
  }

  async getMyPayoutAccounts(userId: string) {
    await this.ensureFreelancer(userId);

    return this.prisma.freelancerPayoutAccount.findMany({
      where: { userId },
      select: {
        id: true,
        provider: true,
        status: true,
        recipientEmail: true,
        country: true,
        currency: true,
        detailsSubmitted: true,
        payoutsEnabled: true,
        requirementsDue: true,
        onboardingCompletedAt: true,
        lastSyncedAt: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }
}

