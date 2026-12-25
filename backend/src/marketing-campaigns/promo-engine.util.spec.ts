import {
  calculatePromoDiscount,
  matchAudienceRule,
  matchScheduleRule,
  parsePromoConfig,
  sortMatchedPromos,
  validatePromoConfig,
  MatchedPromoItem,
} from './promo-engine.util';

describe('promo-engine.util', () => {
  it('calculates service_discount in rate and price modes', () => {
    const cfg = parsePromoConfig({
      enabled: true,
      promoKind: 'service_discount',
      serviceRules: [
        {
          serviceId: 'svc_1',
          name: '本甲单色',
          originalPriceFen: 16800,
          discountMode: 'rate',
          discountRate: 85,
        },
        {
          serviceId: 'svc_2',
          name: '卸甲',
          originalPriceFen: 5000,
          discountMode: 'price',
          promoPriceFen: 3000,
        },
      ],
    });
    expect(validatePromoConfig(cfg)).toBeNull();
    const res = calculatePromoDiscount(
      { id: 1, title: '春日焕新', promoConfig: cfg },
      {
        items: [
          { servicePublicId: 'svc_1', name: '本甲单色', unitPriceFen: 16800, quantity: 1 },
          { servicePublicId: 'svc_2', name: '卸甲', unitPriceFen: 5000, quantity: 1 },
        ],
        subtotalFen: 21800,
      },
    );
    // 16800 * 0.85 = 14280 -> discount 2520; 5000 - 3000 = 2000; total = 4520
    expect(res?.discountFen).toBe(4520);
    expect(res?.finalAmountFen).toBe(17280);
  });

  it('calculates work_discount for matching sourceWorkId only', () => {
    const cfg = parsePromoConfig({
      enabled: true,
      promoKind: 'work_discount',
      workRules: [
        {
          workId: 42,
          title: '猫眼极光',
          originalPriceFen: 29800,
          discountMode: 'price',
          promoPriceFen: 23800,
        },
      ],
    });
    expect(
      calculatePromoDiscount(
        { id: 2, title: '爆款特惠', promoConfig: cfg },
        { items: [], sourceWorkId: 99, sourceWorkPriceFen: 29800 },
      ),
    ).toBeNull();

    const matched = calculatePromoDiscount(
      { id: 2, title: '爆款特惠', promoConfig: cfg },
      { items: [], sourceWorkId: 42, sourceWorkPriceFen: 29800 },
    );
    expect(matched?.discountFen).toBe(6000);
    expect(matched?.finalAmountFen).toBe(23800);
  });

  it('calculates coupon fixed_off and percent_off with cap', () => {
    const fixedCfg = parsePromoConfig({
      enabled: true,
      promoKind: 'coupon',
      couponRule: {
        couponMode: 'fixed_off',
        thresholdFen: 20000,
        amountOffFen: 3000,
      },
    });
    expect(
      calculatePromoDiscount(
        { id: 3, title: '满减券', promoConfig: fixedCfg },
        { items: [], subtotalFen: 18000 },
      ),
    ).toBeNull();
    expect(
      calculatePromoDiscount(
        { id: 3, title: '满减券', promoConfig: fixedCfg },
        { items: [], subtotalFen: 25000 },
      )?.discountFen,
    ).toBe(3000);

    const pctCfg = parsePromoConfig({
      enabled: true,
      promoKind: 'coupon',
      couponRule: {
        couponMode: 'percent_off',
        thresholdFen: 10000,
        discountRate: 80,
        maxDiscountFen: 4000,
      },
    });
    // 20% of 30000 = 6000, capped at 4000
    expect(
      calculatePromoDiscount(
        { id: 4, title: '8折券', promoConfig: pctCfg },
        { items: [], subtotalFen: 30000 },
      )?.discountFen,
    ).toBe(4000);
  });

  it('matches schedule weekdays and daily time range', () => {
    const rule = {
      weekdays: [1, 2, 3, 4],
      timeRangeEnabled: true,
      startTime: '10:00',
      endTime: '16:00',
    };
    // 2026-12-22 is Tuesday (weekday 2)
    expect(matchScheduleRule(rule, '2026-12-22', '11:30').matched).toBe(true);
    expect(matchScheduleRule(rule, '2026-12-22', '17:00').matched).toBe(false);
    // 2026-12-26 is Saturday (weekday 6)
    expect(matchScheduleRule(rule, '2026-12-26', '11:30').matched).toBe(false);
  });

  it('matches new_client and returning_client with any/all modes', () => {
    const newRule = parsePromoConfig({
      enabled: true,
      audience: { type: 'new_client' },
    }).audience;
    expect(
      matchAudienceRule(newRule, {
        completedOrderCount: 0,
        activeOrderCount: 0,
        totalSpendFen: 0,
        registeredAt: new Date(),
      }).matched,
    ).toBe(true);
    expect(
      matchAudienceRule(newRule, {
        completedOrderCount: 1,
        activeOrderCount: 0,
        totalSpendFen: 18000,
        registeredAt: new Date(),
      }).matched,
    ).toBe(false);

    const retAny = parsePromoConfig({
      enabled: true,
      audience: {
        type: 'returning_client',
        matchMode: 'any',
        minTotalSpendFen: 100000,
        minBookingCount: 3,
      },
    }).audience;
    expect(
      matchAudienceRule(retAny, {
        completedOrderCount: 3,
        activeOrderCount: 0,
        totalSpendFen: 50000,
        registeredAt: new Date(),
      }).matched,
    ).toBe(true);

    const retAll = { ...retAny, matchMode: 'all' as const };
    expect(
      matchAudienceRule(retAll, {
        completedOrderCount: 3,
        activeOrderCount: 0,
        totalSpendFen: 50000,
        registeredAt: new Date(),
      }).matched,
    ).toBe(false);
  });

  it('sorts matched promos by highest discount and prefers service/work over coupon on tie', () => {
    const list: MatchedPromoItem[] = [
      {
        activityId: 10,
        title: '满减券',
        promoKind: 'coupon',
        discountFen: 3000,
        originalAmountFen: 20000,
        finalAmountFen: 17000,
        formulaText: '满¥200减¥30',
        summary: '',
        audienceType: 'all',
        snapshot: {} as any,
      },
      {
        activityId: 12,
        title: '指定服务特惠',
        promoKind: 'service_discount',
        discountFen: 3000,
        originalAmountFen: 20000,
        finalAmountFen: 17000,
        formulaText: '本甲单色 活动价',
        summary: '',
        audienceType: 'all',
        snapshot: {} as any,
      },
    ];
    const sorted = sortMatchedPromos(list);
    expect(sorted[0].activityId).toBe(12);
  });
});
