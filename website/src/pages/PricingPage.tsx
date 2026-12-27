import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  QrCode,
  Wallet,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import ScanQrModal from '../components/ScanQrModal'
import SubscriptionWechatPayModal from '../components/SubscriptionWechatPayModal'
import { Meta } from '../components/Meta'
import { recruitment } from '../content/recruitment'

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
  planCode: string
  name: string
  price: string
  unitPrice: number
  originalPrice?: string
  originalUnitPrice?: number
  billingCycle: string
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
    key: 'bundle-3in1',
    label: '1 个月首发促销 · 推荐首选',
    name: '全周期三合一完整版',
    price: '¥39.9',
    strikePrice: '原价 ¥49.9',
    valueNote: '立省 ¥10 · 总价值 ¥400+',
    cycle: '一次买断 · 永久有效',
    summary: '一次配齐入门避坑、接单提升、开店经营全部 3 大阶段资料与全周期美甲超级助理，直赠 1 年小程序 Pro 会员。',
    features: [
      '覆盖从 0 基础学美甲到个人工作室开店盈利的全周期超级助理',
      '3 大阶段全部实战 PDF 资料、报价话术与算账清单一次领齐',
      '直赠 1 年 OnlyNail 小程序 Pro 会员（价值 ¥348/年，手机号一键激活）',
      '纯小白 3 步上手，无需折腾配置，后续版本迭代免费同步',
    ],
    ctaLabel: '限时 ¥39.9 领三合一完整版',
    to: '/assistant#pricing',
    highlighted: true,
  },
  {
    key: 'stage-single',
    label: '1 个月首发活动价 · 先用起来',
    name: '三大阶段专精单包（3 选 1）',
    price: '¥16.9',
    strikePrice: '原价 ¥19.9',
    valueNote: '同样直赠 1 年 Pro 会员',
    cycle: '单包买断 · 永久有效',
    summary: '按你当前所在阶段任选其一，先把眼下最头疼的避坑、报价或开店卡点解决掉。',
    features: [
      '入门避坑版（¥16.9）：挑工具、避开培训班坑、招手模与求职试工',
      '接单提升版（¥16.9）：看图拆工时报底价、3 版发客话术与老客复购',
      '开店经营版（¥16.9）：四线房租红线、回本测算、看房清单与同城获客',
      '同样附赠 1 年 OnlyNail 小程序 Pro 会员（同一账号限领 1 次，不可累加）',
    ],
    ctaLabel: '限时 ¥16.9 选你的阶段版本',
    to: '/assistant#pricing',
    highlighted: false,
  },
  {
    key: 'free-tools',
    label: '免登录 · 永久免费',
    name: '官网 5 款免费工具 + 小程序免费版',
    price: '¥0',
    strikePrice: '',
    valueNote: '打开即用 · 0 门槛',
    cycle: '永久免费 · 无需付费即可体验',
    summary: '先免费把日常接单和发图工具用顺手，觉得真的省时间，再决定要不要配齐超级助理。',
    features: [
      '免费用报价防亏计算器、月度排期/休假海报、店铺价目表、活动/招手模海报',
      '免费用美甲 AI 算账伴侣，支持保存高清大图直接发朋友圈或小红书',
      'OnlyNail 微信小程序核心接单功能永久免费，不限客户数与预约单量',
      '0 抽成、不碰资金、无同行比价干扰，客户 100% 沉淀在自己手里',
    ],
    ctaLabel: '先去免费用 5 款工具',
    to: '/#free-tools',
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
    q: '买了美甲超级助理，还需要单独花钱开 OnlyNail 小程序会员吗？',
    a: '不需要。无论购买首发促销 ¥39.9 的全周期三合一完整版（原价 ¥49.9），还是 ¥16.9 的任意阶段单包（原价 ¥19.9），都会免费赠送 1 年 OnlyNail 小程序 Pro 会员（价值 ¥348/年，同一小程序账号限领 1 次，不可累加）。官网微信支付填写手机号后自动激活；闲鱼/小红书下单则在专属交付页填写手机号一键激活，无需激活码。',
  },
  {
    q: '美甲超级助理和 OnlyNail 小程序可以只用其中一个吗？',
    a: '都可以。官网 5 款海报/算账工具和小程序核心接单功能都永久免费，打开或微信扫码就能直接用；美甲超级助理和阶段资料也能独立帮你避坑、报价、算房租、写文案。两者配合使用效果最好，买三合一等于把 1 年小程序 Pro 会员也一并配齐。',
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
      planCode: plan.code,
      name: plan.name,
      price: formatYuan(effective),
      unitPrice: effective,
      originalPrice: hasDiscount ? formatYuan(original) : undefined,
      originalUnitPrice: hasDiscount ? original : undefined,
      billingCycle: plan.billingCycle || 'monthly',
      cycle: formatCycleLabel(plan.billingCycle, isFree),
      stage: plan.targetStage ? `适合：${plan.targetStage}` : undefined,
      target: plan.description || '',
      storageHighlight: formatStorageHighlight(plan.maxStorageBytes, plan.metrics),
      features: Array.isArray(plan.featureLabels) ? plan.featureLabels : [],
      featured: Boolean(plan.isRecommended),
      badgeText: plan.badgeText || (plan.isRecommended ? '买助理直赠 1 年' : undefined),
      isFree,
    }
  })
}

