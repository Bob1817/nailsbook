import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Check,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import ScanQrModal from '../components/ScanQrModal'
import { Meta } from '../components/Meta'
import { recruitment } from '../content/recruitment'

const CREATOR_SUBSCRIPTION_URL = `${import.meta.env.VITE_CREATOR_URL || 'https://tech.lunails.cn'}/subscription`
const CREATOR_CONSOLE_URL = import.meta.env.VITE_CREATOR_URL || 'https://tech.lunails.cn'

interface PublicPlanApiItem {
  id: number
  code: string
  name: string
  price: number
  originalPrice?: number
  effectivePrice?: number
  discountPrice?: number | null
  discountActive?: boolean
  hasDiscount?: boolean
  billingCycle: string
  targetStage?: string | null
  description?: string | null
  maxCustomers?: number | null
  maxMonthlyBookings?: number | null
  maxWorks?: number | null
  maxStorageBytes?: number | null
  featureLabels?: string[]
  metrics?: Array<{ key: string; label: string; value: string; text: string }>
  isRecommended?: boolean
  badgeText?: string | null
}

interface DisplayPricingTier {
  key: string
  name: string
  price: string
  originalPrice?: string
  cycle: string
  stage?: string
  target: string
  storageHighlight: string
  features: string[]
  featured?: boolean
  badgeText?: string
  isFree: boolean
}

const AI_BUNDLE_TIERS = [
  {
    key: 'bundle-9in1',
    badge: '最划算 · 强烈推荐',
    name: '9 合 1 美甲全能管家全家桶',
    price: '¥49.9',
    originalPrice: '总价值 ¥688.1',
    cycle: '一次买断 · 永久有效',
    summary: '只需点 1 下安装进豆包，覆盖从零基础入行到开店盈利的全部 9 大场景，买即赠 1 年小程序 Pro 会员。',
    features: [
      '1 个总控主技能调用全部 9 大经营场景（单买合计 ¥141.1）',
      '全套 36 份经营资料库 + H5 算账伴侣（价值 ¥199，支持一键 ZIP 打包）',
      '直赠 OnlyNail 小程序 Pro VIP 1 年兑换码（官方价 ¥29/月 = ¥348）',
      '纯小白 3 选 1 傻瓜引导，后续 v3.x 迭代免费自动生效',
    ],
    ctaLabel: '立即购买 ¥49.9 全家桶',
    to: '/assistant#pricing',
    highlighted: true,
  },
  {
    key: 'hero-single',
    badge: '按需单买 · 赠半年 VIP',
    name: '三大主推核心单品',
    price: '¥19.9 – ¥29.9',
    originalPrice: '含半年 Pro VIP（¥174）',
    cycle: '单包买断 · 永久有效',
    summary: '适合只想先解决某一个最痛卡点（报价防亏 / 开店选址 / 获客起号）的美甲师按需单购。',
    features: [
      'OnlyNail 定价与报价（¥19.9）：看图 1 轮拆工时算时薪 + 3 版发客话术',
      'OnlyNail 开店与选址（¥29.9）：四线房租红线 + 三档回本 + 看房 10 问',
      'OnlyNail 获客与运营（¥19.9）：免露脸 12 篇同城排期 + 团购防亏审计',
      '每个主推单品均含对应配套资料 + 赠 OnlyNail 小程序半年 Pro VIP',
    ],
    ctaLabel: '去挑选主推单品',
    to: '/assistant#pricing',
    highlighted: false,
  },
  {
    key: 'supporting-single',
    badge: '单项补强',
    name: '六大配套场景单品',
    price: '¥9.9 – ¥12.9',
    originalPrice: '买 3 个不如直接选全家桶',
    cycle: '单包买断 · 永久有效',
    summary: '覆盖起步避坑、招手模求职、独立攒钱、选款配胶、客户沟通与老客复购等细分场景。',
    features: [
      '入门与自学 / 进阶与求职 / 独立与过渡 / 选款与配胶（各 ¥12.9）',
      '沟通与服务 / 老客与复购（各 ¥9.9）',
      '附带对应场景手机速查图卡与可编辑表格',
      '支持官网微信支付直付、闲鱼鱼小铺与小红书个人售卖',
    ],
    ctaLabel: '查看全部 10 个技能包',
    to: '/assistant#pricing',
    highlighted: false,
  },
]

