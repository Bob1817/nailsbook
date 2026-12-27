export interface AssistantHeroDialogue {
  key: 'start' | 'quote' | 'studio'
  tabLabel: string
  stageBadge: string
  userQuestion: string
  assistantSummary: string
  assistantBullets: string[]
  footnote: string
}

export interface AssistantAudience {
  tag: string
  stageName: string
  title: string
  summary: string
  microLabel: string
  macroLabel: string
  points: string[]
}

export interface AssistantComparisonRow {
  dimension: string
  rawDoubao: string
  onlynailAssistant: string
}

export interface AssistantFeature {
  key: string
  index: string
  stageTag: string
  title: string
  summary: string
  examplePrompt: string
}

export interface AssistantPlan {
  key: 'full' | 'stage1' | 'stage2' | 'stage3' | 'trial' | 'basic' | 'pro'
  name: string
  badge?: string
  price: string
  originalPrice?: string
  priceNote: string
  cover?: string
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
 * OnlyNail 美甲超级助理 · 官网纯小白内容配置（v4.1 国内版）
 */
export const ASSISTANT_CONFIG = {
  routePath: '/assistant',
  productName: 'OnlyNail 美甲超级助理',
  eyebrow: 'OnlyNail 美甲超级助理 · 你的全周期美甲事业搭档',
  headline: '不管你是想学美甲、正在接单，还是准备开店——问它一句，直接给你能照着做的答案。',
  tagline:
    '它是懂 10 年美甲门道的资深老手，加上前沿 AI 超级大脑。小到一张网图怎么报价、怎么回砍价微信，大到你所在城市开店怎么选址、怎么算房租回本，像发微信一样问它就行。',
  subNote:
    '只有 1 个超级助理，不用挑花眼 · 买即赠分阶段 PDF 资料 + 1 年 OnlyNail 微信小程序 Pro 会员 · 不会用客服 1 对 1 包教会',

  heroDialogues: [
    {
      key: 'start',
      tabLabel: '想学入门',
      stageBadge: '阶段 01 · 入门避坑',
      userQuestion: '我在成都预算 3000 零基础想学美甲，怕被培训学校坑套盒怎么选？',
      assistantSummary: '先别急着交几千块买学校套盒！按你 3000 预算拆成 3 步：',
      assistantBullets: [
        '排雷红线：凡是要求“免费学但必须买 3000 元指定套盒”的机构，直接绕道',
        '花钱分配：首批工具和基础胶控制在 ¥1200 内，留 ¥1800 练手补胶与交通',
        '行动计划：先按 4 周打卡路线练稳打磨与单色，再决定是否报进阶单项班',
      ],
      footnote: '附带《培训避坑手册》与《首批不积灰配胶清单》PDF 直接照抄',
    },
    {
      key: 'quote',
      tabLabel: '看图报价',
      stageBadge: '阶段 02 · 接单提升',
      userQuestion: '客人发来这张立体法式猫眼钻款问多少钱，我平时纯色 138，怕报高跑客报低亏本',
      assistantSummary: '这张图暗藏 3 项容易漏算的耗时，千万别只按纯色加 30 块报：',
      assistantBullets: [
        '工时拆解：本甲卸甲 + 建构找平 + 宽光猫眼 + 立体法式排钻，约 135 分钟',
        '真实时薪：若报 ¥188 扣完耗材时薪偏低；建议主推报 ¥238（利润稳妥）',
        '即发微信：“宝子这款做下来要 2 个多小时，明细透明一口价 ¥238，含 7 天修补～”',
      ],
      footnote: '会同步提醒你：实际价格需到店确认本甲长度与是否含延长后再定',
    },
    {
      key: 'studio',
      tabLabel: '开店选址',
      stageBadge: '阶段 03 · 开店经营',
      userQuestion: '杭州看中一间 28 平工作室月租 3000，纯色卖 158，能不能租？当地竞争大吗？',
      assistantSummary: '按杭州 2026 新一线单人工作室基准，这间房租先亮「黄牌警戒」：',
      assistantBullets: [
        '房租红线：单人保守按月接 50 单算，月租占营收约 38%（超过 25% 安全线）',
        '选址建议：若熟客不足 15 人，建议把月租谈到 ¥2200 内或先做合租工位过渡',
        '本地打法：避开低价团购内卷，主打周边白领通勤冰透/猫眼，把客单稳在 ¥188+',
      ],
      footnote: '同步可配《开店三档回本测算表》与 OnlyNail 微信小程序管预约和老客档案',
    },
  ] as AssistantHeroDialogue[],

  audiences: [
    {
      tag: '阶段 01 · 想学入门',
      stageName: '入门避坑版',
      title: '还没入行或刚起步，先帮你省下动辄上万的冤枉钱',
      summary: '不知道选培训学校还是自学、怕被高价套盒割韭菜、不知道首批买哪些胶不积灰。',
      microLabel: '细节手把手：4 周练习路线、首批不积灰配胶清单、基础步骤拆解',
      macroLabel: '大局帮参谋：看懂本地美甲入行成本、培训机构 20 条避坑红线',
      points: [
        '1 句话按你的预算和城市，算出最划算的起步路线',
        '自带《培训防套盒 20 条清单》与《首批不积灰配胶表》PDF',
        '提前摸清入行真实花费与周期，不花冤枉钱',
      ],
    },
    {
      tag: '阶段 02 · 接单提升',
      stageName: '接单提升版',
      title: '已经开始练手接单，先把报价算清、把客单价抬稳',
      summary: '客人发网图不知道怎么报价、一被砍价就心软、想发小红书招客又不知道写什么。',
      microLabel: '细节手把手：看图拆工时报价、3 档防砍价微信话术、小红书起号文案',
      macroLabel: '大局帮参谋：真实时薪体检、招手模与高端店面试 9 图作品集策略',
      points: [
        '发客人参考图 1 轮拆清卸甲/建构/钻饰耗时，亏本直接亮红牌',
        '粘贴客人微信原话，10 秒给出温柔/专业/守底线 3 档即发回复',
        '赠送 1 年 OnlyNail 小程序 Pro，把作品集和价目做成干净主页',
      ],
    },
    {
      tag: '阶段 03 · 独立开店',
      stageName: '开店经营版',
      title: '准备单干或已经开工作室，稳稳选址、管好老客复购',
      summary: '不敢签房租怕亏本、不知道装修预算怎么控、老客做完一次就失联不会唤醒。',
      microLabel: '细节手把手：看房签约 10 问、装修动线清单、30/45 天自然唤醒话术',
      macroLabel: '大局帮参谋：四线城市房租红线、三档回本测算、本地竞品差异化定位',
      points: [
        '签租前测清房租占比与 6 个月备用金，超红线直接劝退踩刹车',
        '算清团购平台抽佣与保底客单，拒绝越忙越亏的无效低价单',
        '搭配 OnlyNail 微信小程序日常记账、锁档预约、维护老客档案',
      ],
    },
  ] as AssistantAudience[],

  comparisons: [
    {
      dimension: '懂不懂美甲门道',
      rawDoubao: '给通用泛泛建议，经常漏算卸甲、建构、打磨隐形工时，算出来的价格容易让你白干。',
      onlynailAssistant: '内置美甲全流程工序与 2026 城市房租/耗材参考基准，时薪低于 ¥20 或房租超 25% 直接亮红牌。',
    },
    {
      dimension: '用起来麻不麻烦',
      rawDoubao: '纯小白不知道怎么问，反复追问三四轮还是像机器模板，不敢直接发给客人。',
      onlynailAssistant: '像给老朋友发微信一样说人话或直接发网图，1 轮就出可直接复制发客人的成品话术。',
    },
    {
      dimension: '聊完能不能落地',
      rawDoubao: '聊完关掉窗口就没了，既没有能打印/存手机的资料，也没有接单记账工具。',
      onlynailAssistant: '自带分阶段 PDF 实战资料与表格，还送 1 年 OnlyNail 微信小程序 Pro 会员，直接管预约和老客。',
    },
  ] as AssistantComparisonRow[],

  features: [
    {
      key: 'start',
      index: '01',
      stageTag: '入门阶段',
      title: '选校避坑与起步',
      summary: '入行预算测算、培训机构套盒排雷红牌、4 周低成本起步打卡路线与工具清单。',
      examplePrompt: '我在杭州预算3千零基础想学美甲，帮我排查培训套盒坑并给4周起步路线',
    },
    {
      key: 'styles',
      index: '02',
      stageTag: '入门阶段',
      title: '选款与首批配胶',
      summary: '80/20 首批不积灰配胶清单、当季 6 款高客单爆款推荐与缺色调色平替公式。',
      examplePrompt: '我首批配胶预算1200客群偏白领通勤，给我不积灰清单和当季6款主推',
    },
    {
      key: 'career',
      index: '03',
      stageTag: '入门/进阶',
      title: '招手模与面试提速',
      summary: '招手模文案与防放鸽子规则、高端店 9 图作品集排布、试工避坑与提成核对。',
      examplePrompt: '学了5个月单色110分钟，想招手模拍9图作品集面试高端店，给我30天提速计划',
    },
    {
      key: 'pricing',
      index: '04',
      stageTag: '接单阶段',
      title: '看图拆工时报价',
      summary: '发客户参考图 1 轮拆清卸甲/建构/钻饰隐形工时，算真实净时薪并直出微信即发话术。',
      examplePrompt: '发一张立体法式猫眼钻款参考图：帮我拆清工时、防亏报价和即发微信话术',
    },
    {
      key: 'service',
      index: '05',
      stageTag: '接单阶段',
      title: '防砍价高情商沟通',
      summary: '直接粘贴客人微信原话，10 秒出温柔/专业/守底线 3 档即发话术，守价不内耗。',
      examplePrompt: '客人说“别人家才68你怎么这么贵”，我平时纯色138，给我3档高情商即发回复',
    },
    {
      key: 'growth',
      index: '06',
      stageTag: '接单/开店',
      title: '小红书获客与团购防亏',
      summary: '免露脸同城小红书/抖音选题文案、合规引流思路与美团/抖音团购抽佣防亏测算。',
      examplePrompt: '我在成都商住公寓开工作室客单158不想露脸，给我12篇同城选题和团购防亏审计',
    },
    {
      key: 'solo-plan',
      index: '07',
      stageTag: '开店阶段',
      title: '辞职单干安全垫体检',
      summary: '6 个月备用金裸辞压力测试、自有熟客红线核验与兼职过渡逐月攒钱倒推表。',
      examplePrompt: '存款2万每月刚性支出4500，有8个熟客想辞职单干，帮我做风险审计和攒钱倒推',
    },
    {
      key: 'studio',
      index: '08',
      stageTag: '开店阶段',
      title: '选址房租红线与装修',
      summary: '内置 2026 四线城市房租红线、保底/常态/旺季三档回本验算与看房签约避坑。',
      examplePrompt: '杭州看中28平工作室月租3000，预算3万纯色卖158，帮我算三档回本和房租红线',
    },
    {
      key: 'clients',
      index: '09',
      stageTag: '开店阶段',
      title: '老客自然唤醒复购',
      summary: '3 / 30 / 45 天零推销自然唤醒话术、防拉黑红牌提醒，搭配小程序客户档案复购。',
      examplePrompt: '老客40天没来上次做的奶白猫眼偏薄软甲，帮我写一条不推销的自然唤醒微信',
    },
  ] as AssistantFeature[],

  plans: [
    {
      key: 'full',
      name: '全周期完整版（三合一主推）',
      badge: '1 个月首发促销 · 直省 ¥10 · 总价值 ¥400+',
      price: '¥39.9',
      originalPrice: '¥49.9',
      priceNote: '1 个月首发促销（原价 ¥49.9）· 含 3 阶段全套资料 + 全周期超级助理 + 1 年小程序 Pro（价值 ¥348）',
      cover: '/images/persona-v4.1/01-cover-full-bundle.jpg',
      highlighted: true,
      summary: '只装 1 个全能超级助理，从零基础选校、接单报价一路陪你到独立开店经营，以后升级免再掏钱。',
      features: [
        '1 次点进豆包永久使用《OnlyNail 美甲超级助理（全周期完整版）》',
        '解锁全部 3 阶段分门别类 PDF 手册、带公式表格、话术库与高清图卡',
        '免费赠送 1 年 OnlyNail 微信小程序 Pro 会员（日常报价/预约/管客户，单买 ¥348/年）',
        '纯小白 1 对 1 协助导入包教会，v4.x 后续更新免费同步',
      ],
      ctaLabel: '¥39.9 领全周期完整版（原价 ¥49.9）',
      ctaTarget: 'purchase',
    },
    {
      key: 'stage1',
      name: '阶段 01 · 入门避坑版',
      badge: '1 个月首发活动价 · 想学美甲首选',
      price: '¥16.9',
      originalPrice: '¥19.9',
      priceNote: '1 个月首发活动价（原价 ¥19.9）· 含入门 PDF 资料 + 超级助理 + 1 年小程序 Pro',
      cover: '/images/persona-v4.1/02-cover-stage1-start.jpg',
      summary: '专治选培训学校怕踩坑、不知道首批买哪些胶、自学没方向。',
      features: [
        '超级助理（入门选校、配胶、自学提速方向）永久使用',
        '阶段 1 配套 PDF 手册、防套盒清单与不积灰配胶表',
        '同样赠送 1 年 OnlyNail 微信小程序 Pro 会员（价值 ¥348/年）',
      ],
      ctaLabel: '¥16.9 领入门避坑版',
      ctaTarget: 'purchase',
    },
    {
      key: 'stage2',
      name: '阶段 02 · 接单提升版',
      badge: '1 个月首发活动价 · 接单防亏首选',
      price: '¥16.9',
      originalPrice: '¥19.9',
      priceNote: '1 个月首发活动价（原价 ¥19.9）· 含接单 PDF 资料 + 超级助理 + 1 年小程序 Pro',
      cover: '/images/persona-v4.1/03-cover-stage2-upgrade.jpg',
      summary: '专治看图不会报价、客人一砍价就心软、发小红书没灵感。',
      features: [
        '超级助理（看图报价、防砍价话术、小红书文案方向）永久使用',
        '阶段 2 配套报价拆解表、3 档防砍价话术库与作品集指南',
        '同样赠送 1 年 OnlyNail 微信小程序 Pro 会员（价值 ¥348/年）',
      ],
      ctaLabel: '¥16.9 领接单提升版',
      ctaTarget: 'purchase',
    },
    {
      key: 'stage3',
      name: '阶段 03 · 开店经营版',
      badge: '1 个月首发活动价 · 独立开店首选',
      price: '¥16.9',
      originalPrice: '¥19.9',
      priceNote: '1 个月首发活动价（原价 ¥19.9）· 含开店 PDF 资料 + 超级助理 + 1 年小程序 Pro',
      cover: '/images/persona-v4.1/04-cover-stage3-studio.jpg',
      summary: '专治选址房租拿不准、装修怕超支、老客做完一次就失联。',
      features: [
        '超级助理（选址房租红线、回本测算、老客复购方向）永久使用',
        '阶段 3 配套三档回本测算表、看房 10 问与老客唤醒模板',
        '同样赠送 1 年 OnlyNail 微信小程序 Pro 会员（价值 ¥348/年）',
      ],
      ctaLabel: '¥16.9 领开店经营版',
      ctaTarget: 'purchase',
    },
  ] as AssistantPlan[],

  installSteps: [
    {
      step: '01',
      title: '手机点 1 下，装进豆包',
      detail: '下单后会收到你的专属页面，没用过豆包也没关系，页面里有带截图的一步步指引，点一下就能把超级助理存进手机里。',
    },
    {
      step: '02',
      title: '像发微信一样问它或发图',
      detail: '不用学什么专业命令，直接语音或打字说你在哪个城市、遇到什么事，或者直接把客人发来的美甲图丢给它，10 秒出答案。',
    },
    {
      step: '03',
      title: '拿资料 + 微信搜 OnlyNail 领会员',
      detail: '配套 PDF 资料和表格手机随时可看；打开微信顶部搜索「OnlyNail」进入小程序，用下单手机号即可免费激活 1 年 Pro 会员。',
    },
  ] as AssistantInstallStep[],

  firstSentence: '你好，我在[城市]，现在处于[想学入门/接单提升/准备开店]阶段，今天最想解决[选学校/看图报价/算房租]，请直接给我能照着做的建议。',

  commonCommands: [
    {
      category: '看图报价',
      label: '发图 1 轮拆清防漏算',
      prompt: '（直接发一张客户参考图）帮我拆清这张图的隐形工时、防亏报价和一条发给客人的温柔微信话术。',
    },
    {
      category: '选校入门',
      label: '防套盒避坑 + 4 周起步',
      prompt: '我在【城市】预算【X】千零基础想学美甲，帮我排查培训机构套盒坑，再给一份 4 周低成本起步路线。',
    },
    {
      category: '防砍价沟通',
      label: '贴客人原话 10 秒出 3 档',
      prompt: '客人刚发来：「【粘贴客人原话】」，我平时纯色卖【X】元，帮我写 3 档不卑不亢的微信即发回复。',
    },
    {
      category: '开店选址',
      label: '签房租前测三档回本',
      prompt: '我在【城市】看中【X】平工作室，月租含物业【X】元，预算【X】万，纯色打算卖【X】元，帮我测房租红线和当地竞争打法。',
    },
    {
      category: '自媒体/团购',
      label: '免露脸同城选题 + 团购防亏',
      prompt: '我在【城市/商圈】做美甲工作室，客单【X】元不想露脸，给我 12 篇小红书同城选题，顺便算下【X】元团购亏不亏。',
    },
    {
      category: '老客唤醒',
      label: '30/45 天零推销复购',
      prompt: '有位老客【X】天没来了，上次做的【色号/款式】，本甲【特征】，帮我写一句完全不像群发广告的唤醒微信。',
    },
  ] as AssistantCommand[],

  updateMethod: [
    '装进手机豆包后永久有效，不按月扣费；后续超级助理升级（v4.1 → v4.x）老用户免费自动生效。',
    '专属交付链接为防盗版默认 4 小时有效、限打开 5 次；如果不小心关掉了，凭订单号联系客服免费补发。',
    '分阶段 PDF 资料、带公式表格与高清图卡均支持手机直看或存相册，随时配合 OnlyNail 微信小程序落地使用。',
  ],

  changelog: [
    {
      version: 'v4.1.0',
      date: '2026-12-27',
      tag: '当前最新版',
      changes: [
        '全面统一为 1 位「OnlyNail 美甲超级助理」形象（资深美甲老手 × 前沿 AI 大脑），去掉复杂术语，纯小白打开 3 秒看懂。',
        '上线免费「10 秒美甲报价单 & 真实时薪体检」工具，无需注册即可先测时薪、生成高定报价图并复制 3 档发客微信话术。',
        '精简为「3 个阶段版（1 个月首发活动价 ¥16.9，原价 ¥19.9）+ 1 个全周期三合一完整版（首发促销价 ¥39.9，原价 ¥49.9）」，均按阶段配齐 PDF 资料并赠送 1 年 OnlyNail 微信小程序 Pro 会员。',
      ],
    },
    {
      version: 'v4.0.0',
      date: '2026-12-26',
      changes: [
        '按「入门起步 / 接单提升 / 开店经营」三阶段重组资料库，优化微信顶部搜索 OnlyNail 小程序 2 步直充 Pro 会员体验。',
      ],
    },
  ] as AssistantChangelogItem[],

  purchaseChannels: [
    {
      key: 'xianyu',
      name: '闲鱼 / 小红书官方店',
      badge: '平台担保 · 同价同权益',
      description: '习惯在闲鱼或小红书下单的美甲师可直接拍下，自动发送专属交付页，打开后填手机号即可激活 1 年 OnlyNail 小程序 Pro 会员。',
      url: '',
      ctaLabel: '前往平台获取',
      pendingHint: '可在上方直接微信支付秒开交付页，或扫码联系官方客服获取闲鱼/小红书店铺入口。',
    },
    {
      key: 'coze',
      name: '官网微信支付（秒发交付页）',
      badge: '推荐 · 零等待',
      description: '在上方挑选适合你当下阶段的版本或三合一全周期完整版，微信支付后秒出交付页与 PDF 资料，并自动按手机号激活 1 年小程序 Pro 会员。',
      url: '#pricing',
      ctaLabel: '回到上方选版本',
      pendingHint: '支持手机端与电脑端直接下单，付款后可在「已购订单查询」随时找回。',
    },
  ] as AssistantPurchaseChannel[],

  faqs: [
    {
      q: '1. 我以前连豆包都没用过，是纯小白，真的能学会吗？',
      a: '完全可以。下单后的交付页专门为没用过 AI 的美甲师写了带图步骤，手机点 1 下就能装好；装好后就像给朋友发微信一样打字、发语音或者发客人美甲图就行。如果操作中卡在任何一步，联系客服 1 对 1 协助包教会。',
    },
    {
      q: '2. 它能教我具体的手法视频吗？能直接帮我自动发小红书吗？',
      a: '不能，我们提前把边界说清楚不画大饼：① 美甲实操手法属于文字版步骤与排雷建议，不含实拍手法视频课；② 看图报价会拆清工时和参考价，但最终价格仍需你到店看客人本甲状态确认；③ 小红书/抖音只帮你写好选题、文案和合规引流话术，不承诺必然爆款也不代发；④ 经营算账与小程序专为独立美甲师与 1–3 人工作室打造，暂不做大型连锁门店 ERP。',
    },
    {
      q: '3. 买全周期完整版需要装很多个助理吗？',
      a: '不需要。无论买哪个版本，都只围绕同一位 OnlyNail 美甲超级助理：全周期完整版只需点 1 下装进豆包，从想学美甲、接单报价到开店选址全部在同一个对话框里搞定。',
    },
    {
      q: '4. 赠送的 1 年 OnlyNail 微信小程序 Pro 会员怎么领？',
      a: '非常简单：下单填好你的手机号后，系统会自动为你安排好 1 年 Pro 会员；你只需打开微信 → 点击最顶部搜索栏 → 输入「OnlyNail」进入小程序并授权手机号登录，Pro 权益就会自动生效（同一账号不可叠加，无需手动输激活码）。',
    },
    {
      q: '5. 未打开交付链接前能退款吗？行业数据准确吗？',
      a: '拍下后若尚未打开专属交付链接且未激活小程序 Pro 会员，支持无理由全额退款；打开交付链接查看/导入或激活会员后，除商品本身存在无法导入等功能故障外，虚拟数字商品不支持 7 天无理由退款。内置城市房租与耗材区间为 2026 行业经验参考，建议结合自家实际情况微调，合同条款仅作商业避坑参考，不替代律师意见。',
    },
  ] as AssistantFaqItem[],
}
