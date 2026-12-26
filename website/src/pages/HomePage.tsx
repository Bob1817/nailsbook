import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  QrCode,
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
    step: '阶段一',
    label: '观望起步',
    title: '想学、想入行或想开店，不知道第一步怎么走',
    pain: '怕被几千块培训套盒割韭菜，不知道准备哪些工具、花多少钱才不打水漂。',
    gains: [
      '2026 真实入行前景评估与 4 周起步清单',
      '80/20 首单不积灰配胶表与 20 个培训避坑核对项',
      '看房签约前 10 秒测出四线城市房租生死线',
    ],
  },
  {
    step: '阶段二',
    label: '成长进阶',
    title: '已经在学或在做，但效率慢、报价没底气',
    pain: '练手找不到靠谱手模，作品发出去没咨询，报价怕报高跑客、报低倒贴工时。',
    gains: [
      '招手模文案、收费标准与防放鸽子押金规则',
      '9 图作品集拍法与高端美甲店试工谈薪核对表',
      '看图一轮拆清工时与真实时薪，攒够安全垫再单干',
    ],
  },
  {
    step: '阶段三',
    label: '生意破局',
    title: '已经接单或开店，但靠微信乱聊、缺标准化体系',
    pain: '客人靠微信反复扯皮容易爽约，团购核销越做越亏，想做小红书又不想露脸。',
    gains: [
      '小红书 / 抖音免露脸同城 12 篇获客排期与团购防亏审计',
      '防砍价话术、预约须知海报与 3/30/45 天老客唤醒',
      '把透明价目、排期与客户档案迁入 OnlyNail 小程序标准化',
    ],
  },
]

