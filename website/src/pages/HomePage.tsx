import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Calculator,
  CalendarDays,
  Flower2,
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
        '专为独立美甲师、自由美甲师及 1–3 人预约制个人美甲工作室打造的微信接单工作台与 AI 美甲师助手，核心工具永久免费、不做支付、0 抽成。',
      knowsAbout: [
        '独立美甲师接单管理',
        '美甲快捷报价',
        '美甲预约排班防撞单',
        '美甲老客甲型档案',
        '美甲师AI助手',
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${siteOrigin}/#website`,
      name: 'OnlyNail 独立美甲师工作台',
      url: `${siteOrigin}/`,
      inLanguage: 'zh-CN',
      publisher: { '@id': `${siteOrigin}/#organization` },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      '@id': `${siteOrigin}/#software`,
      name: 'OnlyNail 独立美甲师接单工作台',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web, WeChat Mini Program',
      url: `${siteOrigin}/`,
      provider: { '@id': `${siteOrigin}/#organization` },
      audience: {
        '@type': 'Audience',
        audienceType: '独立美甲师、自由上门美甲师、1–3 人个人美甲工作室',
      },
      featureList: [
        '10 秒微信快捷报价单',
        '到店与上门自动锁档防撞单排班',
        '专属独立预约主页与高清作品橱窗',
        '老客甲型偏好、避坑提醒与复购档案',
      ],
      description:
        '10 秒微信快捷报价单、自动锁档防撞单排班、专属预约主页与作品橱窗、老客甲型与复购档案，核心功能永久免费、0 抽成。',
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
        canonicalPath="/"
        jsonLd={homeJsonLd}
      />
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <NavBar />

      <main id="main">
        {/* 第 1 屏：Hero 首屏（品牌定位 + 双入口 + 实机界面预览） */}
        <section
          ref={hero}
          className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-16 sm:pb-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink shadow-xs">
                <Sparkles size={13} className="shrink-0" />
                <span>独立美甲师专属工具 · 接单工作台 + AI 助手</span>
              </div>

              <h1 className="mt-5 text-[34px] sm:text-[46px] lg:text-[52px] font-extrabold tracking-tight leading-[1.12] text-ink">
                报价、预约、记熟客，
                <br />
                一个工作台全搞定。
              </h1>

              <p className="mt-5 text-[15px] sm:text-base leading-relaxed text-ink-muted max-w-xl">
                专为独立美甲师与个人工作室打造。不做交易支付、不碰资金、0 抽成；核心接单小程序
                <strong className="font-semibold text-ink">不限客户数与预约单量永久免费</strong>，还可搭配豆包 AI 美甲师助手提效聊单与报价。
              </p>

              <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={() => setScan('try')}
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-ink px-7 py-3 text-sm font-bold text-inverse shadow-sm transition hover:bg-action-pressed active:scale-[0.98]"
                >
                  <QrCode size={17} />
                  <span>微信扫码免费用</span>
                </button>
                <Link
                  to="/quote"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full border border-line bg-surface px-6 py-3 text-sm font-semibold text-ink transition hover:bg-active-surface"
                >
                  <Calculator size={16} />
                  <span>10 秒报价单试算</span>
                  <ArrowRight size={15} />
                </Link>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted">
                <Link to="/pricing" className="inline-flex items-center gap-1 hover:text-ink hover:underline">
                  <span>查看版本与价格</span>
                  <ArrowRight size={12} />
                </Link>
                <span aria-hidden="true">·</span>
                <Link to="/demo" className="inline-flex items-center gap-1 hover:text-ink hover:underline">
                  <span>在线看完整演示</span>
                  <ArrowUpRight size={12} />
                </Link>
                <span aria-hidden="true">·</span>
                <Link to="/register" className="inline-flex items-center gap-1 hover:text-ink hover:underline">
                  <span>网页版注册</span>
                  <ArrowRight size={12} />
                </Link>
              </div>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-2.5 border-t border-line pt-6">
                <div className="flex items-center gap-2 text-xs font-medium text-ink">
                  <ShieldCheck size={15} className="shrink-0 text-ink" />
                  <span>不限客户与预约单量</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-ink">
                  <ShieldCheck size={15} className="shrink-0 text-ink" />
                  <span>0 抽成 · 不碰资金</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-ink">
                  <ShieldCheck size={15} className="shrink-0 text-ink" />
                  <span>客户资产 100% 私域独占</span>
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

        {/* 第 2 屏：双产品线分流（接单工作台 vs AI 美甲师助手） */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">
              01 / 两条产品线，覆盖接单全链路
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
              按你当前最需要的环节，直接进入对应产品。
            </h2>
          </div>

          <div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-5">
            <article className="flex flex-col justify-between rounded-3xl border-2 border-ink bg-surface p-6 sm:p-8 shadow-xs">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-inverse">
                    <Smartphone size={20} />
                  </span>
                  <span className="rounded-full bg-brand-bg border border-line px-3 py-1 text-xs font-semibold text-ink">
                    核心永久免费
                  </span>
                </div>
                <h3 className="mt-5 text-xl font-bold text-ink">OnlyNail 接单工作台（小程序 + 网页后台）</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
                  负责每天实际接单运转：10 秒微信报价单、到店/上门防撞单排班、专属预约主页与作品集、熟客甲型与复购档案。
                </p>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
                <Link
                  to="/features"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-ink px-5 text-xs font-bold text-inverse transition hover:bg-action-pressed"
                >
                  <span>深入了解 4 大功能</span>
                  <ArrowRight size={14} />
                </Link>
                <Link
                  to="/pricing"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-line bg-brand-bg px-4 text-xs font-semibold text-ink transition hover:bg-active-surface"
                >
                  <span>查看版本价格</span>
                </Link>
              </div>
            </article>

            <article className="flex flex-col justify-between rounded-3xl border border-line bg-surface p-6 sm:p-8 transition hover:border-ink/40">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-line bg-brand-bg text-ink">
                    <Bot size={20} />
                  </span>
                  <span className="rounded-full bg-brand-bg border border-line px-3 py-1 text-xs font-semibold text-ink">
                    豆包 AI 技能包
                  </span>
                </div>
                <h3 className="mt-5 text-xl font-bold text-ink">OnlyNail AI 美甲师助手（按阶段选技能包）</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
                  覆盖从入行决策、接单评估、第一单聊单回复、报价话术、起名定价到老客维护的分阶段 AI 技能包，手机扫码导入豆包直接用。
                </p>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
                <Link
                  to="/assistant"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-ink px-5 text-xs font-bold text-inverse transition hover:bg-action-pressed"
                >
                  <span>按阶段挑选技能包</span>
                  <ArrowRight size={14} />
                </Link>
                <Link
                  to="/assistant#guide"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-line bg-brand-bg px-4 text-xs font-semibold text-ink transition hover:bg-active-surface"
                >
                  <span>免费体验版入口</span>
                </Link>
              </div>
            </article>
          </div>
        </section>

        {/* 第 3 屏：4 大核心功能速览（直达独立功能详情页） */}
        <section id="features" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">
                02 / 核心能力
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
                只解决独立美甲师每天最烦的 4 件事。
              </h2>
            </div>
            <Link
              to="/features"
              className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-ink hover:underline shrink-0"
            >
              <span>看效率对比与完整流程</span>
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

        {/* 第 4 屏：真实样板间主页效果 + 精简收口 */}
        <FlagshipShowcaseSection
          onOpenScan={(type, meta) => {
            setScanMeta(meta || null)
            setScan(type)
          }}
        />

        {/* 核心事实速览（便于用户与 AI 搜索引擎快速核验关键事实） */}
        <section
          aria-label="OnlyNail 核心事实速览"
          className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6"
        >
          <div className="rounded-3xl border border-line bg-surface p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-line pb-4">
              <h2 className="text-base font-bold text-ink">OnlyNail 核心事实速览</h2>
              <span className="text-xs text-ink-muted">产品名 OnlyNail · 官方公众号 NailBook</span>
            </div>
            <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-xs">
              <div>
                <dt className="font-semibold text-ink-muted">适用对象</dt>
                <dd className="mt-1 text-sm font-semibold text-ink leading-snug">
                  独立美甲师、上门美甲师与 1–3 人个人预约制工作室
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-ink-muted">收费政策</dt>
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
                <dt className="font-semibold text-ink-muted">私域与数据</dt>
                <dd className="mt-1 text-sm font-semibold text-ink leading-snug">
                  主页无同行比价推荐，客户资料归你本人且随时可导出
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
                  {c.finalIntro}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setScan('try')}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-inverse px-6 py-2.5 text-sm font-bold text-ink transition hover:opacity-90"
                >
                  <QrCode size={16} />
                  <span>微信扫码免费用</span>
                </button>
                <Link
                  to="/pricing"
                  className="inline-flex min-h-[48px] items-center gap-1.5 rounded-full border border-inverse/30 px-5 py-2.5 text-sm font-semibold text-inverse transition hover:bg-inverse/10"
                >
                  <span>查看版本价格</span>
                  <ArrowRight size={15} />
                </Link>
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
              to="/quote"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-semibold text-ink"
            >
              <Calculator size={14} />
              <span>10 秒报价试算</span>
            </Link>
            <button
              type="button"
              onClick={() => setScan('try')}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-ink px-3 text-xs font-bold text-inverse"
            >
              <QrCode size={14} />
              <span>微信扫码免费用</span>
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
