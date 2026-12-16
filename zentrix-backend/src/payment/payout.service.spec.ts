import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { PayoutService } from './payout.service.js';

describe('PayoutService', () => {
  let service: PayoutService;
  let prisma: any;
  let agreement: any;
  let payoutAccounts: any[];

  const userId = 'freelancer-1';
  const agreementId = 'agreement-1';

  const makeTransaction = (
    id: string,
    amount: string,
    fee: string | null = '1.00',
    refunds: any[] = [],
  ) => ({
    id,
    status: 'SUCCEEDED',
    amount,
    currency: 'USD',
    processingFeeAmount: fee,
    processingFeeCurrency: fee === null ? null : 'USD',
    refunds,
  });

  const makeAgreement = () => ({
    id: agreementId,
    status: 'COMPLETED',
    currency: 'USD',
    totalAmount: '100.00',
    platformCommissionAmount: '40.00',
    freelancerGrossAmount: '60.00',
    projectDelivery: {
      status: 'COMPLETED',
    },
    disputes: [],
    installments: [
      {
        id: 'installment-upfront',
        stage: 'UPFRONT_40',
        status: 'RELEASED',
        amount: '40.00',
        transactions: [
          makeTransaction('transaction-upfront', '40.00', '1.00'),
        ],
      },
      {
        id: 'installment-completion',
        stage: 'COMPLETION_60',
        status: 'RELEASED',
        amount: '60.00',
        transactions: [
          makeTransaction('transaction-completion', '60.00', '1.00'),
        ],
      },
    ],
  });

  const makeEligibleAccount = () => ({
    id: 'payout-account-1',
    provider: 'STRIPE',
    status: 'ENABLED',
    country: 'US',
    currency: 'USD',
    payoutsEnabled: true,
    detailsSubmitted: true,
  });

  beforeEach(() => {
    agreement = makeAgreement();
    payoutAccounts = [makeEligibleAccount()];

    prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: userId,
          role: 'FREELANCER',
          status: 'ACTIVE',
          emailVerified: true,
        }),
      },
      paymentAgreement: {
        findFirst: vi.fn().mockImplementation(async () => agreement),
      },
      freelancerPayoutAccount: {
        findMany: vi.fn().mockImplementation(async () => payoutAccounts),
      },
    };

    service = new PayoutService(prisma);
  });

  it('should produce an eligible quote when all payout requirements are satisfied', async () => {
    const result = await service.getPayoutQuote(userId, agreementId);

    expect(result.payoutEligibility.eligible).toBe(true);
    expect(result.payoutEligibility.blockers).toEqual([]);

    expect(result.financialBreakdown.projectTotal).toBe('100.00');
    expect(result.financialBreakdown.platformCommission).toBe('40.00');
    expect(result.financialBreakdown.freelancerGrossEntitlement).toBe('60.00');
    expect(result.financialBreakdown.incomingProcessingFees).toBe('2.00');
    expect(result.financialBreakdown.amountAfterIncomingProcessingFees).toBe('58.00');

    expect(result.financialBreakdown.outgoingPayoutProviderFee).toBeNull();
    expect(result.financialBreakdown.finalPayoutAmount).toBeNull();

    expect(result.payoutAccounts.eligible).toHaveLength(1);
    expect(result.installments).toHaveLength(2);
  });

  it('should block payout when project delivery is not completed', async () => {
    agreement.projectDelivery.status = 'SUBMITTED';

    const result = await service.getPayoutQuote(userId, agreementId);

    expect(result.payoutEligibility.eligible).toBe(false);
    expect(result.payoutEligibility.blockers).toContain(
      'Project delivery has not been completed.',
    );
  });

  it('should block payout when a refund is still being processed', async () => {
    agreement.installments[0].transactions[0].refunds = [
      {
        id: 'refund-1',
        status: 'PROCESSING',
      },
    ];

    const result = await service.getPayoutQuote(userId, agreementId);

    expect(result.payoutEligibility.eligible).toBe(false);
    expect(
      result.payoutEligibility.blockers.some((blocker: string) =>
        blocker.includes('requested, processing, or completed refund'),
      ),
    ).toBe(true);
  });

  it('should block payout when an incoming processing fee is unknown', async () => {
    agreement.installments[1].transactions[0].processingFeeAmount = null;
    agreement.installments[1].transactions[0].processingFeeCurrency = null;

    const result = await service.getPayoutQuote(userId, agreementId);

    expect(result.payoutEligibility.eligible).toBe(false);
    expect(result.financialBreakdown.incomingProcessingFees).toBeNull();
    expect(result.financialBreakdown.amountAfterIncomingProcessingFees).toBeNull();

    expect(result.payoutEligibility.blockers).toContain(
      'One or more actual incoming payment-processing fees are unknown. Reconcile them before payout.',
    );
  });

  it('should block payout when no eligible Stripe payout account exists', async () => {
    payoutAccounts = [
      {
        ...makeEligibleAccount(),
        payoutsEnabled: false,
      },
    ];

    const result = await service.getPayoutQuote(userId, agreementId);

    expect(result.payoutEligibility.eligible).toBe(false);
    expect(result.payoutAccounts.eligible).toHaveLength(0);
    expect(result.payoutEligibility.blockers).toContain(
      'No enabled Stripe Connect or PayPal payout destination is available for this currency.',
    );
  });

  it('should reject an inactive freelancer account', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: userId,
      role: 'FREELANCER',
      status: 'SUSPENDED',
      emailVerified: true,
    });

    await expect(
      service.getPayoutQuote(userId, agreementId),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.paymentAgreement.findFirst).not.toHaveBeenCalled();
  });

  it('should reject an unverified freelancer account', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: userId,
      role: 'FREELANCER',
      status: 'ACTIVE',
      emailVerified: false,
    });

    await expect(
      service.getPayoutQuote(userId, agreementId),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('should reject a payout quote for an agreement not owned by the freelancer', async () => {
    prisma.paymentAgreement.findFirst.mockResolvedValue(null);

    await expect(
      service.getPayoutQuote(userId, agreementId),
    ).rejects.toThrow('Payment agreement was not found.');
  });
});
