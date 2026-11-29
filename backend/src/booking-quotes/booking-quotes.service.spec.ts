import { BookingQuotesService } from './booking-quotes.service';

describe('BookingQuotesService', () => {
  it('retains technician service area when marking a public quote as viewed', async () => {
    const quote = {
      id: 1,
      status: 'issued',
      expiresAt: new Date(Date.now() + 60000),
      lines: [],
      technician: { id: 7, city: '杭州', province: '浙江', serviceArea: '西湖区' },
    };
    const prisma: any = {
      bookingQuote: {
        findUnique: jest.fn().mockResolvedValueOnce(quote).mockResolvedValue({ ...quote, status: 'viewed' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const service = new BookingQuotesService(prisma, {} as never, {} as never);
    const result = await service.publicDetail('a'.repeat(48));
    expect(result).toMatchObject({
      status: 'viewed', technicianCity: '杭州', technicianProvince: '浙江',
      technicianServiceArea: '西湖区',
    });
  });

  it('uses authoritative service price and technician attribution', async () => {
    const prisma: any = {
      technician: {
        findUnique: jest.fn().mockResolvedValue({
          id: 7,
          name: '贝贝',
          status: 'active',
          invitationCode: 'ABCD1234',
          shopAddresses:
            '[{"name":"听栖美甲工作室","latitude":"invalid","longitude":"120.1"}]',
          bookingNotes: '迟到请提前联系',
          brandProfile: {
            latePolicy: '迟到 15 分钟请联系主理人',
            cancellationPolicy: '提前一天可免费改期',
          },
        }),
      },
      service: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 11,
            publicId: 'svc-1',
            name: '基础护理',
            priceMinFen: 8800,
            durationMinutes: 60,
          },
        ]),
      },
      bookingQuote: {
        create: jest.fn(async ({ data }) => ({
          id: 1,
          ...data,
          lines: data.lines.create,
        })),
      },
    };
    const service = new BookingQuotesService(prisma, {} as never, {} as never);
    const result = await service.create(7, {
      lines: [
        { lineType: 'service', servicePublicId: 'svc-1' },
        {
          lineType: 'material',
          name: '珍珠饰品',
          unitPriceFen: 1200,
          quantity: 2,
        },
      ],
      finalPriceFen: 10500,
      totalDurationMinutes: 150,
    });
    expect(result.invitationCode).toBe('ABCD1234');
    expect(result.lines[0]).toMatchObject({
      unitPriceFen: 8800,
      subtotalFen: 8800,
    });
    expect(result.materialSubtotalFen).toBe(2400);
    expect(result.totalDurationMinutes).toBe(150);
    expect(result.shopLatitude).toBeNull();
    expect(result.shopLongitude).toBe(120.1);
    expect(result.bookingRules).toContain('改期/取消规则：提前一天可免费改期');
    expect(result.sharePath).toContain('invite=ABCD1234');
  });

  it('invalidates the quote and notifies technician when customer declines', async () => {
    const tx: any = {
      bookingQuote: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      notificationEvent: {
        upsert: jest.fn().mockResolvedValue({ id: 101 }),
      },
    };
    const prisma: any = {
      bookingQuote: {
        findUnique: jest.fn().mockResolvedValue({
          id: 1,
          quoteNo: 'ONQ1',
          technicianId: 7,
          finalPriceFen: 19800,
          clientUserId: null,
          status: 'viewed',
          expiresAt: new Date(Date.now() + 60000),
          lines: [],
        }),
      },
      $transaction: jest.fn((fn) => fn(tx)),
    };
    const chatGateway: any = { broadcastBookingChanged: jest.fn() };
    const service = new BookingQuotesService(prisma, {} as never, {} as never, undefined, chatGateway);
    await expect(service.decline('c'.repeat(48), '最近没空')).resolves.toEqual({
      saved: true,
      status: 'declined',
      declineReason: '最近没空',
    });
    expect(tx.bookingQuote.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 1, orderId: null }),
        data: expect.objectContaining({
          status: 'declined',
          declineReason: '最近没空',
          declinedAt: expect.any(Date),
        }),
      }),
    );
    expect(tx.notificationEvent.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { eventKey: 'booking-quote-declined-1' },
        create: expect.objectContaining({
          eventType: 'booking_quote_declined',
          recipientRole: 'technician',
          recipientId: 7,
        }),
      }),
    );
    expect(chatGateway.broadcastBookingChanged).toHaveBeenCalled();
  });

  it('binds the authenticated client to the quote technician when accepting', async () => {
    const quote: any = {
      id: 1,
      quoteNo: 'ONQ1',
      technicianId: 7,
      invitationCodeSnapshot: 'ABCD1234',
      clientUserId: null,
      status: 'viewed',
      expiresAt: new Date(Date.now() + 60000),
      lines: [],
    };
    const tx: any = {
      clientTechBinding: { upsert: jest.fn() },
      customer: { upsert: jest.fn().mockResolvedValue({ id: 22 }) },
      bookingQuote: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn().mockResolvedValue({
          ...quote,
          clientUserId: 8,
          customerId: 22,
          status: 'accepted_pending_schedule',
        }),
      },
    };
    const prisma: any = {
      bookingQuote: { findUnique: jest.fn().mockResolvedValue(quote) },
      clientUser: {
        findUnique: jest.fn().mockResolvedValue({
          id: 8,
          status: 'active',
          phone: '13800000000',
          nickname: '客户',
        }),
      },
      clientTechBinding: { count: jest.fn().mockResolvedValue(0) },
      $transaction: jest.fn((fn) => fn(tx)),
    };
    const service = new BookingQuotesService(prisma, {} as never, {} as never);
    const result = await service.accept(8, 'd'.repeat(48));
    expect(tx.clientTechBinding.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          clientId: 8,
          techId: 7,
          inviteCode: 'ABCD1234',
          bindSource: 'booking_quote',
        }),
      }),
    );
    expect(result.status).toBe('accepted_pending_schedule');
  });

  it('prevents another client from accepting an attributed quote', async () => {
    const prisma: any = {
      bookingQuote: {
        findUnique: jest.fn().mockResolvedValue({
          id: 1,
          technicianId: 7,
          clientUserId: 8,
          status: 'accepted_pending_schedule',
          expiresAt: new Date(Date.now() + 60000),
          lines: [],
        }),
      },
    };
    const service = new BookingQuotesService(prisma, {} as never, {} as never);
    await expect(service.accept(9, 'a'.repeat(48))).rejects.toThrow('其他客户');
  });

  it('books with server-owned idempotency and quoted duration', async () => {
    const quote: any = {
      id: 5,
      quoteNo: 'ONQ1',
      technicianId: 7,
      clientUserId: 8,
      status: 'accepted_pending_schedule',
      version: 1,
      expiresAt: new Date(Date.now() + 60000),
      serviceType: '到店美甲',
      requirement: '参考图款式',
      referenceImages: null,
      serviceSubtotalFen: 8800,
      materialSubtotalFen: 1200,
      surchargeSubtotalFen: 0,
      discountAmountFen: 500,
      finalPriceFen: 9500,
      totalDurationMinutes: 105,
      shopNameSnapshot: '听栖美甲工作室',
      lines: [
        {
          id: 1,
          lineType: 'service',
          serviceId: 11,
          servicePublicIdSnapshot: 'svc-1',
          nameSnapshot: '基础护理',
          unitPriceFen: 8800,
          durationMinutes: 60,
          quantity: 1,
          subtotalFen: 8800,
          sortOrder: 0,
        },
        {
          id: 2,
          lineType: 'material',
          serviceId: null,
          servicePublicIdSnapshot: null,
          nameSnapshot: '饰品',
          unitPriceFen: 1200,
          durationMinutes: 45,
          quantity: 1,
          subtotalFen: 1200,
          sortOrder: 1,
        },
      ],
    };
    const tx: any = {
      order: { update: jest.fn() },
      notificationEvent: { upsert: jest.fn().mockResolvedValue({ id: 201 }) },
      bookingQuote: {
        update: jest.fn().mockResolvedValue({
          ...quote,
          status: 'booked',
          orderId: 33,
          order: { id: 33, orderNo: 'O1', startTime: new Date('2099-01-01T10:00:00+08:00') },
        }),
      },
    };
    const prisma: any = {
      bookingQuote: { findUnique: jest.fn().mockResolvedValue(quote) },
      $transaction: jest.fn((fn) => fn(tx)),
    };
    const clientOrders: any = {
      create: jest.fn().mockResolvedValue({ id: 33 }),
    };
    const notifications = { enqueueBookingEvent: jest.fn().mockResolvedValue({ sent: 1 }) };
    const chatGateway: any = { broadcastBookingChanged: jest.fn() };
    const service = new BookingQuotesService(prisma, clientOrders, {} as never, notifications as never, chatGateway);
    await service.book(8, 'b'.repeat(48), {
      version: 1,
      serviceDate: '2099-01-01',
      startTime: '10:00',
    });
    expect(notifications.enqueueBookingEvent).toHaveBeenCalledWith(tx, expect.objectContaining({ id: 33 }), 'client_success');
    expect(notifications.enqueueBookingEvent).toHaveBeenCalledWith(tx, expect.objectContaining({ id: 33 }), 'technician_new');
    expect(tx.notificationEvent.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { eventKey: 'booking-quote-booked-5' },
        create: expect.objectContaining({
          eventType: 'booking_quote_booked',
          recipientRole: 'technician',
          recipientId: 7,
          orderId: 33,
        }),
      }),
    );
    expect(chatGateway.broadcastBookingChanged).toHaveBeenCalledWith(expect.objectContaining({ id: 33 }));
    expect(clientOrders.create).toHaveBeenCalledWith(
      8,
      expect.objectContaining({
        applicationKey: 'booking-quote-5',
        shopAddress: { name: '听栖美甲工作室' },
      }),
      expect.objectContaining({
        totalDurationMinutes: 105,
        finalPriceFen: 9500,
      }),
    );
  });

  it('validates addressId and clears shopAddress for home service booking', async () => {
    const homeQuote: any = {
      id: 6,
      quoteNo: 'ONQ6',
      publicToken: 'd'.repeat(48),
      clientUserId: 8,
      status: 'accepted_pending_schedule',
      version: 1,
      technicianId: 3,
      serviceType: '上门美甲',
      shopNameSnapshot: null,
      lines: [],
      serviceSubtotalFen: 10000,
      materialSubtotalFen: 0,
      surchargeSubtotalFen: 0,
      finalPriceFen: 10000,
      totalDurationMinutes: 60,
    };
    const tx: any = {
      order: { update: jest.fn() },
      bookingQuote: {
        update: jest.fn().mockResolvedValue({
          ...homeQuote,
          status: 'booked',
          orderId: 34,
          order: { id: 34, orderNo: 'O2' },
        }),
      },
    };
    const prisma: any = {
      bookingQuote: { findUnique: jest.fn().mockResolvedValue(homeQuote) },
      $transaction: jest.fn((fn) => fn(tx)),
    };
    const clientOrders: any = {
      create: jest.fn().mockResolvedValue({ id: 34 }),
    };
    const service = new BookingQuotesService(prisma, clientOrders, {} as never);

    await expect(
      service.book(8, 'd'.repeat(48), {
        version: 1,
        serviceDate: '2099-01-01',
        startTime: '10:00',
      }),
    ).rejects.toThrow('上门美甲请选择服务地址');

    await service.book(8, 'd'.repeat(48), {
      version: 1,
      serviceDate: '2099-01-01',
      startTime: '10:00',
      addressId: 99,
    });

    expect(clientOrders.create).toHaveBeenCalledWith(
      8,
      expect.objectContaining({
        techId: 3,
        serviceType: '上门美甲',
        addressId: 99,
        shopAddress: undefined,
      }),
      expect.anything(),
    );
  });
});

