import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  Flower2,
  NotebookPen,
  ReceiptText,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import AppPreview from '../components/AppPreview'
import ScanQrModal from '../components/ScanQrModal'
import FlagshipShowcaseSection from '../components/FlagshipShowcaseSection'
import { Meta } from '../components/Meta'
import { useLang } from '../i18n/LanguageContext'
import { recruitment } from '../content/recruitment'
import { trackFunnelEvent } from '../utils/funnel'

const icons = [Flower2, ReceiptText, CalendarDays, NotebookPen]
const CREATOR_SUBSCRIPTION_URL = `${import.meta.env.VITE_CREATOR_URL || 'https://tech.lunails.cn'}/subscription`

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
  metrics: string[]
  features: string[]
  featured?: boolean
  badgeText?: string
  isFree: boolean
}

function formatCycleLabel(billingCycle: string, isFree: boolean, isZh: boolean): string {
  const c = String(billingCycle || '').toLowerCase()
  if (isFree || c === 'free') return isZh ? '永久免费' : 'Forever'
  if (c === 'permanent') return isZh ? '永久有效' : 'Lifetime'
  if (c === 'quarterly') return isZh ? '/季' : '/qtr'
  if (c === 'yearly') return isZh ? '/年' : '/yr'
  return isZh ? '/月' : '/mo'
}

function formatYuan(value: number): string {
  const n = Math.max(0, Number(value) || 0)
  return `¥${Number.isInteger(n) ? n : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}`
}

function mapApiPlansToTiers(plans: PublicPlanApiItem[], isZh: boolean): DisplayPricingTier[] {
  return plans.map((plan) => {
    const effective = typeof plan.effectivePrice === 'number' ? plan.effectivePrice : Number(plan.price) || 0
    const original = typeof plan.originalPrice === 'number' ? plan.originalPrice : Number(plan.price) || 0
    const hasDiscount = Boolean((plan.discountActive || plan.hasDiscount) && effective < original)
    const isFree = effective <= 0 || String(plan.billingCycle || '').toLowerCase() === 'free'
    const metrics = Array.isArray(plan.metrics) && plan.metrics.length > 0
      ? plan.metrics.map((m) => m.text)
      : [
          plan.maxCustomers == null ? '活跃客户不限' : `${plan.maxCustomers} 位活跃客户`,
          plan.maxMonthlyBookings == null ? '每月预约不限' : `${plan.maxMonthlyBookings} 单/月预约`,
          plan.maxWorks == null ? '作品数量不限' : `${plan.maxWorks} 款作品上限`,
        ]
    return {
      key: plan.code || String(plan.id),
      name: plan.name,
      price: formatYuan(effective),
      originalPrice: hasDiscount ? formatYuan(original) : undefined,
      cycle: formatCycleLabel(plan.billingCycle, isFree, isZh),
      stage: plan.targetStage ? `${isZh ? '适合：' : 'For: '}${plan.targetStage}` : undefined,
      target: plan.description || '',
      metrics,
      features: Array.isArray(plan.featureLabels) ? plan.featureLabels : [],
      featured: Boolean(plan.isRecommended),
      badgeText: plan.badgeText || (plan.isRecommended ? (isZh ? '常用推荐' : 'Popular') : undefined),
      isFree,
    }
  })
}

