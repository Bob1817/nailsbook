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
    num: '01',
    label: '观望起步',
    title: '想入行或想开店，先避开动辄上万的冤枉钱',
    pain: '怕被几千块培训套盒割韭菜，不知道首单备哪些胶、签多少钱房租才不亏。',
    gains: [
      '20 个培训防坑核对项 + 4 周零基础起步表',
      '80/20 首单不积灰配胶清单，省下乱买耗材钱',
      '签租前 10 秒测出四线城市房租红线与回本周期',
    ],
  },
  {
    num: '02',
    label: '成长进阶',
    title: '已经在练手接单，先把时薪算清、把客单价抬稳',
    pain: '招不到靠谱手模，报价怕报高跑客、报低倒贴 3 小时工时。',
    gains: [
      '招手模文案、定价梯度与防放鸽子定金规则',
      '看客人参考图一轮拆清工时与净时薪，直接出 3 版发客话术',
      '9 图作品集拍法 + 离职单干 6 个月安全垫测算',
    ],
  },
  {
    num: '03',
    label: '生意破局',
    title: '已经在做工作室，把微信乱聊升级成标准化预约',
    pain: '天天微信反复拉扯容易爽约，团购越做越亏，想做小红书又不想露脸。',
    gains: [
      '小红书 / 抖音免露脸同城 12 篇获客排期 + 团购防亏审计',
      '防砍价话术、预约须知海报与 3/30/45 天老客唤醒模板',
      '用 OnlyNail 免费小程序管好明码价目、自动锁档与老客甲型档案',
    ],
  },
]