const FREE_CORE_GUARANTEES = [
  '活跃客户数不限',
  '每月预约单量不限',
  '作品上传数量不限',
  '10 秒快捷报价单',
  '0 抽成 · 不碰资金',
  '数据随时可导出',
]

const PRICING_FAQS = [
  {
    q: '买了 ¥49.9 全家桶，还需要单独花钱开 OnlyNail 小程序会员吗？',
    a: '不需要。¥49.9 全家桶已经直接附赠 1 年 OnlyNail 小程序 Pro VIP（官方标价 ¥29/月 = ¥348/年），三大主推单品也附赠半年 Pro VIP（价值 ¥174），下单后凭兑换码在微信「OnlyNail」小程序内直接激活即可。',
  },
  {
    q: 'AI 技能包和 OnlyNail 小程序可以只用其中一个吗？',
    a: '都可以。小程序核心接单工具永久免费，微信扫码就能直接用；AI 技能包导入豆包后也能独立帮你算账、报价、写文案。两者配合使用效果最好，买全家桶等于把小程序 1 年 Pro 会员也一并配齐。',
  },
  {
    q: '小程序免费版真的不限客户数和预约单量吗？',
    a: '是的。所有版本的核心接单能力完全一致：不限活跃客户数、不限每月预约单量、不限作品上传条数，也不抽成、不碰你的收款资金，客人照常通过微信直接转账给你。',
  },
  {
    q: '如果以后小程序会员不续费，之前存的作品和老客资料会丢失吗？',
    a: '不会删除你的客户和预约记录，你也可以随时导出自己的经营数据。仅当云相册已用空间超过免费版 500MB 上限时，才需要清理旧图或扩容后继续上传新图。',
  },
]

function formatCycleLabel(billingCycle: string, isFree: boolean): string {
  const c = String(billingCycle || '').toLowerCase()
  if (isFree || c === 'free') return '永久免费'
  if (c === 'permanent') return '永久有效'
  if (c === 'quarterly') return '/季'
  if (c === 'yearly') return '/年'
  return '/月'
}

function formatYuan(value: number): string {
  const n = Math.max(0, Number(value) || 0)
  return `¥${Number.isInteger(n) ? n : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}`
}

function formatStorageHighlight(bytes?: number | null, metrics?: Array<{ text: string }>): string {
  if (typeof bytes === 'number' && bytes > 0) {
    const gb = bytes / (1024 * 1024 * 1024)
    if (gb >= 1) return `${Number.isInteger(gb) ? gb : gb.toFixed(1)}GB 高清作品云相册`
    const mb = Math.round(bytes / (1024 * 1024))
    return `${mb}MB 高清作品云相册`
  }
  const storageMetric = (metrics || []).find((m) => /MB|GB|相册|存储/i.test(m.text))
  return storageMetric ? storageMetric.text : '含高清作品云相册空间'
}

function mapApiPlansToTiers(plans: PublicPlanApiItem[]): DisplayPricingTier[] {
  return plans.map((plan) => {
    const effective = typeof plan.effectivePrice === 'number' ? plan.effectivePrice : Number(plan.price) || 0
    const original = typeof plan.originalPrice === 'number' ? plan.originalPrice : Number(plan.price) || 0
    const hasDiscount = Boolean((plan.discountActive || plan.hasDiscount) && effective < original)
    const isFree = effective <= 0 || String(plan.billingCycle || '').toLowerCase() === 'free'
    return {
      key: plan.code || String(plan.id),
      name: plan.name,
      price: formatYuan(effective),
      originalPrice: hasDiscount ? formatYuan(original) : undefined,
      cycle: formatCycleLabel(plan.billingCycle, isFree),
      stage: plan.targetStage ? `适合：${plan.targetStage}` : undefined,
      target: plan.description || '',
      storageHighlight: formatStorageHighlight(plan.maxStorageBytes, plan.metrics),
      features: Array.isArray(plan.featureLabels) ? plan.featureLabels : [],
      featured: Boolean(plan.isRecommended),
      badgeText: plan.badgeText || (plan.isRecommended ? '全家桶直赠 1 年' : undefined),
      isFree,
    }
  })
}

