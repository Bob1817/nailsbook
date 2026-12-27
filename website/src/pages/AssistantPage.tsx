import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Check,
  Copy,
  ArrowRight,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  ChevronDown,
  ShoppingBag,
  Heart,
  HelpCircle,
  History,
  UserCheck,
  Play,
  QrCode,
  ShieldCheck,
  FileSearch,
  Wallet,
  Calculator,
  FileText,
  Sparkles,
} from 'lucide-react'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import ScanQrModal from '../components/ScanQrModal'
import WechatPayBuyModal from '../components/WechatPayBuyModal'
import { Meta } from '../components/Meta'
import { ASSISTANT_CONFIG } from '../content/assistant'
import {
  getPublicAssistantConfig,
  type PublicAssistantConfig,
  type PublicAssistantSkillPackage,
} from '../services/api'
import { getSkillCardSet } from '../utils/skillCards'

function parsePriceNumber(raw: string): string {
  const trimmed = (raw || '').trim()
  return trimmed.replace(/^[¥￥]+/, '')
}

function copyToClipboard(text: string, onDone: () => void) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    navigator.clipboard
      .writeText(text)
      .then(onDone)
      .catch(() => fallbackCopy(text, onDone))
    return
  }
  fallbackCopy(text, onDone)
}

function fallbackCopy(text: string, onDone: () => void) {
  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    document.execCommand('copy')
    document.body.removeChild(textarea)
    onDone()
  } catch {
    // 静默降级
  }
}

function composePriceNote(
  originalPrice: string | undefined,
  promoNote: string | undefined,
  fallbackNote: string,
): string {
  const parts: string[] = []
  if (originalPrice) parts.push(`原价 ${originalPrice}`)
  if (promoNote) parts.push(promoNote)
  return parts.length > 0 ? parts.join(' · ') : fallbackNote
}

const QUICK_NAV = [
  { href: '#pricing', label: '选阶段版本' },
  { href: '#lifecycle', label: '从入门到开店' },
  { href: '#compare', label: 'vs 普通豆包' },
  { href: '#features', label: '能问哪些问题' },
  { href: '#guide', label: '3 步怎么用' },
  { href: '#faq', label: '常见问题' },
]

