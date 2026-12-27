import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Calculator,
  CalendarDays,
  Check,
  ClipboardList,
  FileText,
  Megaphone,
  QrCode,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import AppPreview from '../components/AppPreview'
import ScanQrModal from '../components/ScanQrModal'
import FlagshipShowcaseSection from '../components/FlagshipShowcaseSection'
import { Meta } from '../components/Meta'
import { trackFunnelEvent } from '../utils/funnel'

const CREATOR_CONSOLE_URL = import.meta.env.VITE_CREATOR_URL || 'https://tech.lunails.cn'

type HeroGuideKey = 'start' | 'upgrade' | 'studio'

const HERO_ASSISTANT_GUIDES: Record<
  HeroGuideKey,
  {
    chip: string
    reply: string
    bullets: string[]
    toolLabel: string
    toolTo: string
    stageLabel: string
  }
> = {
  start: {
    chip: '刚想学美甲，怕被坑',
    reply: '先别急着交几千块买学校套盒！我帮你按预算算清起步路线，把首批不积灰配胶清单直接给你。',
    bullets: [
      '20 条培训防套盒避坑核对清单，签合同前照着排雷',
      '80/20 首批不积灰配胶表 + 4 周零基础练习路线',
      '1 个月首发促销：入门避坑版仅 ¥16.9（原价 ¥19.9）',
    ],
    toolLabel: '先测测入行时薪与成本',
    toolTo: '/tools/companion',
    stageLabel: '了解入门避坑版',
  },
  upgrade: {
    chip: '在接单，怕报价亏本',
    reply: '把客人发来的网图直接丢给我，10 秒拆清卸甲、建构和钻饰工时，顺手给你 3 档防砍价微信话术。',
    bullets: [
      '先免费用「10 秒报价单」和「店铺价目表」，体面发圈不扯皮',
      '招手模海报、防放鸽子规则与小红书免露脸选题一次配齐',
      '1 个月首发促销：接单提升版仅 ¥16.9（原价 ¥19.9）',
    ],
    toolLabel: '免费做一张 10 秒报价单',
    toolTo: '/quote',
    stageLabel: '了解接单提升版',
  },
  studio: {
    chip: '想开店 / 管老客预约',
    reply: '签房租前先让我帮你测 25% 房租红线和三档回本，平时用 OnlyNail 免费小程序自动锁档、管老客档案。',
    bullets: [
      '先免费做「月度排期与放假公告图」，发朋友圈一眼看懂空档',
      '四线城市房租红线 + 看房签约 10 问 + 30/45 天老客唤醒话术',
      '买任意阶段即赠 1 年 OnlyNail 小程序 Pro 会员（价值 ¥348）',
    ],
    toolLabel: '免费做排期与放假公告',
    toolTo: '/tools/schedule-poster',
    stageLabel: '了解开店经营版',
  },
}

const FREE_TOOLS_SHOWCASE = [
  {
    to: '/quote',
    tag: '免登录 · 防砍价',
    title: '10 秒美甲报价单',
    desc: '勾选款式自动算时薪红绿灯，一键生成微信报价凭单、高清海报与 3 档发客话术。',
    icon: FileText,
  },
  {
    to: '/tools/schedule-poster',
    tag: '新上线 · 发圈神器',
    title: '排期日历 & 放假公告',
    desc: '点选日期标「可约 / 约满 / 店休」，内置元旦、春节、进修等放假通知模板 10 秒出图。',
    icon: CalendarDays,
  },
  {
    to: '/tools/price-list',
    tag: '免 PS · 可打印',
    title: '店铺价目表设计器',
    desc: '套用日系小店/轻奢/居家模板改价格，一键导出 A4/A5 门店桌牌打印版与手机发圈版。',
    icon: ClipboardList,
  },
  {
    to: '/tools/promo-poster',
    tag: '可印易拉宝',
    title: '活动 & 招手模海报',
    desc: '节假日特惠与作品集手模招募模板，支持 3:4 朋友圈、A5 桌牌与 2:5 易拉宝 3 种比例。',
    icon: Megaphone,
  },
  {
    to: '/tools/companion',
    tag: '算账不吃亏',
    title: '时薪与房租红线体检',
    desc: '算清团购扣佣后真实净时薪、开店房租占比红线，一键生成 4 行美甲师个人档案卡。',
    icon: Calculator,
  },
]

