import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentWebhookService } from './payment-webhook.service.js';

describe('PaymentWebhookService', () => {
  let service: PaymentWebhookService;
  let prisma: any;
  let automaticPayouts: any;

  const transaction = {
    id: 'transaction-1',
    currency: 'USD',
    amount: '100.00',
    status: 'SUCCEEDED',
    provider: 'STRIPE',
  };

  beforeEach(() => {
    prisma = {
      paymentTransaction: {
        findUnique: vi.fn().mockResolvedValue({ ...transaction }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      paymentInstallment: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: vi.fn(async (callback: any) =>
        callback({
          paymentTransaction: {
            updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          },
          paymentInstallment: {
            updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          },
        }),
      ),
    };

    automaticPayouts = {
      executeCompletedAgreement: vi.fn().mockResolvedValue({ status: 'DISABLED' }),
      reconcilePayPalPayoutEvent: vi.fn(),
    };
    service = new PaymentWebhookService(prisma, automaticPayouts);
  });

  it('runs automatic payout evaluation for the agreement linked to a confirmed payment', async () => {
    prisma.paymentTransaction.findUnique.mockResolvedValue({
      installment: { agreementId: 'agreement-complete' },
    });

    await (service as any).tryAutomaticPayout('transaction-1');

    expect(automaticPayouts.executeCompletedAgreement).toHaveBeenCalledWith('agreement-complete');
  });

  describe('saveProviderProcessingFee', () => {
    const saveFee = (
      currency = 'USD',
      fee = '3.20',
      net = '96.80',
    ) =>
      (service as any).saveProviderProcessingFee(
        'transaction-1',
        currency,
        fee,
        net,
      );

    it('should save a valid provider processing fee and net amount', async () => {
      await saveFee();

      expect(prisma.paymentTransaction.findUnique).toHaveBeenCalledWith({
        where: { id: 'transaction-1' },
        select: {
          id: true,
          currency: true,
          amount: true,
          status: true,
          provider: true,
        },
      });

      expect(prisma.paymentTransaction.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'transaction-1',
          status: 'SUCCEEDED',
          processingFeeAmount: null,
        },
        data: {
          processingFeeAmount: '3.20',
          processingFeeCurrency: 'USD',
          providerNetAmount: '96.80',
        },
      });
    });

    it('should normalize currency and trim fee and net amounts', async () => {
      await saveFee(' usd ', ' 3.20 ', ' 96.80 ');

      expect(prisma.paymentTransaction.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            processingFeeAmount: '3.20',
            processingFeeCurrency: 'USD',
            providerNetAmount: '96.80',
          },
        }),
      );
    });

    it('should save a valid PayPal processing fee', async () => {
      prisma.paymentTransaction.findUnique.mockResolvedValue({
        ...transaction,
        provider: 'PAYPAL',
      });

      await saveFee();

      expect(prisma.paymentTransaction.updateMany).toHaveBeenCalledTimes(1);
    });

    it('should ignore an invalid currency', async () => {
      await saveFee('US', '3.20', '96.80');

      expect(prisma.paymentTransaction.findUnique).not.toHaveBeenCalled();
      expect(prisma.paymentTransaction.updateMany).not.toHaveBeenCalled();
    });

    it('should ignore an invalid fee amount', async () => {
      await saveFee('USD', '-3.20', '96.80');

      expect(prisma.paymentTransaction.findUnique).not.toHaveBeenCalled();
      expect(prisma.paymentTransaction.updateMany).not.toHaveBeenCalled();
    });

    it('should ignore an invalid provider net amount', async () => {
      await saveFee('USD', '3.20', '-96.80');

      expect(prisma.paymentTransaction.findUnique).not.toHaveBeenCalled();
      expect(prisma.paymentTransaction.updateMany).not.toHaveBeenCalled();
    });

    it('should ignore a transaction that does not exist', async () => {
      prisma.paymentTransaction.findUnique.mockResolvedValue(null);

      await saveFee();

      expect(prisma.paymentTransaction.updateMany).not.toHaveBeenCalled();
    });

    it('should ignore a transaction that has not succeeded', async () => {
      prisma.paymentTransaction.findUnique.mockResolvedValue({
        ...transaction,
        status: 'PENDING',
      });

      await saveFee();

      expect(prisma.paymentTransaction.updateMany).not.toHaveBeenCalled();
    });

    it('should ignore an unsupported provider', async () => {
      prisma.paymentTransaction.findUnique.mockResolvedValue({
        ...transaction,
        provider: 'OTHER',
      });

      await saveFee();

      expect(prisma.paymentTransaction.updateMany).not.toHaveBeenCalled();
    });

    it('should ignore a currency mismatch', async () => {
      prisma.paymentTransaction.findUnique.mockResolvedValue({
        ...transaction,
        currency: 'KES',
      });

      await saveFee();

      expect(prisma.paymentTransaction.updateMany).not.toHaveBeenCalled();
    });

    it('should ignore a fee greater than the gross transaction amount', async () => {
      await saveFee('USD', '100.01', '0.00');

      expect(prisma.paymentTransaction.updateMany).not.toHaveBeenCalled();
    });

    it('should ignore a provider net amount greater than the gross amount', async () => {
      await saveFee('USD', '1.00', '100.01');

      expect(prisma.paymentTransaction.updateMany).not.toHaveBeenCalled();
    });

    it('should allow an omitted provider net amount', async () => {
      await (service as any).saveProviderProcessingFee(
        'transaction-1',
        'USD',
        '3.20',
      );

      expect(prisma.paymentTransaction.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'transaction-1',
          status: 'SUCCEEDED',
          processingFeeAmount: null,
        },
        data: {
          processingFeeAmount: '3.20',
          processingFeeCurrency: 'USD',
        },
      });
    });

    it('should guard against overwriting an already recorded fee', async () => {
      await saveFee();

      const updateArguments =
        prisma.paymentTransaction.updateMany.mock.calls[0][0];

      expect(updateArguments.where.processingFeeAmount).toBeNull();
    });
  });

  describe('markTransactionReversed', () => {
    it('should reverse a successful transaction and its held installment', async () => {
      const tx = {
        paymentTransaction: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        paymentInstallment: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
      };

      prisma.$transaction.mockImplementation(async (callback: any) =>
        callback(tx),
      );

      await (service as any).markTransactionReversed(
        'transaction-1',
        'installment-1',
        'PAYPAL',
      );

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);

      expect(tx.paymentTransaction.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'transaction-1',
          provider: 'PAYPAL',
          status: 'SUCCEEDED',
        },
        data: {
          status: 'REVERSED',
          completedAt: expect.any(Date),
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
          status: 'REVERSED',
        },
      });
    });

    it('should not reverse the installment if the transaction was not updated', async () => {
      const tx = {
        paymentTransaction: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
        paymentInstallment: {
          updateMany: vi.fn(),
        },
      };

      prisma.$transaction.mockImplementation(async (callback: any) =>
        callback(tx),
      );

      await (service as any).markTransactionReversed(
        'transaction-1',
        'installment-1',
        'PAYPAL',
      );

      expect(tx.paymentInstallment.updateMany).not.toHaveBeenCalled();
    });

    it('should only reverse installments currently HELD or RELEASED', async () => {
      const tx = {
        paymentTransaction: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        paymentInstallment: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
      };

      prisma.$transaction.mockImplementation(async (callback: any) =>
        callback(tx),
      );

      await (service as any).markTransactionReversed(
        'transaction-1',
        'installment-1',
        'PAYPAL',
      );

      expect(tx.paymentInstallment.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'installment-1',
            status: {
              in: ['HELD', 'RELEASED'],
            },
          },
        }),
      );
    });

    it('should use the supplied provider when matching the transaction', async () => {
      const tx = {
        paymentTransaction: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
        paymentInstallment: {
          updateMany: vi.fn(),
        },
      };

      prisma.$transaction.mockImplementation(async (callback: any) =>
        callback(tx),
      );

      await (service as any).markTransactionReversed(
        'transaction-1',
        'installment-1',
        'PAYPAL',
      );

      expect(tx.paymentTransaction.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            provider: 'PAYPAL',
          }),
        }),
      );
    });
  });
});