const SAAS_MODULES = [
  {
    title: '10 秒微信快捷报价单',
    desc: '客户发图问价时勾选基础款、卸甲与饰品，秒出明细报价卡直发微信，减少反复沟通与现场加价扯皮。',
    to: '/features/quote',
  },
  {
    title: '自动锁档，到店上门不撞单',
    desc: '自定义每日接待上限、缓冲间隔与上门服务费，客人预约后自动锁位并双向提醒，告别手工记本。',
    to: '/features/schedule',
  },
  {
    title: '专属独立主页与作品橱窗',
    desc: '把精选作品、价目与预约入口收进一个安静精致的门面，无同行比价干扰，微信扫码就能看款约时间。',
    to: '/features/portfolio',
  },
  {
    title: '老客甲型档案与复购提醒',
    desc: '记录熟客甲床偏好、避坑禁忌与历史实拍，21–28 天换甲周期自动提醒跟进，把回头客留在自己手里。',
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
        {/* 第 1 屏：简洁克制的编辑式 Hero */}
        <section
          ref={hero}
          className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-20 sm:pb-24"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
            <div className="lg:col-span-6">
              <p className="text-sm font-medium text-accent-warm">
                OnlyNail · 独立美甲师全周期数字化平台
              </p>

              <h1 className="mt-4 text-[34px] sm:text-[44px] lg:text-[48px] font-bold tracking-tight leading-[1.16] text-ink">
                从入行避坑到标准化开店，
                <br />
                一套顺手的工具全搞定。
              </h1>

              <p className="mt-5 text-[15px] sm:text-base leading-[1.75] text-ink-muted max-w-xl">
                把<strong className="font-semibold text-ink">豆包 9 合 1 AI 技能</strong>、
                <strong className="font-semibold text-ink">36 份实战经营资料库</strong>与
                <strong className="font-semibold text-ink">OnlyNail 微信小程序工作台</strong>
                连成一条闭环：算清每一单真实时薪、避开培训与房租坑、跑通免露脸同城获客，并把预约与老客沉淀为可复用的标准化体验。
              </p>

              <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <Link
                  to="/assistant"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-ink px-7 text-sm font-semibold text-inverse transition hover:bg-action-pressed active:scale-[0.99]"
                >
                  <span>了解 ¥49.9 九合一全家桶</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => setScan('try')}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-line bg-surface px-6 text-sm font-semibold text-ink transition hover:bg-active-surface"
                >
                  <QrCode size={15} aria-hidden="true" />
                  <span>微信扫码免费用小程序</span>
                </button>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-muted">
                <Link to="/quote" className="hover:text-ink underline-offset-4 hover:underline">
                  10 秒免费报价单
                </Link>
                <Link to="/tools/companion" className="hover:text-ink underline-offset-4 hover:underline">
                  时薪与房租算账器
                </Link>
                <Link to="/demo" className="inline-flex items-center gap-1 hover:text-ink underline-offset-4 hover:underline">
                  <span>小程序在线演示</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              </div>

              <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-line pt-6">
                <div>
                  <dt className="text-xs text-ink-muted">全家桶早鸟价</dt>
                  <dd className="mt-1 text-lg font-bold text-ink tabular-nums">¥49.9</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">随包配套资料</dt>
                  <dd className="mt-1 text-lg font-bold text-ink tabular-nums">36 份</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">小程序核心功能</dt>
                  <dd className="mt-1 text-lg font-bold text-ink">永久免费</dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-line bg-surface p-5 sm:p-7">
                <AppPreview />
              </div>
            </div>
          </div>
        </section>

        {/* 第 2 屏：细线分段式人群对号入座（打破对称三栏卡片墙，提升扫读速度） */}
        <section id="stages" className="border-t border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 max-w-4xl">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                  无论你现在走到哪一步，都有直接能用的解法
                </h2>
                <p className="mt-2.5 text-[15px] leading-[1.7] text-ink-muted max-w-2xl">
                  买回家不用翻厚手册，交付页按你所处阶段做一次「3 选 1」，直接拿到当下最需要的那几步。
                </p>
              </div>
            </div>

            <div className="mt-10 divide-y divide-line border-t border-b border-line">
              {PERSONA_STAGES.map((stage) => (
                <div
                  key={stage.step}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-10 py-8 sm:py-10"
                >
                  <div className="lg:col-span-4">
                    <p className="text-xs font-semibold text-accent-warm">
                      {stage.step} · {stage.label}
                    </p>
                    <h3 className="mt-2 text-lg sm:text-xl font-bold tracking-tight text-ink leading-snug">
                      {stage.title}
                    </h3>
                    <p className="mt-2 text-sm leading-[1.7] text-ink-muted">
                      {stage.pain}
                    </p>
                  </div>

                  <div className="lg:col-span-8 flex items-center">
                    <ul className="w-full space-y-3">
                      {stage.gains.map((gain) => (
                        <li key={gain} className="flex items-start gap-3 text-[15px] leading-[1.65] text-ink">
                          <Check size={16} className="mt-1 shrink-0 text-ink-muted" aria-hidden="true" />
                          <span>{gain}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 第 3 屏：非对称 1 主 + 2 辅三大子产品拆解 */}
        <section id="ecosystem" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              三块产品协同配合，而不是东拼西凑
            </h2>
            <p className="mt-3 text-[15px] sm:text-base leading-[1.75] text-ink-muted">
              在豆包里算完价、调出资料里的告示图，直接同步进 OnlyNail 小程序接单沉淀。三者既可分别了解，也能通过 ¥49.9 全家桶一次配齐。
            </p>
          </div>

          {/* 主推横幅卡片：9 合 1 AI 技能 */}
          <article className="mt-10 rounded-2xl border border-ink bg-surface p-6 sm:p-9">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8 space-y-3">
                <p className="text-xs font-semibold text-accent-warm">
                  核心大脑 · 1 次安装覆盖 9 大场景
                </p>
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
                  豆包 AI 美甲全能管家（9 合 1 全家桶）
                </h3>
                <p className="text-[15px] leading-[1.75] text-ink-muted max-w-2xl">
                  不用学提示词，不用装 9 个包。点一下装进豆包，发客人参考图或语音交代情况，一轮输出透明分项报价、房租红线审计、同城起号排期与微信发客话术，算出来亏本高危直接亮红牌提醒。
                </p>
                <div className="pt-2 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink">
                  <span>9 大经营场景全覆盖</span>
                  <span>·</span>
                  <span>导入豆包永久有效</span>
                  <span>·</span>
                  <span className="font-semibold tabular-nums">早鸟 ¥49.9（赠 1 年 Pro VIP）</span>
                </div>
              </div>
              <div className="lg:col-span-4 flex lg:justify-end">
                <Link
                  to="/assistant"
                  className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-ink px-7 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
                >
                  <span>查看 9 大场景与下单</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </article>

          {/* 辅助双栏：36 份资料库 & 小程序工作台 */}
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
            <article className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-6 sm:p-8">
              <div>
                <p className="text-xs font-semibold text-ink-muted">实战弹药 · 拿来就能用</p>
                <h3 className="mt-2.5 text-xl font-bold tracking-tight text-ink">
                  36 份全周期经营资料库 &amp; H5 算账伴侣
                </h3>
                <p className="mt-3 text-sm sm:text-[15px] leading-[1.7] text-ink-muted">
                  含 4 份避坑白皮书、7 套带公式自动算账 Excel、5 套微信话术选题库、15 张手机高清速查卡与店面告示海报、4 份协议参考及随身 H5 计算器，支持一键打包下载永久保存。
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-line flex items-center justify-between gap-4">
                <Link
                  to="/assistant#personalization"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-ink hover:underline underline-offset-4"
                >
                  <span>查看 36 份资料全景</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <Link
                  to="/tools/companion"
                  className="text-sm font-medium text-ink-muted hover:text-ink"
                >
                  免费试用算账伴侣
                </Link>
              </div>
            </article>

            <article className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-6 sm:p-8">
              <div>
                <p className="text-xs font-semibold text-ink-muted">标准化底盘 · 核心永久免费</p>
                <h3 className="mt-2.5 text-xl font-bold tracking-tight text-ink">
                  OnlyNail 微信小程序 SaaS 工作台
                </h3>
                <p className="mt-3 text-sm sm:text-[15px] leading-[1.7] text-ink-muted">
                  把豆包算好的价目表、招手模作品集、到店与上门排期、老客甲型避坑档案沉淀进你的专属小程序。不限客户与预约单量永久免费、0 抽成，买全家桶直接送 1 年 Pro 会员扩容。
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-line flex items-center justify-between gap-4">
                <Link
                  to="/features"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-ink hover:underline underline-offset-4"
                >
                  <span>了解小程序 4 大功能</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <Link
                  to="/pricing"
                  className="text-sm font-medium text-ink-muted hover:text-ink"
                >
                  看版本与权益
                </Link>
              </div>
            </article>
          </div>
        </section>

        {/* 第 4 屏：AI 实测对比（单图聚焦，去掉多余套娃边框） */}
        <section className="border-t border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                  同样发一张立体钻款图，一轮对话少亏 ¥60–¥100
                </h2>
                <p className="mt-2.5 text-[15px] leading-[1.7] text-ink-muted">
                  裸问通用 AI 只会给模糊区间，极易漏算卸甲与建构工时；OnlyNail 一轮拆清工时与真实时薪，并直接写出 3 版发客微信话术。
                </p>
              </div>
              <Link
                to="/assistant"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 text-sm font-semibold text-ink hover:underline underline-offset-4"
              >
                <span>查看全部 9 大实测场景</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            <figure className="mt-8 overflow-hidden rounded-2xl border border-line bg-brand-bg">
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

        {/* 第 5 屏：小程序 4 大核心能力（2×2 细线矩阵，读起来比 4 栏窄卡片舒服得多） */}
        <section id="features" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                把每天最繁琐的 4 件接单杂事，做成标准化体验
              </h2>
              <p className="mt-2.5 text-[15px] leading-[1.7] text-ink-muted">
                不碰资金、不抽成，客人照常微信转账给你，但从问价到复购的每一步都更体面省心。
              </p>
            </div>
            <Link
              to="/features"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 text-sm font-semibold text-ink hover:underline underline-offset-4"
            >
              <span>看小程序完整流程</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 border-t border-l border-line bg-surface rounded-2xl overflow-hidden">
            {SAAS_MODULES.map((item, idx) => (
              <Link
                key={item.to}
                to={item.to}
                className="group flex flex-col justify-between border-r border-b border-line p-6 sm:p-8 transition hover:bg-brand-bg/70"
              >
                <div>
                  <span className="font-mono text-xs text-ink-muted tabular-nums">
                    0{idx + 1}
                  </span>
                  <h3 className="mt-3 text-lg font-bold tracking-tight text-ink group-hover:underline underline-offset-4">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.7] text-ink-muted">
                    {item.desc}
                  </p>
                </div>
                <span className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-ink">
                  <span>了解详情</span>
                  <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* 第 6 屏：真实样板间主页效果 */}
        <FlagshipShowcaseSection
          onOpenScan={(type, meta) => {
            setScanMeta(meta || null)
            setScan(type)
          }}
        />

        {/* 底部收口 */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-8 pb-16 sm:pb-24">
          <div className="rounded-2xl bg-ink p-8 sm:p-12 text-inverse">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
              <div className="max-w-xl">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  {c.finalTitle}
                </h2>
                <p className="mt-3 text-[15px] leading-[1.7] text-white/80">
                  不管你是在起步避坑、想算清报价招手模，还是准备把个人工作室升级成标准化预约体验，现在就可以直接上手。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  to="/assistant"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-inverse px-6 text-sm font-semibold text-ink transition hover:opacity-90"
                >
                  <span>了解 ¥49.9 全家桶</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => setScan('try')}
                  className="inline-flex min-h-[48px] items-center gap-1.5 rounded-full border border-inverse/30 px-5 text-sm font-semibold text-inverse transition hover:bg-inverse/10"
                >
                  <QrCode size={15} aria-hidden="true" />
                  <span>扫码免费用小程序</span>
                </button>
                <a
                  href={CREATOR_CONSOLE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center gap-1 text-sm font-medium text-white/80 hover:text-white underline-offset-4 hover:underline px-2"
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
            <Link
              to="/assistant"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-ink px-3 text-xs font-semibold text-inverse"
            >
              ¥49.9 九合一全家桶
            </Link>
            <button
              type="button"
              onClick={() => setScan('try')}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-semibold text-ink"
            >
              <QrCode size={14} aria-hidden="true" />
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
