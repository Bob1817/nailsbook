import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Calculator,
  CalendarDays,
  Check,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Megaphone,
  QrCode,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import AppPreview from '../components/AppPreview'
import ScanQrModal from '../components/ScanQrModal'
import { Meta } from '../components/Meta'
import { ASSISTANT_CONFIG } from '../content/assistant'
import { trackFunnelEvent } from '../utils/funnel'

type StageKey = 'learn' | 'grow' | 'studio'

const STAGE_GUIDES: Record<
  StageKey,
  {
    tab: string
    reply: string
    actionLabel: string
    actionTo: string
    secondaryLabel: string
    secondaryTo: string
  }
> = {
  learn: {
    tab: '想学入门',
    reply: '先别急着交几千块买培训套盒。花 30 秒做个起步自测，按你的城市和预算拿到避坑红牌与 4 周练习路线。',
    actionLabel: '30 秒测测我的起步路线',
    actionTo: '/tools/self-check',
    secondaryLabel: '了解入门避坑助理',
    secondaryTo: '/assistant',
  },
  grow: {
    tab: '练手接单',
    reply: '客人发网图问价时，别凭感觉报低价。勾选款式 10 秒拆清工时和利润，顺手生成体面的微信报价单。',
    actionLabel: '免费做一张 10 秒报价单',
    actionTo: '/quote',
    secondaryLabel: '做店铺价目表',
    secondaryTo: '/tools/price-list',
  },
  studio: {
    tab: '独立开店',
    reply: '把月度空档和放假通知做成清晰公告发朋友圈，客人越来越多以后，用免费小程序自动锁档、记老客甲型。',
    actionLabel: '免费做排期与放假公告',
    actionTo: '/tools/schedule-poster',
    secondaryLabel: '看小程序工作台',
    secondaryTo: '/features',
  },
}

const ASSISTANT_PILLARS = [
  {
    title: '懂美甲行业门道，对每条输出严格把关',
    desc: '内置美甲真实工序耗时、耗材成本、城市房租 25% 红线与培训防套盒标准。不散漫发散、不给空泛鸡汤，时薪过低或房租超红线直接亮红牌，给出的微信话术拿来就能发客人。',
  },
  {
    title: '记住你的成长轨迹，24 小时越用越懂你',
    desc: '结合你的城市、当前阶段、做单速度、纯色基础价与个人偏好，记住你以前做过的决定和想法。不是每次打开都失忆的新机器人，从 0 基础第一笔预算陪你走到独立开店。',
  },
]

const FREE_TOOLS = [
  {
    to: '/tools/self-check',
    title: '30 秒起步阶段自测',
    desc: '点选当前阶段、城市与预算，免登录立刻生成专属避坑红牌与 4 周行动解读。',
    icon: ClipboardCheck,
  },
  {
    to: '/quote',
    title: '10 秒美甲报价单',
    desc: '勾选款式自动算工时和利润，一键生成微信报价凭单与发客话术。',
    icon: FileText,
  },
  {
    to: '/tools/schedule-poster',
    title: '排期日历与放假公告',
    desc: '点选每日可约、约满或店休状态，10 秒生成朋友圈预约与放假通知图。',
    icon: CalendarDays,
  },
  {
    to: '/tools/price-list',
    title: '店铺价目表设计器',
    desc: '套用干净模板改好项目和价格，一键导出手机发圈版与 A4/A5 打印版。',
    icon: ClipboardList,
  },
  {
    to: '/tools/promo-poster',
    title: '活动与招手模海报',
    desc: '练手招手模或节假日活动直接套模板出图，支持朋友圈与桌牌比例。',
    icon: Megaphone,
  },
  {
    to: '/tools/companion',
    title: '时薪与房租红线体检',
    desc: '算清每单真实净时薪与开店房租红线，顺手生成 4 行美甲师专属档案卡。',
    icon: Calculator,
  },
]

