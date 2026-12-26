import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  CalendarDays,
  Check,
  Flower2,
  FolderOpen,
  NotebookPen,
  QrCode,
  ReceiptText,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import AppPreview from '../components/AppPreview'
import ScanQrModal from '../components/ScanQrModal'
import FlagshipShowcaseSection from '../components/FlagshipShowcaseSection'
import { Meta } from '../components/Meta'
import { recruitment } from '../content/recruitment'
import { trackFunnelEvent } from '../utils/funnel'

const CREATOR_CONSOLE_URL = import.meta.env.VITE_CREATOR_URL || 'https://tech.lunails.cn'

const PERSONA_STAGES = [
  {
    badge: '阶段 1 · 观望起步型',
    title: '想学 / 想入行 / 想开店，不知道怎么开始',
    pain: '怕被几千块培训套盒割韭菜，不知道准备什么工具、花多少钱才不打水漂。',
    gains: [
      '摸清 2026 真实入行前景与 4 周起步清单',
      '80/20 首单不积灰配胶表 + 20 个培训避坑套路',
      '看房签约前 10 秒测出四线城市房租生死线',
    ],
  },
  {
    badge: '阶段 2 · 成长进阶型',
    title: '已经在学 / 在做，但不够快、找不到方向',
    pain: '练手找不到靠谱手模，作品发出去没咨询，报价怕报高跑客、报低倒贴工时。',
    gains: [
      '招手模文案、收费标准与防放鸽子押金规则',
      '9 图作品集拍法 + 高端美甲店试工谈薪核对表',
      '看图 1 轮拆清工时与真实时薪，攒够安全垫再单干',
    ],
  },
  {
    badge: '阶段 3 · 生意破局与标准化型',
    title: '已经接单 / 开店，但生意没起色、缺体系',
    pain: '客人靠微信乱聊容易爽约扯皮，团购核销越做越亏，想做小红书又不想露脸。',
    gains: [
      '小红书 / 抖音免露脸同城 12 篇获客排期 + 团购防亏审计',
      '防砍价话术、预约须知海报与 3/30/45 天老客唤醒',
      '把透明价目、排期与客户档案迁入 OnlyNail 小程序标准化',
    ],
  },
]

const ECOSYSTEM_PILLARS = [
  {
    index: '01',
    icon: Bot,
    tag: '经营大脑 · 1 次安装全打通',
    title: '豆包 AI 美甲全能管家（9 合 1）',
    desc: '不用学提示词，不用装 9 个包。点 1 下装进豆包，语音随便说或发客人参考图，1 轮输出透明分项报价、房租红线审计、起号排期与微信话术，亏本高危直接亮红牌。',
    highlights: [
      '覆盖入门、求职、报价、独立、开店、获客、沟通、老客、配胶 9 大场景',
      '纯小白 3 选 1 傻瓜引导，导入豆包后永久有效',
    ],
    ctaLabel: '看 9 大场景与 ¥49.9 全家桶',
    to: '/assistant',
    primary: true,
  },
  {
    index: '02',
    icon: FolderOpen,
    tag: '实战弹药 · 拿来就能抄',
    title: '36 份全周期资料库 & H5 伴侣',
    desc: '把美甲师日常真会用到、囤在手里就安心的干货全部做成现成工具，且每份资料底部自带豆包深度定制口令，与 AI 技能双向联动。',
    highlights: [
      '4 份避坑白皮书 + 7 套带公式自动算账 Excel + 5 套微信话术选题库',
      '15 张手机高清速查卡/店面告示海报 + 4 份协议参考 + H5 随身计算器',
    ],
    ctaLabel: '查看 36 份资料全景',
    to: '/assistant#personalization',
    primary: false,
  },
  {
    index: '03',
    icon: Smartphone,
    tag: '标准化底盘 · 核心永久免费',
    title: 'OnlyNail 微信小程序 SaaS',
    desc: '让个人工作室也能跑出高端店的标准化体验：把豆包算好的价目表、招手模作品集、预约排期与老客甲型档案全部沉淀进你的专属小程序。',
    highlights: [
      '10 秒微信报价单、到店/上门防撞单锁档、独立主页与老客复购档案',
      '核心功能不限客户与单量永久免费、0 抽成；买全家桶赠 1 年 Pro VIP',
    ],
    ctaLabel: '深入了解小程序 4 大功能',
    to: '/features',
    primary: false,
  },
]

