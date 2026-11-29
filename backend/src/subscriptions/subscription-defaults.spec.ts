import {
  DEFAULT_FREE_PLAN_DATA,
  ensureDefaultFreeSubscription,
  getNewTechnicianTrialConfig,
} from './subscription-defaults';
import { calculateUpgradeProration } from './subscription-pricing.util';

describe('subscription-defaults (new technician 30-day advanced trial)', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('在活动期内注册新美甲师自动赠送 30 天高阶版体验且 lastPaidAmountCents 为 0', async () => {
    delete process.env.NEW_TECHNICIAN_TRIAL_ENABLED;
    delete process.env.NEW_TECHNICIAN_TRIAL_CAMPAIGN_END_AT;

    const start = new Date('2026-12-01T10:00:00.000Z');
    const createdSubs: any[] = [];
    const changes: any[] = [];
    const prismaMock = {
      technicianSubscription: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(({ data }) => {
          const rec = { id: 101, ...data, plan: { id: 3, code: 'advanced', name: '高阶版' } };
          createdSubs.push(rec);
          return Promise.resolve(rec);
        }),
      },
      subscriptionPlan: {
        findUnique: jest.fn().mockImplementation(({ where }) => {
          if (where.code === 'advanced') {
            return Promise.resolve({ id: 3, code: 'advanced', name: '高阶版', status: 'active' });
          }
          if (where.code === 'free') {
            return Promise.resolve({ id: 1, ...DEFAULT_FREE_PLAN_DATA });
          }
          return Promise.resolve(null);
        }),
      },
      subscriptionChange: {
        create: jest.fn().mockImplementation(({ data }) => {
          changes.push(data);
          return Promise.resolve(data);
        }),
      },
    };

    const result = await ensureDefaultFreeSubscription(prismaMock, 88, start);

    expect(result).toBeTruthy();
    expect(createdSubs).toHaveLength(1);
    expect(createdSubs[0].planId).toBe(3);
    expect(createdSubs[0].lastPaidAmountCents).toBe(0);
    expect(createdSubs[0].expiredAt.getTime() - start.getTime()).toBe(
      30 * 24 * 60 * 60 * 1000,
    );
    expect(changes).toHaveLength(1);
    expect(changes[0].toPlanCode).toBe('advanced');
    expect(changes[0].reason).toBe('new_user_trial_campaign');
  });

  it('活动结束后或关闭开关时自动回落默认免费版', async () => {
    const afterCampaign = new Date('2027-01-05T00:00:00.000Z');
    expect(getNewTechnicianTrialConfig(afterCampaign).active).toBe(false);

    process.env.NEW_TECHNICIAN_TRIAL_ENABLED = 'false';
    expect(
      getNewTechnicianTrialConfig(new Date('2026-12-05T00:00:00.000Z')).active,
    ).toBe(false);

    const createdSubs: any[] = [];
    const prismaMock = {
      technicianSubscription: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(({ data }) => {
          createdSubs.push(data);
          return Promise.resolve({ id: 102, ...data });
        }),
      },
      subscriptionPlan: {
        findUnique: jest.fn().mockResolvedValue({ id: 1, ...DEFAULT_FREE_PLAN_DATA }),
      },
    };

    await ensureDefaultFreeSubscription(prismaMock, 89, afterCampaign);
    expect(createdSubs).toHaveLength(1);
    expect(createdSubs[0].planId).toBe(1);
    expect(createdSubs[0].expiredAt).toBeNull();
  });

  it('免费赠送的高阶版体验在升级终极版时不产生虚假现金余期抵扣', () => {
    const now = new Date('2026-12-10T00:00:00.000Z');
    const trialSub = {
      planId: 3,
      status: 'active',
      startedAt: new Date('2026-12-01T00:00:00.000Z'),
      expiredAt: new Date('2026-12-31T00:00:00.000Z'),
      lastPaidAmountCents: 0,
      plan: { id: 3, code: 'advanced', price: 79, billingCycle: 'monthly' },
    };
    const ultimatePlan = {
      id: 4,
      code: 'ultimate',
      price: 199,
      billingCycle: 'monthly',
      status: 'active',
    };

    const proration = calculateUpgradeProration(trialSub, ultimatePlan, now, undefined, 1);
    expect(proration.deductionCents).toBe(0);
    expect(proration.payableCents).toBe(19900);
  });
});
