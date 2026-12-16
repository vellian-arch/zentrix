
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SecurityEventsService } from './security-events.service.js';

describe('SecurityEventsService', () => {
  let service: SecurityEventsService;

  const prismaMock = {
    securityEvent: {
      create: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    prismaMock.$transaction.mockImplementation(
      async (operations: Promise<any>[]) => Promise.all(operations),
    );

    service = new SecurityEventsService(prismaMock as any);
  });

  it('should record a security event', async () => {
    const event = { id: 'event-1', userId: 'user-1' };
    prismaMock.securityEvent.create.mockResolvedValue(event);

    const result = await service.logEvent(
      'user-1',
      'LOGIN' as any,
      {
        ipAddress: '127.0.0.1',
        userAgent: 'Test browser',
      },
    );

    expect(result).toEqual(event);
    expect(prismaMock.securityEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-1',
        type: 'LOGIN',
        ipAddress: '127.0.0.1',
        userAgent: 'Test browser',
      }),
    });
  });

  it('should truncate oversized IP addresses and user agents', async () => {
    prismaMock.securityEvent.create.mockResolvedValue({ id: 'event-2' });

    await service.logEvent('user-1', 'LOGIN' as any, {
      ipAddress: '1'.repeat(100),
      userAgent: 'A'.repeat(600),
    });

    const data = prismaMock.securityEvent.create.mock.calls[0][0].data;

    expect(data.ipAddress).toHaveLength(64);
    expect(data.userAgent).toHaveLength(500);
  });

  it('should return paginated history for the requested user', async () => {
    const events = [{ id: 'event-1' }, { id: 'event-2' }];

    prismaMock.securityEvent.findMany.mockResolvedValue(events);
    prismaMock.securityEvent.count.mockResolvedValue(25);

    const result = await service.getUserHistory('user-1', 2, 10);

    expect(prismaMock.securityEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1' },
        orderBy: { createdAt: 'desc' },
        skip: 10,
        take: 10,
      }),
    );

    expect(prismaMock.securityEvent.count).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
    });

    expect(result).toEqual({
      events,
      pagination: {
        page: 2,
        limit: 10,
        total: 25,
        totalPages: 3,
      },
    });
  });

  it('should enforce minimum page and limit values', async () => {
    prismaMock.securityEvent.findMany.mockResolvedValue([]);
    prismaMock.securityEvent.count.mockResolvedValue(0);

    const result = await service.getUserHistory('user-1', -5, 0);

    expect(result.pagination).toEqual({
      page: 1,
      limit: 1,
      total: 0,
      totalPages: 0,
    });
  });

  it('should cap the page size at 100', async () => {
    prismaMock.securityEvent.findMany.mockResolvedValue([]);
    prismaMock.securityEvent.count.mockResolvedValue(0);

    const result = await service.getUserHistory('user-1', 1, 500);

    expect(result.pagination.limit).toBe(100);
    expect(prismaMock.securityEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 100,
      }),
    );
  });
});