const LIFECYCLE_STAGES = [
  {
    num: '01',
    label: '想学入门 · 入门避坑版',
    title: '还没入行或刚起步，先省下动辄上万的冤枉钱',
    pain: '怕被高价培训套盒割韭菜，不知道首批买哪些胶不积灰，自学没方向。',
    cover: '/images/persona-v4.1/02-cover-stage1-start.jpg',
    gains: [
      '现成物料：20 条培训避坑清单 + 80/20 不积灰配胶表 + 4 周练习表',
      '超级助理：按你的城市和预算定制最划算的学艺路线，随时答疑',
      '配套赠送：1 年 OnlyNail 小程序 Pro 会员（提前搭建作品集）',
    ],
    freeToolLabel: '免费测入行成本与时薪',
    freeToolTo: '/tools/companion',
  },
  {
    num: '02',
    label: '独立接单 · 接单提升版',
    title: '已经在练手接单，把每单时薪算清、把客单价抬稳',
    pain: '客人发网图不知道怎么报价、一被砍价就心软，招手模怕放鸽子。',
    cover: '/images/persona-v4.1/03-cover-stage2-upgrade.jpg',
    gains: [
      '现成物料：看图拆工时表 + 3 档防砍价话术库 + 9 图作品集指南',
      '超级助理：发图 1 轮拆清卸甲/建构/钻饰耗时，亏本直接亮红牌',
      '配套赠送：1 年 OnlyNail 小程序 Pro 会员（把价目和作品放进专属主页）',
    ],
    freeToolLabel: '免费生成 10 秒报价单',
    freeToolTo: '/quote',
  },
  {
    num: '03',
    label: '独立开店 · 开店经营版',
    title: '准备单干或已开工作室，稳稳选址、管好预约与老客',
    pain: '不敢签房租怕亏本，微信反复约档容易撞单，老客做完一次就失联。',
    cover: '/images/persona-v4.1/04-cover-stage3-studio.jpg',
    gains: [
      '现成物料：四线城市房租红线表 + 看房签约 10 问 + 30/45 天唤醒话术',
      '超级助理：签租前算清三档回本与团购防亏，帮你做本地差异化定位',
      '配套赠送：1 年 OnlyNail 小程序 Pro 会员（自动锁档 + 老客甲型档案）',
    ],
    freeToolLabel: '免费做排期日历与价目表',
    freeToolTo: '/tools/schedule-poster',
  },
]

const SAAS_MODULES = [
  {
    num: '01',
    title: '10 秒微信快捷报价单',
    desc: '客人发图问价时勾选基础款、卸甲与饰品，秒出明细报价卡直发微信，减少现场加价拉扯。',
    to: '/features/quote',
  },
  {
    num: '02',
    title: '自动锁档，到店上门不撞单',
    desc: '设好每日接待上限、缓冲时间与上门费，客人预约后自动锁位并双向提醒，告别手写本子。',
    to: '/features/schedule',
  },
  {
    num: '03',
    title: '专属作品橱窗与预约主页',
    desc: '把精选作品、价目与预约入口收进干净的独立主页，没有附近低价同行推荐，扫码直约。',
    to: '/features/portfolio',
  },
  {
    num: '04',
    title: '老客甲型档案与复购提醒',
    desc: '记下熟客甲床偏好、避坑禁忌与历史实拍，21–28 天换甲周期自动提醒，把老客留在自己手里。',
    to: '/features/crm',
  },
]

