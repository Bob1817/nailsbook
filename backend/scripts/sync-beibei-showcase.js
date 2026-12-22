const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

const TARGET_PHONE = '15267003169';
const STUDIO_PHOTOS = [
  '/uploads/beibei-studio/hero-sign.jpg',
  '/uploads/beibei-studio/env-01.jpg',
  '/uploads/beibei-studio/env-02.jpg',
  '/uploads/beibei-studio/env-03.jpg',
  '/uploads/beibei-studio/env-04.jpg',
  '/uploads/beibei-studio/env-05.jpg',
  '/uploads/beibei-studio/env-06.jpg',
];

async function main() {
  const prisma = new PrismaClient();
  try {
    const dataPath = path.join(__dirname, 'beibei-local-export.json');
    const exported = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
    const srcTech = exported.technician || {};
    const srcServices = Array.isArray(exported.services) ? exported.services : [];
    const srcWorks = Array.isArray(exported.works) ? exported.works : [];

    const existing = await prisma.technician.findFirst({
      where: {
        phone: { in: [TARGET_PHONE, `+86${TARGET_PHONE}`] },
      },
    });
    if (!existing) {
      throw new Error(`未找到手机号为 ${TARGET_PHONE} 的美甲师账号，请先确认线上已创建该账号`);
    }

    const techId = existing.id;
    const now = new Date();
    const businessHours = [1, 2, 3, 4, 5, 6, 0].map((weekday) => ({
      weekday,
      start: '10:00',
      end: '21:00',
      closed: false,
    }));

    let parsedShops = [];
    try {
      parsedShops = JSON.parse(srcTech.shopAddresses || '[]');
    } catch (_) {}
    const baseShop = parsedShops[0] || {
      name: '听栖美甲工作室',
      phone: TARGET_PHONE,
      province: '浙江省',
      city: '杭州市',
      district: '西湖区',
      detailAddress: '奥莱金街4栋421室',
    };
    const fullShopAddress = `${baseShop.province || '浙江省'}${baseShop.city || '杭州市'}${baseShop.district || '西湖区'}${baseShop.detailAddress || '奥莱金街4栋421室'}`;

    const enrichedShops = [
      {
        ...baseShop,
        id: baseShop.id || 'beibei_shop_1',
        name: baseShop.name || '听栖美甲工作室',
        phone: TARGET_PHONE,
        address: fullShopAddress,
        businessHours,
        photos: STUDIO_PHOTOS.slice(0, 6),
        qualifications: [
          { name: '中国美院本硕美学背景', imageUrl: STUDIO_PHOTOS[0] },
          { name: '一客一消毒标准操作间', imageUrl: STUDIO_PHOTOS[1] },
        ],
        guidance: {
          enabled: true,
          metro: {
            text: '导航搜索「奥莱金街4栋」，抵达后乘电梯上 4 楼 421 室即可；到店前 10 分钟可微信联系。',
            images: [STUDIO_PHOTOS[0]],
            blocks: [
              { id: 'bb_m1', type: 'text', content: '① 抵达西湖区奥莱金街 4 栋大堂，乘电梯至 4 楼。' },
              { id: 'bb_m2', type: 'image', url: STUDIO_PHOTOS[0] },
              { id: 'bb_m3', type: 'text', content: '② 出电梯寻 421 室「听栖美甲工作室」招牌即达。' },
            ],
          },
          bus: {
            text: '奥莱金街周边公交站点下车步行约 3 分钟可达 4 栋入口。',
            images: [],
            blocks: [{ id: 'bb_b1', type: 'text', content: '乘公交至奥莱金街附近站点下车，步行约 3 分钟至 4 栋。' }],
          },
          driving: {
            text: '导航「奥莱金街地下停车场」，停车后乘电梯直达 4 栋 421 室。',
            images: [STUDIO_PHOTOS[1]],
            blocks: [
              { id: 'bb_d1', type: 'text', content: '自驾可停至奥莱金街地下车库，乘坐 4 栋电梯直达 4 楼 421 室。' },
              { id: 'bb_d2', type: 'image', url: STUDIO_PHOTOS[1] },
            ],
          },
        },
        enabled: true,
        bookingSelected: true,
        isDefault: true,
      },
    ];

    // 1. 更新美甲师基础资料（严格保留原密码、openid 与 tokenVersion，且昵称不拼接工作室名）
    await prisma.technician.update({
      where: { id: techId },
      data: {
        name: '贝贝',
        city: srcTech.city || '杭州市',
        province: srcTech.province || '浙江省',
        serviceArea: srcTech.serviceArea || '西湖区 · 滨江区',
        bio: srcTech.bio || '中国美院本硕毕业，专业美学设计；专注精致前置护理、本甲极致建构与氛围感原创定制。',
        servicePhilosophy:
          srcTech.servicePhilosophy ||
          '中国美院本硕毕业，专注于精致处理与本甲建构。一口价无隐形消费，照灯前可随时调整，让美甲回归安心与艺术。',
        bookingNotes:
          srcTech.bookingNotes ||
          [
            '1. 工作室为一对一预约制，请提前一至两天预约。',
            '2. 预约定金 ¥30，如需改期请提前一天协商。',
            '3. 所有款式均为一口价，无隐形消费；照灯前可随时提出微调。',
            '4. 7 天内非人为磕碰免费补甲，建议 21–28 天温和卸除养护本甲。',
          ].join('\n'),
        styleTags: srcTech.styleTags || JSON.stringify(['简约日式', '轻奢法式', '氛围感晕染', '原创高定']),
        coverImageUrl: STUDIO_PHOTOS[1],
        shopService: true,
        homeService: Boolean(srcTech.homeService),
        shopAddresses: JSON.stringify(enrichedShops),
        serviceItems: srcTech.serviceItems || undefined,
        serviceSchedule: srcTech.serviceSchedule || JSON.stringify({ businessHours }),
        isVerified: true,
        verifiedAt: existing.verifiedAt || now,
        quickBookingEnabled: true,
        depositMode: srcTech.depositMode || 'fixed',
        depositValue: srcTech.depositValue != null ? Number(srcTech.depositValue) : 3000,
        dailyBookingLimit: srcTech.dailyBookingLimit != null ? Number(srcTech.dailyBookingLimit) : 4,
        appointmentBufferMinutes:
          srcTech.appointmentBufferMinutes != null ? Number(srcTech.appointmentBufferMinutes) : 30,
        concurrentSlotCapacity: srcTech.concurrentSlotCapacity != null ? Number(srcTech.concurrentSlotCapacity) : 1,
      },
    });

    // 2. 幂等同步 13 个服务项目
    const existingServices = await prisma.service.findMany({ where: { technicianId: techId } });
    const svcByPublicId = new Map(existingServices.map((s) => [s.publicId, s]));
    const svcByName = new Map(existingServices.map((s) => [s.name, s]));
    const oldSvcIdToNewId = new Map();
    const featuredServicePublicIds = [];

    for (const s of srcServices) {
      const target = (s.publicId && svcByPublicId.get(s.publicId)) || svcByName.get(s.name);
      const payload = {
        name: s.name,
        description: s.description || '',
        category: s.category || 'color_style',
        durationMinutes: Number(s.durationMinutes) || 90,
        priceType: s.priceType || 'fixed',
        priceMinFen: Number(s.priceMinFen) || 0,
        priceMaxFen: Number(s.priceMaxFen) || Number(s.priceMinFen) || 0,
        isBookable: s.isBookable !== 0,
        sortOrder: Number(s.sortOrder) || 0,
      };
      let saved;
      if (target) {
        saved = await prisma.service.update({ where: { id: target.id }, data: payload });
      } else {
        saved = await prisma.service.create({
          data: {
            ...payload,
            publicId: s.publicId || `bb_svc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            technicianId: techId,
          },
        });
      }
      oldSvcIdToNewId.set(s.id, saved.id);
      if (featuredServicePublicIds.length < 6) featuredServicePublicIds.push(saved.publicId);
    }

    // 3. 幂等同步 7 个作品（全部公开审核通过，保留原首页 Hero 槽位 1/2/3）
    await prisma.nailWork.updateMany({ where: { techId }, data: { heroSlot: null } });
    const existingWorks = await prisma.nailWork.findMany({ where: { techId } });
    const workByTitle = new Map(existingWorks.map((w) => [w.title, w]));

    for (let i = 0; i < srcWorks.length; i++) {
      const w = srcWorks[i];
      const existingWork = workByTitle.get(w.title);
      const mappedServiceId = w.serviceId ? oldSvcIdToNewId.get(w.serviceId) : undefined;
      const heroSlot = w.heroSlot != null ? Number(w.heroSlot) : null;
      const isFeatured = Boolean(w.isFeatured) || heroSlot != null;
      const payload = {
        serviceId: mappedServiceId || null,
        title: w.title,
        description: w.description || '',
        designIdea: w.designIdea || null,
        suitableScene: w.suitableScene || null,
        outfitSuggestion: w.outfitSuggestion || null,
        recommendationScore: Number(w.recommendationScore) || 5,
        price: w.price != null ? Number(w.price) : 298,
        tags: w.tags || JSON.stringify([w.style || '原创设计']),
        images: w.images || JSON.stringify(w.coverUrl ? [w.coverUrl] : []),
        coverUrl: w.coverUrl || STUDIO_PHOTOS[1],
        coverWidth: Number(w.coverWidth) || 900,
        coverHeight: Number(w.coverHeight) || 1200,
        visibilityScope: 'public',
        publicationStatus: 'approved',
        publishedAt: now,
        assetStatus: 'public',
        publicAuthorizationStatus: 'authorized',
        publicSortOrder: i + 1,
        isVisible: true,
        isFeatured,
        isHomepageFeatured: isFeatured,
        heroSlot,
        sortOrder: i + 1,
        style: w.style || null,
        color: w.color || null,
        nailShape: w.nailShape || null,
        nailLength: w.nailLength || null,
        suitableSkinTones: w.suitableSkinTones || null,
        scenes: w.scenes || null,
        productionMinutes: Number(w.productionMinutes) || 120,
        craftHighlights: w.craftHighlights || null,
        priceDisplayPolicy: w.priceDisplayPolicy || 'exact',
        referencePriceMinFen: w.referencePriceMinFen != null ? Number(w.referencePriceMinFen) : Math.round((Number(w.price) || 298) * 100),
        referencePriceMaxFen: w.referencePriceMaxFen != null ? Number(w.referencePriceMaxFen) : Math.round((Number(w.price) || 298) * 100),
        standardPriceFen: w.standardPriceFen != null ? Number(w.standardPriceFen) : Math.round((Number(w.price) || 298) * 100),
        totalDurationMinutes: Number(w.totalDurationMinutes) || Number(w.productionMinutes) || 120,
        isReproducible: w.isReproducible !== 0,
        reproductionNotes: w.reproductionNotes || null,
      };
      if (existingWork) {
        await prisma.nailWork.update({ where: { id: existingWork.id }, data: payload });
      } else {
        await prisma.nailWork.create({ data: { ...payload, techId } });
      }
    }

    // 4. 样板间级认证与资质卡片
    await prisma.technicianQualification.deleteMany({ where: { technicianId: techId } });
    await prisma.technicianQualification.createMany({
      data: [
        {
          technicianId: techId,
          type: 'certification',
          title: '中国美术学院本硕美学背景',
          detail: '系统色彩美学与造型功底，擅长依据手型、肤色与穿搭定制原创款式',
          organization: '中国美术学院',
          year: 2024,
          isVerified: true,
          sortOrder: 1,
        },
        {
          technicianId: techId,
          type: 'certificate',
          title: 'OnlyNail 认证独立美甲师',
          detail: '坚持一对一预约制、透明一口价、日式精致前置护理与极致本甲建构',
          organization: 'OnlyNail 独立手艺人体系',
          year: 2026,
          isVerified: true,
          sortOrder: 2,
        },
        {
          technicianId: techId,
          type: 'award',
          title: '一客一消毒与原装环保胶体标准',
          detail: '一次性搓条棉片专人专用，金属器具经高温与紫外线双重消毒',
          organization: '听栖美甲工作室品控规范',
          year: 2026,
          isVerified: true,
          sortOrder: 3,
        },
      ],
    });

    // 5. 样板间级 BrandProfile（含 6 张店铺环境实拍图 + 3 条高频 FAQ）
    await prisma.brandProfile.deleteMany({ where: { technicianId: techId } });
    await prisma.brandProfile.create({
      data: {
        technicianId: techId,
        brandName: baseShop.name || '听栖美甲工作室',
        tagline: '中国美院本硕美学设计 · 一对一极致本甲建构与原创定制',
        heroImageUrl: STUDIO_PHOTOS[1],
        experienceYears: 5,
        specialties: JSON.stringify(['简约日式', '轻奢法式', '氛围感晕染', '本甲极致建构', '原创高定']),
        certificationTitle: '独立美甲主理人',
        featuredServiceIds: JSON.stringify(featuredServicePublicIds),
        city: '杭州市',
        publicServiceArea: '西湖区 · 滨江区',
        artistIntroduction:
          '中国美院本硕毕业，专注专业美学设计与本甲极致建构。全预约制一对一安静空间，不推销办卡、一口价无隐形消费，照灯前每一处细节均可沟通微调。',
        aestheticPhilosophy:
          '把绘画的留白、层次与质感带到指尖，用恰到好处的弧度与色彩衬托手型本身的美，让美甲回归安心与艺术。',
        transportationNotes: '杭州市西湖区奥莱金街 4 栋 421 室，自驾可停地下车库直达 4 栋电梯',
        hygieneStandards: '一客一换一次性护理工具，金属推剪与磨头经高温与紫外线双重消毒，桌台每客清洁。',
        materialStandards: '精选日韩进口环保可卸底胶与色胶，低敏低刺激，呵护原生甲床。',
        allergyNotice: '若对光照热感、偏薄本甲或特定香氛敏感，预约时可提前备注，现场为您定制底胶方案。',
        latePolicy: '全预约制一对一接待，为保证精致修型与建构时间，迟到超过 1 小时或临时取消定金不退。',
        cancellationPolicy: '如需调整时间，请提前一天联系协商改期，方便为您保留档期。',
        aftercarePolicy: '7 天内非人为磕碰免费补甲，建议 21–28 天温和卸除，保持本甲健康。',
        timeline: JSON.stringify([
          { year: '2026', description: '入驻 OnlyNail 独立美甲师工作台，建立数字化客户甲型档案与透明报价体系' },
          { year: '2025', description: '主理杭州西湖区「听栖美甲工作室」，专注一对一原创美学定制与本甲建构' },
          { year: '2024', description: '中国美术学院本硕毕业，将学院派色彩与造型美学融入指尖设计' },
        ]),
        exclusiveServiceNote: '全预约制一对一安静独立空间，一口价无隐形消费，照灯前可随时调整。',
        privacyNote: '您的甲型档案与个人偏好仅用于专属定制服务，严格保密。',
        serviceProcess: JSON.stringify([
          { step: 1, title: '选款询价', description: '发送参考图或挑选作品集款式，确认一口价与预计时长' },
          { step: 2, title: '美学沟通', description: '到店结合手型、肤色与甲床条件确定配色、甲型与细节' },
          { step: 3, title: '精致建构', description: '温和前置去死皮 + 极致本甲建构 + 细节上色，照灯前随时微调' },
          { step: 4, title: '养护留档', description: '记录专属配色与甲型偏好，提供 7 天安心补甲售后' },
        ]),
        featuredShopKey: `${baseShop.name || '听栖美甲工作室'}||${baseShop.detailAddress || '奥莱金街4栋421室'}`,
        shareTitle: '贝贝 · 作品集与一对一透明预约',
        shareDescription: '中国美院本硕美学设计 · 查看精选原创作品、一口价目表与预约档期',
        shareCoverUrl: STUDIO_PHOTOS[1],
        publicationStatus: 'published',
        publishedAt: now,
        environmentPhotos: {
          create: [
            { imageUrl: STUDIO_PHOTOS[0], caption: '听栖美甲工作室门头与静谧入口', sceneTag: '工作室门头', sortOrder: 1 },
            { imageUrl: STUDIO_PHOTOS[1], caption: '自然采光一对一独立美甲操作台', sceneTag: '操作区', sortOrder: 2 },
            { imageUrl: STUDIO_PHOTOS[2], caption: '温柔奶油系空间陈设与美学细节', sceneTag: '空间环境', sortOrder: 3 },
            { imageUrl: STUDIO_PHOTOS[3], caption: '精选日韩色板与饰品陈列区', sceneTag: '色板展示', sortOrder: 4 },
            { imageUrl: STUDIO_PHOTOS[4], caption: '安静舒适的一对一候客与拍图角落', sceneTag: '休憩拍图区', sortOrder: 5 },
            { imageUrl: STUDIO_PHOTOS[5], caption: '标准化器材消毒与本甲护理台面', sceneTag: '消毒护理区', sortOrder: 6 },
          ],
        },
        faqs: {
          create: [
            {
              question: '价格是一口价吗？会不会有隐形消费？',
              answer: '全部服务均为透明一口价，所有款式均已包含前置精致护理与本甲极致建构，绝无推销办卡或隐形加价。',
              sortOrder: 1,
            },
            {
              question: '可以带图定制吗？做之前能沟通微调吗？',
              answer: '非常欢迎带图定制！预约前发图即可确认一口价，操作过程中照灯前都可以随时沟通微调配色与饰品位置。',
              sortOrder: 2,
            },
            {
              question: '预约定金怎么算？改期怎么办？',
              answer: '预约需预付 ¥30 定金锁定专属一对一档期，到店抵扣服务费；如需改期请提前一天联系协商。',
              sortOrder: 3,
            },
          ],
        },
      },
    });

    console.log(
      JSON.stringify(
        {
          ok: true,
          technicianId: techId,
          phone: existing.phone,
          servicesSynced: srcServices.length,
          worksSynced: srcWorks.length,
          environmentPhotos: 6,
          qualifications: 3,
          faqs: 3,
        },
        null,
        2,
      ),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
