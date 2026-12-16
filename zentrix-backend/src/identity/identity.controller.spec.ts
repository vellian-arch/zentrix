
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';

import { IdentityController } from './identity.controller.js';

describe('IdentityController', () => {
  let controller: IdentityController;

  const identityServiceMock = {};

  const securityEventsMock = {
    getUserHistory: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    controller = new IdentityController(
      identityServiceMock as any,
      securityEventsMock as any,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should return security history for the authenticated user', async () => {
    const expected = {
      events: [{ id: 'event-1', type: 'LOGIN' }],
      pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      },
    };

    securityEventsMock.getUserHistory.mockResolvedValue(expected);

    const result = await controller.getSecurityHistory(
      { user: { id: 'user-1' } },
    );

    expect(securityEventsMock.getUserHistory).toHaveBeenCalledWith(
      'user-1',
      1,
      20,
    );

    expect(result).toEqual(expected);
  });

  it('should accept valid pagination parameters', async () => {
    securityEventsMock.getUserHistory.mockResolvedValue({
      events: [],
      pagination: {},
    });

    await controller.getSecurityHistory(
      { user: { id: 'user-1' } },
      '3',
      '50',
    );

    expect(securityEventsMock.getUserHistory).toHaveBeenCalledWith(
      'user-1',
      3,
      50,
    );
  });

  it('should reject a page number below one', async () => {
    await expect(
      controller.getSecurityHistory(
        { user: { id: 'user-1' } },
        '0',
        '20',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('should reject a limit above 100', async () => {
    await expect(
      controller.getSecurityHistory(
        { user: { id: 'user-1' } },
        '1',
        '101',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('should reject non-numeric pagination parameters', async () => {
    await expect(
      controller.getSecurityHistory(
        { user: { id: 'user-1' } },
        'abc',
        '20',
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