const CORE_MODULE_CARDS = [
  {
    index: '01',
    icon: ReceiptText,
    title: '10 秒微信快捷报价单',
    desc: '客户发图问价时勾选基础款、卸甲与饰品，秒出明细报价卡直发微信，免扯皮。',
    tags: ['明细透明', '微信直发'],
    to: '/features/quote',
  },
  {
    index: '02',
    icon: CalendarDays,
    title: '自动锁档，到店上门不撞单',
    desc: '自定义每日接待上限、缓冲间隔与上门计费，客户预约自动锁位并双向提醒。',
    tags: ['防撞单', '到店 / 上门'],
    to: '/features/schedule',
  },
  {
    index: '03',
    icon: Flower2,
    title: '专属独立主页与作品橱窗',
    desc: '把精选作品、价目与预约入口收进一个精致门面，扫码就能看款约时间。',
    tags: ['独立门面', '扫码直约'],
    to: '/features/portfolio',
  },
  {
    index: '04',
    icon: NotebookPen,
    title: '老客甲型档案与复购提醒',
    desc: '记录熟客甲床偏好、避坑禁忌与历史实拍，21–28 天换甲周期自动提醒跟进。',
    tags: ['避坑穿透', '换甲复购'],
    to: '/features/crm',
  },
]

export default function HomePage() {
  const c = recruitment.zh
  const [scan, setScan] = useState<'try' | 'follow' | 'artist' | null>(null)
  const [scanMeta, setScanMeta] = useState<{ workTitle?: string } | null>(null)
  const [showMobileApply, setShowMobileApply] = useState(false)
  const hero = useRef<HTMLElement>(null)

  useEffect(() => {
    trackFunnelEvent('home_view', '/');
    ['/miniprogram-code.jpg', '/wechat-mp-qrcode.jpg'].forEach((src) => {
      const img = new Image()
      img.src = src
    })
  }, [])

  useEffect(() => {
    const target = hero.current
    if (!target) return

    if (!('IntersectionObserver' in window)) {
      setShowMobileApply(true)
      return
    }

    const observer = new IntersectionObserver(([entry]) => {
      setShowMobileApply(!entry.isIntersecting)
    })
    observer.observe(target)
    return () => observer.disconnect()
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
        '面向独立美甲师、新手美甲师及小型美甲工作室的全周期数字化赋能平台：融合豆包 9 合 1 AI 技能助手、36 份美甲经营资料库与 OnlyNail 微信小程序 SaaS 工作台。',
      knowsAbout: [
        '独立美甲师数字化赋能',
        '豆包美甲AI技能助手',
        '美甲开店选址与定价报价',
        '美甲预约排班防撞单',
        '美甲老客甲型档案',
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${siteOrigin}/#website`,
      name: 'OnlyNail — 独立美甲师全周期数字化赋能平台',
      url: `${siteOrigin}/`,
      inLanguage: 'zh-CN',
      publisher: { '@id': `${siteOrigin}/#organization` },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      '@id': `${siteOrigin}/#software`,
      name: 'OnlyNail 独立美甲师数字化平台（AI 技能 + 资料库 + 接单工作台）',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web, WeChat Mini Program, Doubao',
      url: `${siteOrigin}/`,
      provider: { '@id': `${siteOrigin}/#organization` },
      audience: {
        '@type': 'Audience',
        audienceType: '想入行的美甲新手、成长进阶美甲师、独立预约制美甲工作室',
      },
      featureList: [
        '豆包 9 合 1 美甲全能管家 AI 技能',
        '36 份全周期美甲经营资料库与 H5 算账伴侣',
        '10 秒微信快捷报价单与防撞单排班小程序',
        '专属独立预约主页与老客甲型复购档案',
      ],
      description:
        '从入行避坑、算账报价、自媒体获客到标准化接单，一套融合豆包 AI 技能、36 份经营资料库与免费小程序 SaaS 的全周期美甲数字化平台。',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'CNY',
      },
    },
  ]

  return (
    <div className="min-h-screen bg-brand-bg text-ink pb-20 lg:pb-0">
      <Meta
        title="OnlyNail — 独立美甲师全周期数字化赋能平台（AI 技能 × 36 份资料库 × 小程序工作台）"
        description="从入行避坑、算账报价、自媒体获客到标准化接单：融合豆包 9 合 1 AI 技能助手、36 份全周期经营资料库与核心永久免费的 OnlyNail 微信小程序 SaaS 工作台。"
        canonicalPath="/"
        jsonLd={homeJsonLd}
      />
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <NavBar />

      <main id="main">
        {/* 第 1 屏：融合总平台 Hero（全周期数字化赋能定位 + 双主入口 + 实机界面预览） */}
        <section
          ref={hero}
          className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-16 sm:pb-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink shadow-xs">
                <Sparkles size={13} className="shrink-0" />
                <span>OnlyNail · 独立美甲师全周期数字化赋能平台</span>
              </div>

              <h1 className="mt-5 text-[34px] sm:text-[44px] lg:text-[50px] font-extrabold tracking-tight leading-[1.14] text-ink">
                从入行避坑到标准化开店，
                <br />
                一套数字化工具全搞定。
              </h1>

              <p className="mt-5 text-[15px] sm:text-base leading-relaxed text-ink-muted max-w-xl">
                把<strong className="font-semibold text-ink">豆包 9 合 1 AI 技能</strong>、
                <strong className="font-semibold text-ink">36 份全周期经营资料库</strong>与
                <strong className="font-semibold text-ink">OnlyNail 微信小程序工作台</strong>
                打通成一套闭环：帮你算清每一单时薪、避开培训与房租坑、跑通同城获客，并把预约与老客沉淀成高端标准化体系。
              </p>

              <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <Link
                  to="/assistant"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-ink px-7 py-3 text-sm font-bold text-inverse shadow-sm transition hover:bg-action-pressed active:scale-[0.98]"
                >
                  <Sparkles size={16} />
                  <span>看 ¥49.9 九合一全家桶</span>
                  <ArrowRight size={15} />
                </Link>
                <button
                  type="button"
                  onClick={() => setScan('try')}
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full border border-line bg-surface px-6 py-3 text-sm font-semibold text-ink transition hover:bg-active-surface"
                >
                  <QrCode size={16} />
                  <span>微信扫码免费用小程序</span>
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted">
                <a href="#ecosystem" className="inline-flex items-center gap-1 hover:text-ink hover:underline">
                  <span>看三大子产品如何配合</span>
                  <ArrowRight size={12} />
                </a>
                <span aria-hidden="true">·</span>
                <Link to="/quote" className="inline-flex items-center gap-1 hover:text-ink hover:underline">
                  <span>10 秒免费报价试算</span>
                  <ArrowRight size={12} />
                </Link>
                <span aria-hidden="true">·</span>
                <Link to="/demo" className="inline-flex items-center gap-1 hover:text-ink hover:underline">
                  <span>在线看完整演示</span>
                  <ArrowUpRight size={12} />
                </Link>
              </div>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-2.5 border-t border-line pt-6">
                <div className="flex items-center gap-2 text-xs font-medium text-ink">
                  <ShieldCheck size={15} className="shrink-0 text-ink" />
                  <span>AI × 资料 × 小程序三层联动</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-ink">
                  <ShieldCheck size={15} className="shrink-0 text-ink" />
                  <span>小程序核心永久免费 · 0 抽成</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-ink">
                  <ShieldCheck size={15} className="shrink-0 text-ink" />
                  <span>买全家桶赠 1 年 Pro VIP</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-line bg-surface/70 p-5 sm:p-7">
                <AppPreview />
              </div>
            </div>
          </div>
        </section>

        {/* 第 2 屏：三类美甲师对号入座（种草转化核心） */}
        <section id="stages" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">
                01 / 无论你在哪一步，都有现成解法
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
                对号入座：OnlyNail 能帮你少踩什么坑、怎么变厉害？
              </h2>
            </div>
            <Link
              to="/assistant"
              className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-ink hover:underline shrink-0"
            >
              <span>去交付页体验「纯小白 3 选 1」</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="mt-7 grid grid-cols-1 md:grid-cols-3 gap-5">
            {PERSONA_STAGES.map((stage) => (
              <article
                key={stage.badge}
                className="flex flex-col justify-between rounded-3xl border border-line bg-surface p-6 sm:p-7"
              >
                <div>
                  <span className="inline-flex items-center rounded-full border border-line bg-brand-bg px-3 py-1 text-xs font-semibold text-ink">
                    {stage.badge}
                  </span>
                  <h3 className="mt-4 text-lg font-bold tracking-tight text-ink leading-snug">
                    {stage.title}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm leading-relaxed text-ink-muted">
                    {stage.pain}
                  </p>
                  <ul className="mt-5 space-y-2.5 border-t border-line pt-4">
                    {stage.gains.map((gain) => (
                      <li key={gain} className="flex items-start gap-2 text-xs sm:text-sm text-ink">
                        <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-bg border border-line text-ink">
                          <Check size={10} />
                        </span>
                        <span className="leading-relaxed">{gain}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 第 3 屏：三大子产品全景拆解（AI 技能 × 36 份资料库 × OnlyNail 小程序） */}
        <section id="ecosystem" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">
              02 / 三大子产品协同发力
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
              AI 当经营大脑、资料做实战弹药、小程序立标准化底盘。
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-ink-muted">
              三块内容既可以按需单独了解，也可以用一套 ¥49.9 全家桶一次性全部打通：在豆包里算完价、调出资料里的告示图、直接同步进 OnlyNail 小程序接单沉淀。
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 lg:grid-cols-3 gap-5">
            {ECOSYSTEM_PILLARS.map((pillar) => {
              const Icon = pillar.icon
              return (
                <article
                  key={pillar.index}
                  className={`flex flex-col justify-between rounded-3xl border p-6 sm:p-7 ${
                    pillar.primary
                      ? 'border-2 border-ink bg-surface shadow-xs'
                      : 'border-line bg-surface transition hover:border-ink/40'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${
                          pillar.primary
                            ? 'bg-ink text-inverse'
                            : 'border border-line bg-brand-bg text-ink'
                        }`}
                      >
                        <Icon size={20} />
                      </span>
                      <span className="rounded-full bg-brand-bg border border-line px-3 py-1 text-[11px] font-semibold text-ink">
                        {pillar.tag}
                      </span>
                    </div>

                    <h3 className="mt-5 text-xl font-bold tracking-tight text-ink">
                      {pillar.title}
                    </h3>
                    <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-ink-muted">
                      {pillar.desc}
                    </p>

                    <ul className="mt-4 space-y-2 border-t border-line pt-4">
                      {pillar.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-xs text-ink">
                          <Check size={13} className="mt-0.5 shrink-0 text-ink-muted" />
                          <span className="leading-relaxed">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 pt-4 border-t border-line">
                    <Link
                      to={pillar.to}
                      className={`inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full px-5 text-xs font-bold transition ${
                        pillar.primary
                          ? 'bg-ink text-inverse hover:bg-action-pressed'
                          : 'border border-line bg-brand-bg text-ink hover:bg-active-surface'
                      }`}
                    >
                      <span>{pillar.ctaLabel}</span>
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        {/* 第 4 屏：AI 实测证明（眼见为实，拒绝空话） */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="rounded-[28px] border border-line bg-surface p-6 sm:p-8 lg:p-10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">
                  03 / 眼见为实 · 为什么不能裸问通用 AI
                </p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
                  同样发一张立体钻款图，一轮对话少亏 ¥60–¥100。
                </h2>
              </div>
              <Link
                to="/assistant"
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-ink px-5 text-xs font-bold text-inverse transition hover:bg-action-pressed"
              >
                <span>看 9 大场景详情</span>
                <ArrowRight size={14} />
              </Link>
            </div>

            <figure className="overflow-hidden rounded-2xl border border-line bg-brand-bg">
              <img
                src="/images/ab-compare-quote.png"
                alt="裸问豆包与 OnlyNail 定价与报价实测对比：OnlyNail 一轮拆清卸甲、建构、钻饰工时与净时薪，直接生成可复制发客话术"
                width={1280}
                height={1000}
                loading="lazy"
                className="block w-full h-auto"
              />
              <figcaption className="border-t border-line px-4 py-3 text-xs text-ink-muted">
                真实对比：普通提问只给模糊区间极易漏算卸甲与建构；OnlyNail 1 轮拆清工时、红牌预警净时薪，并直接给出 3 版微信发客话术与小程序报价明细。
              </figcaption>
            </figure>
          </div>
        </section>

        {/* 第 5 屏：OnlyNail 小程序 SaaS 4 大核心能力速览 */}
        <section id="features" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">
                04 / OnlyNail 小程序工作台
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
                把每天最繁琐的 4 件接单杂事，变成高端标准化体验。
              </h2>
            </div>
            <Link
              to="/features"
              className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-ink hover:underline shrink-0"
            >
              <span>看小程序效率对比与完整流程</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CORE_MODULE_CARDS.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="group flex flex-col justify-between rounded-3xl border border-line bg-surface p-5 sm:p-6 transition hover:border-ink/50"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-line bg-brand-bg text-ink">
                        <Icon size={18} strokeWidth={1.7} />
                      </div>
                      <span className="font-mono text-xs font-semibold text-ink-muted">
                        {item.index}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-bold tracking-tight text-ink group-hover:underline">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs sm:text-sm leading-relaxed text-ink-muted">
                      {item.desc}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-line pt-3.5">
                    <div className="flex flex-wrap gap-1.5">
                      {item.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full border border-line bg-brand-bg px-2 py-0.5 text-[11px] font-medium text-ink-muted"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <ArrowRight size={14} className="shrink-0 text-ink-muted transition group-hover:translate-x-0.5 group-hover:text-ink" />
                  </div>
                </Link>
              )
            })}
          </div>
        </section>

        {/* 第 6 屏：真实样板间主页效果 */}
        <FlagshipShowcaseSection
          onOpenScan={(type, meta) => {
            setScanMeta(meta || null)
            setScan(type)
          }}
        />

        {/* 核心事实速览 */}
        <section
          aria-label="OnlyNail 核心事实速览"
          className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6"
        >
          <div className="rounded-3xl border border-line bg-surface p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-line pb-4">
              <h2 className="text-base font-bold text-ink">OnlyNail 平台核心事实速览</h2>
              <span className="text-xs text-ink-muted">产品名 OnlyNail · 官方公众号 NailBook</span>
            </div>
            <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-xs">
              <div>
                <dt className="font-semibold text-ink-muted">平台架构</dt>
                <dd className="mt-1 text-sm font-semibold text-ink leading-snug">
                  豆包 9 合 1 AI 技能 × 36 份资料库 × OnlyNail 小程序
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-ink-muted">小程序政策</dt>
                <dd className="mt-1 text-sm font-semibold text-ink leading-snug">
                  核心接单功能永久免费，不限客户数与月预约单量
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-ink-muted">资金与抽成</dt>
                <dd className="mt-1 text-sm font-semibold text-ink leading-snug">
                  不做支付、不碰资金、0 抽成，客人直接微信转账给你
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-ink-muted">全家桶权益</dt>
                <dd className="mt-1 text-sm font-semibold text-ink leading-snug">
                  ¥49.9 一次装好 9 大场景 + 36 份资料 + 赠 1 年 Pro VIP
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-6 pb-14 sm:pb-16">
          <div className="rounded-3xl bg-ink p-7 sm:p-10 text-inverse">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="max-w-xl">
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                  {c.finalTitle}
                </h2>
                <p className="mt-2 text-sm leading-relaxed opacity-85">
                  不管是刚起步避坑、想算清报价招手模，还是准备把个人工作室升级成高端标准化预约体验，现在就可以开始。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  to="/assistant"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-inverse px-6 py-2.5 text-sm font-bold text-ink transition hover:opacity-90"
                >
                  <Sparkles size={15} />
                  <span>看 ¥49.9 九合一全家桶</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setScan('try')}
                  className="inline-flex min-h-[48px] items-center gap-1.5 rounded-full border border-inverse/30 px-5 py-2.5 text-sm font-semibold text-inverse transition hover:bg-inverse/10"
                >
                  <QrCode size={15} />
                  <span>微信扫码免费用小程序</span>
                </button>
                <a
                  href={CREATOR_CONSOLE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center gap-1 text-xs font-semibold text-inverse/85 hover:text-inverse underline-offset-4 hover:underline px-2"
                >
                  <span>美甲师网页后台</span>
                  <ArrowUpRight size={14} />
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />

      {showMobileApply && !scan && (
        <div className="fixed inset-x-0 bottom-0 z-30 lg:hidden border-t border-line bg-surface/95 backdrop-blur-md px-4 py-3">
          <div className="grid grid-cols-2 gap-2.5">
            <Link
              to="/assistant"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-ink px-3 text-xs font-bold text-inverse"
            >
              <Sparkles size={14} />
              <span>¥49.9 九合一全家桶</span>
            </Link>
            <button
              type="button"
              onClick={() => setScan('try')}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-semibold text-ink"
            >
              <QrCode size={14} />
              <span>扫码免费用小程序</span>
            </button>
          </div>
        </div>
      )}

      {scan && (
        <ScanQrModal
          type={scan}
          artistId={55}
          artistName="贝贝"
          shopName="听栖美甲工作室"
          workTitle={scanMeta?.workTitle}
          onClose={() => {
            setScan(null)
            setScanMeta(null)
          }}
        />
      )}
    </div>
  )
}
