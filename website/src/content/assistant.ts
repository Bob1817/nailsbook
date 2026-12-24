export interface AssistantAudience {
  tag: string
  title: string
  summary: string
  points: string[]
}

export interface AssistantFeature {
  key: string
  index: string
  title: string
  summary: string
  examplePrompt: string
}

export interface AssistantPlan {
  key: 'trial' | 'basic' | 'pro'
  name: string
  badge?: string
  price: string
  priceNote: string
  highlighted?: boolean
  summary: string
  features: string[]
  ctaLabel: string
  ctaTarget: 'install' | 'purchase'
}

export interface AssistantInstallStep {
  step: string
  title: string
  detail: string
}

export interface AssistantCommand {
  category: string
  label: string
  prompt: string
}

export interface AssistantChangelogItem {
  version: string
  date: string
  tag?: string
  changes: string[]
}

export interface AssistantFaqItem {
  q: string
  a: string
}

export interface AssistantPurchaseChannel {
  key: 'xianyu' | 'coze'
  name: string
  badge: string
  description: string
  url: string
  ctaLabel: string
  pendingHint: string
}

/**
 * 美甲师助手统一内容与配置中心
 * 后续调整价格、替换闲鱼/扣子链接或追加更新日志，直接修改本文件即可。
 */
export const ASSISTANT_CONFIG = {
  routePath: '/assistant',
  productName: '美甲师助手',
  eyebrow: 'ONLYNAIL AI 助手 · 豆包技能版',
  headline: '给独立美甲师的 AI 助手',
  tagline: '先评估你能不能接单，再帮你回复客户、报价、排期、写内容。',
  subNote: '无需下载文件，手机扫码或点链接即可导入；收藏本页随时查阅指令与版本更新。',

  audiences: [
    {
      tag: '准备起步',
      title: '想单干的美甲师',
      summary: '还在犹豫要不要出来自己做、不知道怎么定基础价、怕第一单聊砸。',
      points: [
        '首次对话先做约 1 分钟接单评估，明确现阶段能不能直接接单',
        '帮你的首批款式起名、划定基础价与加项价目表',
        '遇到第一个咨询客户，直接给出温和自然的回复话术',
      ],
    },
    {
      tag: '日常经营',
      title: '已经独立接单的美甲师',
      summary: '每天既要做手又要回消息、看图报价、算档期、发小红书和朋友圈。',
      points: [
        '发来客户参考图，快速拆解工艺难度、工时与合理报价区间',
        '整理预约排期、生成行前与材料提醒、老客换甲周期温和回访',
        '一键产出小红书与朋友圈种草文案，每周自动做经营复盘',
      ],
    },
  ] as AssistantAudience[],

  features: [
    {
      key: 'assess',
      index: '01',
      title: '接单评估',
      summary: '结合你的技能熟练度、城市消费、场地与时间，先判断当前是否适合独立接单，并给出起步清单。',
      examplePrompt: '帮我评估一下我现在适不适合开始独立接单',
    },
    {
      key: 'first-reply',
      index: '02',
      title: '第一单回复',
      summary: '针对「多少钱」「今天有空吗」「能做这个图吗」等首问，生成得体、不卑不亢且能推进预约的话术。',
      examplePrompt: '客户刚发来一句“做个猫眼多少钱”，帮我写一条自然好接话的回复',
    },
    {
      key: 'image-quote',
      index: '03',
      title: '图片报价',
      summary: '发送客户发来的款式图，自动拆解建构、手绘、饰品与卸甲加项，给出透明报价区间与解释话术。',
      examplePrompt: '这张图带晕染和手工钻饰，帮我按二线城市独立工作室算个报价和回复话术',
    },
    {
      key: 'schedule',
      index: '04',
      title: '排期提醒',
      summary: '梳理每日可约时段与预留缓冲时间，生成到店前提醒、款式材料核对清单与防爽约温和提示。',
      examplePrompt: '帮我整理明天 10:30、14:00、17:30 三单的排期提醒、材料核对和到店前确认话术',
    },
    {
      key: 'naming-pricing',
      index: '05',
      title: '起名定价',
      summary: '给新作起更有记忆点的款式名，区分固定价与「¥198起」阶梯报价，避免后期议价尴尬。',
      examplePrompt: '我刚做了一款冰透裸粉细闪猫眼，帮我起 5 个款式名并设计起价方案',
    },
    {
      key: 'content',
      index: '06',
      title: '内容生成',
      summary: '根据款式特点与客群风格，直接输出小红书标题正文、标签及朋友圈配文，不堆砌生硬模板词。',
      examplePrompt: '用今天这款法式腮红甲写一篇小红书种草文案和一条朋友圈短配文',
    },
    {
      key: 'recall',
      index: '07',
      title: '老客唤醒',
      summary: '按 3–4 周换甲周期，结合老客上次做的色系与甲型，生成不打扰、好回复的日常关怀与复购邀约。',
      examplePrompt: '有位老客 25 天前做了法式裸色，帮我写一条不生硬的换甲关怀消息',
    },
    {
      key: 'review',
      index: '08',
      title: '经营复盘',
      summary: '汇总本周或本月的咨询数、成单率、客单价与高频流失原因，给出下周最值得先改的 2 件事。',
      examplePrompt: '我这周咨询 18 人成交 6 单，客单 210，帮我做一次简单经营复盘',
    },
  ] as AssistantFeature[],

  plans: [
    {
      key: 'trial',
      name: '体验版',
      badge: '免费体验',
      price: '¥0',
      priceNote: '永久免费试用',
      summary: '先测接单准备度，亲手试一遍第一单回复与基础报价流程。',
      features: [
        '独立接单准备度评估',
        '第一单客户回复话术体验',
        '基础图片报价拆解框架',
        '无需下载文件，手机扫码或点链接即可导入',
      ],
      ctaLabel: '查看导入步骤',
      ctaTarget: 'install',
    },
    {
      key: 'basic',
      name: '基础版',
      badge: '日常接单主力',
      price: '¥19.9',
      priceNote: '原价 ¥99 · 新品首发活动价 · 买断含一年更新',
      highlighted: true,
      summary: '覆盖独立美甲师日常高频接单、报价、排期与基础内容产出。',
      features: [
        '包含体验版全部能力',
        '完整 8 大核心模块（含排期与材料提醒、起名定价、内容生成）',
        '本地化价格区间与加项话术模板',
        '买断含一年内版本更新，走同一链接同步',
      ],
      ctaLabel: '前往购买入口',
      ctaTarget: 'purchase',
    },
    {
      key: 'pro',
      name: '进阶版',
      badge: '深度经营',
      price: '¥49.9',
      priceNote: '原价 ¥199 · 新品首发活动价 · 买断含一年更新',
      summary: '面向稳定接单的个人工作室，强化老客复购、经营复盘与专属定制。',
      features: [
        '包含基础版全部能力',
        '老客唤醒周期策略 + 周/月度经营复盘框架',
        '支持录入个人价目表与门店规则，输出更贴合本人风格',
        '买断含一年内新模块优先更新 + 导入使用 1 对 1 协助',
      ],
      ctaLabel: '前往购买入口',
      ctaTarget: 'purchase',
    },
  ] as AssistantPlan[],

  installSteps: [
    {
      step: '01',
      title: '扫码或点链接导入',
      detail: '无需下载任何文件，直接用手机扫描二维码或点击分享链接，一键导入「OnlyNail AI助手」。',
    },
    {
      step: '02',
      title: '在豆包技能列表打开',
      detail: '打开豆包 App，在「技能 / 我的技能」列表中找到「OnlyNail AI助手」并进入对话。',
    },
    {
      step: '03',
      title: '第一句随便发，1 分钟完成评估',
      detail: '第一句随便发什么都可以（比如“你好”或“开始”），助手会先问几个基本问题（约 1 分钟），帮你完成接单评估并进入日常协助。',
    },
  ] as AssistantInstallStep[],

  firstSentence: '你好，我想开始使用美甲师助手，请先问我几个基本问题帮我做接单评估吧。',

  commonCommands: [
    {
      category: '接单评估',
      label: '先测能不能单干',
      prompt: '帮我评估一下我的接单准备度：所在城市【填城市】、从业【填年限】、目前【在家/工作室/上门】，擅长【填风格】。',
    },
    {
      category: '第一单回复',
      label: '客户问价怎么回',
      prompt: '客户发来“【粘贴客户原话】”，我的基础价是【填价格】，帮我写一条自然不生硬、能顺手约时间的回复。',
    },
    {
      category: '图片报价',
      label: '看图拆解报价',
      prompt: '请帮我分析这张款式图的工艺难度、预计耗时和合理报价区间（含卸甲/建构/饰品说明），并写一段发给客户的报价话术。',
    },
    {
      category: '排期提醒',
      label: '排期、材料与防爽约',
      prompt: '明天下午 2 点有位客人约了到店做款式，帮我列一下提前准备的材料清单，并写一条礼貌温和的到店前提醒。',
    },
    {
      category: '起名定价',
      label: '新款起名 + 起价',
      prompt: '我刚做了一款【描述颜色和元素】，成本和工时约【填耗时】，帮我起 5 个适合小红书的名字，并给出“XX起”的标价建议。',
    },
    {
      category: '内容生成',
      label: '小红书 + 朋友圈',
      prompt: '按这款【描述款式】写 1 篇小红书种草正文（带标签）和 1 条 50 字以内朋友圈配文，语气自然像真人分享。',
    },
    {
      category: '老客唤醒',
      label: '换甲周期回访',
      prompt: '客人上次做甲已经过去 24 天，上次做的是【填款式】，帮我写一条不推销、容易让对方回复的关怀消息。',
    },
    {
      category: '经营复盘',
      label: '每周数据复盘',
      prompt: '帮我做本周复盘：咨询【X】人、成交【X】单、总营收【X】元，主要流失在【填原因】，给我下周最优先的 2 个改进动作。',
    },
  ] as AssistantCommand[],

  updateMethod: [
    '无需下载任何文件，后续所有版本更新统一走原来的同一分享链接。',
    '每次发布新版本时，本页「更新日志」会同步列出版本号、日期与具体改动。',
    '手机重新扫码或点击原分享链接确认同步，再从豆包技能列表打开「OnlyNail AI助手」即可使用最新版。',
  ],

  changelog: [
    {
      version: 'v2.0.0',
      date: '2026-12-24',
      tag: '当前版本',
      changes: [
        '强制评估问卷：首次对话先通过约 1 分钟基础问答完成接单评估，再进入对应场景协助。',
        '图片报价拆解：发款式图自动拆解工艺难度、耗时与加项明细，给出透明报价区间和客户回复话术。',
        '排期与材料提醒：支持整理预约档期、核对款式所需材料/饰品，并生成到店前温和提醒。',
        '扩展工具：补齐起名定价、内容生成、老客唤醒、经营复盘等独立美甲师高频经营工具。',
        '体验版付费告知：明确体验版免费边界与基础版/进阶版升级说明，透明告知无隐藏消费。',
      ],
    },
    {
      version: 'v1.0.0',
      date: '2026-12-20',
      tag: '首发版本',
      changes: [
        '上线美甲师助手核心能力框架，支持手机扫码/链接一键导入豆包使用。',
        '官网同步上线本指南页，统一承载导入步骤、常用指令、更新日志与常见问题。',
      ],
    },
  ] as AssistantChangelogItem[],

  purchaseChannels: [
    {
      key: 'xianyu',
      name: '闲鱼官方入口',
      badge: '推荐 · 自动发货',
      description: '适合习惯在闲鱼下单的美甲师，拍下后按指引获取专属导入链接与一年内版本更新。',
      url: '', // 定稿后填入闲鱼商品链接
      ctaLabel: '前往闲鱼获取',
      pendingHint: '闲鱼链接定稿后将直接开放，可先通过下方公众号/客服领取体验版。',
    },
    {
      key: 'coze',
      name: '扣子官方入口',
      badge: '在线体验 / 订阅',
      description: '通过扣子平台直达美甲师助手，适合在线快速体验或在工作流中直接调用。',
      url: '', // 定稿后填入扣子链接
      ctaLabel: '前往扣子体验',
      pendingHint: '扣子链接定稿后将直接开放，可先查看上方导入三步或联系官方获取体验版。',
    },
  ] as AssistantPurchaseChannel[],

  faqs: [
    {
      q: '装不上怎么办？',
      a: '无需下载任何文件，直接用手机扫码或点击分享链接导入「OnlyNail AI助手」即可。如果遇到链接打不开、提示版本不支持或在豆包技能列表找不到，可先将豆包 App 更新到最新版重试，或点击页面下方联系官方公众号，发一张截图即可 1 对 1 协助导入。',
    },
    {
      q: '后续版本更新怎么办？',
      a: '本页的「更新日志」会持续公布新版本号和具体改动。基础版与进阶版均买断含一年内版本更新，更新直接走同一分享链接，重新打开链接确认同步即可生效，无需下载文件。',
    },
    {
      q: '买了之后能不能退款？',
      a: '美甲师助手提供免费的「体验版」，建议先用体验版确认符合你的使用习惯与豆包环境再购买付费版。数字产品与专属导入链接一经发货解锁不支持无理由退款；但如因链接异常或确实无法在官方支持的豆包环境下正常导入使用，经客服核实后可全额退款。',
    },
  ] as AssistantFaqItem[],
}
