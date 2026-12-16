import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AutomaticPayoutService } from './automatic-payout.service.js';

const stripeMocks = vi.hoisted(() => ({
  sessionRetrieve: vi.fn(),
  intentRetrieve: vi.fn(),
  transferCreate: vi.fn(),
}));

vi.mock('stripe', () => ({
  default: class StripeMock {
    checkout = { sessions: { retrieve: stripeMocks.sessionRetrieve } };
    paymentIntents = { retrieve: stripeMocks.intentRetrieve };
    transfers = { create: stripeMocks.transferCreate };
  },
}));

describe('AutomaticPayoutService', () => {
  let service: AutomaticPayoutService;
  let prisma: any;
  let agreement: any;
  let payoutRows: Map<string, any>;

  const transaction = (id: string, amount: string) => ({
    id,
    amount,
    currency: 'USD',
    provider: 'STRIPE',
    status: 'SUCCEEDED',
    providerReference: `cs_${id}`,
    processingFeeAmount: '1.00',
    processingFeeCurrency: 'USD',
    refunds: [],
  });

  const completedAgreement = () => ({
    id: 'agreement-1',
    freelancerId: 'freelancer-1',
    status: 'COMPLETED',
    totalAmount: '100.00',
    currency: 'USD',
    platformCommissionAmount: '40.00',
    freelancerGrossAmount: '60.00',
    projectDelivery: { status: 'COMPLETED' },
    disputes: [],
    installments: [
      { id: 'installment-upfront', stage: 'UPFRONT_40', amount: '40.00', currency: 'USD', status: 'HELD', transactions: [transaction('transaction-upfront', '40.00')] },
      { id: 'installment-completion', stage: 'COMPLETION_60', amount: '60.00', currency: 'USD', status: 'HELD', transactions: [transaction('transaction-completion', '60.00')] },
    ],
  });

  beforeEach(() => {
    vi.stubEnv('PAYMENT_AUTOMATIC_PAYOUTS_ENABLED', 'true');
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_automatic-payout-test-key');
    vi.stubEnv('PAYPAL_CLIENT_ID', 'sandbox-client-id');
    vi.stubEnv('PAYPAL_CLIENT_SECRET', 'sandbox-client-secret');
    vi.stubEnv('PAYPAL_ENVIRONMENT', 'sandbox');
    vi.stubGlobal('fetch', vi.fn());
    stripeMocks.sessionRetrieve.mockReset().mockImplementation(async (id: string) => ({ payment_intent: `pi_${id}` }));
    stripeMocks.intentRetrieve.mockReset().mockResolvedValue({ status: 'succeeded', currency: 'usd', latest_charge: 'ch_source' });
    stripeMocks.transferCreate.mockReset().mockImplementation(async (request: any) => ({ id: `tr_${request.metadata.zentrixSourceTransactionId}` }));

    agreement = completedAgreement();
    payoutRows = new Map();
    prisma = {
      paymentAgreement: { findUnique: vi.fn().mockImplementation(async () => agreement) },
      freelancerPayoutAccount: { findUnique: vi.fn().mockResolvedValue({ id: 'payout-account-1', userId: 'freelancer-1', provider: 'STRIPE', providerAccountId: 'acct_freelancer', status: 'ENABLED', payoutsEnabled: true, detailsSubmitted: true, currency: 'USD' }) },
      paymentPayout: {
        upsert: vi.fn().mockImplementation(async ({ where, create }: any) => {
          const row = payoutRows.get(where.idempotencyKey) ?? { id: `payout-${create.sourceTransactionId}`, ...create };
          payoutRows.set(where.idempotencyKey, row);
          return row;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: any) => {
          const row = [...payoutRows.values()].find((item) => item.id === where.id) ?? { id: where.id };
          Object.assign(row, data);
          return row;
        }),
        findFirst: vi.fn(),
      },
      paymentInstallment: { updateMany: vi.fn().mockResolvedValue({ count: 2 }) },
    };
    service = new AutomaticPayoutService(prisma);
  });

  it('does not call a provider unless automatic payouts are enabled', async () => {
    vi.stubEnv('PAYMENT_AUTOMATIC_PAYOUTS_ENABLED', 'false');

    await expect(service.executeCompletedAgreement('agreement-1')).resolves.toMatchObject({ status: 'DISABLED' });
    expect(prisma.paymentAgreement.findUnique).not.toHaveBeenCalled();
    expect(stripeMocks.transferCreate).not.toHaveBeenCalled();
  });

  it('holds payouts until every inbound provider fee is known', async () => {
    agreement.installments[0].transactions[0].processingFeeAmount = null;
    agreement.installments[0].transactions[0].processingFeeCurrency = null;

    await expect(service.executeCompletedAgreement('agreement-1')).resolves.toMatchObject({ status: 'WAITING_FOR_FEE_RECONCILIATION' });
    expect(prisma.paymentPayout.upsert).not.toHaveBeenCalled();
    expect(stripeMocks.transferCreate).not.toHaveBeenCalled();
  });

  it('transfers the freelancer 60% share less inbound processing fees after completion', async () => {
    const result = await service.executeCompletedAgreement('agreement-1');

    expect(result.status).toBe('SUBMITTED');
    expect(stripeMocks.transferCreate).toHaveBeenCalledTimes(2);
    expect(stripeMocks.transferCreate.mock.calls.map(([request]) => request.amount)).toEqual([2300, 3500]);
    expect(stripeMocks.transferCreate.mock.calls.every(([request]) => request.destination === 'acct_freelancer')).toBe(true);
    expect(prisma.paymentInstallment.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { status: 'RELEASED', releasedAt: expect.any(Date) } }));
  });

  it('submits PayPal payouts with stable idempotency and reports pending until webhooks confirm', async () => {
    agreement.installments.forEach((installment: any) => {
      installment.transactions[0].provider = 'PAYPAL';
      installment.transactions[0].providerReference = `order_${installment.transactions[0].id}`;
    });
    prisma.freelancerPayoutAccount.findUnique.mockResolvedValue({ id: 'paypal-account', provider: 'PAYPAL', recipientEmail: 'freelancer@example.test', status: 'ENABLED', payoutsEnabled: true, detailsSubmitted: true, currency: 'USD' });
    (globalThis.fetch as any).mockImplementation(async (url: string) => {
      if (String(url).endsWith('/v1/oauth2/token')) return new Response(JSON.stringify({ access_token: 'sandbox-token' }), { status: 200 });
      return new Response(JSON.stringify({ batch_header: { payout_batch_id: `batch-${(globalThis.fetch as any).mock.calls.length}`, batch_status: 'PENDING' }, items: [{ payout_item_id: 'item-1' }] }), { status: 201 });
    });

    const result = await service.executeCompletedAgreement('agreement-1');

    expect(result.status).toBe('SUBMITTED');
    expect((globalThis.fetch as any).mock.calls.filter(([url]: any[]) => String(url).endsWith('/v1/payments/payouts'))).toHaveLength(2);
    expect(prisma.paymentInstallment.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { status: 'RELEASED', releasedAt: expect.any(Date) } }));
  });

  it('reconciles a PayPal payout only from a provider-confirmed item event', async () => {
    const payout = { id: 'payout-1', installmentId: 'installment-upfront', providerReference: 'batch-1', responseData: { payoutBatchId: 'batch-1' } };
    prisma.paymentPayout.findFirst.mockResolvedValue(payout);

    await service.reconcilePayPalPayoutEvent('PAYMENT.PAYOUTS-ITEM.SUCCEEDED', {
      payout_batch_id: 'batch-1',
      payout_item_fee: { value: '0.25', currency_code: 'USD' },
    });

    expect(prisma.paymentPayout.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'payout-1' },
      data: expect.objectContaining({ status: 'SUCCEEDED', providerFeeAmount: '0.25', providerFeeCurrency: 'USD' }),
    }));
    expect(prisma.paymentInstallment.updateMany).not.toHaveBeenCalled();
  });

  it('returns an installment to held status when PayPal reports a failed payout', async () => {
    const payout = { id: 'payout-2', installmentId: 'installment-completion', providerReference: 'batch-2', responseData: { payoutBatchId: 'batch-2' } };
    prisma.paymentPayout.findFirst.mockResolvedValue(payout);

    await service.reconcilePayPalPayoutEvent('PAYMENT.PAYOUTS-ITEM.FAILED', { payout_batch_id: 'batch-2' });

    expect(prisma.paymentPayout.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: 'FAILED', failureCode: 'FAILED' }),
    }));
    expect(prisma.paymentInstallment.updateMany).toHaveBeenCalledWith({
      where: { id: 'installment-completion', status: 'RELEASED' },
      data: { status: 'HELD', releasedAt: null },
    });
  });
});