export default function HomePage() {
  const [heroGuideKey, setHeroGuideKey] = useState<HeroGuideKey>('upgrade')
  const [scan, setScan] = useState<'try' | 'follow' | 'artist' | null>(null)
  const [scanMeta, setScanMeta] = useState<{ workTitle?: string } | null>(null)
  const [showMobileApply, setShowMobileApply] = useState(false)
  const hero = useRef<HTMLElement>(null)

  const activeGuide = HERO_ASSISTANT_GUIDES[heroGuideKey]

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
        '独立美甲师全流程陪跑伙伴：提供 5 款免登录免费美甲工具、全生命周期豆包美甲超级助理与分阶段资料库，以及核心永久免费的 OnlyNail 微信预约小程序。',
      knowsAbout: [
        '独立美甲师全周期陪跑',
        '美甲超级助理',
        '美甲价目表与排期海报生成器',
        '美甲开店选址与定价报价',
        '美甲预约排班防撞单小程序',
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${siteOrigin}/#website`,
      name: 'OnlyNail — 独立美甲师全流程陪跑伙伴',
      url: `${siteOrigin}/`,
      inLanguage: 'zh-CN',
      publisher: { '@id': `${siteOrigin}/#organization` },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      '@id': `${siteOrigin}/#software`,
      name: 'OnlyNail（免费美甲工具 + 美甲超级助理 + 微信预约小程序）',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web, WeChat Mini Program, Doubao',
      url: `${siteOrigin}/`,
      provider: { '@id': `${siteOrigin}/#organization` },
      audience: {
        '@type': 'Audience',
        audienceType: '想学美甲的新手、正在接单的美甲师、独立预约制美甲工作室',
      },
      featureList: [
        '5 款免登录免费美甲海报与报价算账工具',
        '全生命周期 OnlyNail 美甲超级助理与三阶段实战资料',
        '核心永久免费的 OnlyNail 微信预约排班与老客档案小程序',
      ],
      description:
        '从想学美甲避坑、独立接单报价到开店经营，用 5 款免费工具、全周期美甲超级助理与永久免费微信小程序一路陪你把美甲做成体面生意。',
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
        title="OnlyNail — 独立美甲师全流程陪跑伙伴（免费工具 × 美甲超级助理 × 预约小程序）"
        description="从想学美甲、独立接单到开店经营：5 款免登录免费美甲工具（报价单/价目表/排期公告/招手模海报），1 个月首发 ¥16.9 起领全周期美甲超级助理与资料，再赠 1 年免费预约小程序 Pro 会员。"
        canonicalPath="/"
        jsonLd={homeJsonLd}
      />
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <NavBar />

      <main id="main">
        {/* Band 1（暖米白 #FAF9F6）：纯小白 3 秒看懂首屏 + 统一美甲超级助理迎宾引导 */}
        <section
          ref={hero}
          className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-8 pb-14 sm:pt-14 sm:pb-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-11 items-center">
            <div className="lg:col-span-6">
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-warm">
                <Sparkles size={14} aria-hidden="true" />
                <span>OnlyNail · 独立美甲师全流程陪跑伙伴</span>
              </p>

              <h1 className="font-display mt-3.5 text-[32px] sm:text-[44px] lg:text-[48px] font-bold leading-[1.16] text-ink">
                从想学美甲到独立开店，
                <br />
                找对方法、算清每单钱。
              </h1>

              <p className="mt-4 text-[15px] sm:text-[17px] leading-[1.75] text-ink-muted max-w-lg">
                先免费用 5 款免登录美甲工具做价目表、报价单和排期图；卡住时直接问 OnlyNail 美甲超级助理，日常接单再用免费微信小程序自动锁档管老客。
              </p>

              <div className="mt-7 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                <a
                  href="#free-tools"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-ink px-7 text-sm font-semibold text-inverse transition hover:bg-action-pressed active:scale-[0.99]"
                >
                  <span>免费用 5 款美甲工具</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </a>
                <Link
                  to="/assistant#pricing"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full border border-ink/20 bg-surface px-6 text-sm font-semibold text-ink transition hover:bg-sand"
                >
                  <span>限时 ¥16.9 起 · 领超级助理</span>
                </Link>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm text-ink-muted">
                <button
                  type="button"
                  onClick={() => setScan('try')}
                  className="inline-flex items-center gap-1 font-medium text-ink hover:underline underline-offset-4"
                >
                  <QrCode size={14} aria-hidden="true" />
                  <span>扫码免费用小程序</span>
                </button>
                <span className="text-line" aria-hidden="true">·</span>
                <Link to="/demo" className="inline-flex items-center gap-1 hover:text-ink underline-offset-4 hover:underline">
                  <span>小程序在线演示</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
                <span className="text-line" aria-hidden="true">·</span>
                <Link to="/assistant/orders" className="hover:text-ink underline-offset-4 hover:underline">
                  已购订单查询
                </Link>
              </div>

              <dl className="mt-9 grid grid-cols-3 gap-3 sm:gap-6 border-t border-line pt-6 max-w-md">
                <div>
                  <dt className="text-xs text-ink-muted">免登录工具</dt>
                  <dd className="font-display mt-1 text-xl sm:text-2xl font-bold text-ink tabular-nums whitespace-nowrap">
                    5 款免费
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">1 个月首发促销</dt>
                  <dd className="font-display mt-1 text-xl sm:text-2xl font-bold text-ink tabular-nums whitespace-nowrap">
                    ¥16.9 起
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">预约小程序</dt>
                  <dd className="font-display mt-1 text-xl sm:text-2xl font-bold text-ink whitespace-nowrap">
                    核心免费
                  </dd>
                </div>
              </dl>
            </div>

            {/* 右侧：统一超级助理迎宾互动引导卡 */}
            <div className="lg:col-span-6">
              <div className="rounded-[28px] border border-line bg-gradient-to-b from-sand/90 to-surface p-4 sm:p-6 shadow-[0_24px_56px_-28px_rgba(24,23,21,0.18)]">
                <div className="flex items-end gap-4 border-b border-line/80 pb-4">
                  <div className="h-28 w-24 sm:h-32 sm:w-28 shrink-0 overflow-hidden rounded-2xl bg-brand-bg/85 border border-line/60 flex items-end justify-center">
                    <img
                      src="/images/persona-v4.1/mascot-halfbody-transparent.png"
                      alt="OnlyNail 美甲超级助理"
                      className="h-full w-full object-contain object-bottom"
                    />
                  </div>
                  <div className="min-w-0 flex-1 pb-1">
                    <span className="inline-flex items-center rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-accent-warm ring-1 ring-ink/10">
                      资深美甲老手 × AI 超级大脑
                    </span>
                    <h2 className="mt-2 text-base sm:text-lg font-bold text-ink leading-snug">
                      嗨，我是你的 OnlyNail 美甲超级助理
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                      选一下你现在的阶段，我直接给你最趁手的工具和解法：
                    </p>
                  </div>
                </div>

                {/* 三阶段小白快速选择 */}
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {(Object.keys(HERO_ASSISTANT_GUIDES) as HeroGuideKey[]).map((key) => {
                    const isActive = key === heroGuideKey
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setHeroGuideKey(key)}
                        className={`min-h-[40px] rounded-xl px-2 py-1.5 text-[11px] sm:text-xs font-semibold leading-tight transition ${
                          isActive
                            ? 'bg-ink text-inverse shadow-xs'
                            : 'border border-line bg-brand-bg text-ink-muted hover:text-ink'
                        }`}
                      >
                        {HERO_ASSISTANT_GUIDES[key].chip}
                      </button>
                    )
                  })}
                </div>

                {/* 助理针对性回应气泡 */}
                <div className="mt-3.5 rounded-2xl border border-line/80 bg-brand-bg/90 p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <img
                      src="/images/persona-v4.1/mascot-avatar-transparent.png"
                      alt="超级助理头像"
                      className="h-9 w-9 shrink-0 rounded-full bg-sand border border-line object-contain p-0.5"
                    />
                    <p className="text-xs sm:text-[13px] font-medium leading-relaxed text-ink">
                      “{activeGuide.reply}”
                    </p>
                  </div>

                  <ul className="space-y-1.5 border-t border-line/70 pt-3">
                    {activeGuide.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2 text-xs leading-relaxed text-ink-muted">
                        <Check size={14} className="mt-0.5 shrink-0 text-accent-warm" aria-hidden="true" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Link
                      to={activeGuide.toolTo}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                    >
                      <span>{activeGuide.toolLabel}</span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                    <Link
                      to="/assistant#pricing"
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-line bg-surface px-3.5 text-xs font-semibold text-ink transition hover:bg-sand"
                    >
                      <span>{activeGuide.stageLabel}</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Band 2（燕麦沙 #F2EDE4 全宽色带）：5 款免登录免费工具矩阵（纯小白第一信任钩子） */}
        <section id="free-tools" className="scroll-mt-20 border-y border-line bg-sand">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-accent-warm">
                  免登录 · 免下载 · 10 秒出高清图或打印
                </p>
                <h2 className="font-display mt-2 text-[26px] sm:text-[34px] font-bold leading-[1.2] text-ink">
                  不用买任何东西，先免费用这 5 款美甲小工具
                </h2>
                <p className="mt-2.5 text-[15px] leading-[1.7] text-ink-muted">
                  店名、微信号和二维码填一次自动共享，帮你省掉找人做图、学 PS 和算错账的时间。
                </p>
              </div>
              <Link
                to="/quote"
                className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 text-sm font-semibold text-ink hover:underline underline-offset-4"
              >
                <span>进入免费工具箱</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {FREE_TOOLS_SHOWCASE.map((tool) => {
                const Icon = tool.icon
                return (
                  <Link
                    key={tool.to}
                    to={tool.to}
                    className="group rounded-2xl border border-line bg-surface p-5 flex flex-col justify-between gap-4 transition duration-200 hover:-translate-y-0.5 hover:border-ink/40 shadow-2xs"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-bg text-ink border border-line">
                          <Icon size={17} aria-hidden="true" />
                        </span>
                        <span className="rounded-full bg-brand-bg border border-line px-2 py-0.5 text-[10px] font-semibold text-accent-warm">
                          {tool.tag}
                        </span>
                      </div>
                      <h3 className="mt-3.5 text-base font-bold text-ink group-hover:underline underline-offset-4">
                        {tool.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                        {tool.desc}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink">
                      <span>立即免费用</span>
                      <ArrowRight
                        size={13}
                        className="transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                )
              })}
            </div>
          </div>
        </section>

        {/* Band 3（暖米白 #FAF9F6）：全生命周期三阶段陪跑（由同一位超级助理串联） */}
        <section id="stages" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-accent-warm">
              同一位美甲超级助理 · 按阶段陪你成长
            </p>
            <h2 className="font-display mt-2 text-[28px] sm:text-[36px] font-bold leading-[1.2] text-ink">
              走到哪一步，直接拿哪一步的资料和解法
            </h2>
            <p className="mt-2.5 text-[15px] leading-[1.7] text-ink-muted">
              不用学复杂的 AI 提示词，也不用一次看懂整本经营书；选你眼下最卡的阶段就能直接照着做。
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
            {LIFECYCLE_STAGES.map((stage) => (
              <article
                key={stage.num}
                className="rounded-2xl border border-line bg-surface overflow-hidden flex flex-col justify-between shadow-2xs"
              >
                <div>
                  <div className="aspect-[4/3] w-full overflow-hidden border-b border-line bg-brand-bg">
                    <img
                      src={stage.cover}
                      alt={stage.label}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-6">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-accent-warm">{stage.label}</span>
                      <span className="font-display text-lg font-bold text-ink/25 tabular-nums">
                        {stage.num}
                      </span>
                    </div>
                    <h3 className="mt-2 text-lg font-bold text-ink leading-snug">
                      {stage.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                      {stage.pain}
                    </p>
                    <ul className="mt-4 space-y-2 border-t border-line pt-4">
                      {stage.gains.map((gain) => (
                        <li key={gain} className="flex items-start gap-2 text-xs leading-relaxed text-ink">
                          <Check size={14} className="mt-0.5 shrink-0 text-accent-warm" aria-hidden="true" />
                          <span>{gain}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="px-6 pb-6 pt-2 flex items-center justify-between gap-2 border-t border-line/60">
                  <Link
                    to={stage.freeToolTo}
                    className="text-xs font-semibold text-ink-muted hover:text-ink underline-offset-4 hover:underline"
                  >
                    {stage.freeToolLabel} →
                  </Link>
                  <Link
                    to="/assistant#pricing"
                    className="inline-flex min-h-[34px] items-center rounded-full bg-ink px-3.5 text-xs font-semibold text-inverse hover:bg-action-pressed"
                  >
                    限时 ¥16.9
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Band 4（深浓缩炭黑 #181715 全宽暗色带）：1 个月首发促销 3+1 超级助理与资料合集 */}
        <section id="ecosystem" className="bg-ink text-inverse">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-5">
                <div className="overflow-hidden rounded-3xl bg-[#242220] ring-1 ring-white/12 p-3">
                  <img
                    src="/images/persona-v4.1/01-cover-full-bundle.jpg"
                    alt="OnlyNail 美甲超级助理全周期三合一完整版"
                    loading="lazy"
                    className="w-full h-auto rounded-2xl object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 space-y-6">
                <div>
                  <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#F4C95D]">
                    1 个月首发限时促销 · 先让姐妹们低门槛用起来
                  </span>
                  <h2 className="font-display mt-3 text-[28px] sm:text-[38px] font-bold leading-[1.2] text-white">
                    单阶段仅 ¥16.9，全周期三合一 ¥39.9，
                    <br className="hidden sm:inline" />
                    买即赠 1 年小程序 Pro 会员
                  </h2>
                  <p className="mt-3.5 text-[15px] leading-[1.75] text-white/75">
                    只装 1 位超级助理，配齐对应阶段 PDF 实战资料与算账模板，还直接送价值 ¥348/年的 OnlyNail 小程序 Pro 会员，不会用客服 1 对 1 包教会。
                  </p>
                </div>

                {/* 3+1 精简价格对比双卡 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-white/[0.08] p-5 ring-1 ring-[#F4C95D]/40 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#F4C95D]">最划算 · 一次配齐</span>
                      <span className="rounded-full bg-[#F4C95D]/15 px-2 py-0.5 text-[10px] font-semibold text-[#F4C95D]">
                        直省 ¥10
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-white">全周期三合一完整版</h3>
                    <div className="flex items-baseline gap-2 tabular-nums">
                      <strong className="font-display text-3xl font-bold text-white">¥39.9</strong>
                      <span className="text-sm text-white/50 line-through">原价 ¥49.9</span>
                    </div>
                    <p className="text-xs leading-relaxed text-white/75">
                      包含入门 + 接单 + 开店全部 3 阶段资料与超级助理 + 赠 1 年小程序 Pro（总价值 ¥400+）。
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white/[0.04] p-5 ring-1 ring-white/12 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white/70">按需单买 · 3 选 1</span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/80">
                        首发活动价
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-white">分阶段专精单包</h3>
                    <div className="flex items-baseline gap-2 tabular-nums">
                      <strong className="font-display text-3xl font-bold text-white">¥16.9</strong>
                      <span className="text-sm text-white/50 line-through">原价 ¥19.9</span>
                    </div>
                    <p className="text-xs leading-relaxed text-white/75">
                      入门避坑 / 接单提升 / 开店经营任选 1 套，同样含对应阶段资料与 1 年小程序 Pro 会员。
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-1">
                  <Link
                    to="/assistant#pricing"
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-white px-7 text-sm font-semibold text-ink transition hover:opacity-90"
                  >
                    <span>查看版本详情与限时促销</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                  <Link
                    to="/pricing"
                    className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-white/25 px-6 text-sm font-semibold text-white transition hover:bg-white/10"
                  >
                    看完整价格与会员说明
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Band 4.5（纯白 #FFFFFF）：一图看懂真实 A/B 报价差距 */}
        <section className="bg-surface border-b border-line">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-accent-warm">为什么不直接问普通豆包？</p>
                <h2 className="font-display mt-2 text-[28px] sm:text-[36px] font-bold leading-[1.2] text-ink">
                  同样发一张立体钻款图，1 轮对话少亏 ¥60–¥100
                </h2>
                <p className="mt-3 text-[15px] leading-[1.7] text-ink-muted">
                  直接问普通 AI 很容易漏算卸甲与建构工时；OnlyNail 美甲超级助理 1 轮拆清真实时薪，直接生成 3 版可复制微信话术。
                </p>
              </div>
              <Link
                to="/assistant"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 text-sm font-semibold text-ink hover:underline underline-offset-4"
              >
                <span>看超级助理完整介绍</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            <figure className="mt-10 overflow-hidden rounded-2xl border border-line bg-brand-bg">
              <img
                src="/images/ab-compare-quote.png"
                alt="裸问豆包与 OnlyNail 定价与报价实测对比：OnlyNail 一轮拆清卸甲、建构、钻饰工时与净时薪，直接生成可复制发客话术"
                width={1280}
                height={1000}
                loading="lazy"
                className="block w-full h-auto"
              />
            </figure>
          </div>
        </section>

        {/* Band 5（暖米白 #FAF9F6）：OnlyNail 小程序日常经营工作台（承接实机演示 + 4 大模块） */}
        <section id="features" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-accent-warm">OnlyNail 微信小程序 · 核心永久免费</p>
              <h2 className="font-display mt-2 text-[28px] sm:text-[36px] font-bold leading-[1.2] text-ink">
                接单越来越多后，把日常经营交回小程序省心管
              </h2>
              <p className="mt-3 text-[15px] leading-[1.7] text-ink-muted">
                不碰资金、0 抽成，客人照常微信转账给你，但从明码价目、自动锁档到老客复购的每一步都体面顺手。
              </p>
            </div>
            <Link
              to="/features"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 text-sm font-semibold text-ink hover:underline underline-offset-4"
            >
              <span>看小程序完整功能</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <div className="rounded-[28px] bg-sand px-5 py-7 sm:px-8 sm:py-10">
                <AppPreview />
              </div>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-8">
              {SAAS_MODULES.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="group flex flex-col justify-between border-t border-ink/18 pt-5 transition"
                >
                  <div>
                    <span className="font-display text-base font-bold text-ink/35 tabular-nums">
                      {item.num}
                    </span>
                    <h3 className="mt-2 text-lg font-bold text-ink group-hover:underline underline-offset-4">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-[1.7] text-ink-muted">
                      {item.desc}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-ink">
                    <span>查看详情</span>
                    <ArrowRight
                      size={13}
                      className="transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Band 5.5：真实样板间主页效果 */}
        <FlagshipShowcaseSection
          onOpenScan={(type, meta) => {
            setScanMeta(meta || null)
            setScan(type)
          }}
        />

        {/* Band 6：底部超级助理收口 */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 sm:py-24">
          <div className="rounded-[24px] sm:rounded-[28px] bg-ink p-6 sm:p-14 text-inverse">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-7">
              <div className="flex items-start gap-4 max-w-xl">
                <img
                  src="/images/persona-v4.1/mascot-avatar-transparent.png"
                  alt="OnlyNail 美甲超级助理"
                  className="hidden sm:block h-16 w-16 shrink-0 rounded-2xl bg-white/10 p-1 object-contain"
                />
                <div>
                  <h2 className="font-display text-2xl sm:text-[32px] font-bold leading-[1.24] text-white">
                    先免费用工具，觉得顺手再带走超级助理
                  </h2>
                  <p className="mt-3 text-[15px] leading-[1.7] text-white/75">
                    1 个月首发促销期间，单阶段仅 ¥16.9（原价 ¥19.9），全周期三合一仅 ¥39.9（原价 ¥49.9），均附赠 1 年 OnlyNail 小程序 Pro 会员。
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 shrink-0">
                <Link
                  to="/assistant#pricing"
                  className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-white px-7 text-sm font-semibold text-ink transition hover:opacity-90"
                >
                  <span>¥39.9 领全周期三合一</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => setScan('try')}
                  className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-full border border-white/25 px-6 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  <QrCode size={15} aria-hidden="true" />
                  <span>扫码免费用小程序</span>
                </button>
                <a
                  href={CREATOR_CONSOLE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1 text-sm font-medium text-white/75 hover:text-white underline-offset-4 hover:underline px-2"
                >
                  <span>美甲师后台</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />

      {showMobileApply && !scan && (
        <div className="fixed inset-x-0 bottom-0 z-30 lg:hidden border-t border-line bg-surface/95 backdrop-blur-md px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-2 gap-2.5">
            <a
              href="#free-tools"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-line bg-surface px-3 text-xs font-semibold text-ink"
            >
              免费用 5 款工具
            </a>
            <Link
              to="/assistant#pricing"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-ink px-3 text-xs font-semibold text-inverse"
            >
              首发 ¥16.9 起领助理
            </Link>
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