const SHOWCASE_GALLERY = [
  {
    src: '/images/promo-9in1-value-anchor.png',
    alt: 'OnlyNail 9 合 1 美甲全能管家全家桶价值锚点总览',
    tag: '9 合 1 总控技能',
    title: '点一下装进豆包，覆盖 9 大经营场景',
    caption: '不用写提示词，发图或语音交代情况即出结果，算亏本自动亮红牌。',
  },
  {
    src: '/images/promo-36-materials-vault.png',
    alt: '36 份全周期美甲经营资料库与带公式算账表全景',
    tag: '36 份实战资料库',
    title: '4 份白皮书 + 7 套算账表 + 15 张速查卡',
    caption: '手机能看高清海报、电脑能改自动公式 Excel，支持一键打包永久保存。',
  },
  {
    src: '/images/promo-3x3-persona-map.png',
    alt: '三大阶段九大场景 3 选 1 速通导航图',
    tag: '纯小白 3 选 1',
    title: '按你当下阶段对号入座，打开直接用',
    caption: '不用从头啃手册，选完阶段直接拿到今晚就能落地的 3 件事。',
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
        '面向独立美甲师、新手美甲师及小型美甲工作室的经营系统：融合豆包 9 合 1 AI 技能、36 份实战资料库与 OnlyNail 微信小程序工作台。',
      knowsAbout: [
        '独立美甲师经营系统',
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
      name: 'OnlyNail — 独立美甲师经营系统',
      url: `${siteOrigin}/`,
      inLanguage: 'zh-CN',
      publisher: { '@id': `${siteOrigin}/#organization` },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      '@id': `${siteOrigin}/#software`,
      name: 'OnlyNail 独立美甲师经营系统（AI 技能 + 资料库 + 接单工作台）',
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
        '从入行避坑、算账报价、自媒体获客到标准化接单，把豆包 AI 技能、36 份经营资料库与永久免费的微信小程序工作台连成一体。',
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
        title="OnlyNail — 独立美甲师经营系统（豆包 AI 技能 × 36 份资料库 × 免费小程序）"
        description="算清每一单真实时薪，把个人美甲做成体面生意：豆包 9 合 1 AI 技能、36 份实战表卡与核心永久免费的 OnlyNail 微信预约小程序。"
        canonicalPath="/"
        jsonLd={homeJsonLd}
      />
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <NavBar />

      <main id="main">
        {/* Band 1（暖米白 #FAF9F6）：杂志感编辑式 Hero + 燕麦沙无框展示舞台 */}
        <section
          ref={hero}
          className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-10 pb-16 sm:pt-16 sm:pb-24"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <p className="text-sm font-medium text-accent-warm">
                OnlyNail · 独立美甲师经营系统
              </p>

              <h1 className="font-display mt-4 text-[36px] sm:text-[46px] lg:text-[52px] font-bold leading-[1.14] text-ink">
                算清每一单时薪，
                <br />
                把个人美甲做成体面生意。
              </h1>

              <p className="mt-5 text-[15px] sm:text-[17px] leading-[1.75] text-ink-muted max-w-lg">
                把豆包 9 合 1 经营技能、36 份实战表卡与免费微信预约小程序打通，从避坑报价到老客复购一次配齐。
              </p>

              <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <Link
                  to="/assistant#pricing"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-ink px-7 text-sm font-semibold text-inverse transition hover:bg-action-pressed active:scale-[0.99]"
                >
                  <span>买 ¥49.9 九合一全家桶</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => setScan('try')}
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full border border-ink/20 bg-surface px-6 text-sm font-semibold text-ink transition hover:bg-sand"
                >
                  <QrCode size={15} aria-hidden="true" />
                  <span>扫码免费用小程序</span>
                </button>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-muted">
                <Link to="/quote" className="hover:text-ink underline-offset-4 hover:underline">
                  10 秒报价单
                </Link>
                <span className="text-line" aria-hidden="true">·</span>
                <Link to="/tools/companion" className="hover:text-ink underline-offset-4 hover:underline">
                  时薪与房租算账器
                </Link>
                <span className="text-line" aria-hidden="true">·</span>
                <Link to="/demo" className="inline-flex items-center gap-1 hover:text-ink underline-offset-4 hover:underline">
                  <span>小程序在线演示</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              </div>

              <dl className="mt-10 grid grid-cols-3 gap-3 sm:gap-6 border-t border-line pt-6 max-w-md">
                <div>
                  <dt className="text-xs text-ink-muted">全家桶买断</dt>
                  <dd className="font-display mt-1 text-xl sm:text-2xl font-bold text-ink tabular-nums whitespace-nowrap">¥49.9</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">配套实战表卡</dt>
                  <dd className="font-display mt-1 text-xl sm:text-2xl font-bold text-ink tabular-nums whitespace-nowrap">36 份</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">小程序核心</dt>
                  <dd className="font-display mt-1 text-xl sm:text-2xl font-bold text-ink whitespace-nowrap">永久免费</dd>
                </div>
              </dl>
            </div>

            {/* 右侧开放式燕麦沙舞台：去掉硬边框白盒子，让手机实机浮在暖沙底上 */}
            <div className="lg:col-span-6">
              <div className="rounded-[28px] bg-sand px-5 py-7 sm:px-8 sm:py-10">
                <AppPreview />
              </div>
            </div>
          </div>
        </section>

        {/* Band 2（燕麦沙 #F2EDE4 全宽色带）：大衬线序号三阶段导览 */}
        <section id="stages" className="border-y border-line bg-sand">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-accent-warm">按你现在的阶段对号入座</p>
              <h2 className="font-display mt-2.5 text-[28px] sm:text-[36px] font-bold leading-[1.2] text-ink">
                走到哪一步，直接拿哪一步的解法
              </h2>
            </div>

            <div className="mt-10 divide-y divide-ink/12 border-t border-ink/12">
              {PERSONA_STAGES.map((stage) => (
                <div
                  key={stage.num}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-10 py-8 sm:py-10 items-start"
                >
                  <div className="lg:col-span-5 flex items-baseline gap-5">
                    <span
                      className="font-display text-4xl sm:text-5xl font-bold text-ink/22 tabular-nums leading-none shrink-0"
                      aria-hidden="true"
                    >
                      {stage.num}
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-accent-warm">{stage.label}</p>
                      <h3 className="mt-1.5 text-lg sm:text-xl font-bold text-ink leading-snug">
                        {stage.title}
                      </h3>
                      <p className="mt-2 text-sm leading-[1.7] text-ink-muted">
                        {stage.pain}
                      </p>
                    </div>
                  </div>

                  <div className="lg:col-span-7 lg:pl-6">
                    <ul className="space-y-3">
                      {stage.gains.map((gain) => (
                        <li key={gain} className="flex items-start gap-3 text-[15px] leading-[1.65] text-ink">
                          <Check size={16} className="mt-1 shrink-0 text-accent-warm" aria-hidden="true" />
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

        {/* Band 3（深浓缩炭黑 #181715 全宽暗色画廊）：9 合 1 全家桶 + 真实视觉海报陈列 */}
        <section id="ecosystem" className="bg-ink text-inverse">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-10 border-b border-white/12">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-[#E5B8B4]">
                  一次买断永久有效 · 随单送小程序 Pro 会员
                </p>
                <h2 className="font-display mt-3 text-[26px] sm:text-[38px] font-bold leading-[1.2] text-white">
                  ¥49.9 配齐 9 大 AI 技能与 36 份资料，
                  <br className="hidden sm:inline" />
                  再送 1 年小程序 Pro 会员
                </h2>
                <p className="mt-4 text-[15px] leading-[1.75] text-white/72 max-w-xl">
                  在豆包算完报价、调出资料里的预约告示图，直接同步进 OnlyNail 小程序接单沉淀。单买合计 ¥688.1（9 技能 ¥141.1 + 36 份资料 ¥199 + 1 年 Pro VIP ¥348）。
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 shrink-0">
                <Link
                  to="/assistant"
                  className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-white px-7 text-sm font-semibold text-ink transition hover:opacity-90"
                >
                  <span>查看 9 大场景与下单</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <Link
                  to="/pricing"
                  className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center rounded-full border border-white/25 px-6 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  看完整版本价格
                </Link>
              </div>
            </div>

            {/* 三张高质感实拍/信息图陈列 */}
            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-7">
              {SHOWCASE_GALLERY.map((item) => (
                <figure key={item.src} className="group flex flex-col">
                  <div className="overflow-hidden rounded-2xl bg-[#242220] ring-1 ring-white/10">
                    <img
                      src={item.src}
                      alt={item.alt}
                      width={1080}
                      height={1440}
                      loading="lazy"
                      className="w-full aspect-[3/4] object-cover object-top transition duration-300 group-hover:scale-[1.015]"
                    />
                  </div>
                  <figcaption className="mt-4">
                    <p className="text-xs font-medium text-[#E5B8B4]">{item.tag}</p>
                    <h3 className="mt-1 text-base font-semibold text-white">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-[1.65] text-white/68">
                      {item.caption}
                    </p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* Band 4（纯白 #FFFFFF）：一图看懂真实 A/B 报价差距 */}
        <section className="bg-surface border-b border-line">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-accent-warm">真实对话实测</p>
                <h2 className="font-display mt-2 text-[28px] sm:text-[36px] font-bold leading-[1.2] text-ink">
                  同样发一张立体钻款图，一轮对话少亏 ¥60–¥100
                </h2>
                <p className="mt-3 text-[15px] leading-[1.7] text-ink-muted">
                  裸问通用 AI 只给模糊区间，极易漏算卸甲与建构工时；OnlyNail 一轮拆清真实时薪，直接生成 3 版可复制微信话术。
                </p>
              </div>
              <Link
                to="/assistant"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 text-sm font-semibold text-ink hover:underline underline-offset-4"
              >
                <span>看全部 9 大场景实测</span>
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

        {/* Band 5（暖米白 #FAF9F6）：开放式顶线 2×2 排版（告别厚重方框墙） */}
        <section id="features" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-accent-warm">OnlyNail 微信小程序 · 核心永久免费</p>
              <h2 className="font-display mt-2 text-[28px] sm:text-[36px] font-bold leading-[1.2] text-ink">
                把每天最烦的 4 件接单杂事，变成体面的标准流程
              </h2>
              <p className="mt-3 text-[15px] leading-[1.7] text-ink-muted">
                不碰资金、0 抽成，客人照常微信转账给你，但从问价到复购的每一步都省心。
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

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10">
            {SAAS_MODULES.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="group flex flex-col justify-between border-t border-ink/18 pt-6 transition"
              >
                <div>
                  <span className="font-display text-lg font-bold text-ink/35 tabular-nums">
                    {item.num}
                  </span>
                  <h3 className="mt-2.5 text-xl font-bold text-ink group-hover:underline underline-offset-4">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-[15px] leading-[1.7] text-ink-muted">
                    {item.desc}
                  </p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-ink">
                  <span>查看详情</span>
                  <ArrowRight
                    size={14}
                    className="transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Band 6：真实样板间主页效果 */}
        <FlagshipShowcaseSection
          onOpenScan={(type, meta) => {
            setScanMeta(meta || null)
            setScan(type)
          }}
        />

        {/* 底部收口 */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 sm:py-24">
          <div className="rounded-[24px] sm:rounded-[28px] bg-ink p-6 sm:p-14 text-inverse">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-7">
              <div className="max-w-xl">
                <h2 className="font-display text-2xl sm:text-[34px] font-bold leading-[1.22] text-white">
                  {c.finalTitle}
                </h2>
                <p className="mt-3.5 text-[15px] leading-[1.7] text-white/75">
                  不管你正在入行避坑、想算清报价招手模，还是要把工作室升级成标准化预约体验，现在就能直接上手。
                </p>
              </div>
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 shrink-0">
                <Link
                  to="/assistant#pricing"
                  className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-white px-7 text-sm font-semibold text-ink transition hover:opacity-90"
                >
                  <span>买 ¥49.9 全家桶（赠 1 年 Pro）</span>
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
