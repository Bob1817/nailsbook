const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const V41_SKUS = [
  {
    skillCode: 'onlynail-master',
    inheritFromCodes: ['onlynail-master'],
    name: 'OnlyNail 美甲超级助理 · 全周期三合一完整版',
    version: 'v4.1.0',
    stage: '全周期三合一（主推）',
    targetAudience: '想学入门 / 正在接单 / 准备开店全阶段美甲师',
    price: '¥39.9',
    originalPrice: '¥49.9',
    description:
      '1 次装好 OnlyNail 美甲超级助理（全周期完整版）+ 入门/接单/开店全部 3 阶段实战 PDF 资料与带公式表格 + 免费赠送 1 年 OnlyNail 微信小程序 Pro 会员（价值 ¥348/年）。1 个月首发促销 ¥39.9（原价 ¥49.9，立省 ¥10），纯小白 3 步上手，不会用客服 1 对 1 包教会。',
    coverImageUrl: '/images/sku-v4.1/01-bundle-3in1.webp',
    sortOrder: 0,
    implementedFeatures: [
      '1 次点进豆包永久使用《OnlyNail 美甲超级助理（全周期完整版）》',
      '解锁入门避坑 + 接单提升 + 开店经营全部 3 阶段 PDF 实战手册与表格',
      '发网图 1 轮拆清卸甲/建构/钻饰工时与防砍价 3 档即发微信话术',
      '内置 2026 城市房租 25% 红线、三档回本测算与老客自然唤醒模板',
      '买即赠 1 年 OnlyNail 微信小程序 Pro 会员（日常报价/预约/老客档案，价值 ¥348）',
      '纯小白 1 对 1 协助导入包教会，v4.x 后续版本更新免费同步',
    ],
    changelog: [
      'v4.1.0：全面升级为 1 位统一「OnlyNail 美甲超级助理」与 3+1 精简方案，1 个月首发促销 ¥39.9（原价 ¥49.9），均赠 1 年小程序 Pro 会员',
    ],
  },
  {
    skillCode: 'onlynail-stage1',
    inheritFromCodes: ['onlynail-start', 'onlynail-master'],
    name: '阶段 01 · 入门避坑版',
    version: 'v4.1.0',
    stage: '分阶段专精单包',
    targetAudience: '零基础想学美甲 / 选培训学校怕踩坑的新手',
    price: '¥16.9',
    originalPrice: '¥19.9',
    description:
      '专治选培训学校怕被高价套盒割韭菜、不知道首批买哪些胶不积灰、自学没方向。包含超级助理（入门选校/配胶/自学提速方向）+ 阶段 1 配套 PDF 手册与配胶清单 + 赠送 1 年 OnlyNail 微信小程序 Pro 会员。',
    coverImageUrl: '/images/sku-v4.1/02-stage1-start.webp',
    sortOrder: 10,
    implementedFeatures: [
      '超级助理（选校排雷、低成本起步、配胶答疑方向）永久使用',
      '附赠《培训防套盒 20 条清单》《80/20 首批不积灰配胶表》《4 周练习路线》PDF',
      '免费赠送 1 年 OnlyNail 微信小程序 Pro 会员（提前搭建个人作品集，价值 ¥348）',
    ],
    changelog: [
      'v4.1.0：合并原入门/自学/选款配胶为「阶段 01 · 入门避坑版」，1 个月首发活动价 ¥16.9（原价 ¥19.9）',
    ],
  },
  {
    skillCode: 'onlynail-stage2',
    inheritFromCodes: ['onlynail-pricing', 'onlynail-master'],
    name: '阶段 02 · 接单提升版',
    version: 'v4.1.0',
    stage: '分阶段专精单包',
    targetAudience: '正在练手接单 / 怕看图报价亏本与被砍价的美甲师',
    price: '¥16.9',
    originalPrice: '¥19.9',
    description:
      '专治客人发网图不知道怎么报价、一被砍价就心软、发小红书招客没灵感。包含超级助理（看图拆工时报价/防砍价沟通/小红书起号方向）+ 阶段 2 配套报价拆解表与 3 档话术库 + 赠送 1 年 OnlyNail 微信小程序 Pro 会员。',
    coverImageUrl: '/images/sku-v4.1/03-stage2-upgrade.webp',
    sortOrder: 20,
    implementedFeatures: [
      '发客人网图 1 轮拆清卸甲/建构/钻饰耗时，时薪偏低直接亮红牌',
      '粘贴客人微信原话，10 秒给出温柔/专业/守底线 3 档即发防砍价回复',
      '附赠阶段 2 报价表、招手模防放鸽子规则与免露脸同城小红书选题库',
      '免费赠送 1 年 OnlyNail 微信小程序 Pro 会员（10 秒报价单与专属主页，价值 ¥348）',
    ],
    changelog: [
      'v4.1.0：合并原定价报价/沟通服务/获客运营/进阶求职为「阶段 02 · 接单提升版」，1 个月首发活动价 ¥16.9（原价 ¥19.9）',
    ],
  },
  {
    skillCode: 'onlynail-stage3',
    inheritFromCodes: ['onlynail-studio', 'onlynail-master'],
    name: '阶段 03 · 开店经营版',
    version: 'v4.1.0',
    stage: '分阶段专精单包',
    targetAudience: '准备辞职单干 / 已开工作室需要选址算账与老客复购的美甲师',
    price: '¥16.9',
    originalPrice: '¥19.9',
    description:
      '专治签房租怕亏本、装修怕超支、团购越忙越亏、老客做完一次就失联。包含超级助理（选址房租红线/三档回本/老客复购方向）+ 阶段 3 配套测算表与唤醒话术 + 赠送 1 年 OnlyNail 微信小程序 Pro 会员。',
    coverImageUrl: '/images/sku-v4.1/04-stage3-studio.webp',
    sortOrder: 30,
    implementedFeatures: [
      '签租前测清 25% 房租红线、6 个月备用金压力测试与保底/常态/旺季三档回本',
      '附赠《看房签约 10 问》《装修控预算清单》《30/45 天零推销老客唤醒话术》',
      '免费赠送 1 年 OnlyNail 微信小程序 Pro 会员（自动锁档防撞单与老客档案，价值 ¥348）',
    ],
    changelog: [
      'v4.1.0：合并原独立过渡/开店选址/老客复购为「阶段 03 · 开店经营版」，1 个月首发活动价 ¥16.9（原价 ¥19.9）',
    ],
  },
];