export default function PricingPage() {
  const c = recruitment.zh
  const [livePlans, setLivePlans] = useState<PublicPlanApiItem[] | null>(null)
  const [scanOpen, setScanOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [subModalTier, setSubModalTier] = useState<DisplayPricingTier | null>(null)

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

  useEffect(() => {
    if (typeof window === 'undefined') return
    const ua = navigator.userAgent || ''
    const isMobileUa = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua)
    const mq = window.matchMedia('(max-width: 767px)')
    const sync = () => setIsMobile(isMobileUa || mq.matches)
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  const displayPricingTiers: DisplayPricingTier[] =
    livePlans && livePlans.length > 0
      ? mapApiPlansToTiers(livePlans)
      : c.pricingTiers.map((tier, idx) => {
          const storageMetric =
            (tier.metrics || []).find((m) => /MB|GB|相册|存储/i.test(m)) || '500MB 高清作品相册'
          const unitPrice = Number(String(tier.price || '0').replace(/[^\d.]/g, '')) || 0
          const fallbackCodes = ['free', 'starter', 'pro', 'studio']
          return {
            key: tier.name,
            planCode: fallbackCodes[idx] || tier.name.toLowerCase(),
            name: tier.name,
            price: tier.price,
            unitPrice,
            billingCycle: unitPrice <= 0 ? 'free' : 'monthly',
            cycle: tier.cycle,
            stage: tier.stage,
            target: tier.target,
            storageHighlight: storageMetric,
            features: tier.features || [],
            featured: Boolean(tier.featured),
            badgeText: tier.featured ? '买助理直赠 1 年' : undefined,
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
      name: 'OnlyNail 独立美甲师经营系统',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web, WeChat Mini Program, Doubao',
      url: `${siteOrigin}/pricing`,
      offers: {
        '@type': 'AggregateOffer',
        lowPrice: '0',
        highPrice: '39.9',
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
        title="版本与价格 — 美甲超级助理首发促销 & 小程序会员说明"
        description="OnlyNail 1 个月首发促销：分阶段单包限时 ¥16.9（原价 ¥19.9），全周期三合一完整版限时 ¥39.9（原价 ¥49.9），均直赠 1 年 OnlyNail 小程序 Pro VIP；官网 5 款工具与小程序接单永久免费。"
        keywords="OnlyNail价格,美甲超级助理价格,美甲预约系统收费,独立美甲师软件免费版"
        canonicalPath="/pricing"
        jsonLd={jsonLd}
      />
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <NavBar />

      <main id="main">
        {/* Band 1（暖米白 #FAF9F6）：置顶美甲超级助理 3+1 首发促销 */}
        <section id="ai-pricing" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-16 sm:pb-24 space-y-10 sm:space-y-12">
          <div className="max-w-3xl">
            <p className="text-sm font-medium text-accent-warm">
              1 个月首发促销 · 限时 ¥16.9 起 · 同样直赠 1 年 Pro 会员
            </p>
            <h1 className="font-display mt-3 text-[30px] sm:text-[44px] font-bold leading-[1.18] text-ink">
              一套价格看清全部权益，
              <br className="sm:hidden" />
              先用起来再说。
            </h1>
            <p className="mt-4 text-[15px] sm:text-base leading-[1.75] text-ink-muted">
              首发促销期间，单阶段版限时 ¥16.9（原价 ¥19.9）、全周期三合一限时 ¥39.9（原价 ¥49.9），买任意版本都送价值 ¥348 的 1 年小程序 Pro 会员；只想先用 5 款免费工具或小程序接单，核心功能永久免费。
            </p>
          </div>

          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-5">
              <div>
                <h2 className="font-display text-2xl sm:text-[30px] font-bold text-ink">
                  OnlyNail 美甲超级助理与分阶段资料（3+1）
                </h2>
                <p className="mt-1.5 text-sm text-ink-muted">
                  支持微信支付、闲鱼与小红书下单，一次买断永久有效，无后续年费。
                </p>
              </div>
              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 sm:gap-3 shrink-0">
                <Link
                  to="/assistant/orders"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-line bg-surface px-4 text-sm font-medium text-ink transition hover:bg-sand"
                >
                  已购订单查询
                </Link>
                <Link
                  to="/assistant#pricing"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-ink px-5 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
                >
                  <span>查看全部版本</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {AI_BUNDLE_TIERS.map((tier) => (
                <article
                  key={tier.key}
                  className={`flex flex-col justify-between rounded-2xl p-6 sm:p-8 ${
                    tier.highlighted
                      ? 'bg-ink text-inverse'
                      : 'border border-line bg-surface text-ink'
                  }`}
                >
                  <div>
                    <p
                      className={`text-xs font-semibold ${
                        tier.highlighted ? 'text-[#E5B8B4]' : 'text-ink-muted'
                      }`}
                    >
                      {tier.label}
                    </p>

                    <h3
                      className={`font-display mt-2.5 text-xl font-bold ${
                        tier.highlighted ? 'text-white' : 'text-ink'
                      }`}
                    >
                      {tier.name}
                    </h3>

                    <div className="mt-5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <strong
                        className={`font-display text-3xl sm:text-4xl font-bold tabular-nums ${
                          tier.highlighted ? 'text-white' : 'text-ink'
                        }`}
                      >
                        {tier.price}
                      </strong>
                      {tier.strikePrice ? (
                        <span
                          className={`text-xs font-medium tabular-nums line-through ${
                            tier.highlighted ? 'text-white/55' : 'text-ink-muted'
                          }`}
                        >
                          {tier.strikePrice}
                        </span>
                      ) : null}
                      <span
                        className={`text-xs font-medium tabular-nums ${
                          tier.highlighted ? 'text-[#E5B8B4]' : 'text-accent-warm'
                        }`}
                      >
                        {tier.valueNote}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-xs ${
                        tier.highlighted ? 'text-white/65' : 'text-ink-muted'
                      }`}
                    >
                      {tier.cycle}
                    </p>

                    <p
                      className={`mt-4 text-sm leading-[1.7] ${
                        tier.highlighted ? 'text-white/80' : 'text-ink-muted'
                      }`}
                    >
                      {tier.summary}
                    </p>

                    <ul
                      className={`mt-6 space-y-3 border-t pt-6 ${
                        tier.highlighted ? 'border-white/15' : 'border-line'
                      }`}
                    >
                      {tier.features.map((feat) => (
                        <li
                          key={feat}
                          className={`flex items-start gap-2.5 text-sm leading-[1.6] ${
                            tier.highlighted ? 'text-white/90' : 'text-ink'
                          }`}
                        >
                          <Check
                            size={15}
                            className={`mt-1 shrink-0 ${
                              tier.highlighted ? 'text-[#E5B8B4]' : 'text-accent-warm'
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
                      to={tier.to}
                      className={`inline-flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-full px-5 text-sm font-semibold transition ${
                        tier.highlighted
                          ? 'bg-white text-ink hover:opacity-90'
                          : 'border border-line bg-brand-bg text-ink hover:bg-sand'
                      }`}
                    >
                      <span>{tier.ctaLabel}</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Band 2（燕麦沙 #F2EDE4 全宽色带）：OnlyNail 微信小程序档位说明 */}
        <section id="saas-pricing" className="border-y border-line bg-sand">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 sm:py-24 space-y-8">
            <div className="max-w-3xl">
              <p className="text-sm font-medium text-accent-warm">
                OnlyNail 微信小程序
              </p>
              <h2 className="font-display mt-2 text-[26px] sm:text-[34px] font-bold leading-[1.22] text-ink">
                小程序接单永久免费，
                <br className="sm:hidden" />
                相册空间按需扩容
              </h2>
              <p className="mt-3 text-[15px] leading-[1.7] text-ink-muted">
                不限客户数、不限月预约单量、0 抽成；支持官网微信支付按手机号直接开通生效，或购买首发 ¥16.9 起美甲超级助理（三合一 ¥39.9）直接赠送 1 年 Pro 会员。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 border-y border-ink/12 py-4 text-sm text-ink">
              <span className="font-semibold text-ink-muted">全版本永久免费包含：</span>
              {FREE_CORE_GUARANTEES.map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <Check size={14} className="text-accent-warm" aria-hidden="true" />
                  <span>{item}</span>
                </span>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {displayPricingTiers.map((tier) => (
                <article
                  key={tier.key}
                  className={`flex flex-col justify-between rounded-2xl p-6 bg-surface ${
                    tier.featured ? 'ring-2 ring-ink' : 'border border-line'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-ink">{tier.name}</h3>
                      {tier.badgeText ? (
                        <span className="text-xs font-semibold text-accent-warm">
                          {tier.badgeText}
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-4 flex items-baseline gap-1 tabular-nums">
                      <strong className="font-display text-3xl font-bold text-ink">
                        {tier.price}
                      </strong>
                      <span className="text-xs text-ink-muted">{tier.cycle}</span>
                      {tier.originalPrice ? (
                        <span className="ml-1 text-xs text-ink-muted line-through">
                          {tier.originalPrice}
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-4 rounded-xl bg-brand-bg px-3.5 py-2.5">
                      <p className="text-sm font-semibold text-ink">{tier.storageHighlight}</p>
                      {tier.stage ? (
                        <p className="mt-0.5 text-xs text-ink-muted">{tier.stage}</p>
                      ) : null}
                    </div>

                    {tier.target ? (
                      <p className="mt-3 text-sm leading-[1.65] text-ink-muted">{tier.target}</p>
                    ) : null}

                    {tier.features.length > 0 ? (
                      <ul className="mt-4 space-y-2 border-t border-line pt-4">
                        {tier.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2 text-sm leading-snug text-ink">
                            <Check size={14} className="mt-1 shrink-0 text-ink-muted" aria-hidden="true" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>

                  <div className="mt-6 space-y-2">
                    {tier.isFree ? (
                      <button
                        type="button"
                        onClick={() => setScanOpen(true)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                      >
                        <QrCode size={14} aria-hidden="true" />
                        <span>微信扫码免费用</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setSubModalTier(tier)}
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#07C160] px-4 text-xs font-semibold text-white transition hover:bg-[#06AD56]"
                        >
                          <Wallet size={14} aria-hidden="true" />
                          <span>微信支付开通</span>
                        </button>
                        {tier.featured ? (
                          <Link
                            to="/assistant#pricing"
                            className="inline-flex min-h-[36px] w-full items-center justify-center rounded-full border border-line bg-brand-bg px-3 text-[11px] font-semibold text-ink transition hover:bg-sand"
                          >
                            或买 ¥16.9 起超级助理直接送 1 年 →
                          </Link>
                        ) : null}
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>

            <p className="text-sm text-ink-muted">{c.pricingNote}</p>
          </div>
        </section>

        {/* Band 3（纯白 #FFFFFF）：对比表 + FAQ + 收口 */}
        <section className="bg-surface">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-16">
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <h2 className="font-display text-2xl sm:text-[30px] font-bold leading-[1.22] text-ink">
                  OnlyNail 与传统团购平台、连锁收银的区别
                </h2>
                <p className="text-xs text-ink-muted md:hidden">左右滑动查看完整对比 →</p>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
                <table className="w-full min-w-[600px] text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-line bg-brand-bg text-ink-muted">
                      <th className="py-4 px-5 font-semibold">对比维度</th>
                      <th className="py-4 px-5 font-semibold text-ink">小程序免费版</th>
                      <th className="py-4 px-5 font-semibold text-ink">三合一完整版（首发 ¥39.9）</th>
                      <th className="py-4 px-5 font-semibold">传统平台 / 连锁收银</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    <tr>
                      <td className="py-4 px-5 font-medium text-ink">活跃客户与月预约量</td>
                      <td className="py-4 px-5 text-ink">不限数量（永久免费）</td>
                      <td className="py-4 px-5 text-ink">不限数量 + 赠 1 年 Pro 扩容</td>
                      <td className="py-4 px-5 text-ink-muted">按门店/席位高额年费</td>
                    </tr>
                    <tr>
                      <td className="py-4 px-5 font-medium text-ink">超级助理与实战资料</td>
                      <td className="py-4 px-5 text-ink-muted">含官网 5 款免费工具</td>
                      <td className="py-4 px-5 text-ink">全周期超级助理 + 3 阶段完整资料</td>
                      <td className="py-4 px-5 text-ink-muted">无经营顾问与报价话术库</td>
                    </tr>
                    <tr>
                      <td className="py-4 px-5 font-medium text-ink">交易抽成与资金流向</td>
                      <td className="py-4 px-5 text-ink">0 抽成 · 不碰资金</td>
                      <td className="py-4 px-5 text-ink">0 抽成 · 不碰资金</td>
                      <td className="py-4 px-5 text-ink-muted">平台收款抽佣或账期结算</td>
                    </tr>
                    <tr>
                      <td className="py-4 px-5 font-medium text-ink">主页同行比价干扰</td>
                      <td className="py-4 px-5 text-ink">无同行推荐 · 100% 私域</td>
                      <td className="py-4 px-5 text-ink">无同行推荐 · 100% 私域</td>
                      <td className="py-4 px-5 text-ink-muted">页面下方推送附近低价同行</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-4 mb-6">
                <h2 className="font-display text-2xl sm:text-[30px] font-bold text-ink">
                  关于收费与权益的常见问题
                </h2>
                <Link
                  to="/faq"
                  className="inline-flex min-h-[44px] items-center gap-1 text-sm font-medium text-ink-muted hover:text-ink"
                >
                  <span>全部 FAQ</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
              <div className="divide-y divide-line border-y border-line">
                {PRICING_FAQS.map((item) => (
                  <details key={item.q} className="group py-5">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-ink">
                      <span>{item.q}</span>
                      <span
                        aria-hidden="true"
                        className="text-lg font-normal text-ink-muted transition group-open:rotate-45"
                      >
                        +
                      </span>
                    </summary>
                    <p className="mt-3 text-sm sm:text-[15px] leading-[1.75] text-ink-muted max-w-3xl">
                      {item.a}
                    </p>
                  </details>
                ))}
              </div>
            </div>

            <div className="rounded-[24px] sm:rounded-[28px] bg-ink p-6 sm:p-12 text-inverse">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-7">
                <div className="max-w-xl">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold leading-[1.24] text-white">
                    趁 1 个月首发促销配齐超级助理，
                    <br className="sm:hidden" />
                    或直接扫码免费用小程序
                  </h2>
                  <p className="mt-3 text-[15px] leading-[1.7] text-white/75">
                    单阶段版限时 ¥16.9（原价 ¥19.9），全周期三合一限时 ¥39.9（原价 ¥49.9），均直赠 1 年 OnlyNail 小程序 Pro 会员。
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 shrink-0">
                  <Link
                    to="/assistant#pricing"
                    className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-ink transition hover:opacity-90"
                  >
                    <span>限时 ¥16.9 起选版本</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setScanOpen(true)}
                    className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-full border border-white/25 px-5 text-sm font-semibold text-white transition hover:bg-white/10"
                  >
                    <QrCode size={15} aria-hidden="true" />
                    <span>微信扫码免费用</span>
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
          </div>
        </section>
      </main>

      <SiteFooter />

      {scanOpen && <ScanQrModal type="try" onClose={() => setScanOpen(false)} />}
      {subModalTier && (
        <SubscriptionWechatPayModal
          plan={{
            code: subModalTier.planCode,
            name: subModalTier.name,
            unitPrice: subModalTier.unitPrice,
            originalPrice: subModalTier.originalUnitPrice,
            billingCycle: subModalTier.billingCycle,
            storageHighlight: subModalTier.storageHighlight,
          }}
          isMobile={isMobile}
          onClose={() => setSubModalTier(null)}
          onOpenMiniProgramQr={() => setScanOpen(true)}
        />
      )}
    </div>
  )
}