export default function AssistantPage() {
  const cfg = ASSISTANT_CONFIG
  const [remoteCfg, setRemoteCfg] = useState<PublicAssistantConfig | null>(null)
  const [activeDialogueKey, setActiveDialogueKey] = useState<'start' | 'quote' | 'studio'>('quote')
  const [selectedStage, setSelectedStage] = useState<string>('全部阶段')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0)
  const [showFollowModal, setShowFollowModal] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [wechatModalPkg, setWechatModalPkg] = useState<PublicAssistantSkillPackage | null>(null)
  const [changelogModalPkg, setChangelogModalPkg] = useState<PublicAssistantSkillPackage | null>(null)

  useEffect(() => {
    let cancelled = false
    getPublicAssistantConfig()
      .then((data) => {
        if (!cancelled) setRemoteCfg(data)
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

  const activeDialogue = useMemo(
    () => cfg.heroDialogues.find((d) => d.key === activeDialogueKey) || cfg.heroDialogues[0],
    [cfg.heroDialogues, activeDialogueKey],
  )

  const dynamicPackages = useMemo(
    () => (Array.isArray(remoteCfg?.packages) ? remoteCfg.packages : []),
    [remoteCfg?.packages],
  )

  const masterPackage = useMemo(
    () =>
      dynamicPackages.find(
        (pkg) => pkg.skillCode === 'onlynail-master' || /全家桶|9合1|全周期|三合一/.test(pkg.name),
      ) || null,
    [dynamicPackages],
  )

  const singlePackages = useMemo(
    () => (masterPackage ? dynamicPackages.filter((pkg) => pkg.id !== masterPackage.id) : dynamicPackages),
    [dynamicPackages, masterPackage],
  )

  const stageGroups = useMemo(() => {
    const order: string[] = []
    const map = new Map<string, typeof singlePackages>()
    for (const pkg of singlePackages) {
      const stageName = (pkg.stage || '阶段专精版').trim()
      if (!map.has(stageName)) {
        order.push(stageName)
        map.set(stageName, [])
      }
      map.get(stageName)!.push(pkg)
    }
    return order.map((stage) => ({
      stage,
      items: map.get(stage) || [],
    }))
  }, [singlePackages])

  const visibleStageGroups = useMemo(() => {
    if (selectedStage === '全部阶段') return stageGroups
    return stageGroups.filter((g) => g.stage === selectedStage)
  }, [stageGroups, selectedStage])

  const mergedPlans = useMemo(() => {
    return cfg.plans.map((plan) => {
      if (plan.key === 'full') {
        return {
          ...plan,
          price: remoteCfg?.proPrice || plan.price,
          priceNote: composePriceNote(
            remoteCfg?.proOriginalPrice,
            remoteCfg?.proPromoNote,
            plan.priceNote,
          ),
        }
      }
      return plan
    })
  }, [cfg.plans, remoteCfg])

  const fullFallbackPlan = useMemo(
    () => mergedPlans.find((p) => p.key === 'full') || mergedPlans[0],
    [mergedPlans],
  )

  const stageFallbackPlans = useMemo(
    () => mergedPlans.filter((p) => p.key !== 'full'),
    [mergedPlans],
  )

  const mergedPurchaseChannels = useMemo(() => {
    return cfg.purchaseChannels.map((ch) => {
      if (ch.key === 'xianyu') {
        return { ...ch, url: remoteCfg?.xianyuUrl || ch.url }
      }
      if (ch.key === 'coze') {
        return { ...ch, url: remoteCfg?.cozeUrl || ch.url }
      }
      return ch
    })
  }, [cfg.purchaseChannels, remoteCfg])

  const mergedChangelog = useMemo(() => {
    if (remoteCfg?.changelog && remoteCfg.changelog.length > 0) {
      return remoteCfg.changelog
    }
    return cfg.changelog
  }, [cfg.changelog, remoteCfg])

  const mergedFaqs = useMemo(() => {
    if (remoteCfg?.faqs && remoteCfg.faqs.length > 0) {
      return remoteCfg.faqs
    }
    return cfg.faqs
  }, [cfg.faqs, remoteCfg])

  const promoBannerNote = remoteCfg?.promoBannerNote || ''
  const xianyuAccount = remoteCfg?.xianyuAccount || ''
  const officialWechatQrUrl = remoteCfg?.officialWechatQrUrl || ''
  const trialShareQrUrl = remoteCfg?.trialShareQrUrl || ''
  const trialShareUrl = remoteCfg?.trialShareUrl || ''

  const handleCopy = (key: string, text: string) => {
    copyToClipboard(text, () => {
      setCopiedKey(key)
      setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current))
      }, 2000)
    })
  }

  const shareUrl = typeof window !== 'undefined'
    ? `${window.location.origin}${cfg.routePath}`
    : `${['https:', '', 'lunails.cn'].join('/')}${cfg.routePath}`

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: cfg.productName,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'iOS, Android, Web (豆包)',
      url: shareUrl,
      description: cfg.tagline,
      offers: {
        '@type': 'Offer',
        price: '39.9',
        priceCurrency: 'CNY',
        description: '1 个月首发促销 ¥39.9（原价 ¥49.9）全周期三合一完整版，含三阶段资料库与 1 年 OnlyNail 小程序 Pro 会员',
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: mergedFaqs.map((item) => ({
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
        title="OnlyNail 美甲超级助理 — 从入门选校、看图报价到开店选址的全周期搭档"
        description={cfg.tagline}
        keywords="美甲超级助理,美甲报价话术,美甲开店选址,美甲学徒避坑,美甲资料库,OnlyNail"
        canonicalPath={cfg.routePath}
        jsonLd={jsonLd}
      />
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>

      <NavBar />

      <main id="main">
        {/* Band 1（暖米白 #FAF9F6）：纯小白 3 秒看懂首屏 — 统一超级助理形象 + 真实对话预演 */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-8 pb-12 sm:pt-14 sm:pb-18">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-warm">
              <Sparkles size={14} aria-hidden="true" />
              <span>{cfg.eyebrow}</span>
            </p>
            <button
              type="button"
              onClick={() => handleCopy('page-link', shareUrl)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1 text-xs font-medium text-ink-muted transition hover:bg-sand hover:text-ink"
            >
              {copiedKey === 'page-link' ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedKey === 'page-link' ? '已复制本页链接' : '复制本页链接'}</span>
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* 左列：大白话价值主张与行动按钮 */}
            <div className="lg:col-span-6">
              <h1 className="font-display text-[30px] sm:text-[40px] lg:text-[44px] font-bold leading-[1.18] text-ink">
                {cfg.headline}
              </h1>
              <p className="mt-4 text-[15px] sm:text-[16px] leading-[1.78] text-ink-muted">
                {cfg.tagline}
              </p>

              <div className="mt-7 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
                <a
                  href="#pricing"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-ink px-7 text-sm font-semibold text-inverse transition hover:bg-action-pressed active:scale-[0.99]"
                >
                  <span>限时促销 ¥16.9 起 · 选你的阶段版本</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </a>
                <Link
                  to="/quote"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full border border-ink/20 bg-surface px-6 text-sm font-semibold text-ink transition hover:bg-sand"
                >
                  <FileText size={15} aria-hidden="true" />
                  <span>先免费试做美甲报价单</span>
                </Link>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted">
                <Link
                  to="/assistant/orders"
                  className="inline-flex items-center gap-1.5 font-medium text-ink-muted hover:text-ink underline-offset-4 hover:underline"
                >
                  <FileSearch size={14} aria-hidden="true" />
                  <span>已购订单查询</span>
                </Link>
                <span>·</span>
                <a
                  href="#guide"
                  className="font-medium text-ink-muted hover:text-ink underline-offset-4 hover:underline"
                >
                  看 3 步怎么装进手机
                </a>
              </div>

              <p className="mt-4 text-xs sm:text-[13px] leading-relaxed text-ink-muted">
                {cfg.subNote}
              </p>
            </div>

            {/* 右列：统一超级助理透明人像 + 可切换 3 场景真实对话预览 */}
            <div className="lg:col-span-6">
              <div className="rounded-[28px] border border-line bg-gradient-to-b from-sand/85 to-surface p-4 sm:p-5 shadow-[0_24px_56px_-28px_rgba(24,23,21,0.18)]">
                {/* 顶部助理形象展示条 */}
                <div className="flex items-end gap-4 border-b border-line/80 pb-4">
                  <div className="relative h-28 w-24 sm:h-32 sm:w-28 shrink-0 overflow-hidden rounded-2xl bg-brand-bg/80 border border-line/60 flex items-end justify-center">
                    <img
                      src="/images/persona-v4.1/mascot-halfbody-transparent.png"
                      alt="OnlyNail 美甲超级助理"
                      className="h-full w-full object-contain object-bottom"
                    />
                  </div>
                  <div className="min-w-0 flex-1 pb-1">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-accent-warm ring-1 ring-ink/10">
                      <span>资深美甲老手 × AI 超级大脑</span>
                    </div>
                    <h2 className="mt-2 text-base sm:text-lg font-bold text-ink leading-snug">
                      你好，我是你的 OnlyNail 美甲超级助理
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                      点下面 3 个常见问题，直接看我怎么帮你答：
                    </p>
                  </div>
                </div>

                {/* 3 场景切换按钮 */}
                <div className="mt-3.5 grid grid-cols-3 gap-2">
                  {cfg.heroDialogues.map((item) => {
                    const isActive = item.key === activeDialogue.key
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setActiveDialogueKey(item.key)}
                        className={`min-h-[38px] rounded-xl px-2.5 text-xs font-semibold transition ${
                          isActive
                            ? 'bg-ink text-inverse shadow-xs'
                            : 'bg-brand-bg text-ink-muted hover:text-ink border border-line'
                        }`}
                      >
                        {item.tabLabel}
                      </button>
                    )
                  })}
                </div>

                {/* 模拟真实微信/豆包对话卡片 */}
                <div className="mt-3.5 space-y-3 rounded-2xl bg-brand-bg/90 p-3.5 sm:p-4 border border-line/70">
                  {/* 用户提问气泡 */}
                  <div className="flex justify-end">
                    <div className="max-w-[90%] rounded-2xl rounded-tr-sm bg-ink px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed text-white">
                      {activeDialogue.userQuestion}
                    </div>
                  </div>

                  {/* 超级助理回复气泡 */}
                  <div className="flex items-start gap-2.5">
                    <img
                      src="/images/persona-v4.1/mascot-avatar-transparent.png"
                      alt="超级助理头像"
                      className="h-9 w-9 shrink-0 rounded-full bg-sand border border-line object-contain p-0.5"
                    />
                    <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm bg-surface p-3.5 border border-line shadow-2xs space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-accent-warm">
                          {activeDialogue.stageBadge}
                        </span>
                        <span className="text-[10px] text-ink-muted">1 轮直接出结果</span>
                      </div>
                      <p className="text-xs font-semibold text-ink leading-relaxed">
                        {activeDialogue.assistantSummary}
                      </p>
                      <ul className="space-y-1.5">
                        {activeDialogue.assistantBullets.map((line) => (
                          <li key={line} className="flex items-start gap-1.5 text-[11px] sm:text-xs leading-relaxed text-ink-muted">
                            <Check size={13} className="mt-0.5 shrink-0 text-accent-warm" aria-hidden="true" />
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="pt-1.5 border-t border-line text-[11px] text-ink-muted">
                        {activeDialogue.footnote}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 免费钩子工具引流条（零信任门槛体验） */}
          <div className="mt-8 rounded-2xl border border-line bg-surface p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sand text-ink">
                <Calculator size={18} aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-ink">
                  还没决定买不买？先免费用这 5 款美甲小工具，好用再说
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  免登录直接用：10 秒报价单、排期放假公告、店铺可打印价目表、活动招手模海报与时薪房租体检。
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                to="/quote"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
              >
                <FileText size={13} aria-hidden="true" />
                <span>10 秒报价单</span>
              </Link>
              <Link
                to="/tools/price-list"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-line bg-brand-bg px-4 text-xs font-semibold text-ink transition hover:bg-sand"
              >
                <span>店铺价目表</span>
              </Link>
              <Link
                to="/tools/schedule-poster"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-line bg-brand-bg px-4 text-xs font-semibold text-ink transition hover:bg-sand"
              >
                <span>排期放假图</span>
              </Link>
              <Link
                to="/tools/promo-poster"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-line bg-brand-bg px-4 text-xs font-semibold text-ink transition hover:bg-sand"
              >
                <span>招手模海报</span>
              </Link>
            </div>
          </div>

          <nav
            aria-label="本页目录"
            className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-5 text-sm"
          >
            {QUICK_NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="font-medium text-ink-muted hover:text-ink underline-offset-4 hover:underline transition"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </section>

        {/* Band 2（燕麦沙 #F2EDE4 全宽色带）：精简选版与下单 */}
        <section id="pricing" className="scroll-mt-20 border-y border-line bg-sand">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-accent-warm">
                同一个超级助理 · 按阶段选或一次配齐
              </p>
              <h2 className="font-display mt-2 text-[28px] sm:text-[36px] font-bold leading-[1.2] text-ink">
                选一套适合你当下阶段的版本
              </h2>
              <p className="mt-2.5 text-[15px] leading-[1.7] text-ink-muted">
                每一套都包含「分阶段 PDF 实战资料 + OnlyNail 美甲超级助理 + 1 年 OnlyNail 微信小程序 Pro 会员」，一次买断永久有效。
              </p>
              {promoBannerNote && (
                <p className="mt-3 inline-flex items-center rounded-full bg-surface px-4 py-1.5 text-xs font-semibold text-accent-warm ring-1 ring-ink/10">
                  {promoBannerNote}
                </p>
              )}
            </div>

            {dynamicPackages.length > 0 ? (
              <div className="mt-10 space-y-12">
                {/* 旗舰全周期主推卡片 */}
                {masterPackage && (() => {
                  const pkg = masterPackage
                  const effectiveXianyuUrl = (pkg.xianyuUrl || remoteCfg?.xianyuUrl || '').trim()
                  const effectiveXhsUrl = (pkg.xiaohongshuUrl || remoteCfg?.xiaohongshuUrl || '').trim()
                  const effectiveDouyinUrl = (pkg.douyinUrl || remoteCfg?.douyinUrl || '').trim()
                  const numericPrice = parsePriceNumber(pkg.price)
                  const numericOriginal = pkg.originalPrice ? parsePriceNumber(pkg.originalPrice) : ''
                  const cardSet = getSkillCardSet(pkg.skillCode, pkg.name)
                  const coverSrc = cardSet?.cover || pkg.coverImageUrl || '/images/persona-v4.1/01-cover-full-bundle.jpg'

                  return (
                    <article className="rounded-[24px] bg-surface ring-1 ring-ink/12 shadow-[0_20px_48px_-24px_rgba(24,23,21,0.22)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
                      {coverSrc && (
                        <Link
                          to={`/assistant/packages/${pkg.id}`}
                          className="lg:col-span-5 bg-brand-bg p-5 sm:p-7 flex items-center justify-center border-b lg:border-b-0 lg:border-r border-line"
                        >
                          <img
                            src={coverSrc}
                            alt={pkg.name}
                            className="w-full max-w-[380px] h-auto rounded-2xl object-contain transition duration-300 hover:scale-[1.015]"
                            loading="eager"
                          />
                        </Link>
                      )}

                      <div className={`${coverSrc ? 'lg:col-span-7' : 'lg:col-span-12'} p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6`}>
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="text-xs font-semibold text-accent-warm">
                              推荐首选 · 1 次装好陪你从入门走到开店 + 全套资料 + 1 年 Pro 会员
                            </p>
                            <div className="flex items-center gap-2">
                              {pkg.changelog && pkg.changelog.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setChangelogModalPkg(pkg)}
                                  className="inline-flex items-center gap-1 rounded-full border border-line bg-brand-bg px-2.5 py-0.5 text-[11px] font-medium text-ink-muted transition hover:text-ink"
                                >
                                  <History size={11} aria-hidden="true" />
                                  <span>更新记录</span>
                                </button>
                              )}
                              {pkg.version && (
                                <span className="text-xs text-ink-muted tabular-nums">
                                  v{pkg.version.replace(/^v/i, '')}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="mt-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-3">
                            <Link to={`/assistant/packages/${pkg.id}`}>
                              <h3 className="font-display text-2xl sm:text-3xl font-bold text-ink hover:underline underline-offset-4">
                                {pkg.name}
                              </h3>
                            </Link>
                            <div className="flex items-baseline gap-2 shrink-0 tabular-nums">
                              <span className="font-display text-3xl sm:text-4xl font-bold text-ink">
                                ¥{numericPrice}
                              </span>
                              {numericOriginal && (
                                <span className="text-sm text-ink-muted line-through">
                                  ¥{numericOriginal}
                                </span>
                              )}
                            </div>
                          </div>

                          <p className="mt-3 text-sm sm:text-[15px] leading-[1.7] text-ink-muted">
                            {pkg.description}
                          </p>

                          {pkg.implementedFeatures && pkg.implementedFeatures.length > 0 && (
                            <ul className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 border-t border-line pt-5">
                              {pkg.implementedFeatures.slice(0, 6).map((feat) => (
                                <li
                                  key={feat}
                                  className="flex items-start gap-2 text-sm leading-relaxed text-ink"
                                >
                                  <Check size={15} className="mt-1 shrink-0 text-accent-warm" aria-hidden="true" />
                                  <span>{feat}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-line pt-5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => setWechatModalPkg(pkg)}
                              className="inline-flex min-h-[48px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-full bg-[#07C160] px-5 sm:px-7 text-sm font-semibold text-white transition hover:bg-[#06AD56]"
                            >
                              <Wallet size={15} aria-hidden="true" />
                              <span>微信支付 ¥{numericPrice}</span>
                            </button>
                            {effectiveXianyuUrl && (
                              <a
                                href={effectiveXianyuUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[48px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-full bg-[#FFE600] px-5 text-sm font-bold text-[#181715] transition hover:bg-[#F2D900]"
                              >
                                <ShoppingBag size={15} aria-hidden="true" />
                                <span>闲鱼购买</span>
                                <ExternalLink size={13} aria-hidden="true" />
                              </a>
                            )}
                            {effectiveXhsUrl && (
                              <a
                                href={effectiveXhsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[48px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-full bg-[#FF2442] px-5 text-sm font-semibold text-white transition hover:bg-[#E61E3A]"
                              >
                                <Heart size={14} className="fill-white" aria-hidden="true" />
                                <span>小红书购买</span>
                                <ExternalLink size={13} aria-hidden="true" />
                              </a>
                            )}
                            {effectiveDouyinUrl && (
                              <a
                                href={effectiveDouyinUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[48px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-full bg-[#161823] px-5 text-sm font-semibold text-white transition hover:bg-[#262938]"
                              >
                                <Play size={14} className="fill-[#FE2C55] text-[#FE2C55]" aria-hidden="true" />
                                <span>抖音购买</span>
                                <ExternalLink size={13} aria-hidden="true" />
                              </a>
                            )}
                          </div>

                          <Link
                            to={`/assistant/packages/${pkg.id}`}
                            className="inline-flex min-h-[40px] items-center justify-center sm:justify-start gap-1 text-sm font-semibold text-ink-muted hover:text-ink transition"
                          >
                            <span>查看完整包含清单</span>
                            <ArrowRight size={14} aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </article>
                  )
                })()}

                {/* 单阶段 / 单项版本 */}
                {singlePackages.length > 0 && (
                  <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-ink/12 pb-4">
                      <div>
                        <h3 className="font-display text-xl sm:text-2xl font-bold text-ink">
                          或者，只选解决你眼前痛点的单阶段版本
                        </h3>
                        <p className="mt-1 text-sm text-ink-muted">
                          同样基于同一位超级助理，只配你当前最需要的方向与资料，同样赠送 1 年小程序 Pro 会员。
                        </p>
                      </div>
                      {stageGroups.length > 1 && (
                        <div className="flex flex-wrap items-center gap-2">
                          {['全部阶段', ...stageGroups.map((g) => g.stage)].map((stageLabel) => {
                            const active = selectedStage === stageLabel
                            return (
                              <button
                                key={stageLabel}
                                type="button"
                                onClick={() => setSelectedStage(stageLabel)}
                                className={`inline-flex min-h-[38px] items-center rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                                  active
                                    ? 'bg-ink text-inverse'
                                    : 'bg-surface text-ink-muted ring-1 ring-ink/10 hover:text-ink'
                                }`}
                              >
                                {stageLabel}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>

                    {visibleStageGroups.map((group) => (
                      <div key={group.stage} className="space-y-4">
                        {stageGroups.length > 1 && (
                          <div className="flex items-baseline justify-between gap-3">
                            <h4 className="text-base font-bold text-ink">{group.stage}</h4>
                            <span className="text-xs text-ink-muted tabular-nums">{group.items.length} 个</span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                          {group.items.map((pkg) => {
                            const isFree =
                              pkg.price === '0' ||
                              pkg.price === '¥0' ||
                              pkg.price === '免费' ||
                              pkg.price === '￥0'
                            const effectiveXianyuUrl = (
                              pkg.xianyuUrl ||
                              remoteCfg?.xianyuUrl ||
                              ''
                            ).trim()
                            const effectiveXhsUrl = (
                              pkg.xiaohongshuUrl ||
                              remoteCfg?.xiaohongshuUrl ||
                              ''
                            ).trim()
                            const effectiveDouyinUrl = (
                              pkg.douyinUrl ||
                              remoteCfg?.douyinUrl ||
                              ''
                            ).trim()
                            const numericPrice = parsePriceNumber(pkg.price)
                            const numericOriginal = pkg.originalPrice
                              ? parsePriceNumber(pkg.originalPrice)
                              : ''

                            const cardSet = getSkillCardSet(pkg.skillCode, pkg.name)
                            const coverSrc = cardSet?.cover || pkg.coverImageUrl || ''

                            return (
                              <article
                                key={pkg.id}
                                className="group rounded-2xl border border-line bg-surface overflow-hidden flex flex-col transition duration-200 hover:-translate-y-0.5 hover:border-ink/30"
                              >
                                {coverSrc && (
                                  <Link
                                    to={`/assistant/packages/${pkg.id}`}
                                    className="block aspect-[4/3] w-full overflow-hidden border-b border-line bg-brand-bg"
                                  >
                                    <img
                                      src={coverSrc}
                                      alt={pkg.name}
                                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                                      loading="lazy"
                                    />
                                  </Link>
                                )}

                                <div className="p-5 sm:p-6 flex-1 flex flex-col">
                                  <div className="flex items-start justify-between gap-3">
                                    <Link
                                      to={`/assistant/packages/${pkg.id}`}
                                      className="min-w-0 flex-1"
                                    >
                                      <h4 className="text-[17px] sm:text-lg font-bold tracking-tight text-ink leading-snug group-hover:underline underline-offset-4">
                                        {pkg.name}
                                      </h4>
                                    </Link>

                                    <div className="shrink-0 text-right tabular-nums">
                                      {isFree ? (
                                        <span className="inline-flex items-center rounded-full border border-line bg-brand-bg px-2.5 py-0.5 text-xs font-semibold text-ink">
                                          免费
                                        </span>
                                      ) : (
                                        <div className="flex flex-col items-end">
                                          <div className="flex items-baseline gap-0.5 text-ink">
                                            <span className="text-xs font-semibold">¥</span>
                                            <span className="font-display text-2xl font-bold leading-none">
                                              {numericPrice}
                                            </span>
                                          </div>
                                          {numericOriginal && (
                                            <span className="mt-1 text-[11px] text-ink-muted line-through leading-none">
                                              ¥{numericOriginal}
                                            </span>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  <p
                                    className="mt-2.5 flex items-center gap-1.5 text-xs text-ink-muted"
                                    title={pkg.targetAudience}
                                  >
                                    <UserCheck size={13} className="shrink-0 opacity-75" aria-hidden="true" />
                                    <span className="truncate">{pkg.targetAudience}</span>
                                  </p>

                                  <p className="mt-3 text-sm leading-[1.65] text-ink-muted whitespace-pre-line line-clamp-3">
                                    {pkg.description}
                                  </p>

                                  {pkg.implementedFeatures && pkg.implementedFeatures.length > 0 && (
                                    <ul className="mt-3.5 flex-1 space-y-1.5 border-t border-line pt-3.5">
                                      {pkg.implementedFeatures.slice(0, 3).map((feat) => (
                                        <li
                                          key={feat}
                                          className="flex items-start gap-2 text-xs leading-relaxed text-ink"
                                        >
                                          <Check
                                            size={13}
                                            className="mt-0.5 shrink-0 text-accent-warm"
                                            aria-hidden="true"
                                          />
                                          <span className="line-clamp-1">{feat}</span>
                                        </li>
                                      ))}
                                      {pkg.implementedFeatures.length > 3 && (
                                        <li className="text-xs text-ink-muted pl-5">
                                          + 另含 {pkg.implementedFeatures.length - 3} 项实用能力
                                        </li>
                                      )}
                                    </ul>
                                  )}

                                  <div className="mt-5 pt-4 border-t border-line space-y-3">
                                    <div className="flex items-center justify-between gap-2">
                                      <Link
                                        to={`/assistant/packages/${pkg.id}`}
                                        className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted transition hover:text-ink"
                                      >
                                        <span>查看详情</span>
                                        <ArrowRight
                                          size={13}
                                          className="transition-transform group-hover:translate-x-0.5"
                                          aria-hidden="true"
                                        />
                                      </Link>
                                      <div className="flex items-center gap-2">
                                        {pkg.changelog && pkg.changelog.length > 0 && (
                                          <button
                                            type="button"
                                            onClick={() => setChangelogModalPkg(pkg)}
                                            className="inline-flex items-center gap-1 rounded-full border border-line bg-brand-bg px-2.5 py-0.5 text-[11px] font-medium text-ink-muted transition hover:border-ink/40 hover:text-ink"
                                          >
                                            <History size={11} aria-hidden="true" />
                                            <span>更新记录</span>
                                          </button>
                                        )}
                                        {pkg.version && (
                                          <span className="text-[11px] text-ink-muted">
                                            {pkg.version}
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {isFree ? (
                                      <a
                                        href="#guide"
                                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                                      >
                                        <span>免费装进手机体验</span>
                                        <ArrowRight size={13} aria-hidden="true" />
                                      </a>
                                    ) : (
                                      <div className="space-y-2">
                                        <div className={`grid gap-2 ${effectiveXianyuUrl ? 'grid-cols-2' : 'grid-cols-1'}`}>
                                          <button
                                            type="button"
                                            onClick={() => setWechatModalPkg(pkg)}
                                            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-[#07C160] px-3 text-xs font-semibold text-white transition hover:bg-[#06AD56]"
                                          >
                                            <Wallet size={13} aria-hidden="true" />
                                            <span>微信支付</span>
                                          </button>
                                          {effectiveXianyuUrl && (
                                            <a
                                              href={effectiveXianyuUrl}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-[#FFE600] px-3 text-xs font-bold text-[#181715] transition hover:bg-[#F2D900]"
                                            >
                                              <ShoppingBag size={13} aria-hidden="true" />
                                              <span>闲鱼购买</span>
                                            </a>
                                          )}
                                        </div>
                                        {(effectiveXhsUrl || effectiveDouyinUrl) && (
                                          <div className={`grid gap-2 ${effectiveXhsUrl && effectiveDouyinUrl ? 'grid-cols-2' : 'grid-cols-1'}`}>
                                            {effectiveXhsUrl && (
                                              <a
                                                href={effectiveXhsUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-[#FFC7D0] bg-[#FFF1F3] px-3 text-xs font-semibold text-[#C8142E] transition hover:border-[#FF2442] hover:bg-[#FF2442] hover:text-white"
                                              >
                                                <Heart size={12} aria-hidden="true" />
                                                <span>小红书购买</span>
                                              </a>
                                            )}
                                            {effectiveDouyinUrl && (
                                              <a
                                                href={effectiveDouyinUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full bg-[#161823] px-3 text-xs font-semibold text-white transition hover:bg-[#262938]"
                                              >
                                                <Play size={11} className="fill-[#FE2C55] text-[#FE2C55]" aria-hidden="true" />
                                                <span>抖音购买</span>
                                              </a>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </article>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* 静态 3+1 精简方案兜底展示（1 全周期主推 + 3 阶段单品） */
              <div className="mt-10 space-y-8">
                {fullFallbackPlan && (
                  <article className="rounded-[24px] bg-surface ring-1 ring-ink/12 shadow-[0_20px_48px_-24px_rgba(24,23,21,0.22)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
                    {fullFallbackPlan.cover && (
                      <div className="lg:col-span-5 bg-brand-bg p-5 sm:p-7 flex items-center justify-center border-b lg:border-b-0 lg:border-r border-line">
                        <img
                          src={fullFallbackPlan.cover}
                          alt={fullFallbackPlan.name}
                          className="w-full max-w-[360px] h-auto rounded-2xl object-contain"
                        />
                      </div>
                    )}
                    <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
                      <div>
                        {fullFallbackPlan.badge && (
                          <p className="text-xs font-semibold text-accent-warm">
                            {fullFallbackPlan.badge}
                          </p>
                        )}
                        <div className="mt-2.5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                          <h3 className="font-display text-2xl sm:text-3xl font-bold text-ink">
                            {fullFallbackPlan.name}
                          </h3>
                          <div className="flex items-baseline gap-2 tabular-nums">
                            <strong className="font-display text-3xl sm:text-4xl font-bold text-ink">
                              {fullFallbackPlan.price}
                            </strong>
                            {fullFallbackPlan.originalPrice && (
                              <span className="text-sm text-ink-muted line-through">
                                {fullFallbackPlan.originalPrice}
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="mt-1.5 text-xs text-ink-muted">{fullFallbackPlan.priceNote}</p>
                        <p className="mt-3 text-sm leading-[1.7] text-ink-muted">
                          {fullFallbackPlan.summary}
                        </p>
                        <ul className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-line pt-5">
                          {fullFallbackPlan.features.map((item) => (
                            <li key={item} className="flex items-start gap-2 text-sm text-ink">
                              <Check size={15} className="mt-1 shrink-0 text-accent-warm" aria-hidden="true" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <a
                        href="#purchase"
                        className="inline-flex min-h-[48px] w-full sm:w-auto sm:self-start items-center justify-center gap-1.5 rounded-full bg-ink px-7 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
                      >
                        <span>{fullFallbackPlan.ctaLabel}</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </a>
                    </div>
                  </article>
                )}

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                  {stageFallbackPlans.map((plan) => (
                    <article
                      key={plan.key}
                      className="rounded-2xl border border-line bg-surface overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        {plan.cover && (
                          <div className="aspect-square w-full bg-brand-bg border-b border-line overflow-hidden">
                            <img
                              src={plan.cover}
                              alt={plan.name}
                              className="h-full w-full object-cover"
                              loading="lazy"
                            />
                          </div>
                        )}
                        <div className="p-6">
                          {plan.badge && (
                            <p className="text-xs font-semibold text-accent-warm">{plan.badge}</p>
                          )}
                          <div className="mt-2 flex items-baseline justify-between gap-2">
                            <h3 className="font-display text-xl font-bold text-ink">{plan.name}</h3>
                            <div className="flex items-baseline gap-1.5 shrink-0 tabular-nums">
                              <strong className="font-display text-2xl font-bold text-ink">
                                {plan.price}
                              </strong>
                              {plan.originalPrice && (
                                <span className="text-xs text-ink-muted line-through">
                                  {plan.originalPrice}
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="mt-1 text-xs text-ink-muted">{plan.priceNote}</p>
                          <p className="mt-3 text-sm leading-[1.7] text-ink-muted">{plan.summary}</p>
                          <ul className="mt-4 space-y-2 border-t border-line pt-4">
                            {plan.features.map((item) => (
                              <li key={item} className="flex items-start gap-2 text-xs leading-relaxed text-ink">
                                <Check size={14} className="mt-0.5 shrink-0 text-accent-warm" aria-hidden="true" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                      <div className="px-6 pb-6">
                        <a
                          href="#purchase"
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border border-line bg-brand-bg px-5 text-xs font-semibold text-ink transition hover:bg-sand"
                        >
                          <span>{plan.ctaLabel}</span>
                          <ArrowRight size={14} aria-hidden="true" />
                        </a>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Band 3（深浓缩炭黑 #181715 全宽暗色带）：全生命周期陪伴轴 + 直接问普通豆包 vs OnlyNail 对比 */}
        <section id="lifecycle" className="scroll-mt-20 bg-ink text-inverse">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-16">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-[#E5B8B4]">
                  一个长期陪你成长的美甲事业伙伴
                </p>
                <h2 className="font-display mt-2.5 text-[28px] sm:text-[38px] font-bold leading-[1.2] text-white">
                  从小白选学校，到接单聊报价，再到独立开店——一直都是它陪着你
                </h2>
                <p className="mt-3.5 text-[15px] leading-[1.75] text-white/75">
                  不是冷冰冰的问答机器，也不用记十几个花哨角色。细节能帮你抠到一句微信怎么回，大局能帮你算清房租红线和本地竞争打法。
                </p>
              </div>
              <img
                src="/images/persona-v4.1/mascot-avatar-transparent.png"
                alt="OnlyNail 美甲超级助理"
                className="h-24 w-24 sm:h-28 sm:w-28 shrink-0 rounded-3xl bg-white/10 p-1.5 object-contain ring-1 ring-white/15"
              />
            </div>

            {/* 三阶段成长陪伴卡片 */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {cfg.audiences.map((item) => (
                <article
                  key={item.title}
                  className="rounded-2xl bg-white/[0.06] p-6 ring-1 ring-white/12 flex flex-col justify-between gap-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#E5B8B4]">{item.tag}</p>
                      <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white/80">
                        {item.stageName}
                      </span>
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-white leading-snug">{item.title}</h3>
                    <p className="mt-2 text-xs sm:text-sm leading-relaxed text-white/70">{item.summary}</p>

                    <div className="mt-4 space-y-2 rounded-xl bg-white/[0.05] p-3 text-xs leading-relaxed text-white/85">
                      <p>{item.microLabel}</p>
                      <p className="border-t border-white/10 pt-2">{item.macroLabel}</p>
                    </div>
                  </div>

                  <ul className="space-y-2 border-t border-white/10 pt-4">
                    {item.points.map((point) => (
                      <li key={point} className="flex items-start gap-2 text-xs sm:text-sm text-white/85">
                        <Check size={14} className="mt-1 shrink-0 text-[#E5B8B4]" aria-hidden="true" />
                        <span className="leading-relaxed">{point}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>

            {/* 直接问普通豆包 vs OnlyNail 超级助理 3 点直白对比 */}
            <div id="compare" className="scroll-mt-20 border-t border-white/12 pt-14 space-y-6">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-[#E5B8B4]">为什么要买 OnlyNail？</p>
                <h2 className="font-display mt-2 text-[26px] sm:text-[34px] font-bold leading-[1.2] text-white">
                  直接问普通豆包 vs OnlyNail 美甲超级助理
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {cfg.comparisons.map((row) => (
                  <article
                    key={row.dimension}
                    className="rounded-2xl bg-white/[0.05] p-5 ring-1 ring-white/10 space-y-4"
                  >
                    <h3 className="text-base font-bold text-white">{row.dimension}</h3>
                    <div className="space-y-2.5 text-xs sm:text-[13px] leading-relaxed">
                      <div className="rounded-xl bg-black/30 p-3 text-white/65">
                        <span className="block text-[11px] font-semibold text-white/50 mb-1">
                          直接问普通豆包
                        </span>
                        {row.rawDoubao}
                      </div>
                      <div className="rounded-xl bg-[#2A2622] p-3 text-white ring-1 ring-[#E5B8B4]/30">
                        <span className="block text-[11px] font-semibold text-[#E5B8B4] mb-1">
                          OnlyNail 美甲超级助理
                        </span>
                        {row.onlynailAssistant}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Band 4（纯白 #FFFFFF）：A/B 报价实测图 + 同一个超级助理 9 大高频难题 */}
        <section className="bg-surface border-b border-line">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-20">
            <div>
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-accent-warm">实测对比</p>
                <h2 className="font-display mt-2 text-[28px] sm:text-[36px] font-bold leading-[1.2] text-ink">
                  同一张立体钻款图，1 轮对话少亏 ¥60–¥100
                </h2>
                <p className="mt-2.5 text-[15px] leading-[1.7] text-ink-muted">
                  直接问普通 AI 很容易漏算卸甲和建构工时；OnlyNail 超级助理 1 轮拆清工时与真实时薪，直接给你能发客人的微信话术。
                </p>
              </div>
              <figure className="mt-8 overflow-hidden rounded-2xl border border-line bg-brand-bg">
                <img
                  src="/images/ab-compare-quote.png"
                  alt="同一道美甲报价真题实测对比：OnlyNail 一轮拆清卸甲、建构、钻饰工时并直接给发客话术"
                  width={1280}
                  height={1000}
                  loading="lazy"
                  className="block w-full h-auto"
                />
              </figure>
            </div>

            {/* 9 大高频难题 */}
            <div id="features" className="scroll-mt-20">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-accent-warm">同一个超级助理 · 随时可问</p>
                <h2 className="font-display mt-2 text-[28px] sm:text-[36px] font-bold leading-[1.2] text-ink">
                  日常最头疼的 9 件美甲事，都能直接问它
                </h2>
                <p className="mt-2.5 text-[15px] leading-[1.7] text-ink-muted">
                  点下面任意问题旁的「复制」，看看平时怎么像聊天一样问它就行。
                </p>
              </div>

              <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                {cfg.features.map((feat) => (
                  <article
                    key={feat.key}
                    className="flex flex-col justify-between border-t border-ink/15 pt-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-base font-bold text-ink/35 tabular-nums">
                          {feat.index}
                        </span>
                        <span className="rounded-full bg-brand-bg border border-line px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                          {feat.stageTag}
                        </span>
                      </div>
                      <h3 className="mt-2 text-lg font-bold text-ink">{feat.title}</h3>
                      <p className="mt-2 text-sm leading-[1.7] text-ink-muted">{feat.summary}</p>
                    </div>
                    <div className="mt-4 rounded-xl bg-brand-bg p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-ink-muted">这样问它就行</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(`feat-${feat.key}`, feat.examplePrompt)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:underline"
                        >
                          {copiedKey === `feat-${feat.key}` ? <Check size={12} /> : <Copy size={12} />}
                          <span>{copiedKey === `feat-${feat.key}` ? '已复制' : '复制'}</span>
                        </button>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink">「{feat.examplePrompt}」</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Band 5（暖米白 #FAF9F6）：3 步怎么用、常用问法、购买入口、FAQ 与更新日志 */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-20">
          {/* 使用说明 */}
          <div id="guide" className="scroll-mt-20 space-y-10">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-accent-warm">纯小白 3 步上手</p>
              <h2 className="font-display mt-2 text-[28px] sm:text-[36px] font-bold leading-[1.2] text-ink">
                不用懂电脑、不用学写提示词，手机 3 步就能用
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              {cfg.installSteps.map((s) => (
                <div key={s.step} className="border-t border-ink/15 pt-5">
                  <span className="font-display text-2xl font-bold text-ink/30 tabular-nums">
                    {s.step}
                  </span>
                  <h3 className="mt-2 text-lg font-bold text-ink">{s.title}</h3>
                  <p className="mt-2 text-sm leading-[1.7] text-ink-muted">{s.detail}</p>
                </div>
              ))}
            </div>

            {/* 体验版与免费工具入口 */}
            <div className="rounded-2xl border border-line bg-surface p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center gap-6">
              {trialShareQrUrl && (
                <img
                  src={trialShareQrUrl}
                  alt="免费体验版导入二维码"
                  className="h-32 w-32 shrink-0 rounded-xl border border-line bg-surface object-contain p-1.5"
                />
              )}
              <div className="flex-1 space-y-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-warm">
                  <ShieldCheck size={14} aria-hidden="true" />
                  <span>想先试手感？免费工具和体验版都能直接用</span>
                </p>
                <p className="text-sm leading-[1.7] text-ink-muted">
                  购买任意付费版本均赠 1 年 OnlyNail 微信小程序 Pro 会员（同一账号不可累加）；下单填好手机号后，打开微信顶部搜「OnlyNail」进入小程序登录即可自动生效。
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {trialShareUrl ? (
                    <a
                      href={trialShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-ink px-5 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                    >
                      <span>打开免费体验版导入链接</span>
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  ) : !trialShareQrUrl ? (
                    <button
                      type="button"
                      onClick={() => setShowFollowModal(true)}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-ink px-5 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                    >
                      <QrCode size={14} aria-hidden="true" />
                      <span>扫码联系官方领体验版</span>
                    </button>
                  ) : null}
                  <Link
                    to="/quote"
                    className="inline-flex min-h-[42px] items-center gap-1 text-xs font-semibold text-ink hover:underline underline-offset-4"
                  >
                    <span>先用免费 10 秒报价单</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                  <Link
                    to="/tools/companion"
                    className="inline-flex min-h-[42px] items-center gap-1 text-xs font-semibold text-ink-muted hover:text-ink hover:underline underline-offset-4"
                  >
                    <span>免费测时薪与房租</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>

            {/* 第一句话 & 永久有效说明 */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-5 rounded-2xl border border-line bg-surface p-6 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-ink">
                    <MessageSquare size={16} aria-hidden="true" />
                    <span>装好后的第一句话</span>
                  </div>
                  <p className="mt-2 text-xs text-ink-muted">
                    复制下面这句发给它，把方括号里的字换成你的情况就行：
                  </p>
                  <p className="mt-4 rounded-xl bg-brand-bg p-4 text-sm leading-[1.7] text-ink">
                    「{cfg.firstSentence}」
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('first-sentence', cfg.firstSentence)}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                >
                  {copiedKey === 'first-sentence' ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedKey === 'first-sentence' ? '已复制第一句话' : '一键复制第一句话'}</span>
                </button>
              </div>

              <div className="lg:col-span-7 rounded-2xl border border-line bg-surface p-6">
                <div className="flex items-center gap-2 text-sm font-bold text-ink">
                  <RefreshCw size={16} aria-hidden="true" />
                  <span>关于更新与永久有效</span>
                </div>
                <ol className="mt-4 space-y-3.5">
                  {cfg.updateMethod.map((stepText, idx) => (
                    <li key={stepText} className="flex items-start gap-3 text-sm leading-[1.7] text-ink-muted">
                      <span className="font-display text-base font-bold text-ink/40 tabular-nums shrink-0">
                        0{idx + 1}
                      </span>
                      <span>{stepText}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* 常用问法 6 条 */}
            <div>
              <h3 className="text-lg font-bold text-ink">日常高频问法（点击即可复制）</h3>
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {cfg.commonCommands.map((cmd) => {
                  const key = `cmd-${cmd.category}`
                  return (
                    <div
                      key={cmd.category}
                      className="rounded-2xl border border-line bg-surface p-5 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-accent-warm">
                            {cmd.category}
                          </span>
                          <span className="text-xs text-ink-muted">· {cmd.label}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(key, cmd.prompt)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-line bg-brand-bg px-3 text-xs font-semibold text-ink transition hover:bg-sand"
                        >
                          {copiedKey === key ? <Check size={12} /> : <Copy size={12} />}
                          <span>{copiedKey === key ? '已复制' : '复制'}</span>
                        </button>
                      </div>
                      <p className="text-sm leading-relaxed text-ink">{cmd.prompt}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* 购买渠道 */}
          {(() => {
            const xianyuCh = mergedPurchaseChannels.find((c) => c.key === 'xianyu')
            const globalXianyuUrl = (xianyuCh?.url || remoteCfg?.xianyuUrl || '').trim()
            const globalXhsUrl = (remoteCfg?.xiaohongshuUrl || '').trim()
            const globalDouyinUrl = (remoteCfg?.douyinUrl || '').trim()
            const channelCount =
              1 +
              (globalXianyuUrl ? 1 : 0) +
              (globalXhsUrl ? 1 : 0) +
              (globalDouyinUrl ? 1 : 0)
            const gridColsClass =
              channelCount >= 4
                ? 'md:grid-cols-2 lg:grid-cols-4'
                : channelCount === 3
                  ? 'md:grid-cols-3'
                  : channelCount === 2
                    ? 'md:grid-cols-2'
                    : 'md:grid-cols-1 max-w-xl'
            return (
              <div id="purchase" className="scroll-mt-20 border-t border-line pt-14">
                <div className="max-w-2xl">
                  <h2 className="font-display text-2xl sm:text-[30px] font-bold text-ink">官方购买与关注渠道</h2>
                  <p className="mt-2 text-sm sm:text-[15px] text-ink-muted">
                    全渠道同价同权益；购买任意版本均附赠对应阶段 PDF 资料与 1 年 OnlyNail 微信小程序 Pro 会员。
                  </p>
                </div>

                <div className={`mt-6 grid grid-cols-1 gap-5 ${gridColsClass}`}>
                  <article className="rounded-2xl border border-[#B7EBC8] bg-surface p-6 sm:p-7 flex flex-col justify-between">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B7EBC8] bg-[#ECFDF3] px-2.5 py-0.5 text-xs font-semibold text-[#067A3D]">
                        <Wallet size={12} className="text-[#07C160]" aria-hidden="true" />
                        <span>官网直购 · 秒发交付页</span>
                      </span>
                      <h3 className="mt-3 text-xl font-bold text-ink">微信支付直购</h3>
                      <p className="mt-2.5 text-sm leading-[1.7] text-ink-muted">
                        微信扫码或手机直接支付，付款成功立即打开交付页拿到超级助理与资料，并按手机号自动激活 1 年小程序 Pro 会员。
                      </p>
                    </div>
                    <div className="mt-6">
                      {masterPackage ? (
                        <button
                          type="button"
                          onClick={() => setWechatModalPkg(masterPackage)}
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#07C160] px-5 text-sm font-semibold text-white transition hover:bg-[#06AD56]"
                        >
                          <Wallet size={15} aria-hidden="true" />
                          <span>微信支付获取全周期版</span>
                        </button>
                      ) : (
                        <a
                          href="#pricing"
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#07C160] px-5 text-sm font-semibold text-white transition hover:bg-[#06AD56]"
                        >
                          <Wallet size={15} aria-hidden="true" />
                          <span>回到上方选版本</span>
                        </a>
                      )}
                    </div>
                  </article>

                  {globalXianyuUrl && (
                    <article className="rounded-2xl border border-[#F5E16B] bg-surface p-6 sm:p-7 flex flex-col justify-between">
                      <div>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5E16B] bg-[#FFFBE6] px-2.5 py-0.5 text-xs font-semibold text-[#6B5800]">
                          <ShoppingBag size={12} className="text-[#181715]" aria-hidden="true" />
                          <span>平台担保 · 同价同权益</span>
                        </span>
                        <h3 className="mt-3 text-xl font-bold text-ink">
                          {xianyuCh?.name || '闲鱼官方店'}
                        </h3>
                        <p className="mt-2.5 text-sm leading-[1.7] text-ink-muted">
                          {xianyuCh?.description}
                        </p>
                        {xianyuAccount && (
                          <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[#F5E16B] bg-[#FFFBE6] px-3.5 py-2 text-xs">
                            <span className="text-[#6B5800]">闲鱼号：</span>
                            <span className="font-semibold text-[#181715]">{xianyuAccount}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy('xianyu-id', xianyuAccount)}
                              className="inline-flex items-center gap-1 font-semibold text-[#181715] hover:underline"
                            >
                              {copiedKey === 'xianyu-id' ? <Check size={11} /> : <Copy size={11} />}
                              <span>{copiedKey === 'xianyu-id' ? '已复制' : '复制'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="mt-6">
                        <a
                          href={globalXianyuUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#FFE600] px-5 text-sm font-bold text-[#181715] transition hover:bg-[#F2D900]"
                        >
                          <ShoppingBag size={15} aria-hidden="true" />
                          <span>直达闲鱼官方店</span>
                          <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      </div>
                    </article>
                  )}

                  {globalXhsUrl && (
                    <article className="rounded-2xl border border-[#FFC7D0] bg-surface p-6 sm:p-7 flex flex-col justify-between">
                      <div>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFC7D0] bg-[#FFF1F3] px-2.5 py-0.5 text-xs font-semibold text-[#C8142E]">
                          <Heart size={12} className="fill-[#FF2442] text-[#FF2442]" aria-hidden="true" />
                          <span>干货更新 · 店铺直购</span>
                        </span>
                        <h3 className="mt-3 text-xl font-bold text-ink">小红书官方号 & 店铺</h3>
                        <p className="mt-2.5 text-sm leading-[1.7] text-ink-muted">
                          关注小红书看美甲报价拆解、开店算账实测与版本更新动态；也可在小红书店铺直接拍下。
                        </p>
                      </div>
                      <div className="mt-6">
                        <a
                          href={globalXhsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#FF2442] px-5 text-sm font-semibold text-white transition hover:bg-[#E61E3A]"
                        >
                          <Heart size={14} className="fill-white" aria-hidden="true" />
                          <span>直达小红书主页 / 店铺</span>
                          <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      </div>
                    </article>
                  )}

                  {globalDouyinUrl && (
                    <article className="rounded-2xl border border-[#161823]/20 bg-surface p-6 sm:p-7 flex flex-col justify-between">
                      <div>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#161823]/15 bg-[#161823]/5 px-2.5 py-0.5 text-xs font-semibold text-[#161823]">
                          <Play size={11} className="fill-[#FE2C55] text-[#FE2C55]" aria-hidden="true" />
                          <span>视频演示 · 橱窗直购</span>
                        </span>
                        <h3 className="mt-3 text-xl font-bold text-ink">抖音官方号 & 橱窗</h3>
                        <p className="mt-2.5 text-sm leading-[1.7] text-ink-muted">
                          在抖音看完整视频实操演示与案例拆解，也可直接进入官方抖音橱窗拍下，同享专属交付页与 1 年小程序 Pro 会员。
                        </p>
                      </div>
                      <div className="mt-6">
                        <a
                          href={globalDouyinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#161823] px-5 text-sm font-semibold text-white transition hover:bg-[#262938]"
                        >
                          <Play size={14} className="fill-[#FE2C55] text-[#FE2C55]" aria-hidden="true" />
                          <span>直达抖音主页 / 橱窗</span>
                          <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      </div>
                    </article>
                  )}
                </div>
              </div>
            )
          })()}

          {/* 常见问题 */}
          <div id="faq" className="scroll-mt-20 border-t border-line pt-14">
            <h2 className="font-display text-2xl sm:text-[30px] font-bold text-ink">常见问题与能力边界</h2>

            <div className="mt-6 divide-y divide-line border-y border-line">
              {mergedFaqs.map((item, idx) => {
                const isOpen = openFaqIndex === idx
                return (
                  <div key={item.q} className="py-1">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 py-4 text-left"
                    >
                      <span className="flex items-center gap-2.5 text-[15px] font-semibold text-ink">
                        <HelpCircle size={16} className="shrink-0 text-ink-muted" aria-hidden="true" />
                        <span>{item.q}</span>
                      </span>
                      <ChevronDown
                        size={18}
                        className={`shrink-0 text-ink-muted transition-transform ${isOpen ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div className="pb-5 pl-6 text-sm sm:text-[15px] leading-[1.75] text-ink-muted max-w-3xl">
                        {item.a}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* 更新日志 */}
          <div id="changelog" className="scroll-mt-20 border-t border-line pt-14">
            <h2 className="font-display text-2xl sm:text-[28px] font-bold text-ink">版本更新日志</h2>
            <div className="mt-6 space-y-6">
              {mergedChangelog.map((entry) => (
                <article
                  key={`${entry.version}-${entry.date}`}
                  className="border-l-2 border-ink/20 pl-5"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-display text-base font-bold text-ink">
                      {entry.version}
                    </span>
                    <time className="text-xs text-ink-muted" dateTime={entry.date}>
                      {entry.date}
                    </time>
                    {entry.tag && (
                      <span className="text-xs font-semibold text-accent-warm">
                        · {entry.tag}
                      </span>
                    )}
                  </div>
                  <ul className="mt-2.5 space-y-1.5">
                    {entry.changes.map((line) => (
                      <li key={line} className="text-sm leading-[1.7] text-ink-muted">
                        · {line}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>

          {/* 底部收口 */}
          <div className="rounded-[24px] sm:rounded-[28px] bg-ink p-6 sm:p-12 text-inverse flex flex-col md:flex-row md:items-center md:justify-between gap-7">
            <div className="flex items-center gap-4 max-w-xl">
              <img
                src="/images/persona-v4.1/mascot-avatar-transparent.png"
                alt="OnlyNail 美甲超级助理"
                className="hidden sm:block h-16 w-16 shrink-0 rounded-2xl bg-white/10 p-1 object-contain"
              />
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold leading-[1.24] text-white">
                  纯小白怕不会装、不会用？
                </h2>
                <p className="mt-2 text-[15px] leading-[1.7] text-white/75">
                  客服 1 对 1 协助教会装进手机豆包、打开配套 PDF 资料，并帮你激活 OnlyNail 微信小程序 Pro 会员。
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 shrink-0">
              {officialWechatQrUrl ? (
                <div className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-2.5">
                  <img
                    src={officialWechatQrUrl}
                    alt="官方微信二维码"
                    className="h-14 w-14 rounded-lg bg-white object-cover"
                  />
                  <div className="text-xs">
                    <p className="font-semibold text-white">官方微信客服</p>
                    <p className="mt-0.5 text-white/70">扫码协助上手</p>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowFollowModal(true)}
                  className="inline-flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-full bg-white px-6 text-sm font-semibold text-ink transition hover:opacity-90"
                >
                  <QrCode size={15} aria-hidden="true" />
                  <span>联系官方公众号</span>
                </button>
              )}
              <Link
                to="/quote"
                className="inline-flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-full border border-white/25 px-5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                <span>先用免费报价单</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />

      {showFollowModal && <ScanQrModal type="follow" onClose={() => setShowFollowModal(false)} />}
      {wechatModalPkg && (
        <WechatPayBuyModal
          pkg={wechatModalPkg}
          isMobile={isMobile}
          onClose={() => setWechatModalPkg(null)}
          onSwitchToXianyu={
            (wechatModalPkg.xianyuUrl || remoteCfg?.xianyuUrl || '').trim()
              ? () => {
                  const url = (wechatModalPkg.xianyuUrl || remoteCfg?.xianyuUrl || '').trim()
                  setWechatModalPkg(null)
                  if (url) window.open(url, '_blank', 'noopener,noreferrer')
                }
              : undefined
          }
        />
      )}
      {changelogModalPkg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setChangelogModalPkg(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-line bg-surface p-6 sm:p-7 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-ink-muted">{changelogModalPkg.stage}</p>
                <h3 className="mt-1 text-lg font-bold text-ink">
                  {changelogModalPkg.name} · 更新记录
                </h3>
              </div>
              <span className="rounded-full bg-ink px-2.5 py-0.5 text-xs font-semibold text-inverse">
                {changelogModalPkg.version || 'v4.1'}
              </span>
            </div>

            <div className="mt-5 space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
              {(changelogModalPkg.changelog || []).map((line, idx) => (
                <div
                  key={`${idx}-${line}`}
                  className="rounded-xl bg-brand-bg px-4 py-3 text-xs sm:text-sm leading-relaxed text-ink"
                >
                  {line}
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setChangelogModalPkg(null)}
                className="inline-flex h-9 items-center justify-center rounded-full bg-ink px-5 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
