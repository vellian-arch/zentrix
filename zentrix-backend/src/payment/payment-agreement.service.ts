
import { ConflictException, Injectable } from '@nestjs/common';

import {
  PaymentAgreementStatus,
  PaymentInstallmentStatus,
  PaymentStage,
  Prisma,
} from '../generated/prisma/client.js';

interface CreatePaymentAgreementInput {
  applicationId: string;
  organizationId?: string | null;
  individualClientId?: string | null;
  freelancerId: string;
  createdById: string;
  totalAmount: number;
  currency: string;
}

@Injectable()
export class PaymentAgreementService {
  async createFromAcceptedApplication(
    tx: Prisma.TransactionClient,
    input: CreatePaymentAgreementInput,
  ) {
    const hasOrganization = Boolean(input.organizationId);
    const hasIndividualClient = Boolean(input.individualClientId);

    if (hasOrganization === hasIndividualClient) {
      throw new ConflictException(
        'A payment agreement must have exactly one client owner.',
      );
    }

    const existingAgreement = await tx.paymentAgreement.findUnique({
      where: {
        applicationId: input.applicationId,
      },
      select: {
        id: true,
      },
    });

    if (existingAgreement) {
      throw new ConflictException(
        'A payment agreement already exists for this application.',
      );
    }

    const totalCents = Math.round(input.totalAmount * 100);

    if (!Number.isSafeInteger(totalCents) || totalCents <= 0) {
      throw new ConflictException(
        'The agreed project amount is invalid.',
      );
    }

    const upfrontCents = Math.round(totalCents * 0.40);
    const completionCents = totalCents - upfrontCents;

    const commissionCents = Math.round(totalCents * 0.40);
    const freelancerGrossCents = totalCents - commissionCents;

    const money = (cents: number) => (cents / 100).toFixed(2);

    return tx.paymentAgreement.create({
      data: {
        applicationId: input.applicationId,
        organizationId: input.organizationId ?? null,
        individualClientId: input.individualClientId ?? null,
        freelancerId: input.freelancerId,
        createdById: input.createdById,

        totalAmount: money(totalCents),

        upfrontPercentage: '40.00',
        completionPercentage: '60.00',
        upfrontAmount: money(upfrontCents),
        completionAmount: money(completionCents),

        platformCommissionPercentage: '40.00',
        freelancerPercentage: '60.00',
        platformCommissionAmount: money(commissionCents),
        freelancerGrossAmount: money(freelancerGrossCents),

        currency: input.currency,
        status: PaymentAgreementStatus.DRAFT,

        installments: {
          create: [
            {
              stage: PaymentStage.UPFRONT_40,
              amount: money(upfrontCents),
              currency: input.currency,
              status: PaymentInstallmentStatus.PENDING,
            },
            {
              stage: PaymentStage.COMPLETION_60,
              amount: money(completionCents),
              currency: input.currency,
              status: PaymentInstallmentStatus.PENDING,
            },
          ],
        },

        projectDelivery: {
          create: {},
        },
      },
      include: {
        installments: true,
      },
    });
  }
}
