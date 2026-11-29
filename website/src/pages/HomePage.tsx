import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  Flower2,
  NotebookPen,
  QrCode,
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

const icons = [Flower2, ReceiptText, CalendarDays, NotebookPen]
const CREATOR_SUBSCRIPTION_URL = `${import.meta.env.VITE_CREATOR_URL || 'https://tech.lunails.cn'}/subscription`

export default function HomePage() {
  const { lang, isZh } = useLang()
  const c = recruitment[lang]
  const [scan, setScan] = useState<'try' | 'follow' | 'artist' | null>(null)
  const [scanMeta, setScanMeta] = useState<{ workTitle?: string } | null>(null)
  const [showMobileApply, setShowMobileApply] = useState(false)
  const hero = useRef<HTMLElement>(null)

  useEffect(() => {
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
              <button
                type="button"
                className="site-button"
                onClick={() => {
                  setScanMeta(null)
                  setScan('try')
                }}
              >
                <QrCode size={17} />
                {c.scanTryBtn}
              </button>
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
            {c.pricingTiers.map((tier) => (
              <article
                key={tier.name}
                className={`pricing-card${tier.featured ? ' pricing-card-featured' : ''}`}
              >
                <div className="pricing-card-head">
                  <h3>{tier.name}</h3>
                  {tier.featured ? (
                    <span className="pricing-badge">{isZh ? '常用推荐' : 'Popular'}</span>
                  ) : null}
                </div>
                <div className="pricing-price-row">
                  <strong className="pricing-price">{tier.price}</strong>
                  <span className="pricing-cycle">{tier.cycle}</span>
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
                  {tier.price === '¥0' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setScanMeta(null)
                        setScan('try')
                      }}
                      className="site-button small w-full"
                    >
                      {isZh ? '免费注册' : 'Register Free'}
                    </button>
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
              <button
                type="button"
                className="site-button"
                onClick={() => {
                  setScanMeta(null)
                  setScan('try')
                }}
              >
                <QrCode size={17} />
                {c.scanTryBtn}
              </button>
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
          <button
            type="button"
            className="site-button mobile-btn-half"
            onClick={() => {
              setScanMeta(null)
              setScan('try')
            }}
          >
            {isZh ? '免费注册' : 'Register Free'}
            <ArrowUpRight size={16} />
          </button>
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
