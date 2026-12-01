export type ManualCategoryKey = 'quickstart' | 'branding' | 'operations'

export interface ManualCategory {
  key: ManualCategoryKey
  label: string
  description: string
}

export interface ManualStep {
  title: string
  detail: string
  tip?: string
}

export interface ManualDesignPurpose {
  painPoint: string
  whyDesignedThisWay: string
  certaintyValue: string
}

export interface ManualVideoOutline {
  hook: string
  keyShots: string[]
  closingAngle: string
  platformNote: string
}

export interface ManualFaq {
  q: string
  a: string
}

export interface ManualArticle {
  slug: string
  order: number
  category: ManualCategoryKey
  title: string
  shortTitle: string
  summary: string
  keywords: string
  updatedAt: string
  duration: string
  entryPath: string
  steps: ManualStep[]
  designPurpose: ManualDesignPurpose
  videoOutline: ManualVideoOutline
  faqs: ManualFaq[]
}

export type FeedbackStatus = '已上线' | '优化中' | '规划中'
export type FeedbackType = '功能需求' | '体验优化' | '问题修复'

export interface ManualFeedbackItem {
  id: string
  type: FeedbackType
  status: FeedbackStatus
  title: string
  description: string
  officialReply: string
  updatedAt: string
  relatedSlug?: string
}

export const MANUAL_CATEGORIES: ManualCategory[] = [
  {
    key: 'quickstart',
    label: '注册与冷启动',
    description: '从 0 到 1 完成账号注册、主页配置与发出第一张专业名片。',
  },
  {
    key: 'branding',
    label: '主页、作品与传播',
    description: '打造高定感个人主页、结构化作品库与分平台防限流海报。',
  },
  {
    key: 'operations',
    label: '报价、排班与客户',
    description: '把反复沟通的报价、约时间和记甲型变成可复用的工作流。',
  },
]

