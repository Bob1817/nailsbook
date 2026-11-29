import {
  calculateMultiMonthPricing,
  calculateSubscriptionExpiry,
  calculateUpgradeProration,
  isPlanCurrentlyEffective,
  resolvePlanPricing,
} from './subscription-pricing.util';

describe('subscription-pricing.util', () => {
  const now = new Date('2026-11-25T12:00:00.000Z');

  it('校验套餐生效时间窗口（未到时间/生效中/已过期）', () => {
    expect(
      isPlanCurrentlyEffective(
        { status: 'active', effectiveStartAt: '2026-11-26T00:00:00.000Z' },
        now,
      ),
    ).toBe(false);
    expect(
      isPlanCurrentlyEffective(
        {
          status: 'active',
          effectiveStartAt: '2026-11-20T00:00:00.000Z',
          effectiveEndAt: '2026-11-30T00:00:00.000Z',
        },
        now,
      ),
    ).toBe(true);
    expect(
      isPlanCurrentlyEffective(
        { status: 'active', effectiveEndAt: '2026-11-24T23:59:59.000Z' },
        now,
      ),
    ).toBe(false);
    expect(isPlanCurrentlyEffective({ status: 'inactive' }, now)).toBe(false);
  });

  it('校验原价与折扣价及折扣时间窗口', () => {
    const activeDiscount = resolvePlanPricing(
      {
        price: 199,
        discountPrice: 99,
        discountStartAt: '2026-11-20T00:00:00.000Z',
        discountEndAt: '2026-11-30T00:00:00.000Z',
      },
      now,
    );
    expect(activeDiscount.discountActive).toBe(true);
    expect(activeDiscount.originalPrice).toBe(199);
    expect(activeDiscount.effectivePrice).toBe(99);

    const expiredDiscount = resolvePlanPricing(
      {
        price: 199,
        discountPrice: 99,
        discountStartAt: '2026-11-01T00:00:00.000Z',
        discountEndAt: '2026-11-24T00:00:00.000Z',
      },
      now,
    );
    expect(expiredDiscount.discountActive).toBe(false);
    expect(expiredDiscount.effectivePrice).toBe(199);
  });

  it('校验按月、按季度、按年与永久四种周期到期计算及多月顺延', () => {
    const base = new Date('2026-11-01T00:00:00.000Z');
    const dayMs = 24 * 60 * 60 * 1000;
    expect(
      calculateSubscriptionExpiry('monthly', base)!.getTime() - base.getTime(),
    ).toBe(30 * dayMs);
    expect(
      calculateSubscriptionExpiry('monthly', base, 3)!.getTime() -
        base.getTime(),
    ).toBe(90 * dayMs);
    expect(
      calculateSubscriptionExpiry('monthly', base, 6)!.getTime() -
        base.getTime(),
    ).toBe(180 * dayMs);
    expect(
      calculateSubscriptionExpiry('monthly', base, 12)!.getTime() -
        base.getTime(),
    ).toBe(360 * dayMs);
    expect(
      calculateSubscriptionExpiry('quarterly', base, 6)!.getTime() -
        base.getTime(),
    ).toBe(90 * dayMs);
    expect(
      calculateSubscriptionExpiry('yearly', base, 12)!.getTime() -
        base.getTime(),
    ).toBe(365 * dayMs);
    expect(calculateSubscriptionExpiry('permanent', base, 12)).toBeNull();
  });

  it('校验固定 1 / 3 / 6 / 12 个月每升一档 5% 阶梯折扣及向下取整到元', () => {
    const m1 = calculateMultiMonthPricing(3900, 1, 'monthly');
    expect(m1.discountedTotalCents).toBe(3900);
    expect(m1.discountRate).toBe(1);
    expect(m1.savingsCents).toBe(0);

    const m3 = calculateMultiMonthPricing(3900, 3, 'monthly');
    expect(m3.originalTotalCents).toBe(11700);
    expect(m3.discountRate).toBe(0.95);
    expect(m3.discountedTotalCents).toBe(11100);
    expect(m3.savingsCents).toBe(600);

    const m6 = calculateMultiMonthPricing(3900, 6, 'monthly');
    expect(m6.originalTotalCents).toBe(23400);
    expect(m6.discountRate).toBe(0.9);
    expect(m6.discountedTotalCents).toBe(21000);
    expect(m6.savingsCents).toBe(2400);

    const m12 = calculateMultiMonthPricing(3900, 12, 'monthly');
    expect(m12.originalTotalCents).toBe(46800);
    expect(m12.discountRate).toBe(0.85);
    expect(m12.discountedTotalCents).toBe(39700);
    expect(m12.savingsCents).toBe(7100);

    // 校验 99.9 元月价多月向下取整：284 / 539 / 1018 元
    expect(calculateMultiMonthPricing(9990, 3, 'monthly').discountedTotalCents).toBe(28400);
    expect(calculateMultiMonthPricing(9990, 6, 'monthly').discountedTotalCents).toBe(53900);
    expect(calculateMultiMonthPricing(9990, 12, 'monthly').discountedTotalCents).toBe(101800);
  });

  it('按当前套餐剩余未履约时长自动折算升级抵扣金额（含多月购买场景）', () => {
    const startedAt = new Date('2026-11-10T12:00:00.000Z');
    const expiredAt = new Date('2026-12-10T12:00:00.000Z'); // 30天周期，now为11-25刚好剩15天（50%）
    const currentSub = {
      planId: 2,
      status: 'active',
      startedAt,
      expiredAt,
      lastPaidAmountCents: 6000, // 实付 ¥60.00
      plan: { id: 2, code: 'starter', price: 60, billingCycle: 'monthly' },
    };
    const targetPlan = {
      id: 3,
      code: 'advanced',
      price: 100,
      billingCycle: 'monthly',
      status: 'active',
    };

    const proration = calculateUpgradeProration(currentSub, targetPlan, now);
    expect(proration.isUpgrade).toBe(true);
    expect(proration.remainingDays).toBe(15);
    expect(proration.deductionCents).toBe(3000); // 折抵 ¥30.00
    expect(proration.payableCents).toBe(7000); // 实付 ¥70.00

    // 升级高阶版并一次购买 6 个月：100*6*0.9 = 540 元，扣余期 30 元 = 510 元
    const multiMonthUpgrade = calculateUpgradeProration(
      currentSub,
      targetPlan,
      now,
      undefined,
      6,
    );
    expect(multiMonthUpgrade.durationMonths).toBe(6);
    expect(multiMonthUpgrade.discountRate).toBe(0.9);
    expect(multiMonthUpgrade.discountedTotalCents).toBe(54000);
    expect(multiMonthUpgrade.deductionCents).toBe(3000);
    expect(multiMonthUpgrade.payableCents).toBe(51000);

    // 同套餐续费 12 个月：60*12*0.85 = 612 元，不触发升级抵扣
    const renewal12 = calculateUpgradeProration(
      currentSub,
      currentSub.plan,
      now,
      undefined,
      12,
    );
    expect(renewal12.isRenewal).toBe(true);
    expect(renewal12.durationMonths).toBe(12);
    expect(renewal12.deductionCents).toBe(0);
    expect(renewal12.payableCents).toBe(61200);
  });
});