export default function HomePage() {
  const { lang, isZh } = useLang()
  const c = recruitment[lang]
  const [scan, setScan] = useState<'try' | 'follow' | 'artist' | null>(null)
  const [scanMeta, setScanMeta] = useState<{ workTitle?: string } | null>(null)
  const [showMobileApply, setShowMobileApply] = useState(false)
  const [livePlans, setLivePlans] = useState<PublicPlanApiItem[] | null>(null)
  const hero = useRef<HTMLElement>(null)

  useEffect(() => {
    trackFunnelEvent('home_view', '/');
    ['/miniprogram-code.jpg', '/wechat-mp-qrcode.jpg'].forEach((src) => {
      const img = new Image()
      img.src = src
    })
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
    isZh && livePlans && livePlans.length > 0
      ? mapApiPlansToTiers(livePlans, isZh)
      : c.pricingTiers.map((tier) => ({
          key: tier.name,
          name: tier.name,
          price: tier.price,
          cycle: tier.cycle,
          stage: tier.stage,
          target: tier.target,
          metrics: tier.metrics,
          features: tier.features || [],
          featured: Boolean(tier.featured),
          badgeText: tier.featured ? (isZh ? '常用推荐' : 'Popular') : undefined,
          isFree: tier.price === '¥0',
        }))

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

  return (
    <div className="recruitment-site has-mobile-cta">
      <Meta />
      <a className="skip-link" href="#main">
        {isZh ? '跳到主要内容' : 'Skip to content'}
      </a>
      <NavBar />
      <main id="main">
        {/* Hero 首屏：一句话讲清工具价值 + 双按钮 + 真实界面 */}
        <section ref={hero} className="site-container hero-section">
          <div className="hero-copy">
            <p className="eyebrow">{c.eyebrow}</p>
            <h1>
              {c.title[0]}
              <br />
              <span>{c.title[1]}</span>
            </h1>
            <p className="hero-intro">{c.intro}</p>
            <div className="button-row">
              <Link to="/register" className="site-button">
                {isZh ? '免费注册使用' : 'Register Free'}
                <ArrowRight size={17} />
              </Link>
              <Link to="/demo" className="site-button secondary">
                {isZh ? '在线看演示' : 'View Demo'}
                <ArrowUpRight size={17} />
              </Link>
            </div>
            <div className="invitation-note">
              <span className="status-dot" />
              <div>
                <strong>{c.invite}</strong>
                <p>{c.inviteNote}</p>
              </div>
            </div>
          </div>
          <div className="hero-visual">
            <p className="visual-overline">
              {isZh ? '真实小程序工作台界面' : 'REAL PRODUCT SCREENS'}
            </p>
            <AppPreview />
          </div>
        </section>

        {/* 01 / 4 个核心功能 */}
        <section id="features" className="site-section site-container">
          <p className="eyebrow">01 / {isZh ? '核心功能' : 'CORE FEATURES'}</p>
          <h2>{c.scenarioTitle}</h2>
          <p className="section-intro">{c.scenarioIntro}</p>
          <div className="scenario-grid">
            {c.scenarios.map((item, i) => {
              const Icon = icons[i % icons.length]
              return (
                <article key={item.title} className="scenario-card">
                  <div className="scenario-head-row">
                    <div className="scenario-icon">
                      <Icon size={24} strokeWidth={1.5} />
                    </div>
                    <span className="scenario-index">0{i + 1}</span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.desc}</p>
                  <div className="scenario-tags">
                    {item.tags.map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        {/* 02 / 主页效果预览 */}
        <FlagshipShowcaseSection
          onOpenScan={(type, meta) => {
            setScanMeta(meta || null)
            setScan(type)
          }}
        />

        {/* 03 / 版本与价格 */}
        <section id="pricing" className="site-section site-container">
          <p className="eyebrow">{c.pricingEyebrow}</p>
          <h2>{c.pricingTitle}</h2>
          <p className="section-intro">{c.pricingIntro}</p>
          <div className="pricing-grid">
            {displayPricingTiers.map((tier) => (
              <article
                key={tier.key}
                className={`pricing-card${tier.featured ? ' pricing-card-featured' : ''}`}
              >
                <div className="pricing-card-head">
                  <h3>{tier.name}</h3>
                  {tier.badgeText ? (
                    <span className="pricing-badge">{tier.badgeText}</span>
                  ) : null}
                </div>
                <div className="pricing-price-row">
                  <strong className="pricing-price">{tier.price}</strong>
                  <span className="pricing-cycle">{tier.cycle}</span>
                  {tier.originalPrice ? (
                    <span className="pricing-cycle line-through opacity-60 ml-1">{tier.originalPrice}</span>
                  ) : null}
                </div>
                {tier.stage ? <p className="pricing-stage">{tier.stage}</p> : null}
                <p className="pricing-target">{tier.target}</p>
                <ul className="pricing-metrics">
                  {tier.metrics.map((metric) => (
                    <li key={metric}>
                      <Check size={14} strokeWidth={2.2} />
                      <span>{metric}</span>
                    </li>
                  ))}
                </ul>
                {tier.features && tier.features.length > 0 ? (
                  <div className="pricing-features">
                    {tier.features.map((feat) => (
                      <span key={feat} className="pricing-feature-tag">
                        {feat}
                      </span>
                    ))}
                  </div>
                ) : null}
                <div className="pricing-card-cta">
                  {tier.isFree ? (
                    <Link to="/register" className="site-button small w-full">
                      {isZh ? '免费注册' : 'Register Free'}
                    </Link>
                  ) : (
                    <a
                      href={CREATOR_SUBSCRIPTION_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`site-button small w-full ${tier.featured ? '' : 'secondary'}`}
                    >
                      {isZh ? `网页后台开通${tier.name}` : `Choose ${tier.name}`}
                      <ArrowUpRight size={15} />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
          <p className="pricing-footnote">{c.pricingNote}</p>
        </section>

        {/* 04 / 3 步上手与常见问题 */}
        <section id="flow" className="site-section site-container flow-faq-section">
          <div className="flow-heading">
            <p className="eyebrow">04 / {isZh ? '开始使用' : 'GETTING STARTED'}</p>
            <h2>{c.flowTitle}</h2>
            <p className="section-intro">{c.flowNote}</p>
          </div>

          <ol className="flow-steps-grid">
            {c.steps.map((step, i) => (
              <li key={step}>
                <span>0{i + 1}</span>
                <h3>{step}</h3>
              </li>
            ))}
          </ol>

          <div className="compact-faq-block">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-ink">{c.faqTitle}</h3>
              <Link
                to="/faq"
                className="text-xs text-ink-muted hover:text-ink flex items-center gap-1 min-h-[44px]"
              >
                {c.allFaq}
                <ArrowRight size={14} />
              </Link>
            </div>
            <div className="space-y-2">
              {c.faqs.slice(0, 4).map((item) => (
                <details key={item.q} className="faq-item">
                  <summary>
                    {item.q}
                    <span aria-hidden="true">+</span>
                  </summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>

          <div className="flow-cta-banner">
            <div>
              <h3>{c.finalTitle}</h3>
              <p>{c.finalIntro}</p>
            </div>
            <div className="flow-cta-actions">
              <Link to="/register" className="site-button">
                {isZh ? '免费注册使用' : 'Register Free'}
                <ArrowRight size={17} />
              </Link>
              <a
                href={CREATOR_SUBSCRIPTION_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="site-button secondary"
              >
                {isZh ? '美甲师网页后台' : 'Artist Console'}
                <ArrowUpRight size={17} />
              </a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
      {showMobileApply && !scan && (
        <div className="mobile-apply">
          <Link to="/demo" className="site-button secondary mobile-btn-half">
            <span>{isZh ? '在线看演示' : 'Demo'}</span>
          </Link>
          <Link to="/register" className="site-button mobile-btn-half">
            {isZh ? '免费注册' : 'Register Free'}
            <ArrowRight size={16} />
          </Link>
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
