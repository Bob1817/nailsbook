import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  QrCode,
  ShieldCheck,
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
    q: '免费版真的不限客户数和预约单量吗？',
    a: '是的。所有版本的核心接单能力完全一致：不限活跃客户数、不限每月预约单量、不限作品上传条数，也不抽成、不碰你的收款资金。',
  },
  {
    q: '付费版本和免费版的主要区别是什么？',
    a: '主要区别在于高清作品云相册存储容量及进阶经营权益。日常起步用免费版自带的 500MB 相册完全够用，等作品实拍和客户档案越攒越多时，再按需扩容即可。',
  },
  {
    q: '收款和定金会经过 OnlyNail 平台吗？有抽成吗？',
    a: '完全不经过，0 抽成。OnlyNail 只做报价、排班和熟客档案工具，不做在线支付也不截留资金，客人照常通过微信直接转账给你。',
  },
  {
    q: '如果以后不续费，之前存的作品和老客资料会丢失吗？',
    a: '不会删除你的客户和预约记录，你也可以随时导出自己的经营数据。仅当相册已用空间超过当前版本上限时，才需要清理旧图或扩容后继续上传新图。',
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
      badgeText: plan.badgeText || (plan.isRecommended ? '常用推荐' : undefined),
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
            badgeText: tier.featured ? '常用推荐' : undefined,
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
      name: 'OnlyNail 独立美甲师工作台',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web, WeChat Mini Program',
      url: `${siteOrigin}/pricing`,
      offers: {
        '@type': 'AggregateOffer',
        lowPrice: '0',
        priceCurrency: 'CNY',
        offerCount: displayPricingTiers.length,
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
        title="版本与价格 — 核心接单工具永久免费"
        description="OnlyNail 独立美甲师工作台透明定价：不限活跃客户数、不限每月预约单量、0 抽成不碰资金，仅高清作品云相册按需扩容。"
        keywords="OnlyNail价格,美甲预约系统收费,独立美甲师软件免费版,美甲工作台订阅"
        canonicalPath="/pricing"
        jsonLd={jsonLd}
      />
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <NavBar />

      <main id="main" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-14">
        {/* 页头 */}
        <section className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink">
            <ShieldCheck size={14} />
            <span>工具永久免费 · 0 抽成 · 相册按需扩容</span>
          </div>
          <h1 className="mt-5 text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.16] text-ink">
            {c.pricingTitle}
          </h1>
          <p className="mt-3.5 text-sm sm:text-base leading-relaxed text-ink-muted">
            {c.pricingIntro}
          </p>
        </section>

        {/* 全版本免费包含通栏 */}
        <section className="space-y-6">
          <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs font-bold text-ink shrink-0">
                全版本永久免费包含：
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

          {/* 4 档价格卡片 */}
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
                    <h2 className="text-base font-bold text-ink">{tier.name}</h2>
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
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs font-bold text-inverse transition hover:bg-action-pressed"
                    >
                      <QrCode size={14} />
                      <span>微信扫码免费用</span>
                    </button>
                  ) : (
                    <a
                      href={CREATOR_SUBSCRIPTION_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1 rounded-full px-4 text-xs font-bold transition ${
                        tier.featured
                          ? 'bg-ink text-inverse hover:bg-action-pressed'
                          : 'border border-line bg-surface text-ink hover:bg-brand-bg'
                      }`}
                    >
                      <span>网页后台开通{tier.name}</span>
                      <ArrowUpRight size={14} />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>

          <p className="text-xs text-ink-muted">{c.pricingNote}</p>
        </section>

        {/* 结构化对比表：OnlyNail vs 传统平台/连锁收银系统（GEO 可引用核心对比表） */}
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
                  <th className="py-3 px-4 font-bold text-ink">OnlyNail 免费版</th>
                  <th className="py-3 px-4 font-bold text-ink">OnlyNail 扩容版</th>
                  <th className="py-3 pl-4 font-semibold">传统平台 / 连锁收银</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                <tr>
                  <td className="py-3 pr-4 font-medium text-ink">活跃客户与月预约量</td>
                  <td className="py-3 px-4 text-ink">不限数量（永久免费）</td>
                  <td className="py-3 px-4 text-ink">不限数量</td>
                  <td className="py-3 pl-4 text-ink-muted">按门店/席位高额年费</td>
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
                <tr>
                  <td className="py-3 pr-4 font-medium text-ink">高清作品云相册空间</td>
                  <td className="py-3 px-4 text-ink">500MB（起步够用）</td>
                  <td className="py-3 px-4 text-ink">按需扩容更大高清空间</td>
                  <td className="py-3 pl-4 text-ink-muted">图片压缩严重或限制展示</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-ink">客户数据导出权</td>
                  <td className="py-3 px-4 text-ink">随时可导出</td>
                  <td className="py-3 px-4 text-ink">随时可导出</td>
                  <td className="py-3 pl-4 text-ink-muted">客户绑定平台难以带走</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* AI 助手技能包独立说明条 */}
        <section className="rounded-3xl border border-line bg-surface p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-brand-bg px-3 py-1 text-xs font-semibold text-ink">
              <Sparkles size={13} />
              <span>另一条独立产品线</span>
            </div>
            <h2 className="mt-3 text-xl font-bold text-ink">在找「OnlyNail AI 美甲师助手」技能包价格？</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              AI 美甲师助手是运行在豆包里的独立技能包，按入行评估、起步接单、报价聊单到老客维护分阶段提供，与小程序工作台分开计费、各自独立使用。
            </p>
          </div>
          <Link
            to="/assistant"
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-ink px-6 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
          >
            <span>查看 AI 助手技能包</span>
            <ArrowRight size={15} />
          </Link>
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
                先从永久免费版开始，用顺手再说
              </h2>
              <p className="mt-2 text-sm leading-relaxed opacity-85">
                微信扫码 1 分钟开通你的独立预约主页，所有接单核心功能免费不限量。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setScanOpen(true)}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-inverse px-6 py-2.5 text-sm font-bold text-ink transition hover:opacity-90"
              >
                <QrCode size={16} />
                <span>微信扫码免费用</span>
              </button>
              <Link
                to="/features"
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-full border border-inverse/30 px-5 py-2.5 text-sm font-semibold text-inverse transition hover:bg-inverse/10"
              >
                <span>先看产品功能</span>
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
        </section>
      </main>

      <SiteFooter />

      {scanOpen && <ScanQrModal type="try" onClose={() => setScanOpen(false)} />}
    </div>
  )
}