const WORKSPACE_CAPABILITIES = [
  {
    title: '10 秒微信快捷报价',
    desc: '客人发图问价时勾选基础款、卸甲与饰品，直接发出明细报价卡，减少现场拉扯。',
    to: '/features/quote',
  },
  {
    title: '自动锁档，到店上门不撞单',
    desc: '设好每日接待上限、缓冲时间与上门规则，客人预约后自动锁位并双向提醒。',
    to: '/features/schedule',
  },
  {
    title: '专属作品橱窗与预约主页',
    desc: '把原创作品、价目和预约入口收进独立主页，没有附近低价同行推荐，扫码直约。',
    to: '/features/portfolio',
  },
  {
    title: '老客甲型与避坑档案',
    desc: '记下熟客甲床特征、色彩喜好与敏感禁忌，下次预约自动提醒，把老客留在手里。',
    to: '/features/crm',
  },
]

const MEMBERSHIP_TIERS = [
  {
    key: 'free',
    name: '免费版',
    price: '¥0',
    originalPrice: '',
    billing: '免登录 · 永久免费',
    summary: '先零门槛体验，把 6 款手机工具和小程序核心预约先顺手用起来。',
    features: [
      '6 款手机美甲工具免登录免费用',
      'OnlyNail 小程序核心预约与作品主页',
      '0 抽成、不碰资金，客人照常微信转账',
    ],
    ctaLabel: '先做 30 秒起步自测',
    ctaTo: '/tools/self-check',
    featured: false,
  },
  {
    key: 'pro',
    name: '小程序进阶版',
    price: '¥19.9',
    originalPrice: '年付 ¥199（免 2 个月）',
    billing: '按月 / 按年灵活选',
    summary: '接单变多后按月升级，解锁高清作品云空间扩容、老客甲型档案与电子价目库。',
    features: [
      '月付 ¥19.9/月；年会员仅付 10 个月（¥199/年）',
      '高清作品云空间扩容 + 完整老客避坑与复购档案',
      '永久电子价目库，报价单直达客户在线锁档',
    ],
    ctaLabel: '查看月付 / 年付方案',
    ctaTo: '/pricing',
    featured: false,
  },
  {
    key: 'member',
    name: '技能 / 资料版（早鸟永久会员）',
    price: '¥49.9',
    originalPrice: '一次性买断',
    billing: '推荐 · 送首年小程序进阶版',
    summary: '一次买断 24 小时越用越懂你的专业美甲助理、全套资料与后续持续上新，直赠首年小程序进阶版免费。',
    features: [
      '全周期、有记忆的 24 小时美甲助理永久使用与升级',
      '全部 3 阶段实战资料库 + 官网后续持续上新模板免费同步',
      '直赠首年小程序进阶版免费（价值 ¥199）+ 纯小白 1 对 1 包教会',
    ],
    ctaLabel: '¥49.9 一次买断（送首年进阶版）',
    ctaTo: '/pricing',
    featured: true,
  },
]

const BEGINNER_FAQS = [
  {
    q: '我还是纯小白、还没开店，现在用得上吗？',
    a: '用得上。你不需要先开店，刚想学就能先做 30 秒起步自测、测入行成本，练手期就能用 10 秒报价单和招手模海报。',
  },
  {
    q: '为什么说美甲助理会越用越懂我？',
    a: '配合你的 4 行美甲师档案卡，它会记住你的城市、当前阶段、做单速度和个人偏好，每次对话都接着你的进度给出贴合你情况的建议。',
  },
  {
    q: '早鸟永久陪伴会员具体包含哪些后续更新？',
    a: '美甲超级助理的后续版本升级、官网持续上新的实战资料、话术库与工具高级模板全部免费同步；小程序云端 Pro 首年直赠，到期后核心预约仍永久免费，无自动续费。',
  },
  {
    q: '这些工具和小程序真的不抽成吗？',
    a: '不碰资金、0 抽成，客人照常微信转账给你本人。我们只做独立美甲师的工具与陪伴助理，不做抽成平台。',
  },
]