async function main() {
  const existing = await prisma.assistantSkillPackage.findMany();
  const byCode = new Map();
  for (const row of existing) {
    if (row.skillCode) byCode.set(row.skillCode, row);
  }

  const keepCodes = new Set(V41_SKUS.map((s) => s.skillCode));

  // 1. 下架所有旧版单技能包（绝不硬删除，保护历史订单与交付链接）
  const unlisted = await prisma.assistantSkillPackage.updateMany({
    where: {
      OR: [
        { skillCode: null },
        { skillCode: { notIn: Array.from(keepCodes) } },
      ],
      isListed: true,
    },
    data: { isListed: false },
  });
  console.log(`Unlisted legacy skill packages: ${unlisted.count}`);

  // 2. 幂等更新或创建 v4.1 四大 SKU（3+1）
  for (const sku of V41_SKUS) {
    const current = byCode.get(sku.skillCode) || null;
    let inheritedDeliveryUrl = current?.deliveryUrl || null;
    let inheritedDeliveryQrUrl = current?.deliveryQrUrl || null;
    let inheritedWorkbuddyUrl = current?.workbuddyUrl || null;

    if (!inheritedDeliveryUrl) {
      for (const fallbackCode of sku.inheritFromCodes) {
        const src = byCode.get(fallbackCode);
        if (src?.deliveryUrl) {
          inheritedDeliveryUrl = src.deliveryUrl;
          inheritedDeliveryQrUrl = inheritedDeliveryQrUrl || src.deliveryQrUrl || null;
          inheritedWorkbuddyUrl = inheritedWorkbuddyUrl || src.workbuddyUrl || null;
          break;
        }
      }
    }

    const payload = {
      skillCode: sku.skillCode,
      name: sku.name,
      version: sku.version,
      stage: sku.stage,
      targetAudience: sku.targetAudience,
      price: sku.price,
      originalPrice: sku.originalPrice,
      description: sku.description,
      coverImageUrl: sku.coverImageUrl,
      deliveryUrl: inheritedDeliveryUrl,
      deliveryQrUrl: inheritedDeliveryQrUrl,
      workbuddyUrl: inheritedWorkbuddyUrl,
      implementedFeaturesJson: JSON.stringify(sku.implementedFeatures),
      changelogJson: JSON.stringify(sku.changelog),
      releaseStatus: 'synced',
      isListed: true,
      sortOrder: sku.sortOrder,
    };

    if (current) {
      await prisma.assistantSkillPackage.update({
        where: { id: current.id },
        data: payload,
      });
      console.log(`Updated SKU [${sku.skillCode}] (id=${current.id}): ${sku.name} ${sku.price}`);
    } else {
      const created = await prisma.assistantSkillPackage.create({ data: payload });
      console.log(`Created SKU [${sku.skillCode}] (id=${created.id}): ${sku.name} ${sku.price}`);
    }
  }

  // 3. 更新全局活动横幅文案
  await prisma.assistantConfig.upsert({
    where: { id: 1 },
    create: {
      id: 1,
      basicPrice: '¥16.9',
      basicOriginalPrice: '¥19.9',
      basicPromoNote: '1 个月首发活动价',
      proPrice: '¥39.9',
      proOriginalPrice: '¥49.9',
      proPromoNote: '1 个月首发促销 · 直省 ¥10',
      promoBannerNote:
        '1 个月首发限时促销：单阶段 ¥16.9（原价 ¥19.9）· 全周期三合一 ¥39.9（原价 ¥49.9）· 均赠 1 年小程序 Pro 会员',
    },
    update: {
      basicPrice: '¥16.9',
      basicOriginalPrice: '¥19.9',
      basicPromoNote: '1 个月首发活动价',
      proPrice: '¥39.9',
      proOriginalPrice: '¥49.9',
      proPromoNote: '1 个月首发促销 · 直省 ¥10',
      promoBannerNote:
        '1 个月首发限时促销：单阶段 ¥16.9（原价 ¥19.9）· 全周期三合一 ¥39.9（原价 ¥49.9）· 均赠 1 年小程序 Pro 会员',
    },
  });

  const activeList = await prisma.assistantSkillPackage.findMany({
    where: { isListed: true },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    select: { id: true, skillCode: true, name: true, price: true, originalPrice: true, coverImageUrl: true },
  });
  console.log('\nActive listed packages now:', JSON.stringify(activeList, null, 2));
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
