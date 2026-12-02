import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';

describe('SubscriptionsService - 30-day trial card & redeem codes', () => {
  const freePlan = {
    id: 1,
    code: 'free',
    name: '免费版',
    price: 0,
    billingCycle: 'free',
    status: 'active',
    maxCustomers: 6,
    maxMonthlyBookings: 8,
    maxWorks: 12,
    maxStorageBytes: 200 * 1024 * 1024,
    maxMarketingExports: 6,
    maxMonthlySms: 5,
    maxEmployees: 1,
    maxBookingPages: 1,
    features: JSON.stringify(['customer_management', 'booking', 'works']),
  };

  const advancedPlan = {
    id: 3,
    code: 'advanced',
    name: '高阶版',
    price: 79,
    billingCycle: 'monthly',
    status: 'active',
    maxCustomers: 60,
    maxMonthlyBookings: 60,
    maxWorks: 80,
    maxStorageBytes: 5 * 1024 * 1024 * 1024,
    maxMarketingExports: 50,
    maxMonthlySms: 60,
    maxEmployees: 1,
    maxBookingPages: 1,
    features: JSON.stringify(['customer_management', 'booking', 'works', 'smart_repurchase']),
  };

  function createMockPrisma() {
    const prisma: any = {
      subscriptionPlan: {
        upsert: jest.fn().mockResolvedValue(freePlan),
        findUniqueOrThrow: jest.fn().mockResolvedValue(freePlan),
        findUnique: jest.fn(({ where: { code } }: any) => {
          if (code === 'free') return Promise.resolve(freePlan);
          if (code === 'advanced') return Promise.resolve(advancedPlan);
          return Promise.resolve(null);
        }),
      },
      technicianSubscription: {
        findUnique: jest.fn().mockResolvedValue({
          id: 10,
          technicianId: 7,
          planId: freePlan.id,
          status: 'active',
          startedAt: new Date('2026-11-01T00:00:00.000Z'),
          expiredAt: null,
          plan: freePlan,
        }),
        upsert: jest.fn().mockResolvedValue({
          id: 10,
          technicianId: 7,
          planId: advancedPlan.id,
          status: 'active',
          startedAt: new Date(),
          expiredAt: new Date(Date.now() + 30 * 86400000),
          plan: advancedPlan,
        }),
      },
      subscriptionChange: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 1 }),
      },
      subscriptionRedeemCode: {
        findUnique: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(({ data }: any) => Promise.resolve({ id: 100, ...data })),
      },
      subscriptionRedeemRecord: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 1 }),
      },
      customer: { count: jest.fn().mockResolvedValue(2) },
      order: { count: jest.fn().mockResolvedValue(3) },
      nailWork: { count: jest.fn().mockResolvedValue(4) },
      subscriptionResourceUsage: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    prisma.$transaction = jest.fn((fn: any) => fn(prisma));
    return prisma;
  }

  it('allows an eligible free-tier technician to claim the 30-day advanced trial', async () => {
    const prisma = createMockPrisma();
    const service = new SubscriptionsService(prisma);

    const res = await service.claimTrial(7);

    expect(res.claimed.planCode).toBe('advanced');
    expect(res.claimed.days).toBe(30);
    expect(prisma.technicianSubscription.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { technicianId: 7 },
        update: expect.objectContaining({ planId: advancedPlan.id }),
      }),
    );
    expect(prisma.subscriptionChange.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          technicianId: 7,
          toPlanCode: 'advanced',
          reason: 'self_claim_trial_30d',
        }),
      }),
    );
  });

  it('rejects claiming the 30-day trial a second time', async () => {
    const prisma = createMockPrisma();
    prisma.subscriptionChange.findFirst.mockResolvedValue({ id: 99 });
    const service = new SubscriptionsService(prisma);

    await expect(service.claimTrial(7)).rejects.toThrow(ConflictException);
  });

  it('rejects claiming trial if technician is already on a paid plan', async () => {
    const prisma = createMockPrisma();
    prisma.technicianSubscription.findUnique.mockResolvedValue({
      id: 10,
      technicianId: 7,
      planId: advancedPlan.id,
      status: 'active',
      startedAt: new Date(),
      expiredAt: new Date(Date.now() + 15 * 86400000),
      plan: advancedPlan,
    });
    const service = new SubscriptionsService(prisma);

    await expect(service.claimTrial(7)).rejects.toThrow(BadRequestException);
  });

  it('redeems a valid code and extends expiry when already on the same active plan', async () => {
    const prisma = createMockPrisma();
    const existingExpiry = new Date(Date.now() + 10 * 86400000);
    prisma.technicianSubscription.findUnique.mockResolvedValue({
      id: 10,
      technicianId: 7,
      planId: advancedPlan.id,
      status: 'active',
      startedAt: new Date(Date.now() - 20 * 86400000),
      expiredAt: existingExpiry,
      plan: advancedPlan,
    });
    prisma.subscriptionRedeemCode.findUnique.mockResolvedValue({
      id: 55,
      code: 'ON-TEST-2026',
      planCode: 'advanced',
      durationDays: 30,
      maxUses: 5,
      usedCount: 1,
      status: 'active',
      expiresAt: null,
    });

    const service = new SubscriptionsService(prisma);
    const res = await service.redeemCode(7, ' on-test-2026 ');

    expect(res.redeemed.code).toBe('ON-TEST-2026');
    expect(res.redeemed.extended).toBe(true);
    expect(res.redeemed.expiredAt.getTime()).toBeCloseTo(
      existingExpiry.getTime() + 30 * 86400000,
      -3,
    );
    expect(prisma.subscriptionRedeemRecord.create).toHaveBeenCalled();
  });

  it('rejects invalid, disabled, or already-redeemed codes', async () => {
    const prisma = createMockPrisma();
    const service = new SubscriptionsService(prisma);

    prisma.subscriptionRedeemCode.findUnique.mockResolvedValueOnce(null);
    await expect(service.redeemCode(7, 'INVALID')).rejects.toThrow(NotFoundException);

    prisma.subscriptionRedeemCode.findUnique.mockResolvedValueOnce({
      id: 56,
      code: 'ON-DEAD-0001',
      planCode: 'advanced',
      durationDays: 30,
      maxUses: 1,
      usedCount: 0,
      status: 'disabled',
      expiresAt: null,
    });
    await expect(service.redeemCode(7, 'ON-DEAD-0001')).rejects.toThrow(BadRequestException);

    prisma.subscriptionRedeemCode.findUnique.mockResolvedValueOnce({
      id: 57,
      code: 'ON-USED-0001',
      planCode: 'advanced',
      durationDays: 30,
      maxUses: 5,
      usedCount: 1,
      status: 'active',
      expiresAt: null,
    });
    prisma.subscriptionRedeemRecord.findUnique.mockResolvedValueOnce({ id: 1 });
    await expect(service.redeemCode(7, 'ON-USED-0001')).rejects.toThrow(ConflictException);
  });

  it('batch generates redeem codes and rejects free plan', async () => {
    const prisma = createMockPrisma();
    prisma.subscriptionRedeemCode.findUnique.mockResolvedValue(null);
    const service = new SubscriptionsService(prisma);

    await expect(
      service.createRedeemCodes({ planCode: 'free', durationDays: 30 }),
    ).rejects.toThrow(BadRequestException);

    const res = await service.createRedeemCodes(
      { planCode: 'advanced', durationDays: 30, count: 3, prefix: 'VIP' },
      1,
    );
    expect(res.count).toBe(3);
    expect(res.codes).toHaveLength(3);
    expect(res.codes[0].code).toMatch(/^VIP-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  });
});
