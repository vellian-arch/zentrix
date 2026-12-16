import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PaymentWebhookService } from './payment-webhook.service.js';

describe('PaymentWebhookService provider refund reconciliation', () => {
  let service: PaymentWebhookService;
  let prisma: any;
  let tx: any;

  const refund = {
    id: 'refund-1',
    transactionId: 'transaction-1',
    provider: 'STRIPE',
    providerRefundId: 'provider-refund-1',
    amount: '40.00',
    currency: 'USD',
    status: 'PROCESSING',
  };

  const transaction = {
    id: 'transaction-1',
    amount: '100.00',
    currency: 'USD',
    status: 'SUCCEEDED',
    installmentId: 'installment-1',
  };

  const reconcile = (
    provider = 'STRIPE',
    providerRefundId: string | undefined = 'provider-refund-1',
    internalRefundId: string | undefined = undefined,
    status: string | undefined = 'succeeded',
    amountMinor: number | undefined = 4000,
    currency: string | undefined = 'USD',
    failureReason?: string,
  ) =>
    (service as any).applyProviderRefundUpdate(
      provider,
      providerRefundId,
      internalRefundId,
      status,
      amountMinor,
      currency,
      failureReason,
    );

  beforeEach(() => {
    tx = {
      paymentRefund: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findMany: vi.fn().mockResolvedValue([{ amount: '40.00' }]),
      },
      paymentTransaction: {
        findUnique: vi.fn().mockResolvedValue({ ...transaction }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      paymentInstallment: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };

    prisma = {
      paymentRefund: {
        findFirst: vi.fn().mockResolvedValue({ ...refund }),
      },
      $transaction: vi.fn(async (callback: any) => callback(tx)),
    };

    service = new PaymentWebhookService(prisma, { executeCompletedAgreement: vi.fn().mockResolvedValue({ status: 'DISABLED' }), reconcilePayPalPayoutEvent: vi.fn() } as any);
  });

  it('should ignore an event without either refund identifier', async () => {
    await reconcile('STRIPE', '', '');

    expect(prisma.paymentRefund.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('should locate a refund using its provider refund ID', async () => {
    await reconcile();

    expect(prisma.paymentRefund.findFirst).toHaveBeenCalledWith({
      where: {
        provider: 'STRIPE',
        OR: [{ providerRefundId: 'provider-refund-1' }],
      },
    });
  });

  it('should locate a refund using its internal refund ID', async () => {
    await reconcile(
      'STRIPE',
      '',
      'refund-1',
      'processing',
      undefined,
      undefined,
    );

    expect(prisma.paymentRefund.findFirst).toHaveBeenCalledWith({
      where: {
        provider: 'STRIPE',
        OR: [{ id: 'refund-1' }],
      },
    });
  });

  it('should ignore an unknown provider refund event', async () => {
    prisma.paymentRefund.findFirst.mockResolvedValue(null);

    await reconcile();

    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.paymentRefund.updateMany).not.toHaveBeenCalled();
  });

  it('should reject a provider refund amount mismatch', async () => {
    await expect(
      reconcile('STRIPE', 'provider-refund-1', undefined, 'succeeded', 5000),
    ).rejects.toThrow(ConflictException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('should reject a provider refund currency mismatch', async () => {
    await expect(
      reconcile(
        'STRIPE',
        'provider-refund-1',
        undefined,
        'succeeded',
        4000,
        'EUR',
      ),
    ).rejects.toThrow(ConflictException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('should map a successful provider status to SUCCEEDED', async () => {
    await reconcile('STRIPE', 'provider-refund-1', undefined, 'completed');

    expect(tx.paymentRefund.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'refund-1',
          status: {
            in: ['REQUESTED', 'PROCESSING'],
          },
        },
        data: expect.objectContaining({
          status: 'SUCCEEDED',
          providerRefundId: 'provider-refund-1',
          failureCode: null,
          failureMessage: null,
          completedAt: expect.any(Date),
        }),
      }),
    );
  });

  it('should map a failed provider status and record the failure reason', async () => {
    await reconcile(
      'STRIPE',
      'provider-refund-1',
      undefined,
      'failed',
      4000,
      'USD',
      'Provider rejected refund',
    );

    expect(tx.paymentRefund.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'FAILED',
          failureCode: 'Provider rejected refund',
          failureMessage: 'Provider rejected refund',
          completedAt: expect.any(Date),
        }),
      }),
    );

    expect(tx.paymentTransaction.findUnique).not.toHaveBeenCalled();
    expect(tx.paymentRefund.findMany).not.toHaveBeenCalled();
  });

  it('should use a default failure reason when none is supplied', async () => {
    await reconcile(
      'STRIPE',
      'provider-refund-1',
      undefined,
      'denied',
      4000,
      'USD',
    );

    expect(tx.paymentRefund.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'FAILED',
          failureCode: 'PROVIDER_REFUND_FAILED',
          failureMessage: 'The provider reported a refund failure.',
        }),
      }),
    );
  });

  it('should map cancelled provider statuses to CANCELLED', async () => {
    await reconcile(
      'STRIPE',
      'provider-refund-1',
      undefined,
      'cancelled',
      4000,
      'USD',
    );

    expect(tx.paymentRefund.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'CANCELLED',
          completedAt: expect.any(Date),
        }),
      }),
    );

    expect(tx.paymentTransaction.findUnique).not.toHaveBeenCalled();
  });

  it('should keep an unrecognized provider status as PROCESSING', async () => {
    await reconcile(
      'STRIPE',
      'provider-refund-1',
      undefined,
      'pending',
      4000,
      'USD',
    );

    expect(tx.paymentRefund.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'PROCESSING',
          completedAt: null,
        }),
      }),
    );

    expect(tx.paymentTransaction.findUnique).not.toHaveBeenCalled();
  });

  it('should attach the provider refund ID when reconciling by internal ID', async () => {
    await reconcile(
      'STRIPE',
      'provider-refund-1',
      'refund-1',
      'processing',
      undefined,
      undefined,
    );

    expect(tx.paymentRefund.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          providerRefundId: 'provider-refund-1',
        }),
      }),
    );
  });

  it('should not overwrite terminal refund statuses', async () => {
    await reconcile();

    expect(tx.paymentRefund.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'refund-1',
          status: {
            in: ['REQUESTED', 'PROCESSING'],
          },
        },
      }),
    );
  });

  it('should not mark the original transaction refunded for a partial refund', async () => {
    tx.paymentRefund.findMany.mockResolvedValue([
      { amount: '40.00' },
    ]);

    await reconcile();

    expect(tx.paymentTransaction.findUnique).toHaveBeenCalledWith({
      where: { id: 'transaction-1' },
    });

    expect(tx.paymentTransaction.updateMany).not.toHaveBeenCalled();
    expect(tx.paymentInstallment.updateMany).not.toHaveBeenCalled();
  });

  it('should mark the transaction and installment refunded when successful refunds cover the full amount', async () => {
    tx.paymentRefund.findMany.mockResolvedValue([
      { amount: '40.00' },
      { amount: '60.00' },
    ]);

    await reconcile();

    expect(tx.paymentRefund.findMany).toHaveBeenCalledWith({
      where: {
        transactionId: 'transaction-1',
        status: 'SUCCEEDED',
      },
      select: {
        amount: true,
      },
    });

    expect(tx.paymentTransaction.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'transaction-1',
        status: 'SUCCEEDED',
      },
      data: {
        status: 'REFUNDED',
      },
    });

    expect(tx.paymentInstallment.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'installment-1',
        status: {
          in: ['HELD', 'RELEASED'],
        },
      },
      data: {
        status: 'REFUNDED',
      },
    });
  });

  it('should throw when the original transaction is missing during successful refund reconciliation', async () => {
    tx.paymentTransaction.findUnique.mockResolvedValue(null);

    await expect(reconcile()).rejects.toThrow(NotFoundException);
  });

  it('should not change the original transaction for a failed refund', async () => {
    await reconcile(
      'STRIPE',
      'provider-refund-1',
      undefined,
      'failed',
      4000,
      'USD',
    );

    expect(tx.paymentTransaction.updateMany).not.toHaveBeenCalled();
    expect(tx.paymentInstallment.updateMany).not.toHaveBeenCalled();
  });
});


