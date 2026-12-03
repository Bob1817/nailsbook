import { ForbiddenException } from '@nestjs/common';
import { CustomersService } from './customers.service';

describe('CustomersService REQ-03 maintenance recall', () => {
  const now = new Date('2026-12-01T10:00:00.000Z');

  function makeService(overrides: Record<string, any> = {}) {
    const prisma: any = {
      customer: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue({ technicianId: 7 }),
        update: jest.fn().mockResolvedValue({}),
      },
      order: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      customerFollowUp: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue({ id: 1 }),
      },
      technicianSubscription: {
        findUnique: jest.fn().mockResolvedValue({
          status: 'active',
          plan: { code: 'free' },
          expiredAt: null,
        }),
      },
      actionTask: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn().mockImplementation(async (cb) => cb(prisma)),
      ...overrides,
    };
    return { service: new CustomersService(prisma), prisma };
  }

  it('excludes customers with active future bookings and enforces free monthly quota of 5', async () => {
    const makeCustomer = (id: number, name: string) => ({
      id,
      name,
      phone: `1380013800${id}`,
      avatarUrl: null,
      tags: '偏好裸色',
      lastServiceAt: new Date(now.getTime() - 30 * 86_400_000),
      suggestedMaintenanceAt: new Date(now.getTime() - 2 * 86_400_000),
      clientUser: { wechat: `wx_${id}`, avatarUrl: null },
      serviceRecords: [
        {
          id: 100 + id,
          orderId: 200 + id,
          actualEndTime: new Date(now.getTime() - 30 * 86_400_000),
          nailShape: '短方',
          materials: '042 裸粉',
          nailCondition: '甲面偏薄',
          nextServiceNotes: '下次厚建构',
          photos: [{ url: '/uploads/a.webp' }],
        },
      ],
    });

    const { service, prisma } = makeService();
    prisma.customer.findMany.mockResolvedValue([
      makeCustomer(1, '小美'),
      makeCustomer(2, '已预约客户'),
      makeCustomer(3, '小晴'),
      makeCustomer(4, '小雅'),
      makeCustomer(5, '小琳'),
      makeCustomer(6, '小琪'),
      makeCustomer(7, '小安'),
    ]);
    // 客户 2 已有进行中/未来有效预约，应被排除
    prisma.order.findMany.mockResolvedValue([{ customerId: 2 }]);

    const res = await service.getMaintenanceDue(7, now);
    expect(res.totalDue).toBe(6);
    expect(res.isUnlimited).toBe(false);
    expect(res.items).toHaveLength(5);
    expect(res.lockedCount).toBe(1);
    expect(res.items.map((i) => i.customerId)).toEqual([1, 3, 4, 5, 6]);
    expect(res.items[0].scripts).toHaveLength(3);
    expect(res.items[0].lastRecord?.nailShape).toBe('短方');
  });

  it('blocks free tier contacted action after 5 recalls in the same month and allows snooze_7d', async () => {
    const { service, prisma } = makeService();
    prisma.customerFollowUp.count.mockResolvedValue(5);

    await expect(
      service.handleMaintenanceAction(1, 7, 'contacted', undefined, now),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const snooze = await service.handleMaintenanceAction(1, 7, 'snooze_7d', undefined, now);
    expect(snooze.success).toBe(true);
    expect(prisma.customer.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1 },
        data: { suggestedMaintenanceAt: new Date(now.getTime() + 7 * 86_400_000) },
      }),
    );
    expect(prisma.actionTask.updateMany).toHaveBeenCalled();
  });
});
