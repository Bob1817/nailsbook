import { BadRequestException } from '@nestjs/common';
import { BookingQuotesService } from '../booking-quotes/booking-quotes.service';
import { OrdersService } from './orders.service';
import { CustomersService } from '../customers/customers.service';

describe('REQ-04 Anti-no-show light contract', () => {
  it('records bookingRulesAcceptedAt on quote booking and rejects explicit false', async () => {
    const token = 'a'.repeat(48);
    const quote = {
      id: 11,
      quoteNo: 'ONQ20261202ABCD',
      publicToken: token,
      technicianId: 5,
      clientUserId: 9,
      status: 'accepted_pending_schedule',
      version: 1,
      serviceType: '到店美甲',
      shopNameSnapshot: '测试工作室',
      bookingRulesSnapshot: '如需改期请提前 12 小时告知',
      serviceSubtotalFen: 16800,
      materialSubtotalFen: 0,
      surchargeSubtotalFen: 0,
      discountAmountFen: 0,
      finalPriceFen: 16800,
      totalDurationMinutes: 60,
      expiresAt: new Date(Date.now() + 86400000),
      lines: [],
      order: null,
    };

    const orderUpdate = jest.fn().mockResolvedValue({ id: 77 });
    const prisma: any = {
      bookingQuote: {
        findUnique: jest.fn().mockResolvedValue(quote),
        update: jest.fn().mockResolvedValue({
          ...quote,
          status: 'booked',
          orderId: 77,
          order: { id: 77, orderNo: 'OD77', startTime: new Date(), customer: { name: '小美' } },
        }),
      },
      order: { update: orderUpdate },
      $transaction: jest.fn((fn: any) => fn(prisma)),
    };
    const clientOrders: any = {
      create: jest.fn().mockResolvedValue({
        id: 77,
        startTime: new Date('2026-12-03T10:00:00.000Z'),
        endTime: new Date('2026-12-03T11:00:00.000Z'),
      }),
    };
    const service = new BookingQuotesService(prisma, clientOrders, {} as any);

    await expect(
      service.book(9, token, {
        version: 1,
        serviceDate: '2026-12-03',
        startTime: '10:00',
        bookingRulesAccepted: false,
      }),
    ).rejects.toThrow(BadRequestException);

    await service.book(9, token, {
      version: 1,
      serviceDate: '2026-12-03',
      startTime: '10:00',
      bookingRulesAccepted: true,
    });

    expect(orderUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 77 },
        data: expect.objectContaining({
          bookingRulesAcceptedAt: expect.any(Date),
        }),
      }),
    );
  });

  it('marks noShowReason when cancelling as no_show or late_reschedule and computes technician-only attendanceStats', async () => {
    const orderUpdate = jest.fn().mockResolvedValue({ id: 88, status: 'cancelled' });
    const prisma: any = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 88,
          technicianId: 5,
          customerId: 12,
          clientUserId: null,
          status: 'pending_shop',
          isDepositPaid: false,
          cancelReason: null,
          customer: { serviceRecords: [] },
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: orderUpdate,
      },
      paymentOrder: { updateMany: jest.fn() },
      bookingTradeOrder: { updateMany: jest.fn() },
      orderReminder: { updateMany: jest.fn() },
      blockedTimeSlot: { deleteMany: jest.fn() },
      $transaction: jest.fn((fn: any) => fn(prisma)),
    };
    const ordersService = new OrdersService(prisma, {} as any);

    await ordersService.cancel(88, '', undefined, 'cancelled', 'no_show');
    expect(orderUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          cancelReason: '客户爽约',
          noShowReason: '客户爽约',
        }),
      }),
    );

    await ordersService.cancel(88, '', undefined, 'cancelled', 'late_reschedule');
    expect(orderUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          cancelReason: '临期改期',
          noShowReason: 'late_reschedule',
        }),
      }),
    );

    const customerPrisma: any = {
      customer: {
        findUnique: jest.fn().mockResolvedValue({
          id: 12,
          technicianId: 5,
          name: '小美',
          orders: [
            { id: 1, status: 'cancelled', noShowReason: '客户爽约', startTime: new Date(), completedAt: null, createdAt: new Date() },
            { id: 2, status: 'cancelled', noShowReason: 'late_reschedule', startTime: new Date(), completedAt: null, createdAt: new Date() },
            { id: 3, status: 'completed', noShowReason: null, startTime: new Date(), completedAt: new Date(), createdAt: new Date() },
          ],
          revenues: [],
          workAccesses: [],
          followUps: [],
          leads: [],
          serviceRecords: [],
          profileFacts: [],
          lifecycleHistories: [],
        }),
      },
    };
    const customersService = new CustomersService(customerPrisma);
    const detail = await customersService.findOne(12);
    expect(detail.attendanceStats).toEqual({
      noShowCount: 1,
      lateRescheduleCount: 1,
    });
  });
});