export default function PricingPage() {
  const c = recruitment.zh
  const [livePlans, setLivePlans] = useState<PublicPlanApiItem[] | null>(null)
  const [scanOpen, setScanOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch('/api/public/subscription-plans')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data) && data.length > 0) {
          setLivePlans(data)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const displayPricingTiers: DisplayPricingTier[] =
    livePlans && livePlans.length > 0
      ? mapApiPlansToTiers(livePlans)
      : c.pricingTiers.map((tier) => {
          const storageMetric =
            (tier.metrics || []).find((m) => /MB|GB|相册|存储/i.test(m)) || '500MB 高清作品相册'
          return {
            key: tier.name,
            name: tier.name,
            price: tier.price,
            cycle: tier.cycle,
            stage: tier.stage,
            target: tier.target,
            storageHighlight: storageMetric,
            features: tier.features || [],
            featured: Boolean(tier.featured),
            badgeText: tier.featured ? '全家桶直赠 1 年' : undefined,
            isFree: tier.price === '¥0',
          }
        })

  const siteOrigin = ['https:', '', 'lunails.cn'].join('/')
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: `${siteOrigin}/` },
        { '@type': 'ListItem', position: 2, name: '版本与价格', item: `${siteOrigin}/pricing` },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'OnlyNail 美甲全周期数字化平台',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web, WeChat Mini Program, Doubao',
      url: `${siteOrigin}/pricing`,
      offers: {
        '@type': 'AggregateOffer',
        lowPrice: '0',
        highPrice: '49.9',
        priceCurrency: 'CNY',
        offerCount: AI_BUNDLE_TIERS.length + displayPricingTiers.length,
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: PRICING_FAQS.map((item) => ({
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
        title="版本与价格 — AI 技能资料包定价 & 小程序会员说明"
        description="OnlyNail 统一版本与价格：¥49.9 九合一豆包 AI 技能与 36 份资料库全家桶（直赠 1 年 OnlyNail 小程序 Pro VIP）；小程序核心接单功能永久免费、0 抽成。"
        keywords="OnlyNail价格,美甲AI技能包价格,美甲预约系统收费,独立美甲师软件免费版"
        canonicalPath="/pricing"
        jsonLd={jsonLd}
      />
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <NavBar />

      <main id="main" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-16">
        {/* 页头：统一价格说明 */}
        <section className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink">
            <ShieldCheck size={14} />
            <span>统一透明定价 · 买 AI 技能资料包即赠小程序 Pro 会员</span>
          </div>
          <h1 className="mt-5 text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.16] text-ink">
            一套价格看清全部权益，不花一分冤枉钱。
          </h1>
          <p className="mt-3.5 text-sm sm:text-base leading-relaxed text-ink-muted">
            上方为可直接购买的 <strong className="font-semibold text-ink">豆包 AI 技能包与 36 份资料库</strong> 定价（支持官网微信支付直付、闲鱼与小红书下单，买即赠小程序 Pro 会员）；页面下方为 <strong className="font-semibold text-ink">OnlyNail 小程序 SaaS</strong> 的免费权益与单独扩容参考档位。
          </p>
        </section>

        {/* 第一部分（置顶可购买区）：AI 技能包 & 36 份资料库定价 */}
        <section id="ai-pricing" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
                <Bot size={14} />
                <span>01 / 官网可直接购买 · 豆包 AI 技能与 36 份资料库</span>
              </p>
              <h2 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
                AI 技能包与全周期资料库定价
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to="/assistant/orders"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-ink transition hover:bg-active-surface"
              >
                <span>已购订单查询</span>
              </Link>
              <Link
                to="/assistant#pricing"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
              >
                <span>去挑选全部 10 个 SKU</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {AI_BUNDLE_TIERS.map((tier) => (
              <article
                key={tier.key}
                className={`flex flex-col justify-between rounded-3xl p-6 sm:p-7 ${
                  tier.highlighted
                    ? 'border-2 border-ink bg-surface shadow-sm'
                    : 'border border-line bg-surface'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                        tier.highlighted
                          ? 'bg-ink text-inverse'
                          : 'border border-line bg-brand-bg text-ink'
                      }`}
                    >
                      {tier.badge}
                    </span>
                  </div>

                  <h3 className="mt-4 text-xl font-bold tracking-tight text-ink">
                    {tier.name}
                  </h3>

                  <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <strong className="text-3xl font-extrabold tracking-tight text-ink">
                      {tier.price}
                    </strong>
                    <span className="text-xs font-medium text-ink-muted">
                      {tier.originalPrice}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-ink-muted">{tier.cycle}</p>

                  <p className="mt-3 text-xs sm:text-sm leading-relaxed text-ink-muted">
                    {tier.summary}
                  </p>

                  <ul className="mt-5 space-y-2.5 border-t border-line pt-5">
                    {tier.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-xs sm:text-sm text-ink">
                        <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-bg border border-line text-ink">
                          <Check size={10} strokeWidth={2.5} />
                        </span>
                        <span className="leading-relaxed">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7 pt-2">
                  <Link
                    to={tier.to}
                    className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full px-5 text-xs sm:text-sm font-bold transition ${
                      tier.highlighted
                        ? 'bg-ink text-inverse hover:bg-action-pressed'
                        : 'border border-line bg-brand-bg text-ink hover:bg-active-surface'
                    }`}
                  >
                    <span>{tier.ctaLabel}</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 第二部分（置底参考区）：OnlyNail 微信小程序 SaaS 档位说明（官网不直接售卖，供免费体验与扩容对照） */}
        <section id="saas-pricing" className="space-y-6 border-t border-line pt-12">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
              <Smartphone size={14} />
              <span>02 / OnlyNail 微信小程序 SaaS 权益与扩容参考（官网不单独售卖）</span>
            </p>
            <h2 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
              小程序核心接单永久免费，高阶档位买全家桶直接送
            </h2>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-ink-muted">
              以下为 OnlyNail 微信小程序官方订阅档位，用于透明展示随 AI 全家桶附赠的 Pro VIP 真实价值（¥29/月 = ¥348/年），也方便免费版用户日后在小程序或网页后台按需扩容高清云相册。
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs font-bold text-ink shrink-0">
                小程序全版本永久免费包含：
              </span>
              <div className="flex flex-wrap gap-2">
                {FREE_CORE_GUARANTEES.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full bg-brand-bg border border-line px-3 py-1 text-xs font-medium text-ink"
                  >
                    <Check size={12} strokeWidth={2.5} />
                    <span>{item}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {displayPricingTiers.map((tier) => (
              <article
                key={tier.key}
                className={`flex flex-col justify-between rounded-3xl p-6 transition ${
                  tier.featured
                    ? 'border-2 border-ink bg-surface shadow-sm'
                    : 'border border-line bg-surface'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-ink">{tier.name}</h3>
                    {tier.badgeText ? (
                      <span className="rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-semibold text-inverse">
                        {tier.badgeText}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-4 flex items-baseline gap-1">
                    <strong className="text-3xl font-extrabold tracking-tight text-ink">
                      {tier.price}
                    </strong>
                    <span className="text-xs font-medium text-ink-muted">{tier.cycle}</span>
                    {tier.originalPrice ? (
                      <span className="ml-1 text-xs text-ink-muted line-through opacity-70">
                        {tier.originalPrice}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-4 rounded-xl border border-line bg-brand-bg px-3.5 py-2.5">
                    <p className="text-xs font-bold text-ink">{tier.storageHighlight}</p>
                    {tier.stage ? (
                      <p className="mt-0.5 text-[11px] text-ink-muted">{tier.stage}</p>
                    ) : null}
                  </div>

                  {tier.target ? (
                    <p className="mt-3 text-xs leading-relaxed text-ink-muted">{tier.target}</p>
                  ) : null}

                  {tier.features.length > 0 ? (
                    <ul className="mt-4 space-y-2 border-t border-line pt-4">
                      {tier.features.map((feat) => (
                        <li key={feat} className="flex items-center gap-2 text-xs text-ink">
                          <Check size={13} strokeWidth={2.3} className="shrink-0 text-ink" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>

                <div className="mt-6 pt-2">
                  {tier.isFree ? (
                    <button
                      type="button"
                      onClick={() => setScanOpen(true)}
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs font-bold text-inverse transition hover:bg-action-pressed"
                    >
                      <QrCode size={14} />
                      <span>微信扫码免费用</span>
                    </button>
                  ) : tier.featured ? (
                    <Link
                      to="/assistant#pricing"
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-1 rounded-full bg-ink px-4 text-xs font-bold text-inverse transition hover:bg-action-pressed"
                    >
                      <Sparkles size={13} />
                      <span>买 ¥49.9 全家桶直接送 1 年</span>
                    </Link>
                  ) : (
                    <a
                      href={CREATOR_SUBSCRIPTION_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-1 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-ink transition hover:bg-brand-bg"
                    >
                      <span>小程序/后台按需扩容</span>
                      <ArrowUpRight size={13} />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>

          <p className="text-xs text-ink-muted">{c.pricingNote}</p>
        </section>

        {/* 结构化对比表 */}
        <section aria-labelledby="pricing-compare-heading" className="rounded-3xl border border-line bg-surface p-6 sm:p-8 space-y-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">TRANSPARENT COMPARISON</p>
            <h2 id="pricing-compare-heading" className="mt-1.5 text-lg sm:text-xl font-bold text-ink">
              OnlyNail 与传统团购平台 / 连锁收银系统的核心区别
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-line text-ink-muted">
                  <th className="py-3 pr-4 font-semibold">对比维度</th>
                  <th className="py-3 px-4 font-bold text-ink">OnlyNail 小程序免费版</th>
                  <th className="py-3 px-4 font-bold text-ink">¥49.9 全家桶（含 1 年 Pro）</th>
                  <th className="py-3 pl-4 font-semibold">传统平台 / 连锁收银</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                <tr>
                  <td className="py-3 pr-4 font-medium text-ink">活跃客户与月预约量</td>
                  <td className="py-3 px-4 text-ink">不限数量（永久免费）</td>
                  <td className="py-3 px-4 text-ink">不限数量 + 赠 1 年 Pro 扩容</td>
                  <td className="py-3 pl-4 text-ink-muted">按门店/席位高额年费</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-ink">经营 AI 与资料库</td>
                  <td className="py-3 px-4 text-ink-muted">仅含基础接单工具</td>
                  <td className="py-3 px-4 text-ink">9 合 1 豆包技能 + 36 份资料库</td>
                  <td className="py-3 pl-4 text-ink-muted">无经营顾问与报价话术库</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-ink">交易抽成与资金流向</td>
                  <td className="py-3 px-4 text-ink">0 抽成 · 不碰资金</td>
                  <td className="py-3 px-4 text-ink">0 抽成 · 不碰资金</td>
                  <td className="py-3 pl-4 text-ink-muted">平台收款抽佣或账期结算</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-ink">主页同行比价干扰</td>
                  <td className="py-3 px-4 text-ink">无同行推荐 · 100% 私域</td>
                  <td className="py-3 px-4 text-ink">无同行推荐 · 100% 私域</td>
                  <td className="py-3 pl-4 text-ink-muted">页面下方推送附近低价同行</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 定价常见问题 */}
        <section className="rounded-3xl border border-line bg-surface p-6 sm:p-8">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-lg sm:text-xl font-bold text-ink">关于收费与权益的常见问题</h2>
            <Link
              to="/faq"
              className="inline-flex min-h-[40px] items-center gap-1 text-xs font-semibold text-ink-muted hover:text-ink"
            >
              <span>全部 FAQ</span>
              <ArrowRight size={14} />
            </Link>
          </div>
          <div className="divide-y divide-line">
            {PRICING_FAQS.map((item) => (
              <details key={item.q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-ink">
                  <span>{item.q}</span>
                  <span
                    aria-hidden="true"
                    className="text-lg font-normal text-ink-muted transition group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-muted pr-6">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* 底部收口 */}
        <section className="rounded-3xl bg-ink p-7 sm:p-10 text-inverse">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                先挑一套趁手的 AI 技能包，或直接扫码免费用小程序
              </h2>
              <p className="mt-2 text-sm leading-relaxed opacity-85">
                ¥49.9 全家桶一次配齐 9 大场景 AI 技能、36 份资料库与 1 年 OnlyNail 小程序 Pro 会员。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/assistant#pricing"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-inverse px-6 py-2.5 text-sm font-bold text-ink transition hover:opacity-90"
              >
                <Sparkles size={15} />
                <span>去买 ¥49.9 全家桶</span>
              </Link>
              <button
                type="button"
                onClick={() => setScanOpen(true)}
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
        </section>
      </main>

      <SiteFooter />

      {scanOpen && <ScanQrModal type="try" onClose={() => setScanOpen(false)} />}
    </div>
  )
}