export const MANUAL_ARTICLES: ManualArticle[] = [
  {
    slug: 'getting-started',
    order: 1,
    category: 'quickstart',
    title: '3 分钟注册与冷启动：发出你的第一张独立美甲师名片',
    shortTitle: '注册与冷启动',
    summary:
      '不用复杂审核，也不必先学一整套后台。按这 3 步打开 OnlyNail 小程序，3 分钟内就能生成一张可直接发给客户的个人名片页。',
    keywords: 'OnlyNail注册,独立美甲师冷启动,美甲工作台新手教程,美甲师名片小程序',
    updatedAt: '2026-11-30',
    duration: '约 3 分钟',
    entryPath: '微信小程序「OnlyNail」→ 首页工作台 / 注册引导',
    steps: [
      {
        title: '先浏览工作台，再按需一键登录',
        detail:
          '打开 OnlyNail 小程序后，无需一进来就绑定手机号。你可以先直接浏览工作台、演示主页、作品集和报价器，确认顺手后再点击登录注册。',
        tip: '老客或新客查看你的主页与报价单时同样无需注册，点开即看。',
      },
      {
        title: '完成 2 步基础接单设置',
        detail:
          '登录后进入接单引导：第 1 步填好你的对外称呼、头像与接单方式（到店 / 上门 / 两者皆可）；第 2 步勾选常接时段并上传 1～3 张代表作品。',
        tip: '对外称呼建议直接用客户平时叫你的主理人名，不需要把工作室名拼在名字前面。',
      },
      {
        title: '生成并保存你的第一张名片海报',
        detail:
          '完成基础配置后，直接在引导闭环页点击「生成我的第一张名片」，选择微信私域版、小红书 3:4 安全版或抖音 9:16 竖屏版，保存到相册即可开始发圈或发笔记。',
      },
    ],
    designPurpose: {
      painPoint:
        '很多独立美甲师试过表格、备忘录或传统美业 SaaS，但传统系统第一步就要求填完门店资质、价目表、员工排班，还没开始用就被劝退了。',
      whyDesignedThisWay:
        'OnlyNail 把冷启动压缩成「先体验 → 填 2 步核心信息 → 立刻拿到可转发名片」的闭环，让你在 3 分钟内先看到成品效果，再在日常接单中慢慢补充作品和客户档案。',
      certaintyValue:
        '新客点开你的名片就能一眼看到真实作品、参考价和可约时间，减少「会不会踩雷、沟通半天约不上」的不确定感。',
    },
    videoOutline: {
      hook: '独立美甲师不用买几千块的收银系统，3 分钟怎么把微信私域整理得像高定工作室？',
      keyShots: [
        '录屏：打开小程序免登录先看工作台结构（强调不逼迫注册）。',
        '录屏：2 步完成称呼、接单方式与代表作品上传。',
        '录屏：一键生成第一张名片海报并展示保存后的清晰成图。',
      ],
      closingAngle: '展示从零散朋友圈到专属名片的前后对比，以独立开发者做工具的视角收尾。',
      platformNote: '视频口播与画面不出现微信导流字样，演示二维码区域使用遮挡或小红书/抖音安全版成图。',
    },
    faqs: [
      {
        q: '前期冷启动阶段需要付费才能使用吗？',
        a: '不需要。基础版永久免费，注册即可使用个人主页、作品管理、报价单、排班与客户档案等核心功能。',
      },
      {
        q: '除了微信小程序，有电脑端管理后台吗？',
        a: '有。通过官网顶部「美甲师后台」或访问 tech.lunails.cn，可在电脑端批量整理作品、报价模板与客户记录。',
      },
    ],
  },
  {
    slug: 'artist-homepage',
    order: 2,
    category: 'branding',
    title: '美甲师主页搭建：把零散社媒账号聚成一张高定名片',
    shortTitle: '美甲师主页搭建',
    summary:
      '教你在「主页设置」中配置头图、主理人简介、城市商圈、以及微信 / 小红书 / 抖音三平台账号与个人名片码，让主页既高级又自带各平台传播属性。',
    keywords: '美甲师个人主页,美甲师名片设计,小红书名片码,抖音码,OnlyNail主页设置',
    updatedAt: '2026-11-30',
    duration: '约 5 分钟',
    entryPath: '小程序「我的」→ 主页设置',
    steps: [
      {
        title: '上传有质感的主页头图与头像',
        detail:
          '在「主页设置」顶部上传横版工作台环境照或高质感手部特写作为头图。系统会自动叠加柔和暗角过渡，确保浅色衬线主理人名与服务标签清晰可读。',
        tip: '优先选自然光、背景干净的照片，避免拼图和过多文字贴纸。',
      },
      {
        title: '完善城市商圈与接单说明',
        detail:
          '填写你所在的城市、商圈/区县以及详细到店地址。系统会在私域展示完整地址，而在公开自媒体导出时自动只保留「城市 · 商圈」，保护居家或个人工作室隐私。',
      },
      {
        title: '对称配置微信、小红书、抖音三平台账号与二维码',
        detail:
          '在「自媒体与联系方式」模块中，分别填写微信、小红书、抖音的昵称与账号 ID，并可按需上传三张对应的个人二维码（微信个人码、小红书名片码、抖音码）。',
        tip: '配置一次后，后续导出主页、作品、店铺或报价单海报时会自动按所选平台联动匹配，不用每次手填。',
      },
    ],
    designPurpose: {
      painPoint:
        '独立美甲师的作品散落在小红书、抖音、微信朋友圈三个地方，新客想了解你得翻半天记录，还分不清你擅长什么风格、在哪个区。',
      whyDesignedThisWay:
        '主页采用杂志感大头图与低饱和留白排版，把「主理人形象 + 擅长风格 + 精选作品 + 接单方式 + 社媒身份」收拢到一页里，同时把社媒账号数据结构化，方便一键复用到所有导出海报。',
      certaintyValue:
        '客户在加你之前就能完整看懂你的审美水准和服务边界，筛选出真正认可你风格的同频客户。',
    },
    videoOutline: {
      hook: '为什么同样是个人美甲工作室，有的主页发出去客人直接问档期，有的发十条都没人理？',
      keyShots: [
        '录屏：打开高定版美甲师主页，上下滑动展示头图、主理人名、风格标签与作品瀑布流。',
        '录屏：进入「主页设置」演示三平台账号与名片码的一次性配置。',
        '实拍/录屏对比：杂乱聊天记录发图 vs 一页专属主页的观感差距。',
      ],
      closingAngle: '强调「主页不是炫技，而是帮客户降低决策成本」。',
      platformNote: '录屏时对个人真实手机号与门牌号做打码处理，保持高对比度字体。',
    },
    faqs: [
      {
        q: '三平台二维码必须全部上传吗？',
        a: '不必全部上传。你可以只填自己常用的平台；如果不上传二维码，导出小红书或抖音海报时也会自动以干净的文字署名展示你的平台昵称和账号。',
      },
      {
        q: '修改主页信息后，之前发给老客的链接会同步更新吗？',
        a: '会的。主页链接始终展示你的最新头图、简介、作品与可约状态，不需要重新发送新链接。',
      },
    ],
  },
  {
    slug: 'works-showcase',
    order: 3,
    category: 'branding',
    title: '作品集管理与分类：让客户按风格和参考价自己挑款',
    shortTitle: '作品集管理',
    summary:
      '把手机相册里乱成一团的实拍图变成带风格标签、参考价区间与工艺说明的结构化作品库，既方便客户自助选款，也方便你一键出图发笔记。',
    keywords: '美甲作品集管理,美甲选款小程序,美甲参考价展示,独立美甲师作品库',
    updatedAt: '2026-11-30',
    duration: '约 4 分钟',
    entryPath: '小程序底部「作品」或工作台 → 作品管理',
    steps: [
      {
        title: '批量上传实拍图并设定封面',
        detail:
          '点击新增作品，上传同一款美甲的多角度实拍（如整体手部、特写细节、自然光效果），第一张将自动作为瀑布流封面。',
      },
      {
        title: '标注风格标签与参考价格区间',
        detail:
          '为作品勾选风格标签（如极简纯色、猫眼、手绘、法式、穿戴甲等），并填入参考价或价格区间。客户逛你的作品库时可以按风格快速筛选。',
        tip: '如果款式存在延长或钻饰浮动，建议在工艺备注里写明「不含卸甲与延长」，提前对齐预期。',
      },
      {
        title: '一键生成单款作品分享海报',
        detail:
          '在作品详情页点击导出海报，系统会自动把作品大图、款式名、参考价和你的平台署名排版成高清卡片，适合直接发小红书、抖音或朋友圈。',
      },
    ],
    designPurpose: {
      painPoint:
        '客户每次来都问「你有哪些猫眼款发我看看」，美甲师只能在几千张手机相册里翻来翻去，发完还要一张张解释价格。',
      whyDesignedThisWay:
        '把作品从「静态相册」升级成「可筛选、带参考价和工艺说明的在线选款册」，让客户在预约前就自己逛完、选好心仪款式。',
      certaintyValue:
        '客户看到的是你本人真实出品和透明参考价，到店后不会因为「图价不符」产生尴尬和扯皮。',
    },
    videoOutline: {
      hook: '还在手机相册里翻 20 分钟给客人找图吗？看看怎么把作品变成自助选款册。',
      keyShots: [
        '录屏：客户视角按「猫眼 / 法式 / 极简」标签筛选作品。',
        '录屏：点开单款作品查看多角度细节与参考价说明。',
        '录屏：美甲师一键把作品导出为小红书 3:4 海报。',
      ],
      closingAngle: '省下来的找图和反复报价时间，正好用来多接一位高质量老客。',
      platformNote: '展示真实作品图，避免使用 AI 假手图，增强美甲师群体信任感。',
    },
    faqs: [
      {
        q: '作品一定要标固定价格吗？',
        a: '不需要。支持填写固定价、起价或价格区间，也可以在说明中注明饰品、延长、卸甲按实际核算。',
      },
    ],
  },
  {
    slug: 'quick-quote',
    order: 4,
    category: 'operations',
    title: '极速报价单：告别反复打字算加项，发给客户一份明明白白的账单',
    shortTitle: '极速报价单',
    summary:
      '客户发来一张网红网图问多少钱？用报价单勾选基础款、卸甲、延长、建构和饰品加项，30 秒生成带明细的专属报价页与报价海报。',
    keywords: '美甲报价工具,美甲报价单模板,美甲加项计算器,透明报价小程序',
    updatedAt: '2026-11-30',
    duration: '约 3 分钟',
    entryPath: '工作台「极速报价」或官网 /quote 体验版',
    steps: [
      {
        title: '预设你的常用价目项',
        detail:
          '先把本甲单色、卸甲、建构、延长、手绘、饰品等常用收费项录入模板，后续接单时直接点选，不用每次重算。',
      },
      {
        title: '针对客户带图勾选明细并可附加参考图',
        detail:
          '收到客户发来的参考图后，在报价器里勾选对应基础项与加项，输入预计耗时与备注（例如「如需换色或增减钻饰到店可微调」）。',
      },
      {
        title: '分享在线报价链接或导出报价单海报',
        detail:
          '点击生成报价单：在微信里可直接发专属报价卡，客户点开即可看清每一笔费用；若要发自媒体展示透明价目，可切换小红书或抖音版导出海报。',
      },
    ],
    designPurpose: {
      painPoint:
        '美甲行业最容易引起不愉快的就是「口头报 198，结账变 380」。很多美甲师不是想乱收费，而是聊天里一条条打字算加项太容易漏说或说不清。',
      whyDesignedThisWay:
        '把报价拆成清晰可读的结构化账单（基础项 + 加项明细 + 总计 + 备注），双方在动工前就对价格和耗时完全对齐。',
      certaintyValue:
        '透明报价是建立信任最快的方式——客户不怕贵，怕的是「坐下来之后不知道会被加多少钱」。',
    },
    videoOutline: {
      hook: '客人发来一张复杂网图问多少钱，怎么 30 秒报出既专业又不显贵的透明账单？',
      keyShots: [
        '录屏：勾选基础款 + 本甲建构 + 单指手绘 + 钻饰，自动汇总总价。',
        '录屏：生成精致报价单预览页与导出海报成图。',
        '对比口播：聊天打一长串数字 vs 发一张清清楚楚的报价单。',
      ],
      closingAngle: '明码标价不是压低身价，而是让好客户放心坐下来。',
      platformNote: '示例价格标注「仅为功能演示参考」，避免引发同行无意义的地域价格争论。',
    },
    faqs: [
      {
        q: '客户不用下载 App 能看到报价单吗？',
        a: '可以。客户在微信里点开小程序卡片或官网报价链接即可直接查看，也可以直接保存你发过去的报价海报图片。',
      },
    ],
  },
  {
    slug: 'smart-schedule',
    order: 5,
    category: 'operations',
    title: '智能排班与预约日历：拒绝撞单、临时放鸽子与凌晨回消息',
    shortTitle: '智能排班与预约',
    summary:
      '把每周可约时段、休息日和已约订单统一收进排班日历，客户自己选空档提交预约，系统帮你避开时间冲突。',
    keywords: '美甲预约管理,美甲师排班日历,个人美甲工作室预约系统,防撞单工具',
    updatedAt: '2026-11-30',
    duration: '约 4 分钟',
    entryPath: '小程序底部「排班 / 订单」或工作台 → 排班设置',
    steps: [
      {
        title: '设置每周固定接单时段与单日上限',
        detail:
          '在排班设置中勾选每周接单日（如周二至周日）及每天的固定档期（如 10:30、13:30、16:30、19:30），也可随时单日加开或临时请假锁档。',
      },
      {
        title: '把可约档期同步展示在个人主页',
        detail:
          '开启接单后，你的美甲师主页会自动展示近期可约时间。老客想约周末时，不用反复问「周六下午几点有空」，自己挑空档提交即可。',
      },
      {
        title: '在日历视图统一管理待确认与已确认订单',
        detail:
          '收到新预约后一键确认或协商改期；手工在微信里约好的老客也可以 10 秒补录进日历，避免两头记账导致撞单。',
        tip: '如果做的是复杂延长或全手绘款，建议在订单里多预留 1 个时段，防止后一位客人干等。',
      },
    ],
    designPurpose: {
      painPoint:
        '正在给客人画精致线条，微信一直在弹「明天下午两点有空吗」「那后天呢」，不回怕丢单，回了又打断手头活；记在纸本或微信收藏里还经常记重。',
      whyDesignedThisWay:
        '把档期公开成「实时可约日历」，把来回 10 句的查档沟通压缩成 1 次自主选时段，同时兼容微信老客手动补录。',
      certaintyValue:
        '客户能立刻确定自己能不能约上，美甲师也能专心做好手上这一双甲。',
    },
    videoOutline: {
      hook: '画手绘到一半客人问周末档期，不回怕跑单、回了手会抖，独立美甲师怎么解决？',
      keyShots: [
        '录屏：后台设置固定接单档期与临时休假锁档。',
        '录屏：客户在主页直接看近期可约时间并提交预约。',
        '录屏：美甲师日历视图一眼看清全周订单排布。',
      ],
      closingAngle: '工具的意义不是代替你和客人聊天，而是把重复查档期的时间还给你。',
      platformNote: '画面使用高对比度浅色日历界面，确保手机小屏观看文字清晰。',
    },
    faqs: [
      {
        q: '老客习惯直接在微信里口头约时间，怎么避免和小程序档期冲突？',
        a: '你在日历里点击对应时段，10 秒补录一条内部预约或一键锁档即可，主页的可约状态会立刻同步扣除该时段。',
      },
    ],
  },
  {
    slug: 'shop-and-home-service',
    order: 6,
    category: 'operations',
    title: '店铺主页与上门服务配置：工作室、自宅与上门美甲怎么分别展示',
    shortTitle: '店铺与上门服务',
    summary:
      '不管你是独立租工作室、居家自宅接单，还是主打同城上门美甲，都可以按实际经营形态配置服务范围、到店指引与店铺海报。',
    keywords: '居家美甲工作室隐私保护,上门美甲预约配置,美甲店铺主页,美甲师接单方式',
    updatedAt: '2026-11-30',
    duration: '约 3 分钟',
    entryPath: '工作台「店铺主页 / 接单设置」',
    steps: [
      {
        title: '选择你的接单模式',
        detail:
          '在接单设置中勾选「到店服务」「上门服务」或「到店与上门皆可」。上门模式可补充服务覆盖区域、上门车费说明与提前预约要求。',
      },
      {
        title: '配置工作室环境照与到店指引',
        detail:
          '到店模式可上传工作室实景、停车或地铁指引；居家自宅工作室可在公开主页只展示所在商圈，待预约确认后再通过私信发送具体楼栋门牌。',
      },
      {
        title: '导出店铺主页海报用于本地宣传',
        detail:
          '在店铺主页点击分享导出，支持微信私域完整地址版，以及小红书 / 抖音自动脱敏商圈版，兼顾转化与个人安全。',
      },
    ],
    designPurpose: {
      painPoint:
        '很多独立美甲师是居家工作室或预约制上门服务，既想让同城客户知道自己在哪个商圈，又绝对不敢把具体门牌号印在公域海报上。',
      whyDesignedThisWay:
        '系统把「私域精确指引」和「公域商圈展示」做了自动分层，一份地址数据在不同渠道按需展示，既安全又省心。',
      certaintyValue:
        '同城客户一眼确认距离和上门范围是否合适，已约客户也能拿到清晰的到店路线，不迷路不白跑。',
    },
    videoOutline: {
      hook: '居家美甲工作室发笔记最怕泄露住址，但只写城市又没人问，怎么平衡？',
      keyShots: [
        '录屏：设置到店/上门模式与详细地址。',
        '录屏：对比微信私域版（显示完整指引）与小红书安全版（自动缩略为城市·商圈）。',
      ],
      closingAngle: '保护独立女性创业者的个人隐私，是工具设计最基本的一条底线。',
      platformNote: '录屏中不要露出真实住宅小区名称，使用示例商圈名演示。',
    },
    faqs: [
      {
        q: '只做上门美甲、没有固定门店可以用吗？',
        a: '完全可以。关闭到店选项、仅开启上门服务，并填好覆盖城市与商圈范围即可。',
      },
    ],
  },
  {
    slug: 'customer-archive',
    order: 7,
    category: 'operations',
    title: '客户档案与偏好记录：记住每位老客的甲型、过敏史与复购周期',
    shortTitle: '客户档案管理',
    summary:
      '告别「这位姐妹上次做的什么颜色来着」的尴尬。每次服务完花 20 秒记下甲型、底胶适配度、风格偏好与实拍图，老客复购体验直接拉满。',
    keywords: '美甲客户档案,美甲老客维护,客户甲型记录,美甲复购管理',
    updatedAt: '2026-11-30',
    duration: '约 3 分钟',
    entryPath: '小程序底部「客户」→ 客户档案',
    steps: [
      {
        title: '自动沉淀预约客户或手动建档',
        detail:
          '通过小程序预约的客户会自动生成客户档案；微信里的老客也可以手动新建档案，录入昵称、联系方式备注和来源渠道。',
      },
      {
        title: '记录核心手部特征与避雷项',
        detail:
          '在档案标签中勾选甲床特点（如偏薄、易起翘、宽甲床、甲缘偏干）、是否对特定胶或灯照敏感，以及偏好的甲型（方圆、杏仁、芭蕾等）。',
        tip: '记下「哪款底胶在她手上持久度最好」，下次她来直接上手，专业感瞬间拉满。',
      },
      {
        title: '按时间线归档历次款式与消费记录',
        detail:
          '每次做完上传本次成品图和实际收费，下次她再来复购前扫一眼档案，就能准确接住「上次你做的猫眼挺显白，这次要不要试试同色系法式」。',
      },
    ],
    designPurpose: {
      painPoint:
        '独立美甲师靠的是老客回头率，但接单超过 30 位客人后，单靠脑子根本记不住谁容易起翘、谁不喜欢太长、谁上次做过什么款。',
      whyDesignedThisWay:
        '把原本散在聊天记录和相册里的零碎记忆，整理成按人归档的「手部病历本」，让每位老客都感受到被用心记住。',
      certaintyValue:
        '每次服务都建立在历史实测经验之上，持久度更稳、选款更准，老客自然更愿意长期找你。',
    },
    videoOutline: {
      hook: '为什么有的独立美甲师不投流也能排满档期？秘诀在于她记住客人的每一个小细节。',
      keyShots: [
        '录屏：打开示例客户档案，展示甲型、易起翘备注与底胶偏好标签。',
        '录屏：翻看该客户过去 3 次做的美甲实拍时间线。',
      ],
      closingAngle: '独立美甲师最核心的护城河不是低价，而是比客人自己还懂她的手。',
      platformNote: '录屏请务必使用脱敏测试客户数据，绝不展示真实客户手机号或微信头像。',
    },
    faqs: [
      {
        q: '客户档案数据会公开吗？',
        a: '不会。客户档案和消费备注仅你本人登录后可见，不会对其他美甲师或客户展示。',
      },
    ],
  },
  {
    slug: 'social-export',
    order: 8,
    category: 'branding',
    title: '微信 / 小红书 / 抖音三平台海报导出与防限流风控指南',
    shortTitle: '三平台风控导出',
    summary:
      '美甲师主页、作品页、店铺主页、报价单四大页面均已内置三平台分渠道导出引擎：自动匹配对应平台的尺寸、安全区、自媒体账号署名与风控规则。',
    keywords: '小红书美甲防限流,抖音美甲海报尺寸,美甲师推广海报,OnlyNail导出功能',
    updatedAt: '2026-11-30',
    duration: '约 4 分钟',
    entryPath: '主页 / 作品详情 / 店铺主页 / 报价单 → 分享导出海报',
    steps: [
      {
        title: '在四大核心页面打开导出工作室',
        detail:
          '在美甲师主页、单款作品页、店铺主页或报价单页面点击「分享/导出海报」，顶部即可在「微信私域版」「小红书安全版」「抖音竖屏版」之间一键切换。',
      },
      {
        title: '按目标平台自动匹配尺寸与风控策略',
        detail:
          '微信私域版（3:4）默认带小程序码与完整地址，支持切换微信个人码或无码纯净图；小红书安全版（3:4）默认关闭二维码防 OCR 限流，只展示你的小红书昵称与小红书号并脱敏门牌号；抖音竖屏版（9:16）自动预留右侧互动栏与底部文案安全区，并联动展示抖音昵称、抖音号与可选抖音码。',
        tip: '如果你在小红书或抖音明确需要附带本平台名片码，也可以在导出弹窗里手动开启二维码开关。',
      },
      {
        title: '未配置对应平台账号时一键直达补填',
        detail:
          '若当前选了小红书版或抖音版但还没填对应账号，弹窗底部会直接提示并给出「去配置」快捷入口，填完返回即可立刻刷新成图。',
      },
    ],
    designPurpose: {
      painPoint:
        '很多美甲师把带微信二维码或小程序码的海报直接发小红书和抖音，结果刚发出去就被系统判定站外引流直接限流甚至违规警告；而自己去修图软件改尺寸、遮挡码又太耗时。',
      whyDesignedThisWay:
        '直接把平台风控规则写进导出引擎：发哪儿就用哪儿的尺寸和平台身份，自动过滤违禁导流词和门牌号，让每张图既高级、又归属于你的本平台账号，还能安心发布。',
      certaintyValue:
        '不用自己背各平台最新限流规则，一键出图就能发，把精力留给作品本身。',
    },
    videoOutline: {
      hook: '美甲师发小红书、抖音总被限流？可能不是作品不好，是你海报角落里那张码出卖了你。',
      keyShots: [
        '录屏：在作品页打开导出弹窗，依次点击「微信私域版 → 小红书安全版 → 抖音 9:16 竖屏版」。',
        '特写讲解：展示小红书版默认关闭二维码、仅留小红书账号与商圈名的细节。',
        '特写讲解：展示抖音 9:16 版如何避开右侧点赞评论区和底部字幕遮挡。',
      ],
      closingAngle: '一个真正懂独立美甲师的软件，应该帮你把平台避坑规则做成默认选项。',
      platformNote: '这是最容易引起美甲师共鸣的系列核心视频，建议用实拍/录屏直接展示三版成图对比。',
    },
    faqs: [
      {
        q: '为什么小红书安全版默认不显示小红书名片码？',
        a: '因为小红书图片 OCR 对画面中出现二维码较为敏感，即便站内码也可能触发人工复审或降权。默认用「小红书昵称 + 小红书号」文字署名最稳妥；如你需要附带小红书名片码，可手动打开弹窗里的二维码开关。',
      },
      {
        q: '微信私域版可以只放个人微信二维码、不放小程序码吗？',
        a: '可以。在「主页设置」上传微信个人码后，微信私域版支持在「小程序码 / 微信个人码 / 无码纯净版」之间自由切换。',
      },
    ],
  },
]

