
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';

import {
  UserRole,
  OrganizationMemberRole,
  OrganizationMemberStatus,
  PaymentAgreementStatus,
  ProjectDeliveryStatus,
} from '../generated/prisma/client.js';

import { ProjectDeliveryService } from './project-delivery.service.js';

describe('ProjectDeliveryService deadline agreement', () => {
  let service: ProjectDeliveryService;
  let prisma: any;
  let delivery: any;
  let revisions: any[];

  const companyId = 'company-user-1';
  const freelancerId = 'freelancer-1';
  const agreementId = 'agreement-1';
  const deadline = '2027-01-15T12:00:00.000Z';

  beforeEach(() => {
    revisions = [];

    delivery = {
      id: 'delivery-1',
      agreementId,
      agreement: {
        id: agreementId,
        freelancerId,
        organizationId: 'organization-1',
        status: PaymentAgreementStatus.DRAFT,
        currency: 'USD',
        totalAmount: '100.00',
      },
      status: ProjectDeliveryStatus.WAITING_FOR_CONFIRMATION,
      agreedDeadline: null,
      companyDeadlineConfirmedAt: null,
      freelancerDeadlineConfirmedAt: null,
      approvedAt: null,
      completedAt: null,
      cancelledAt: null,
      submissions: [],
    };

    const tx = {
      projectDelivery: {
        findUnique: vi.fn().mockImplementation(async () => delivery),
        update: vi.fn().mockImplementation(async ({ data }) => {
          delivery = { ...delivery, ...data };
          return delivery;
        }),
      },
      projectDeadlineRevision: {
        findFirst: vi.fn().mockImplementation(async () =>
          revisions.length
            ? [...revisions].sort(
                (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
              )[0]
            : null,
        ),
        create: vi.fn().mockImplementation(async ({ data }) => {
          const revision = {
            id: `revision-${revisions.length + 1}`,
            createdAt: new Date(Date.now() + revisions.length),
            updatedAt: new Date(),
            companyConfirmedAt: null,
            freelancerConfirmedAt: null,
            ...data,
          };
          revisions.push(revision);
          return revision;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }) => {
          const revision = revisions.find((item) => item.id === where.id);
          Object.assign(revision, data);
          return revision;
        }),
      },
    };

    prisma = {
      ...tx,
      $transaction: vi.fn().mockImplementation(async (callback) =>
        callback(tx),
      ),
      organizationMember: {
        findFirst: vi.fn().mockResolvedValue({ id: 'membership-1' }),
      },
    };

    service = new ProjectDeliveryService(
      prisma,
      {} as any,
      {} as any,
    );
  });

  it('records the company initial deadline proposal without activating it', async () => {
    const result = await service.setProjectDeadline(
      companyId,
      UserRole.COMPANY,
      agreementId,
      { agreedDeadline: deadline },
    );

    expect(result.mutuallyConfirmed).toBe(false);
    expect(result.pendingConfirmation).toBe(true);
    expect(result.delivery.agreedDeadline).toBeNull();
    expect(result.revision.companyConfirmedAt).toBeInstanceOf(Date);
    expect(result.revision.freelancerConfirmedAt).toBeNull();
    expect(revisions).toHaveLength(1);
  });

  it('activates the initial deadline only after both parties confirm', async () => {
    await service.setProjectDeadline(
      companyId,
      UserRole.COMPANY,
      agreementId,
      { agreedDeadline: deadline },
    );

    const result = await service.setProjectDeadline(
      freelancerId,
      UserRole.FREELANCER,
      agreementId,
      { agreedDeadline: deadline },
    );

    expect(result.mutuallyConfirmed).toBe(true);
    expect(result.delivery.agreedDeadline).toEqual(new Date(deadline));
    expect(result.delivery.companyDeadlineConfirmedAt).toBeInstanceOf(Date);
    expect(result.delivery.freelancerDeadlineConfirmedAt).toBeInstanceOf(Date);
    expect(revisions).toHaveLength(1);
  });

  it('creates an auditable extension and keeps the old deadline active pending confirmation', async () => {
    await service.setProjectDeadline(
      companyId,
      UserRole.COMPANY,
      agreementId,
      { agreedDeadline: deadline },
    );

    await service.setProjectDeadline(
      freelancerId,
      UserRole.FREELANCER,
      agreementId,
      { agreedDeadline: deadline },
    );

    delivery.agreement.status = PaymentAgreementStatus.ACTIVE;
    delivery.status = ProjectDeliveryStatus.IN_PROGRESS;

    const extension = '2027-01-25T12:00:00.000Z';

    const result = await service.setProjectDeadline(
      companyId,
      UserRole.COMPANY,
      agreementId,
      { agreedDeadline: extension },
    );

    expect(result.mutuallyConfirmed).toBe(false);
    expect(result.delivery.agreedDeadline).toEqual(new Date(deadline));
    expect(result.revision.previousDeadline).toEqual(new Date(deadline));
    expect(result.revision.proposedDeadline).toEqual(new Date(extension));
    expect(revisions).toHaveLength(2);
  });

  it('applies an extension only after the other party confirms it', async () => {
    await service.setProjectDeadline(
      companyId,
      UserRole.COMPANY,
      agreementId,
      { agreedDeadline: deadline },
    );

    await service.setProjectDeadline(
      freelancerId,
      UserRole.FREELANCER,
      agreementId,
      { agreedDeadline: deadline },
    );

    delivery.agreement.status = PaymentAgreementStatus.ACTIVE;
    delivery.status = ProjectDeliveryStatus.IN_PROGRESS;

    const extension = '2027-01-25T12:00:00.000Z';

    await service.setProjectDeadline(
      companyId,
      UserRole.COMPANY,
      agreementId,
      { agreedDeadline: extension },
    );

    const result = await service.setProjectDeadline(
      freelancerId,
      UserRole.FREELANCER,
      agreementId,
      { agreedDeadline: extension },
    );

    expect(result.mutuallyConfirmed).toBe(true);
    expect(result.delivery.agreedDeadline).toEqual(new Date(extension));
    expect(revisions).toHaveLength(2);
  });

  it('preserves superseded pending proposals in the audit history', async () => {
    await service.setProjectDeadline(
      companyId,
      UserRole.COMPANY,
      agreementId,
      { agreedDeadline: deadline },
    );

    const replacement = '2027-01-20T12:00:00.000Z';

    await service.setProjectDeadline(
      freelancerId,
      UserRole.FREELANCER,
      agreementId,
      { agreedDeadline: replacement },
    );

    expect(revisions).toHaveLength(2);
    expect(revisions[0].proposedDeadline).toEqual(new Date(deadline));
    expect(revisions[1].proposedDeadline).toEqual(new Date(replacement));
    expect(revisions[0].freelancerConfirmedAt).toBeNull();
  });

  it('rejects an extension that shortens or preserves the current deadline', async () => {
    delivery.agreement.status = PaymentAgreementStatus.ACTIVE;
    delivery.status = ProjectDeliveryStatus.IN_PROGRESS;
    delivery.agreedDeadline = new Date(deadline);

    await expect(
      service.setProjectDeadline(
        companyId,
        UserRole.COMPANY,
        agreementId,
        { agreedDeadline: deadline },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(revisions).toHaveLength(0);
  });

  it('rejects deadlines in the past', async () => {
    await expect(
      service.setProjectDeadline(
        companyId,
        UserRole.COMPANY,
        agreementId,
        { agreedDeadline: '2020-01-01T12:00:00.000Z' },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects an unassigned freelancer', async () => {
    await expect(
      service.setProjectDeadline(
        'another-freelancer',
        UserRole.FREELANCER,
        agreementId,
        { agreedDeadline: deadline },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects unauthorized company members', async () => {
    prisma.organizationMember.findFirst.mockResolvedValue(null);

    await expect(
      service.setProjectDeadline(
        companyId,
        UserRole.COMPANY,
        agreementId,
        { agreedDeadline: deadline },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects extensions after project completion', async () => {
    delivery.agreement.status = PaymentAgreementStatus.ACTIVE;
    delivery.status = ProjectDeliveryStatus.COMPLETED;
    delivery.completedAt = new Date();

    await expect(
      service.setProjectDeadline(
        companyId,
        UserRole.COMPANY,
        agreementId,
        { agreedDeadline: deadline },
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects extensions during a dispute', async () => {
    delivery.agreement.status = PaymentAgreementStatus.ACTIVE;
    delivery.status = ProjectDeliveryStatus.DISPUTED;

    await expect(
      service.setProjectDeadline(
        companyId,
        UserRole.COMPANY,
        agreementId,
        { agreedDeadline: deadline },
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects invalid date values', async () => {
    await expect(
      service.setProjectDeadline(
        companyId,
        UserRole.COMPANY,
        agreementId,
        { agreedDeadline: 'not-a-valid-date' },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
