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
 * OnlyNail 全方位数字化赋能体系 · 官网统一内容配置（v3.2）
 */
export const ASSISTANT_CONFIG = {
  routePath: '/assistant',
  productName: 'OnlyNail 美甲 AI 技能包',
  eyebrow: 'ONLYNAIL 全方位数字化赋能平台 · 豆包 9 合 1 技能 + 36 份资料库 + 小程序 VIP',
  headline: '为美甲师与小工作室打造的一站式数字化工具箱',
  tagline:
    '豆包只装 1 个全能主技能覆盖 9 大经营场景，配套 36 份全周期经营资料库与随身 H5 伴侣，直接附赠 OnlyNail 微信小程序 Pro VIP，把咨询算账、作品价目与老客复购串成完整闭环。',
  subNote:
    '纯小白不用学提示词，语音转文字或发参考图 1 轮出成品；打开交付页只需 3 选 1 点选现状，跟着眼前 3 步傻瓜式上手。',

  audiences: [
    {
      tag: '阶段 1 · 观望起步型',
      title: '想学 / 想入行 / 想开店，但不知道怎么开始',
      summary: '怕被培训机构几千块套盒割韭菜、不懂行业真实前景、不知道首批买什么胶、不敢签房租怕亏本。',
      points: [
        '1 句话摸清本地起步预算、真实前景与 4 周自学打卡路线',
        '自带《培训防套盒 20 套路手册》与《首批不积灰 80/20 配胶清单》',
        '签房租前用四线城市红线算清保底/常态/旺季三档回本账，超过 25% 直接亮红牌',
      ],
    },
    {
      tag: '阶段 2 · 成长进阶型',
      title: '已经在学 / 在做，但不够快、找不到方向',
      summary: '不知道怎么招手模、怎么拍高端店认可的 9 图作品集、怎么谈薪与合理定价、离单干还差多少安全垫。',
      points: [
        '直出招手模逐字文案、防放鸽子押金规则与高端店 9 图作品集标准',
        '发参考图 1 轮拆清隐形建构/卸甲工时与真实净时薪，低于 ¥20/时首句亮红牌',
        '用随包附赠的 OnlyNail 小程序把作品集做成高级名片，面试与接私单降维打击',
      ],
    },
    {
      tag: '阶段 3 · 生意破局与标准化型',
      title: '已经接单 / 开店，但生意没起色、缺标准体系',
      summary: '同城没流量不会起号、团购做一单亏一单、客人一问价就嫌贵跑单、做完一次没有客户档案与复购。',
      points: [
        '10 分钟把透明价目、预约时段与客户档案迁入 OnlyNail 小程序 Pro，立起高端专业感',
        '直出免露脸小红书/抖音 12 篇同城排期 + 团购抽佣防亏审计 + 违禁词自查表',
        '贴客人原话 10 秒出 3 档防砍价微信话术，末尾带小程序预约码锁单，月底营收回传豆包复盘',
      ],
    },
  ] as AssistantAudience[],

  features: [
    {
      key: 'start',
      index: '01',
      title: '入门与自学',
      summary: '入行预算测算、培训机构套盒排雷红牌、4 周低成本起步打卡路线与工具清单。',
      examplePrompt: '我在杭州预算3千零基础想学美甲，帮我排查培训套盒坑并给4周起步路线',
    },
    {
      key: 'styles',
      index: '02',
      title: '选款与配胶',
      summary: '80/20 首批不积灰配胶清单、当季 6 款高客单爆款推荐与缺色调色平替公式。',
      examplePrompt: '我首批配胶预算1200客群偏白领通勤，给我不积灰清单和当季6款主推',
    },
    {
      key: 'studio',
      index: '03',
      title: '开店与选址',
      summary: '内置 2026 四线城市房租红线、保底/常态/旺季三档回本验算与看房签约 10 条硬避坑。',
      examplePrompt: '杭州看中28平工作室月租3000，预算3万纯色卖158，帮我算三档回本和房租红线',
    },
    {
      key: 'pricing',
      index: '04',
      title: '定价与报价',
      summary: '发客户参考图 1 轮拆清卸甲/建构/钻饰隐形工时，算真实净时薪并直出微信即发话术。',
      examplePrompt: '发一张立体法式猫眼钻款参考图：帮我拆清工时、防亏报价和即发微信话术',
    },
    {
      key: 'career',
      index: '05',
      title: '进阶与求职',
      summary: '招手模文案与防放鸽子规则、高端店 9 图作品集排布、试工避坑与提成谈薪核对。',
      examplePrompt: '学了5个月单色110分钟，想招手模拍9图作品集面试高端店，给我30天提速计划',
    },
    {
      key: 'solo-plan',
      index: '06',
      title: '独立与过渡',
      summary: '6 个月备用金裸辞压力测试、自有熟客红线核验与兼职过渡逐月攒钱倒推表。',
      examplePrompt: '存款2万每月刚性支出4500，有8个熟客想辞职单干，帮我做风险审计和攒钱倒推',
    },
    {
      key: 'growth',
      index: '07',
      title: '获客与运营',
      summary: '社恐免露脸小红书/抖音 12 篇同城具体标题排期、团购抽佣防亏审计与月底营收复盘。',
      examplePrompt: '我在成都商住公寓开工作室客单158不想露脸，给我12篇同城排期和团购防亏审计',
    },
    {
      key: 'service',
      index: '08',
      title: '沟通与服务',
      summary: '直接粘贴客人微信原话，10 秒出温柔/专业/守底线 3 档即发话术，守价不内耗。',
      examplePrompt: '客人说“别人家才68你怎么这么贵”，我平时纯色138，给我3档高情商即发回复',
    },
    {
      key: 'clients',
      index: '09',
      title: '老客与复购',
      summary: '3 / 30 / 45 天零推销自然唤醒话术、防拉黑红牌提醒，联动小程序客户档案持续复购。',
      examplePrompt: '老客40天没来上次做的奶白猫眼偏薄软甲，帮我写一条不推销的自然唤醒微信',
    },
  ] as AssistantFeature[],

  plans: [
    {
      key: 'trial',
      name: '主推单品 · 定价 / 获客',
      badge: '单场景高频刚需',
      price: '¥19.9',
      priceNote: '含 7 份配套资料 + 半年 OnlyNail Pro VIP（官方价 ¥174）',
      summary: '先解决眼前最痛的一件事（看图防亏报价或同城自媒体起号/团购防亏）。',
      features: [
        '对应专精豆包技能永久使用权（支持 WorkBuddy / SKILL.md）',
        '随包附赠 7 份对应模块高清图卡、话术库与带公式 Excel 表',
        '免费附赠《美甲师算账与档案卡伴侣》手机 H5 工具',
        '赠送 OnlyNail 小程序 Pro 版半年 VIP 兑换码（180 天）',
      ],
      ctaLabel: '查看购买入口',
      ctaTarget: 'purchase',
    },
    {
      key: 'pro',
      name: '9 合 1 全能旗舰大礼包',
      badge: '最划算 · 立省 ¥638',
      price: '¥49.9',
      priceNote: '总实际价值 ¥688.1 · 早鸟不到 0.8 折 · 低于单买 3 款主推（¥69.7）',
      highlighted: true,
      summary: '买全套只需点 1 下装进豆包，覆盖美甲从起步到开店破局的全部 9 大场景。',
      features: [
        '1 次安装《OnlyNail美甲全能管家（9合1旗舰版）》，另附 9 个独立专精版备份',
        '全部解锁 5 大模块 36 份美甲全周期资料库 + 手机 H5 算账伴侣（估值 ¥199）',
        '赠送 OnlyNail 小程序 Pro 版 1 年 VIP 兑换码（365 天，官方标价 ¥348）',
        '交付页纯小白 3 选 1 傻瓜导航 + 后续 v3.x 版本免费自动生效',
      ],
      ctaLabel: '立即获取全家桶',
      ctaTarget: 'purchase',
    },
    {
      key: 'basic',
      name: '主推单品 · 开店与选址',
      badge: '开店前必测红线',
      price: '¥29.9',
      priceNote: '含 8 份开店避坑资料 + 半年 OnlyNail Pro VIP（官方价 ¥174）',
      summary: '签房租、做装修、合伙开店前做一遍犀利审计，少踩 ¥20,000+ 选址大坑。',
      features: [
        '《OnlyNail开店与选址》永久使用权，内置四线城市房租红线',
        '附赠白皮书 A-01、三档回本表 B-06、看房 10 问打卡图 D-30',
        '附赠租房防坑条款 E-33、合伙权责模板 E-35 与 H5 算账伴侣',
        '赠送 OnlyNail 小程序 Pro 版半年 VIP 兑换码（180 天）',
      ],
      ctaLabel: '查看购买入口',
      ctaTarget: 'purchase',
    },
  ] as AssistantPlan[],

  installSteps: [
    {
      step: '01',
      title: '1 次点击装进豆包（不用装 9 次）',
      detail: '下单打开专属交付页，点顶部「一键导入豆包」即可把《OnlyNail美甲全能管家》永久存进「我的技能」。',
    },
    {
      step: '02',
      title: '选你的阶段，复制 1 句话开跑',
      detail: '交付页首屏 3 选 1（观望起步 / 成长进阶 / 生意破局），直接复制现成首句或发参考图，1 轮出带红牌与验算公式的成品。',
    },
    {
      step: '03',
      title: '资料落地 + 激活小程序 VIP',
      detail: '按 AI 点名的编号打开 36 份资料库，复制兑换码在微信「OnlyNail」小程序激活半年/1 年 Pro VIP，长期沉淀预约与老客。',
    },
  ] as AssistantInstallStep[],

  firstSentence: '我在[城市]，现在处于[观望起步/成长进阶/开店破局]阶段，想先解决[报价/选址/招手模/起号]，请直接按我的情况给方案和红牌提醒。',

  commonCommands: [
    {
      category: '看图报价',
      label: '发图 1 轮拆清防漏算',
      prompt: '（直接发一张客户参考图）帮我拆清这张图的隐形工时、防亏报价和一条发给客人的温柔微信话术。',
    },
    {
      category: '开店选址',
      label: '签房租前测三档回本',
      prompt: '我在【城市】看中【X】平工作室，月租含物业【X】元，预算【X】万，纯色打算卖【X】元，帮我测房租红线和三档回本。',
    },
    {
      category: '招手模/面试',
      label: '招手模文案 + 30 天提速',
      prompt: '我现在学了【X】个月，纯色耗时【X】分钟，想招手模拍 9 图作品集去面试高端美甲店，给我招手模文案和 30 天提速路线。',
    },
    {
      category: '自媒体/团购',
      label: '免露脸 12 篇排期 + 防亏',
      prompt: '我在【城市/商圈】做美甲工作室，客单【X】元不想露脸，给我 12 篇小红书同城排期，顺便算下【X】元团购亏不亏。',
    },
    {
      category: '防砍价沟通',
      label: '贴客人原话 10 秒出 3 档',
      prompt: '客人刚发来：「【粘贴客人原话】」，我平时纯色卖【X】元，帮我写 3 档不卑不亢的微信即发回复。',
    },
    {
      category: '老客唤醒',
      label: '30/45 天零推销复购',
      prompt: '有位老客【X】天没来了，上次做的【色号/款式】，本甲【特征】，帮我写一句完全不像群发广告的唤醒微信。',
    },
  ] as AssistantCommand[],

  updateMethod: [
    '豆包用户导入后永久留在「我的技能」中，后续官方升级（v3.2 → v3.x）老用户免费自动生效。',
    '专属交付链接为防盗版默认 4 小时有效、限打开 3 次；如需重看或获取新版，凭订单号联系客服免费补发 1 次。',
    '36 份资料库支持手机直看、高清图卡长按存相册、电脑下载可编辑 Excel 表格，随时随地搭配豆包与小程序使用。',
  ],

  changelog: [
    {
      version: 'v3.2.0',
      date: '2026-12-26',
      tag: '当前旗舰版',
      changes: [
        '推出《OnlyNail美甲全能管家（9合1旗舰版）》，买全家桶只需点 1 下装进豆包，1 个对话覆盖全部 9 大业务场景。',
        '重磅升级 5 大模块 36 份美甲全周期经营资料库（4 份白皮书 + 7 套自动公式 Excel + 5 套一键复制话术/选题 + 15 张手机高清图卡与店面海报 + 4 份商业协议参考 + H5 随身算账伴侣）。',
        '上线交付页「纯小白 3 选 1 傻瓜导航」，按观望起步 / 成长进阶 / 生意破局精准推送眼前 3 步，彻底消除信息焦虑。',
        '打通三层咬合联动：豆包结论精准点名物料编号与 OnlyNail 小程序落盘动作，下单即赠半年 / 1 年 OnlyNail Pro VIP 兑换码。',
      ],
    },
    {
      version: 'v3.0.0',
      date: '2026-12-25',
      tag: '架构重构',
      changes: [
        '将零散旧版重构为高频刚需业务场景专家矩阵，引入 2026 行业参考基准、强制验算公式与反讨好红牌预警。',
      ],
    },
  ] as AssistantChangelogItem[],

  purchaseChannels: [
    {
      key: 'xianyu',
      name: '闲鱼鱼小铺 / 小红书个人店',
      badge: '自动发货 · 统一规格',
      description: '习惯在闲鱼或小红书下单的美甲师可直接拍下，自动发送限时专属交付链接（与官网权益 100% 一致）。',
      url: '',
      ctaLabel: '前往闲鱼获取',
      pendingHint: '可在上方直接微信支付秒开交付页，或扫码联系官方客服获取闲鱼/小红书商品直达卡片。',
    },
    {
      key: 'coze',
      name: '官网微信支付（秒发交付页）',
      badge: '推荐 · 零等待',
      description: '在上方挑选单品或 ¥49.9 九合一全家桶，微信支付后秒出专属交付页、36 份资料库与 OnlyNail 小程序 VIP 兑换码。',
      url: '#pricing',
      ctaLabel: '回到上方选版本',
      pendingHint: '支持手机端与电脑端直接下单，付款后可在「已购订单查询」随时找回。',
    },
  ] as AssistantPurchaseChannel[],

  faqs: [
    {
      q: '1. 未打开交付链接前能退款吗？打开后呢？',
      a: '拍下后若尚未打开专属交付链接且未领取/兑换 OnlyNail 小程序 VIP 激活码，支持无理由全额退款（系统将同步作废该链接与激活码）。本商品包含可复制的数字 AI 技能包、36 份电子资料库及软件会员兑换码，属于数字化虚拟商品；一旦打开交付链接查看/导入技能、浏览/下载资料或展示/兑换 VIP 激活码，除商品本身存在无法导入或功能严重不符的故障外，不支持 7 天无理由退款。',
    },
    {
      q: '2. 买 ¥49.9 全家桶需要一个个安装 9 个技能吗？',
      a: '不需要！¥49.9 全家桶主推只需点 1 下导入《OnlyNail美甲全能管家（9合1旗舰版）》，1 个豆包对话框即可自动覆盖全部 9 大场景；同时底部折叠资产库里也附赠了 9 个独立专精版作为按需备份。',
    },
    {
      q: '3. 交付链接过期或误关了怎么办？',
      a: '专属交付链接为防盗链保护设为 4 小时有效、限打开 3 次；如因忘记保存导致过期或次数用完，凭订单号联系客服可免费补发 1 次。导入豆包后永久有效，不限使用次数。',
    },
    {
      q: '4. 纯小白不会导入、不会用怎么办？后续更新收费吗？',
      a: '完全不用担心！交付页首屏自带 3 选 1 傻瓜引导和现成复制首句；如遇不会导入豆包、不会用 H5 工具或小程序兑换码异常，客服 1 对 1 协助包教会。已购技能与资料库后续版本迭代（v3.2 → v3.x）老用户免费自动生效。',
    },
    {
      q: '5. 行业数据与配套协议模板的适用边界是什么？',
      a: '技能与白皮书内嵌的城市房租、工序成本与平台抽佣为 2026 行业经验参考区间（非当地实时均价），请结合自家实际填入值校准；配套租房/提成/合伙协议模板及合同、退费内容仅作商业避坑核对参考，不替代专业律师意见。',
    },
  ] as AssistantFaqItem[],
}