export const MANUAL_GLOBAL_FAQS: ManualFaq[] = [
  {
    q: 'OnlyNail 适合什么类型的美甲师？',
    a: '主要面向独立美甲师、自由美甲师、个人工作室及预约制上门美甲师。不要求门店营业执照，也不绑架复杂收银硬件，一个人一台手机就能完整跑通作品展示、报价、预约和客户管理。',
  },
  {
    q: '现在注册使用收费吗？后面会不会突然把我的数据锁住？',
    a: '基础版永久免费，覆盖主页、作品库、报价单、排班与客户档案等核心日常功能。你的作品图与客户记录归你本人所有，不会以锁数据的方式强迫升级。',
  },
  {
    q: '客户预约或看报价单时，需要下载 App 吗？',
    a: '不需要。你在微信里发小程序卡片或海报，客户在微信内点开即看、点开即约；报价单也支持网页链接直接浏览。',
  },
  {
    q: '遇到功能 Bug 或想要新功能，怎么反馈最快被处理？',
    a: '你可以直接在本页下方的「问题反馈与迭代清单」提交建议，或通过联系我们添加独立开发者微信。所有高频痛点都会公开列入迭代清单并标注当前进度。',
  },
]

export const MANUAL_FEEDBACK_ITEMS: ManualFeedbackItem[] = [
  {
    id: 'fb-01',
    type: '功能需求',
    status: '已上线',
    title: '支持小红书 3:4 与抖音 9:16 分平台防限流导出，并自动联动对应账号与名片码',
    description:
      '以前发小红书和抖音都要自己手动截掉微信码和门牌号，希望能一键切不同平台版本，且自动显示对应平台的账号信息。',
    officialReply:
      '已全量上线。主页、作品页、店铺主页和报价单均已支持微信私域 / 小红书安全版 / 抖音竖屏版切换，并在主页设置中支持三平台名片码对称配置。',
    updatedAt: '2026-11-30',
    relatedSlug: 'social-export',
  },
  {
    id: 'fb-02',
    type: '体验优化',
    status: '已上线',
    title: '新用户打开小程序先免费逛工作台，不要一进来就弹窗要求绑定手机号',
    description:
      '刚点进小程序还没看明白有哪些功能就被要求授权手机号，心理上会比较防备。',
    officialReply:
      '已优化上线。现在首页工作台与主要演示页面均支持免登录浏览，确认适合自己后再一键注册。',
    updatedAt: '2026-11-29',
    relatedSlug: 'getting-started',
  },
  {
    id: 'fb-03',
    type: '功能需求',
    status: '已上线',
    title: '美甲师主页提升高定杂志感，主理人名不要强行拼接工作室名称',
    description:
      '个人独立美甲师更看重个人 IP 质感，希望主页头图更有氛围感，名字保持干净简洁。',
    officialReply:
      '已升级上线。主页头图已调整为杂志感大画幅配柔和暗角，主理人名采用衬线体展示，全链路严格保持纯净个人称呼。',
    updatedAt: '2026-11-30',
    relatedSlug: 'artist-homepage',
  },
  {
    id: 'fb-04',
    type: '体验优化',
    status: '优化中',
    title: '报价单支持保存多套「穿戴甲 / 本甲 / 延长甲」快捷套餐模板',
    description:
      '平时既有本甲客户也有定制穿戴甲客户，希望报价器里能一键切换预设套餐，少点几次加项。',
    officialReply:
      '正在开发中，预计下一迭代支持自定义多套报价快捷套餐与穿戴甲尺码备注。',
    updatedAt: '2026-11-30',
    relatedSlug: 'quick-quote',
  },
  {
    id: 'fb-05',
    type: '功能需求',
    status: '规划中',
    title: '客户档案增加复购周期提醒（例如满 25 天提醒可关怀卸甲换款）',
    description:
      '老客一般 3～4 周需要卸甲重做，希望能有个温和的内部提醒，方便美甲师自己掌握复购节奏。',
    officialReply:
      '已纳入规划。将做成仅美甲师本人可见的轻提醒清单，绝不向客户群发骚扰消息。',
    updatedAt: '2026-11-28',
    relatedSlug: 'customer-archive',
  },
]

