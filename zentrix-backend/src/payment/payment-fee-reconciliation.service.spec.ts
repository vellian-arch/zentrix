import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { PaymentFeeReconciliationService } from './payment-fee-reconciliation.service.js';

describe('PaymentFeeReconciliationService', () => {
  let service: PaymentFeeReconciliationService;
  let prisma: any;
  let tx: any;
  let transaction: any;
  let admin: any;

  const adminId = 'admin-1';
  const transactionId = 'transaction-1';

  const makeTransaction = () => ({
    id: transactionId,
    provider: 'STRIPE',
    status: 'SUCCEEDED',
    amount: '100.00',
    currency: 'USD',
    processingFeeAmount: null,
    processingFeeCurrency: null,
    providerNetAmount: null,
  });

  const makeDto = (overrides: any = {}) => ({
    feeAmount: '3.20',
    netAmount: '96.80',
    currency: 'USD',
    reason: 'Provider fee reconciliation',
    ...overrides,
  });

  beforeEach(() => {
    admin = {
      role: 'ADMIN',
      status: 'ACTIVE',
      emailVerified: true,
    };

    transaction = makeTransaction();

    tx = {
      user: {
        findUnique: vi.fn().mockResolvedValue(admin),
      },
      paymentTransaction: {
        findUnique: vi.fn().mockImplementation(async () => transaction),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      paymentFeeReconciliation: {
        create: vi.fn().mockResolvedValue({
          id: 'reconciliation-1',
          createdAt: new Date('2026-12-01T12:00:00.000Z'),
        }),
      },
    };

    prisma = {
      $transaction: vi.fn().mockImplementation(
        async (callback: (client: any) => Promise<any>) =>
          callback(tx),
      ),
    };

    service = new PaymentFeeReconciliationService(prisma, { executeCompletedAgreement: vi.fn().mockResolvedValue({ status: 'DISABLED' }) } as any);
  });

  it('should reconcile a successful Stripe transaction and create an audit record', async () => {
    const result = await service.reconcile(
      adminId,
      transactionId,
      makeDto(),
    );

    expect(result.message).toBe(
      'Payment processing fee reconciled successfully.',
    );
    expect(result.transactionId).toBe(transactionId);
    expect(result.reconciliationId).toBe('reconciliation-1');
    expect(result.provider).toBe('STRIPE');
    expect(result.currency).toBe('USD');
    expect(result.feeAmount).toBe('3.20');
    expect(result.netAmount).toBe('96.80');

    expect(tx.paymentTransaction.updateMany).toHaveBeenCalledWith({
      where: {
        id: transactionId,
        status: 'SUCCEEDED',
        processingFeeAmount: null,
      },
      data: {
        processingFeeAmount: '3.20',
        processingFeeCurrency: 'USD',
        providerNetAmount: '96.80',
      },
    });

    expect(tx.paymentFeeReconciliation.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        transactionId,
        adminId,
        currency: 'USD',
        newFeeAmount: '3.20',
        newNetAmount: '96.80',
        reason: 'Provider fee reconciliation',
      }),
    });
  });

  it('should normalize currency and trim monetary values and reason', async () => {
    await service.reconcile(
      adminId,
      transactionId,
      makeDto({
        feeAmount: ' 3.20 ',
        netAmount: ' 96.80 ',
        currency: ' usd ',
        reason: '  Corrected provider report  ',
      }),
    );

    expect(tx.paymentTransaction.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          processingFeeAmount: '3.20',
          processingFeeCurrency: 'USD',
          providerNetAmount: '96.80',
        }),
      }),
    );

    expect(tx.paymentFeeReconciliation.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        reason: 'Corrected provider report',
      }),
    });
  });

  it('should allow a PayPal transaction', async () => {
    transaction.provider = 'PAYPAL';

    const result = await service.reconcile(
      adminId,
      transactionId,
      makeDto(),
    );

    expect(result.provider).toBe('PAYPAL');
  });

  it('should reject a missing administrator identity', async () => {
    await expect(
      service.reconcile('', transactionId, makeDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('should reject a user who is not an administrator', async () => {
    admin.role = 'FREELANCER';

    await expect(
      service.reconcile(adminId, transactionId, makeDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(tx.paymentTransaction.findUnique).not.toHaveBeenCalled();
  });

  it('should reject an inactive administrator', async () => {
    admin.status = 'SUSPENDED';

    await expect(
      service.reconcile(adminId, transactionId, makeDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('should reject an unverified administrator', async () => {
    admin.emailVerified = false;

    await expect(
      service.reconcile(adminId, transactionId, makeDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('should reject a whitespace-only reconciliation reason', async () => {
    await expect(
      service.reconcile(
        adminId,
        transactionId,
        makeDto({ reason: '   \t  ' }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('should reject a transaction that does not exist', async () => {
    tx.paymentTransaction.findUnique.mockResolvedValue(null);

    await expect(
      service.reconcile(adminId, transactionId, makeDto()),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('should reject a transaction that has not succeeded', async () => {
    transaction.status = 'PENDING';

    await expect(
      service.reconcile(adminId, transactionId, makeDto()),
    ).rejects.toThrow('Only successful payment transactions can be reconciled.');

    expect(tx.paymentTransaction.updateMany).not.toHaveBeenCalled();
  });

  it('should reject an unsupported payment provider', async () => {
    transaction.provider = 'OTHER';

    await expect(
      service.reconcile(adminId, transactionId, makeDto()),
    ).rejects.toThrow('Only Stripe and PayPal transactions can be reconciled.');
  });

  it('should reject a transaction that already has a processing fee', async () => {
    transaction.processingFeeAmount = '2.50';

    await expect(
      service.reconcile(adminId, transactionId, makeDto()),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.paymentTransaction.updateMany).not.toHaveBeenCalled();
  });

  it('should reject a currency that does not match the transaction', async () => {
    await expect(
      service.reconcile(
        adminId,
        transactionId,
        makeDto({ currency: 'KES' }),
      ),
    ).rejects.toThrow(
      'Reconciliation currency must match the transaction currency.',
    );
  });

  it('should reject a processing fee greater than the transaction amount', async () => {
    await expect(
      service.reconcile(
        adminId,
        transactionId,
        makeDto({
          feeAmount: '100.01',
          netAmount: '0.00',
        }),
      ),
    ).rejects.toThrow(
      'Processing fee cannot exceed the transaction amount.',
    );

    expect(tx.paymentTransaction.updateMany).not.toHaveBeenCalled();
  });

  it('should reject a provider net amount greater than the transaction amount', async () => {
    await expect(
      service.reconcile(
        adminId,
        transactionId,
        makeDto({
          feeAmount: '1.00',
          netAmount: '100.01',
        }),
      ),
    ).rejects.toThrow(
      'Provider net amount cannot exceed the transaction amount.',
    );

    expect(tx.paymentTransaction.updateMany).not.toHaveBeenCalled();
  });

  it('should reject negative processing fees', async () => {
    await expect(
      service.reconcile(
        adminId,
        transactionId,
        makeDto({ feeAmount: '-1.00' }),
      ),
    ).rejects.toThrow('Fee amount cannot be negative.');
  });

  it('should reject negative provider net amounts', async () => {
    await expect(
      service.reconcile(
        adminId,
        transactionId,
        makeDto({ netAmount: '-1.00' }),
      ),
    ).rejects.toThrow('Provider net amount cannot be negative.');
  });

  it('should reject a concurrent reconciliation when the guarded update affects no rows', async () => {
    tx.paymentTransaction.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.reconcile(adminId, transactionId, makeDto()),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.paymentFeeReconciliation.create).not.toHaveBeenCalled();
  });

  it('should not complete reconciliation if audit record creation fails', async () => {
    tx.paymentFeeReconciliation.create.mockRejectedValue(
      new Error('Audit database failure'),
    );

    await expect(
      service.reconcile(adminId, transactionId, makeDto()),
    ).rejects.toThrow('Audit database failure');

    expect(tx.paymentTransaction.updateMany).toHaveBeenCalled();
  });

  it('should allow reconciliation when provider net amount is omitted', async () => {
    const result = await service.reconcile(
      adminId,
      transactionId,
      makeDto({ netAmount: undefined }),
    );

    expect(result.netAmount).toBeNull();

    expect(tx.paymentTransaction.updateMany).toHaveBeenCalledWith({
      where: expect.any(Object),
      data: {
        processingFeeAmount: '3.20',
        processingFeeCurrency: 'USD',
      },
    });

    expect(tx.paymentFeeReconciliation.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        newNetAmount: null,
      }),
    });
  });
});
