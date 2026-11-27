const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildPlanTabs, normalizePlans } = require('../utils/subscription');

const plans = normalizePlans(
  [
    {
      id: 1,
      code: 'free',
      name: '免费版',
      price: 0,
      billingCycle: 'free',
    },
    {
      id: 2,
      code: 'starter_q',
      name: '起步季度版',
      price: 120,
      originalPrice: 120,
      discountPrice: 88,
      discountActive: true,
      effectivePrice: 88,
      billingCycle: 'quarterly',
      upgradePreview: {
        isUpgrade: true,
        isRenewal: false,
        deductionAmount: 20,
        payableAmount: 68,
        remainingDays: 10,
      },
    },
    {
      id: 3,
      code: 'ultimate_perm',
      name: '终极永久版',
      price: 1999,
      originalPrice: 1999,
      discountActive: false,
      effectivePrice: 1999,
      billingCycle: 'permanent',
      upgradePreview: {
        isUpgrade: true,
        isRenewal: false,
        deductionAmount: 0,
        payableAmount: 1999,
        remainingDays: 0,
      },
    },
  ],
  'free',
);

assert.equal(plans[1].hasDiscount, true);
assert.equal(plans[1].originalPriceText, '120');
assert.equal(plans[1].priceText, '88');
assert.equal(plans[1].cycleLabel, '/季');
assert.equal(plans[1].hasDeduction, true);
assert.equal(plans[1].deductionText, '20.00');
assert.equal(plans[1].payableText, '68');
assert.match(plans[1].ctaLabel, /抵扣后实付 ¥68/);

assert.equal(plans[2].hasDiscount, false);
assert.equal(plans[2].cycleLabel, '永久有效');
assert.match(plans[2].ctaLabel, /¥1999 永久/);

const subWxml = fs.readFileSync(
  path.join(__dirname, '../pages/technician/subscription/index.wxml'),
  'utf8',
);
const subWxss = fs.readFileSync(
  path.join(__dirname, '../pages/technician/subscription/index.wxss'),
  'utf8',
);
const subJs = fs.readFileSync(
  path.join(__dirname, '../pages/technician/subscription/index.js'),
  'utf8',
);
assert.match(subWxml, /plan-tabs-track/);
assert.match(subWxml, /plan-focus-card/);
assert.match(subWxml, /plan-head-price/);
assert.match(subWxml, /plan-bento-grid/);
assert.match(subWxml, /plan-entitlement-grid/);
assert.match(subWxml, /cycle-grid/);
assert.match(subWxml, /plan-dock/);
assert.match(subWxml, /expiredAtText/);
assert.match(subWxml, /plan-original-price/);
assert.match(subWxml, /plan-deduction-banner/);
assert.match(subWxss, /text-decoration:\s*line-through/);
assert.match(subJs, /zeroPayUpgraded/);
assert.match(subJs, /onSelectTab/);

const tabs = buildPlanTabs(plans);
assert.equal(tabs.length, 3);
assert.equal(tabs[1].key, 'starter');

console.log('小程序订阅套餐模板、折扣划线、多周期与升级抵扣专项检查通过');