export function getManualBySlug(slug: string): ManualArticle | undefined {
  return MANUAL_ARTICLES.find((a) => a.slug === slug)
}

export function getManualCategory(key: ManualCategoryKey): ManualCategory {
  return MANUAL_CATEGORIES.find((c) => c.key === key) || MANUAL_CATEGORIES[0]
}

const SITE_ORIGIN = ['https:', '', 'lunails.cn'].join('/')
const SCHEMA_CONTEXT = ['https:', '', 'schema.org'].join('/')

export function buildManualHubSchemas(): Array<Record<string, unknown>> {
  return [
    {
      '@context': SCHEMA_CONTEXT,
      '@type': 'SoftwareApplication',
      name: 'OnlyNail 独立美甲师工作台',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'WeChat Mini Program, Web, iOS',
      url: `${SITE_ORIGIN}/manual`,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'CNY',
      },
      description:
        '面向独立美甲师、自由美甲师与个人美甲工作室的专属经营工具，提供高定个人主页、作品库、极速报价单、智能排班、客户档案与微信/小红书/抖音三平台防限流海报导出。',
    },
    {
      '@context': SCHEMA_CONTEXT,
      '@type': 'FAQPage',
      mainEntity: MANUAL_GLOBAL_FAQS.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    },
    {
      '@context': SCHEMA_CONTEXT,
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: `${SITE_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: '用户手册与问题反馈', item: `${SITE_ORIGIN}/manual` },
      ],
    },
  ]
}

export function buildManualDetailSchemas(article: ManualArticle): Array<Record<string, unknown>> {
  const schemas: Array<Record<string, unknown>> = [
    {
      '@context': SCHEMA_CONTEXT,
      '@type': 'HowTo',
      name: article.title,
      description: article.summary,
      dateModified: article.updatedAt,
      step: article.steps.map((step, idx) => ({
        '@type': 'HowToStep',
        position: idx + 1,
        name: step.title,
        text: step.tip ? `${step.detail} 提示：${step.tip}` : step.detail,
      })),
    },
    {
      '@context': SCHEMA_CONTEXT,
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: `${SITE_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: '用户手册', item: `${SITE_ORIGIN}/manual` },
        {
          '@type': 'ListItem',
          position: 3,
          name: article.shortTitle,
          item: `${SITE_ORIGIN}/manual/${article.slug}`,
        },
      ],
    },
  ]

  if (article.faqs.length > 0) {
    schemas.push({
      '@context': SCHEMA_CONTEXT,
      '@type': 'FAQPage',
      mainEntity: article.faqs.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    })
  }

  return schemas
}