export default function HomePage() {
  const [stageKey, setStageKey] = useState<StageKey>('learn')
  const [proofKey, setProofKey] = useState<'start' | 'quote' | 'studio'>('quote')
  const [scanOpen, setScanOpen] = useState(false)

  const activeStage = STAGE_GUIDES[stageKey]
  const activeProof =
    ASSISTANT_CONFIG.heroDialogues.find((d) => d.key === proofKey) ||
    ASSISTANT_CONFIG.heroDialogues[0]

  useEffect(() => {
    trackFunnelEvent('home_view', '/');
    ['/miniprogram-code.jpg', '/wechat-mp-qrcode.jpg'].forEach((src) => {
      const img = new Image()
      img.src = src
    })
  }, [])

  const siteOrigin = ['https:', '', 'lunails.cn'].join('/')
  const homeJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': `${siteOrigin}/#organization`,
      name: 'OnlyNail',
      alternateName: 'NailBook',
      url: `${siteOrigin}/`,
      logo: `${siteOrigin}/onlynail-logo.jpg`,
      description:
        '面向纯小白与独立美甲师的全周期陪伴助理与个人工作台：6 款免登录免费手机工具、懂行且越用越懂你的 24 小时美甲助理，以及核心永久免费的微信预约小程序。',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${siteOrigin}/#website`,
      name: 'OnlyNail — 从零学美甲到独立开店的 24 小时陪伴助理',
      url: `${siteOrigin}/`,
      inLanguage: 'zh-CN',
      publisher: { '@id': `${siteOrigin}/#organization` },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      '@id': `${siteOrigin}/#software`,
      name: 'OnlyNail 美甲陪伴助理与独立工作台',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web, WeChat Mini Program',
      url: `${siteOrigin}/`,
      offers: {
        '@type': 'AggregateOffer',
        lowPrice: '0',
        highPrice: '199',
        priceCurrency: 'CNY',
        offerCount: 3,
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: BEGINNER_FAQS.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    },
  ]

  return (
    <div className="min-h-screen bg-brand-bg text-ink">
      <Meta
        title="OnlyNail — 从零学美甲到独立开店的 24 小时陪伴助理"
        description="OnlyNail 专为纯小白与独立美甲师打造：先免登录免费使用起步自测、10 秒报价单、价目表与排期等 6 款手机工具，配套懂行且越用越懂你的 24 小时美甲助理与免费预约小程序。"
        canonicalPath="/"
        jsonLd={homeJsonLd}
      />
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <NavBar />

      <main id="main">
        {/* 第 1 屏：5 秒答清“你是谁 / 干什么 / 对我有什么帮助”，零门槛引流免费体验 */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-10 pb-16 sm:pt-16 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <h1 className="font-display text-[32px] sm:text-[44px] lg:text-[48px] font-bold leading-[1.18] tracking-[-0.02em] text-ink text-balance">
                从零学美甲到独立开店，24 小时陪你成长的专业助理
              </h1>

              <p className="mt-5 text-[15px] sm:text-[17px] leading-[1.75] text-ink-muted max-w-lg">
                OnlyNail 专为纯小白与独立美甲师打造：先免登录用 6 款手机工具解决起步避坑、报价和排期，再让懂美甲门道、越用越懂你的私人助理和免费小程序一路陪你把美甲做成体面事业。
              </p>

              <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3">
                <Link
                  to="/tools/self-check"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-ink px-7 text-sm font-semibold text-inverse transition hover:bg-action-pressed active:scale-[0.99]"
                >
                  <span>先做 30 秒起步自测</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>

                <Link
                  to="/quote"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-ink/20 bg-surface px-6 text-sm font-semibold text-ink transition hover:bg-sand"
                >
                  免费做 10 秒报价单
                </Link>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-muted">
                <button
                  type="button"
                  onClick={() => setScanOpen(true)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 font-medium text-ink hover:underline underline-offset-4"
                >
                  <QrCode size={15} aria-hidden="true" />
                  <span>扫码免费用小程序</span>
                </button>
                <span className="text-line" aria-hidden="true">·</span>
                <Link
                  to="/pricing"
                  className="inline-flex min-h-[44px] items-center hover:text-ink hover:underline underline-offset-4"
                >
                  查看早鸟永久会员方案
                </Link>
              </div>
            </div>

            {/* 右侧：按所处阶段直接进入对应独立页面 */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl bg-sand p-6 sm:p-8">
                <div className="flex items-center gap-4">
                  <img
                    src="/images/persona-v4.1/mascot-avatar-transparent.png"
                    alt="OnlyNail 美甲陪伴助理"
                    width="64"
                    height="64"
                    className="h-16 w-16 shrink-0 rounded-2xl bg-brand-bg object-contain p-1"
                  />
                  <div>
                    <p className="text-base font-semibold text-ink">你现在在哪一步？</p>
                    <p className="mt-0.5 text-sm text-ink-muted">
                      选一下当前阶段，先挑最顺手的免费工具试起来。
                    </p>
                  </div>
                </div>

                <div
                  className="mt-5 grid grid-cols-3 gap-2"
                  role="tablist"
                  aria-label="选择美甲师当前阶段"
                >
                  {(Object.keys(STAGE_GUIDES) as StageKey[]).map((key) => {
                    const active = key === stageKey
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setStageKey(key)}
                        className={`min-h-[44px] rounded-xl px-3 text-sm font-medium transition ${
                          active
                            ? 'bg-ink text-inverse'
                            : 'bg-brand-bg text-ink-muted hover:text-ink'
                        }`}
                      >
                        {STAGE_GUIDES[key].tab}
                      </button>
                    )
                  })}
                </div>

                <div className="mt-5 border-t border-line pt-5">
                  <p className="text-[15px] leading-[1.75] text-ink">{activeStage.reply}</p>
                  <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
                    <Link
                      to={activeStage.actionTo}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface px-5 text-sm font-semibold text-ink transition hover:bg-brand-bg"
                    >
                      <span>{activeStage.actionLabel}</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                    <Link
                      to={activeStage.secondaryTo}
                      className="inline-flex min-h-[44px] items-center text-sm font-medium text-ink-muted hover:text-ink hover:underline underline-offset-4"
                    >
                      {activeStage.secondaryLabel}
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 第 2 屏：6 款免费手机工具 — 先用起来，感受省心 */}
        <section className="bg-sand py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
              <div className="max-w-xl">
                <h2 className="font-display text-[28px] sm:text-[36px] font-bold leading-[1.22] text-ink text-balance">
                  先从这 6 款免费工具开始，免登录打开就能用
                </h2>
                <p className="mt-3 text-[15px] leading-[1.75] text-ink-muted">
                  不用先交钱，也不用懂 PS，手机上点选几下就能解决眼下最头疼的小事。
                </p>
              </div>
              <Link
                to="/guides"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 text-sm font-medium text-ink hover:underline underline-offset-4"
              >
                <span>看 40 篇独立美甲师经营指南</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-x-12">
              {FREE_TOOLS.map((tool) => {
                const Icon = tool.icon
                return (
                  <Link
                    key={tool.to}
                    to={tool.to}
                    className="group flex items-start justify-between gap-4 border-t border-ink/15 py-6 transition hover:bg-brand-bg/50 -mx-3 px-3 rounded-xl"
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-bg text-ink">
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-ink group-hover:underline underline-offset-4">
                          {tool.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-[1.7] text-ink-muted">{tool.desc}</p>
                      </div>
                    </div>
                    <ArrowRight
                      size={16}
                      className="mt-1 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink"
                      aria-hidden="true"
                    />
                  </Link>
                )
              })}
            </div>
          </div>
        </section>

        {/* 第 3 屏：丰满美甲助理形象（专业严格把关 + 有记忆成长性 24h 陪伴）+ 真实问答样张 */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="font-display text-[28px] sm:text-[36px] font-bold leading-[1.22] text-ink text-balance">
                懂美甲门道、对结果把关，还会记住你成长的 24 小时助理
              </h2>
              <p className="mt-3 text-[15px] leading-[1.75] text-ink-muted">
                遇到选校、看图报价、防砍价或选址算账时，不用自己瞎搜，直接问身边这个越来越懂你的专业搭档。
              </p>
            </div>
            <Link
              to="/assistant"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 text-sm font-semibold text-ink hover:underline underline-offset-4"
            >
              <span>看美甲助理完整介绍</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
            {ASSISTANT_PILLARS.map((pillar) => (
              <div key={pillar.title} className="border-t border-ink/20 pt-6">
                <h3 className="text-lg font-bold text-ink">{pillar.title}</h3>
                <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.75] text-ink-muted">
                  {pillar.desc}
                </p>
              </div>
            ))}
          </div>

          {/* 真实对话样张 */}
          <div className="mt-12 rounded-2xl bg-sand p-6 sm:p-8 lg:p-10">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-ink">
                  看一眼真实问答：问它一句，怎么严格帮你把关
                </h3>
              </div>

              <div
                className="flex items-center gap-2 shrink-0"
                role="tablist"
                aria-label="查看不同阶段真实问答示例"
              >
                {ASSISTANT_CONFIG.heroDialogues.map((item) => {
                  const active = item.key === proofKey
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setProofKey(item.key)}
                      className={`min-h-[44px] rounded-full px-4 text-sm font-medium transition ${
                        active
                          ? 'bg-ink text-inverse'
                          : 'bg-brand-bg text-ink-muted hover:text-ink'
                      }`}
                    >
                      {item.tabLabel}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 rounded-2xl bg-brand-bg p-5">
                <div className="text-xs font-medium text-ink-muted">小白真实提问</div>
                <p className="mt-2 text-[15px] leading-[1.75] font-medium text-ink">
                  “{activeProof.userQuestion}”
                </p>
              </div>
              <div className="lg:col-span-7 rounded-2xl bg-surface p-5 sm:p-6">
                <div className="text-xs font-medium text-accent-warm">
                  OnlyNail 美甲助理 · 1 轮落地把关回复
                </div>
                <p className="mt-2 text-[15px] font-semibold leading-[1.65] text-ink">
                  {activeProof.assistantSummary}
                </p>
                <ul className="mt-3 space-y-2 text-sm leading-[1.7] text-ink-muted">
                  {activeProof.assistantBullets.map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <Check size={15} className="mt-1 shrink-0 text-ink" aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 border-t border-line pt-3 text-xs text-ink-muted">
                  {activeProof.footnote}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 第 4 屏：小程序工作台承接 */}
        <section className="bg-sand py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
              <div className="max-w-xl">
                <h2 className="font-display text-[28px] sm:text-[36px] font-bold leading-[1.22] text-ink text-balance">
                  接单稳下来后，日常经营交给小程序
                </h2>
                <p className="mt-3 text-[15px] leading-[1.75] text-ink-muted">
                  核心功能永久免费，0 抽成、不碰资金。客人照常微信转账给你，预约、作品和老客档案清清楚楚。
                </p>
              </div>
              <div className="flex items-center gap-5 shrink-0">
                <Link
                  to="/features"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-ink hover:underline underline-offset-4"
                >
                  <span>看工作台详情</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <Link
                  to="/demo"
                  className="inline-flex min-h-[44px] items-center text-sm font-medium text-ink-muted hover:text-ink hover:underline underline-offset-4"
                >
                  在线演示
                </Link>
              </div>
            </div>

            <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6">
                <div className="rounded-2xl bg-brand-bg px-5 py-7 sm:px-8 sm:py-10">
                  <AppPreview />
                </div>
              </div>

              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-8">
                {WORKSPACE_CAPABILITIES.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="group flex flex-col justify-between border-t border-ink/20 pt-5"
                  >
                    <div>
                      <h3 className="text-base font-bold text-ink group-hover:underline underline-offset-4">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-sm leading-[1.7] text-ink-muted">{item.desc}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 第 5 屏：先免费用顺手，升级早鸟永久陪伴会员（持续上新）+ FAQ */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div className="max-w-xl">
              <h2 className="font-display text-[28px] sm:text-[36px] font-bold leading-[1.22] text-ink text-balance">
                用顺手了再升级，早鸟会员享后续持续上新
              </h2>
              <p className="mt-3 text-[15px] leading-[1.75] text-ink-muted">
                免费工具和小程序核心预约一直免费。想一步到位带走 24 小时专业助理、全套资料与官网后续持续更新的工具模板，可以直接选择早鸟永久陪伴会员。
              </p>
            </div>
            <Link
              to="/pricing"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 text-sm font-semibold text-ink hover:underline underline-offset-4"
            >
              <span>查看完整会员权益对比</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-12 grid grid-cols-1 lg:grid-cols-3 gap-6">
            {MEMBERSHIP_TIERS.map((plan) => (
              <div
                key={plan.key}
                className={`rounded-2xl p-6 sm:p-8 flex flex-col justify-between ${
                  plan.featured
                    ? 'bg-ink text-inverse'
                    : 'border border-line bg-surface text-ink'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3
                      className={`text-lg font-bold ${
                        plan.featured ? 'text-inverse' : 'text-ink'
                      }`}
                    >
                      {plan.name}
                    </h3>
                    <span
                      className={`text-xs font-medium ${
                        plan.featured ? 'text-inverse/75' : 'text-ink-muted'
                      }`}
                    >
                      {plan.billing}
                    </span>
                  </div>

                  <div className="mt-4 flex items-baseline gap-2.5">
                    <span
                      className={`font-display text-4xl font-bold tabular-nums ${
                        plan.featured ? 'text-inverse' : 'text-ink'
                      }`}
                    >
                      {plan.price}
                    </span>
                    {plan.originalPrice ? (
                      <span
                        className={`text-xs tabular-nums ${
                          plan.featured ? 'text-inverse/70' : 'text-ink-muted'
                        }`}
                      >
                        {plan.originalPrice}
                      </span>
                    ) : null}
                  </div>

                  <p
                    className={`mt-3 text-sm leading-[1.7] ${
                      plan.featured ? 'text-inverse/80' : 'text-ink-muted'
                    }`}
                  >
                    {plan.summary}
                  </p>

                  <ul
                    className={`mt-6 space-y-3 border-t pt-6 text-sm ${
                      plan.featured ? 'border-inverse/15 text-inverse/90' : 'border-line text-ink'
                    }`}
                  >
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check
                          size={16}
                          className={`mt-0.5 shrink-0 ${
                            plan.featured ? 'text-inverse' : 'text-ink'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  <Link
                    to={plan.ctaTo}
                    className={`inline-flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-full px-5 text-sm font-semibold transition ${
                      plan.featured
                        ? 'bg-surface text-ink hover:opacity-90'
                        : plan.key === 'free'
                          ? 'border border-ink/20 bg-brand-bg text-ink hover:bg-sand'
                          : 'bg-ink text-inverse hover:bg-action-pressed'
                    }`}
                  >
                    <span>{plan.ctaLabel}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-2xl border border-line bg-surface px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-ink">
              <span className="inline-flex items-center gap-1.5">
                <Check size={14} aria-hidden="true" />
                付款后即刻自动发货
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check size={14} aria-hidden="true" />
                纯小白不会用客服 1 对 1 包教会
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check size={14} aria-hidden="true" />
                一次买断无自动续费
              </span>
            </div>
            <Link to="/pricing" className="shrink-0 font-medium text-ink hover:underline underline-offset-4">
              看全部方案与更新计划 →
            </Link>
          </div>

          {/* 4 条小白常见问题 */}
          <div className="mt-20">
            <h2 className="font-display text-[26px] sm:text-[32px] font-bold leading-[1.24] text-ink text-balance">
              纯小白最常问的 4 件事
            </h2>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
              {BEGINNER_FAQS.map((faq) => (
                <div key={faq.q} className="border-t border-line pt-5">
                  <h3 className="text-base font-semibold text-ink">{faq.q}</h3>
                  <p className="mt-2 text-sm leading-[1.75] text-ink-muted">{faq.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />

      {scanOpen && (
        <ScanQrModal
          type="try"
          artistId={55}
          artistName="贝贝"
          shopName="听栖美甲工作室"
          onClose={() => setScanOpen(false)}
        />
      )}
    </div>
  )
}
