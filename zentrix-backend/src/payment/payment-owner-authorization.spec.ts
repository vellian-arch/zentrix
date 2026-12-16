import { describe, expect, it, vi } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { PaymentService } from './payment.service.js';

describe('PaymentService client ownership', () => {
  const userId = 'client-user-id';

  it('allows the individual client who owns the agreement', async () => {
    const organizationMember = { findFirst: vi.fn() };
    const service = new PaymentService({ organizationMember } as any);

    await expect(
      service.assertPaymentClient(userId, 'INDIVIDUAL_CLIENT', {
        individualClientId: userId,
        organizationId: null,
      }),
    ).resolves.toBeUndefined();
    expect(organizationMember.findFirst).not.toHaveBeenCalled();
  });

  it('rejects a different individual client', async () => {
    const service = new PaymentService({ organizationMember: { findFirst: vi.fn() } } as any);

    await expect(
      service.assertPaymentClient(userId, 'INDIVIDUAL_CLIENT', {
        individualClientId: 'another-user-id',
        organizationId: null,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('keeps company checkout limited to active organization owners and admins', async () => {
    const organizationMember = { findFirst: vi.fn().mockResolvedValue({ role: 'OWNER' }) };
    const service = new PaymentService({ organizationMember } as any);

    await expect(
      service.assertPaymentClient(userId, 'COMPANY', {
        individualClientId: null,
        organizationId: 'organization-id',
      }),
    ).resolves.toBeUndefined();
    expect(organizationMember.findFirst).toHaveBeenCalledOnce();
  });
});
