import { BadRequestException } from '@nestjs/common';
import { PublicGuestOrdersController } from './public-orders.controller';
import { ClientOrdersService } from './client-orders.service';
import { BookingQuotesService } from '../booking-quotes/booking-quotes.service';
import { CustomersService } from '../customers/customers.service';
import { ClientAuthService } from '../client-auth/client-auth.service';

describe('免登录预约 + 客户维护提醒 + 备注名 + 客户合并 + 登录后自动认领 全链路测试', () => {
  const futureDate = '2027-06-15';

  function createGuestOrderHarness() {
    const customers: any[] = [];
    const orders: any[] = [];
    let nextCustomerId = 100;
    let nextOrderId = 500;

    const tx = {
      customer: {
        findFirst: jest.fn(async ({ where }: any) => {
          return (
            customers.find(
              (c) =>
                c.technicianId === where.technicianId &&
                c.phone === where.phone &&
                c.archivedAt == null,
            ) || null
          );
        }),
        create: jest.fn(async ({ data }: any) => {
          const created = { id: ++nextCustomerId, archivedAt: null, ...data };
          customers.push(created);
          return created;
        }),
      },
      order: {
        create: jest.fn(async ({ data }: any) => {
          const created = { id: ++nextOrderId, createdAt: new Date(), ...data };
          orders.push(created);
          return created;
        }),
      },
    };

    const prisma: any = {
      technician: {
        findFirst: jest.fn(async ({ where }: any) =>
          where.id === 1
            ? {
                id: 1,
                name: '林栖 Luna',
                status: 'active',
                shopAddresses: JSON.stringify([
                  {
                    name: '栖木美甲工作室',
                    province: '上海市',
                    city: '上海市',
                    district: '静安区',
                    detailAddress: '巨鹿路 88 号',
                    enabled: true,
                  },
                ]),
              }
            : null,
        ),
      },
      order: {
        count: jest.fn(async ({ where }: any) => {
          return orders.filter((o) => {
            const c = customers.find((item) => item.id === o.customerId);
            return (
              o.technicianId === where.technicianId &&
              o.status === 'pending_confirm' &&
              c?.phone === where.customer?.phone
            );
          }).length;
        }),
      },
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    };

    const chatGateway: any = { broadcastBookingChanged: jest.fn() };
    const controller = new PublicGuestOrdersController(prisma, chatGateway);

    return { controller, prisma, customers, orders, chatGateway };
  }

  test('1. 首次免登录到店预约创建待维护新客，上门预约缺地址被拦截', async () => {
    const { controller, customers, orders } = createGuestOrderHarness();

    await expect(
      controller.guestBook({
        technicianId: 1,
        phone: '13800138001',
        serviceType: '上门美甲',
        serviceDate: futureDate,
        startTime: '14:00',
      }),
    ).rejects.toThrow(BadRequestException);

    const voucher = await controller.guestBook({
      technicianId: 1,
      phone: '13800138001',
      clientName: '小晴',
      serviceType: '到店美甲',
      serviceDate: futureDate,
      startTime: '14:00',
      remark: '想做日系透色法式',
    });

    expect(voucher.guestBooked).toBe(true);
    expect(voucher.status).toBe('pending_confirm');
    expect(voucher.technicianName).toBe('林栖 Luna');
    expect(voucher.shopName).toBe('栖木美甲工作室');
    expect(voucher.orderNo).toMatch(/^ONG/);
    expect((voucher as any).customer).toBeUndefined();
    expect((voucher as any).customerId).toBeUndefined();

    expect(customers).toHaveLength(1);
    expect(customers[0]).toMatchObject({
      technicianId: 1,
      clientUserId: null,
      name: '小晴',
      phone: '13800138001',
      sourceType: 'guest_booking',
      pendingProfileReview: true,
    });
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({
      customerId: customers[0].id,
      status: 'pending_confirm',
      source: 'guest_booking',
      remark: '想做日系透色法式',
    });
  });

  test('2. 同手机号二次免登录静默匹配老客且严禁回显历史备注与隐私信息', async () => {
    const { controller, customers, orders } = createGuestOrderHarness();
    customers.push({
      id: 77,
      technicianId: 1,
      clientUserId: null,
      name: '王小姐-静安老客-对甲油胶过敏',
      phone: '13900139000',
      address: '上海市静安区保密门牌号 1201',
      notes: '内部隐私备注',
      sourceType: 'guest_booking',
      pendingProfileReview: false,
      archivedAt: null,
    });

    const voucher = await controller.guestBook({
      technicianId: 1,
      phone: '13900139000',
      serviceType: '上门美甲',
      address: '上海市徐汇区新地址 88 号',
      serviceDate: futureDate,
      startTime: '16:00',
    });

    expect(customers).toHaveLength(1);
    expect(orders).toHaveLength(1);
    expect(orders[0].customerId).toBe(77);
    const serialized = JSON.stringify(voucher);
    expect(serialized).not.toContain('王小姐-静安老客');
    expect(serialized).not.toContain('保密门牌号');
    expect(serialized).not.toContain('内部隐私备注');
    expect(voucher.shopAddress).toBe('上海市徐汇区新地址 88 号');
  });

  test('3. 24小时内同手机号超过3笔待确认免登录预约触发防刷限流', async () => {
    const { controller } = createGuestOrderHarness();
    for (let i = 0; i < 3; i += 1) {
      await controller.guestBook({
        technicianId: 1,
        phone: '13700137000',
        serviceType: '到店美甲',
        serviceDate: futureDate,
        startTime: `${10 + i * 2}:00`,
      });
    }

    await expect(
      controller.guestBook({
        technicianId: 1,
        phone: '13700137000',
        serviceType: '到店美甲',
        serviceDate: futureDate,
        startTime: '18:00',
      }),
    ).rejects.toThrow('今日提交的待确认预约较多');
  });

  test('4. 报价单免登录预约返回脱敏扁平回执并写入待维护新客', async () => {
    const token = 'a'.repeat(48);
    const quoteRecord: any = {
      id: 88,
      quoteNo: 'ONQ202612030001',
      publicToken: token,
      technicianId: 1,
      status: 'issued',
      version: 1,
      clientName: '报价单备注客',
      requirement: '极简猫眼',
      referenceImages: null,
      serviceType: '到店美甲',
      technicianNameSnapshot: '林栖 Luna',
      shopNameSnapshot: '栖木美甲工作室',
      shopAddressSnapshot: '上海市静安区巨鹿路 88 号',
      bookingRulesSnapshot: '请提前12小时改期',
      serviceSubtotalFen: 38800,
      materialSubtotalFen: 0,
      surchargeSubtotalFen: 0,
      discountAmountFen: 0,
      finalPriceFen: 38800,
      totalDurationMinutes: 120,
      expiresAt: new Date(Date.now() + 86400_000),
      orderId: null,
      lines: [
        {
          serviceId: 10,
          servicePublicIdSnapshot: 'svc-10',
          nameSnapshot: '日式透色建构',
          unitPriceFen: 38800,
          durationMinutes: 120,
          quantity: 1,
          subtotalFen: 38800,
          sortOrder: 0,
        },
      ],
    };

    const createdCustomers: any[] = [];
    const createdNotifications: any[] = [];
    const tx: any = {
      customer: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async ({ data }: any) => {
          const row = { id: 301, ...data };
          createdCustomers.push(row);
          return row;
        }),
      },
      bookingQuote: {
        updateMany: jest.fn(async () => ({ count: 1 })),
        update: jest.fn(async () => quoteRecord),
      },
      order: {
        create: jest.fn(async ({ data }: any) => ({ id: 901, ...data })),
      },
      notificationEvent: {
        upsert: jest.fn(async ({ create }: any) => {
          createdNotifications.push(create);
          return create;
        }),
      },
    };

    const prisma: any = {
      bookingQuote: {
        findUnique: jest.fn(async () => quoteRecord),
      },
      order: {
        count: jest.fn(async () => 0),
      },
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    };

    const service = new BookingQuotesService(
      prisma,
      {} as any,
      {} as any,
      undefined,
      { broadcastBookingChanged: jest.fn() } as any,
    );

    const res = await service.guestBook(token, {
      phone: '13600136000',
      clientName: '陈小姐',
      serviceDate: futureDate,
      startTime: '15:00',
      version: 1,
      bookingRulesAccepted: true,
    });

    expect(res.guestBooked).toBe(true);
    expect(res.orderNo).toMatch(/^ONG/);
    expect(res.finalPriceFen).toBe(38800);
    expect(res.status).toBe('pending_confirm');
    expect(createdCustomers[0]).toMatchObject({
      name: '陈小姐',
      phone: '13600136000',
      sourceType: 'guest_booking',
      pendingProfileReview: true,
    });
    expect(createdNotifications).toHaveLength(1);
    expect(JSON.parse(createdNotifications[0].payloadSnapshot).pendingProfileReview).toBe(true);
  });

  test('5. 美甲师确认加入客户库（含备注名）与合并重复客户事务校验', async () => {
    const updateCalls: any[] = [];
    const txOps: string[] = [];
    const customersById: Record<number, any> = {
      10: {
        id: 10,
        technicianId: 1,
        name: '林小姐-老客',
        phone: null,
        clientUserId: 501,
        completedServiceCount: 3,
        lifetimePaidAmount: 1200,
        lastServiceAt: new Date('2026-11-01T10:00:00Z'),
        pendingProfileReview: false,
        notes: '偏好日式透色',
        tags: '老客,透色',
      },
      20: {
        id: 20,
        technicianId: 1,
        name: '访客8001',
        phone: '13800138001',
        clientUserId: null,
        completedServiceCount: 1,
        lifetimePaidAmount: 388,
        lastServiceAt: new Date('2026-12-01T10:00:00Z'),
        pendingProfileReview: true,
        notes: '甲床偏薄，卸甲轻一点',
        tags: '老客,法式',
      },
    };

    const tx: any = {
      order: { updateMany: jest.fn(async () => txOps.push('order')) },
      revenue: { updateMany: jest.fn(async () => txOps.push('revenue')) },
      serviceRecord: { updateMany: jest.fn(async () => txOps.push('serviceRecord')) },
      lead: { updateMany: jest.fn(async () => txOps.push('lead')) },
      bookingQuote: { updateMany: jest.fn(async () => txOps.push('bookingQuote')) },
      customerFollowUp: { updateMany: jest.fn(async () => txOps.push('customerFollowUp')) },
      customerLifecycleHistory: {
        updateMany: jest.fn(async () => txOps.push('customerLifecycleHistory')),
      },
      customerProfileFact: {
        findMany: jest.fn(async ({ where }: any) => {
          if (where.customerId === 10) {
            return [{ id: 1, category: 'preference', content: '喜欢猫眼' }];
          }
          return [
            { id: 2, category: 'preference', content: '喜欢猫眼' },
            { id: 3, category: 'nail_condition', content: '甲床偏薄' },
          ];
        }),
        deleteMany: jest.fn(async ({ where }: any) => {
          txOps.push(`customerProfileFact:delete:${where.id.in.join(',')}`);
          return { count: where.id.in.length };
        }),
        updateMany: jest.fn(async () => txOps.push('customerProfileFact:migrate')),
      },
      nailWorkClientAccess: {
        findMany: jest.fn(async ({ where }: any) => {
          if (where.customerId === 10) return [{ id: 11, workId: 100 }];
          return [
            { id: 21, workId: 100 },
            { id: 22, workId: 101 },
          ];
        }),
        updateMany: jest.fn(async () => txOps.push('nailWorkClientAccess:migrate')),
        deleteMany: jest.fn(async ({ where }: any) => {
          txOps.push(`nailWorkClientAccess:delete:${where.id.in.join(',')}`);
          return { count: where.id.in.length };
        }),
      },
      publicationConsent: { updateMany: jest.fn(async () => txOps.push('publicationConsent')) },
      customer: {
        update: jest.fn(async ({ where, data }: any) => {
          customersById[where.id] = { ...customersById[where.id], ...data };
          return customersById[where.id];
        }),
        delete: jest.fn(async ({ where }: any) => {
          txOps.push(`delete:${where.id}`);
          delete customersById[where.id];
        }),
      },
    };

    const prisma: any = {
      customer: {
        findUnique: jest.fn(async ({ where }: any) => customersById[where.id] || null),
        findFirst: jest.fn(async ({ where }: any) => {
          const item = customersById[where.id];
          return item && item.technicianId === where.technicianId ? item : null;
        }),
        update: jest.fn(async ({ where, data }: any) => {
          updateCalls.push({ where, data });
          customersById[where.id] = { ...customersById[where.id], ...data };
          return customersById[where.id];
        }),
      },
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    };

    const customersService = new CustomersService(prisma);

    // 5A. 美甲师填写备注并确认加入客户库
    const confirmed = await customersService.confirmGuestCustomer(20, 1, '林小姐-免登录');
    expect(confirmed.name).toBe('林小姐-免登录');
    expect(confirmed.pendingProfileReview).toBe(false);

    // 5B. 美甲师将 20 合并到老客 10 名下（含唯一键冲突去重 + 备注/标签合并）
    const merged = await customersService.mergeCustomers(1, 10, 20);
    expect(merged).toEqual({ targetId: 10, mergedCustomerId: 20 });
    expect(tx.customer.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: expect.objectContaining({
        completedServiceCount: { increment: 1 },
        lifetimePaidAmount: { increment: 388 },
        clientUserId: 501,
        phone: '13800138001',
        pendingProfileReview: false,
        notes: '偏好日式透色\n甲床偏薄，卸甲轻一点',
        tags: '老客,透色,法式',
      }),
    });
    expect(txOps).toEqual(
      expect.arrayContaining([
        'order',
        'revenue',
        'serviceRecord',
        'bookingQuote',
        'customerFollowUp',
        'customerLifecycleHistory',
        'customerProfileFact:delete:2',
        'customerProfileFact:migrate',
        'nailWorkClientAccess:delete:21',
        'nailWorkClientAccess:migrate',
        'publicationConsent',
        'delete:20',
      ]),
    );
  });

  test('6. 客户端后续使用同手机号登录自动认领历史免登录客户与订单', async () => {
    const claimedCustomers: any[] = [];
    const claimedOrders: any[] = [];
    const prisma: any = {
      customer: {
        findMany: jest.fn(async () => [{ id: 20, technicianId: 1 }]),
        findUnique: jest.fn(async () => null),
        update: jest.fn(async ({ where, data }: any) => {
          claimedCustomers.push({ where, data });
        }),
      },
      order: {
        updateMany: jest.fn(async ({ where, data }: any) => {
          claimedOrders.push({ where, data });
          return { count: 2 };
        }),
      },
    };

    const clientAuth = new ClientAuthService(prisma, {} as any);
    await clientAuth.claimGuestRecordsByPhone(501, '13800138001');

    expect(claimedCustomers).toEqual([
      { where: { id: 20 }, data: { clientUserId: 501 } },
    ]);
    expect(claimedOrders).toEqual([
      {
        where: { customerId: 20, clientUserId: null },
        data: { clientUserId: 501 },
      },
    ]);
  });

  test('7. 美甲师自定义客户名称与备注不影响客户端展示客户自身昵称', async () => {
    const prisma: any = {
      order: {
        findFirst: jest.fn(async () => ({
          id: 901,
          orderNo: 'OD202612030001',
          status: 'pending_shop',
          serviceType: '到店美甲',
          startTime: new Date('2027-06-15T06:00:00Z'),
          endTime: new Date('2027-06-15T08:00:00Z'),
          clientUser: {
            id: 501,
            nickname: '小仙女本人昵称',
            phone: '13800138001',
          },
          customer: {
            id: 10,
            name: '美甲师内部备注名-常迟到',
            phone: '13800138001',
          },
          technician: {
            id: 1,
            name: '林栖 Luna',
            phone: '13900000001',
            avatarUrl: null,
            shopAddresses: '[]',
          },
        })),
      },
    };
    const clientOrdersService = new ClientOrdersService(prisma, {} as any, {} as any);
    const detail = await clientOrdersService.findOne(501, 901);
    expect(detail.customer?.name).toBe('小仙女本人昵称');
    expect(JSON.stringify(detail)).not.toContain('美甲师内部备注名-常迟到');
  });

  test('8. 客户端修改昵称时不覆盖美甲师自定义备注名，仅更新未自定义备注的默认快照', async () => {
    const customerUpdateCalls: any[] = [];
    const prisma: any = {
      clientUser: {
        findUnique: jest.fn(async () => ({
          nickname: '旧昵称',
          phone: '13800138001',
        })),
        update: jest.fn(async ({ data }: any) => ({
          id: 501,
          nickname: data.nickname,
          phone: '13800138001',
          wechat: null,
          avatarUrl: data.avatarUrl ?? null,
          city: null,
          bio: null,
          status: 'active',
        })),
      },
      customer: {
        updateMany: jest.fn(async (args: any) => {
          customerUpdateCalls.push(args);
          return { count: 1 };
        }),
      },
    };

    const clientAuth = new ClientAuthService(prisma, {} as any);
    const res = await clientAuth.updateProfile(501, {
      nickname: '新昵称',
      avatarUrl: '/uploads/avatar-a.jpg',
    });

    expect(res.nickname).toBe('新昵称');
    expect(customerUpdateCalls).toEqual([
      {
        where: { clientUserId: 501 },
        data: { avatarUrl: '/uploads/avatar-a.jpg' },
      },
      {
        where: {
          clientUserId: 501,
          name: { in: ['旧昵称', '13800138001'] },
        },
        data: { name: '新昵称' },
      },
    ]);
  });

  test('9. 免登录预约校验当日暂停接单与时段冲突，并在成功后写入美甲师消息中心通知', async () => {
    const notifications: any[] = [];
    const blockedSlots: any[] = [];
    let dayAccepting = false;

    const tx = {
      customer: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async ({ data }: any) => ({ id: 401, ...data })),
      },
      order: {
        create: jest.fn(async ({ data }: any) => ({ id: 801, ...data })),
      },
      notificationEvent: {
        upsert: jest.fn(async ({ create }: any) => {
          notifications.push(create);
          return create;
        }),
      },
    };

    const prisma: any = {
      technician: {
        findFirst: jest.fn(async () => ({
          id: 1,
          name: '林栖 Luna',
          status: 'active',
          shopService: true,
          homeService: true,
          shopAddresses: '[]',
        })),
      },
      technicianBookingDay: {
        findUnique: jest.fn(async () => ({ accepting: dayAccepting })),
      },
      order: { count: jest.fn(async () => 0) },
      blockedTimeSlot: {
        findFirst: jest.fn(async () => blockedSlots[0] || null),
      },
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    };

    const controller = new PublicGuestOrdersController(prisma, {
      broadcastBookingChanged: jest.fn(),
    } as any);

    // 9A. 当日暂停接单时拦截
    await expect(
      controller.guestBook({
        technicianId: 1,
        phone: '13800138099',
        serviceType: '到店美甲',
        serviceDate: futureDate,
        startTime: '14:00',
      }),
    ).rejects.toThrow('该美甲师当日暂未开放接单');

    // 9B. 开启接单但时段冲突时拦截
    dayAccepting = true;
    blockedSlots.push({ id: 99 });
    await expect(
      controller.guestBook({
        technicianId: 1,
        phone: '13800138099',
        serviceType: '到店美甲',
        serviceDate: futureDate,
        startTime: '14:00',
      }),
    ).rejects.toThrow('该时间段已被预约');

    // 9C. 正常提交后写入美甲师通知事件
    blockedSlots.length = 0;
    const voucher = await controller.guestBook({
      technicianId: 1,
      phone: '13800138099',
      clientName: '周小姐',
      serviceType: '到店美甲',
      serviceDate: futureDate,
      startTime: '14:00',
    });
    expect(voucher.guestBooked).toBe(true);
    expect(notifications).toHaveLength(1);
    expect(notifications[0].eventType).toBe('guest_order_created');
    expect(notifications[0].recipientId).toBe(1);
    expect(JSON.parse(notifications[0].payloadSnapshot).pendingProfileReview).toBe(true);
  });
});
