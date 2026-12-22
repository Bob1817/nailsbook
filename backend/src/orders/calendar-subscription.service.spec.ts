import { NotFoundException } from '@nestjs/common';
import { CalendarSubscriptionService } from './calendar-subscription.service';

describe('CalendarSubscriptionService', () => {
  const createPrismaMock = () => ({
    technician: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    order: {
      findMany: jest.fn(),
    },
  });

  afterEach(() => {
    delete process.env.PUBLIC_API_BASE_URL;
  });

  it('lazy-generates a calendarToken when missing and returns https + webcal URLs', async () => {
    const host = 'api.lunails.cn';
    process.env.PUBLIC_API_BASE_URL = `https://${host}/`;
    const prisma = createPrismaMock();
    prisma.technician.findUnique.mockResolvedValue({
      id: 7,
      calendarToken: null,
    });
    prisma.technician.update.mockResolvedValue({ id: 7 });

    const service = new CalendarSubscriptionService(prisma as any);
    const res = await service.getSubscription(7);

    expect(res.token).toMatch(/^[a-f0-9]{32}$/);
    expect(res.httpsUrl).toBe(
      `https://${host}/api/public/calendar/${res.token}.ics`,
    );
    expect(res.webcalUrl).toBe(
      `webcal://${host}/api/public/calendar/${res.token}.ics`,
    );
    expect(prisma.technician.update).toHaveBeenCalledWith({
      where: { id: 7 },
      data: { calendarToken: res.token },
    });
  });

  it('rotates the token on resetToken', async () => {
    const prisma = createPrismaMock();
    prisma.technician.findUnique.mockResolvedValue({ id: 7 });
    prisma.technician.update.mockResolvedValue({ id: 7 });

    const service = new CalendarSubscriptionService(prisma as any);
    const res = await service.resetToken(7);

    expect(res.token).toMatch(/^[a-f0-9]{32}$/);
    expect(prisma.technician.update).toHaveBeenCalledWith({
      where: { id: 7 },
      data: { calendarToken: res.token },
    });
  });

  it('builds a valid ICS feed with VALARM reminders and proper escaping', async () => {
    const prisma = createPrismaMock();
    const token = 'a'.repeat(32);
    prisma.technician.findUnique.mockResolvedValue({
      id: 7,
      name: '小鹿',
    });
    prisma.order.findMany.mockResolvedValue([
      {
        id: 101,
        orderNo: 'NB20261220001',
        status: 'pending_shop',
        startTime: new Date('2026-12-20T06:00:00.000Z'),
        endTime: new Date('2026-12-20T08:00:00.000Z'),
        totalDurationMinutes: 120,
        address: '杭州市西湖区, 101室; 3楼',
        remark: '敏感甲床\n需要轻柔卸甲',
        quotePrice: 268,
        actualAmount: null,
        finalPriceFen: 26800,
        customTitle: null,
        customer: { name: '林小姐', phone: '13800138000' },
        service: { name: '纯色建构' },
        serviceLines: [{ nameSnapshot: '纯色建构' }, { nameSnapshot: '卸甲' }],
        sourceWork: null,
      },
    ]);

    const service = new CalendarSubscriptionService(prisma as any);
    const ics = await service.buildIcsFeedByToken(`${token}.ics`);

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('X-WR-CALNAME:OnlyNail 排期 · 小鹿');
    expect(ics).toContain('UID:onlynail-order-101@lunails.cn');
    expect(ics).toContain('DTSTART:20261220T060000Z');
    expect(ics).toContain('DTEND:20261220T080000Z');
    expect(ics).toContain('SUMMARY:林小姐 · 纯色建构、卸甲');
    expect(ics).toContain('LOCATION:杭州市西湖区\\, 101室\\; 3楼');
    expect(ics).toContain('TRIGGER:-PT60M');
    expect(ics).toContain('TRIGGER:-PT15M');
    expect(ics).toContain('STATUS:CONFIRMED');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('rejects malformed or unknown tokens with NotFoundException', async () => {
    const prisma = createPrismaMock();
    const service = new CalendarSubscriptionService(prisma as any);

    await expect(service.buildIcsFeedByToken('invalid-token')).rejects.toThrow(
      NotFoundException,
    );
  });
});
