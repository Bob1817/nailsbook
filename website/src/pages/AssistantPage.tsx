import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Sparkles,
  Check,
  Copy,
  ArrowRight,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  ChevronDown,
  ShoppingBag,
  HelpCircle,
  BookOpen,
  History,
  Layers,
  UserCheck,
  QrCode,
  ShieldCheck,
  FileSearch,
  Wallet,
} from 'lucide-react'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import ScanQrModal from '../components/ScanQrModal'
import XianyuBuyModal from '../components/XianyuBuyModal'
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
  { href: '#audience', label: '适合谁' },
  { href: '#features', label: '功能清单' },
  { href: '#personalization', label: '更懂你' },
  { href: '#pricing', label: '版本与价格' },
  { href: '#guide', label: '使用说明' },
  { href: '#changelog', label: '更新日志' },
  { href: '#purchase', label: '购买入口' },
  { href: '#faq', label: '常见问题' },
]

export default function AssistantPage() {
  const cfg = ASSISTANT_CONFIG
  const [remoteCfg, setRemoteCfg] = useState<PublicAssistantConfig | null>(null)
  const [selectedStage, setSelectedStage] = useState<string>('全部阶段')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0)
  const [showFollowModal, setShowFollowModal] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [xianyuModalTarget, setXianyuModalTarget] = useState<{
    pkgName: string
    stage?: string
    price: string
    originalPrice?: string
    xianyuUrl?: string
  } | null>(null)
  const [wechatModalPkg, setWechatModalPkg] = useState<PublicAssistantSkillPackage | null>(null)
  const [changelogModalPkg, setChangelogModalPkg] = useState<PublicAssistantSkillPackage | null>(null)

  useEffect(() => {
    let cancelled = false
    getPublicAssistantConfig()
      .then((data) => {
        if (!cancelled) setRemoteCfg(data)
      })
      .catch(() => {
        // 接口不可用或未配置时静默回退到 assistant.ts 默认值
      })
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

  const dynamicPackages = useMemo(
    () => (Array.isArray(remoteCfg?.packages) ? remoteCfg.packages : []),
    [remoteCfg?.packages],
  )

  const stageGroups = useMemo(() => {
    const order: string[] = []
    const map = new Map<string, typeof dynamicPackages>()
    for (const pkg of dynamicPackages) {
      const stageName = (pkg.stage || '通用阶段').trim()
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
  }, [dynamicPackages])

  const visibleStageGroups = useMemo(() => {
    if (selectedStage === '全部阶段') return stageGroups
    return stageGroups.filter((g) => g.stage === selectedStage)
  }, [stageGroups, selectedStage])

  const mergedPlans = useMemo(() => {
    return cfg.plans.map((plan) => {
      if (plan.key === 'basic') {
        return {
          ...plan,
          price: remoteCfg?.basicPrice || plan.price,
          priceNote: composePriceNote(
            remoteCfg?.basicOriginalPrice,
            remoteCfg?.basicPromoNote,
            plan.priceNote,
          ),
        }
      }
      if (plan.key === 'pro') {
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
      name: `OnlyNail ${cfg.productName}`,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'iOS, Android, Web (豆包)',
      url: shareUrl,
      description: cfg.tagline,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'CNY',
        description: '提供免费体验版，另设基础版与进阶版',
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
        title="美甲师助手 — 给独立美甲师的 AI 助手"
        description={`${cfg.tagline} 涵盖接单评估、第一单回复、图片报价、排期提醒、起名定价、内容生成、老客唤醒与经营复盘，无需下载文件，手机扫码或点链接即可导入豆包使用。`}
        keywords="美甲师助手,独立美甲师AI助手,美甲报价话术,美甲回复客户,豆包美甲技能,美甲起名定价,OnlyNail"
        canonicalPath={cfg.routePath}
        jsonLd={jsonLd}
      />

      <NavBar />

      <main id="main" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-16 sm:space-y-20">
        {/* Hero：一句话定位 + 快捷操作 */}
        <section className="rounded-[28px] border border-line bg-surface p-6 sm:p-10 lg:p-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-brand-bg px-3.5 py-1 text-xs font-semibold text-ink">
              <Sparkles size={13} />
              <span>{cfg.eyebrow}</span>
            </span>
            <button
              type="button"
              onClick={() => handleCopy('page-link', shareUrl)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-muted transition hover:bg-brand-bg hover:text-ink"
            >
              {copiedKey === 'page-link' ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedKey === 'page-link' ? '已复制本页链接' : '复制本页链接发给客户/朋友'}</span>
            </button>
          </div>

          <h1 className="mt-6 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-ink leading-[1.18]">
            {cfg.headline}
          </h1>
          <p className="mt-4 max-w-3xl text-base sm:text-lg leading-relaxed text-ink-muted">
            {cfg.tagline}
          </p>
          <p className="mt-2 text-xs sm:text-sm text-ink-muted">
            {cfg.subNote}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href="#guide"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
            >
              <BookOpen size={16} />
              <span>看 3 步导入与体验版入口</span>
            </a>
            <a
              href="#pricing"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line bg-brand-bg px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-active-surface"
            >
              <ShoppingBag size={16} />
              <span>挑选技能包</span>
            </a>
            <Link
              to="/assistant/orders"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-brand-bg"
            >
              <FileSearch size={15} />
              <span>已购订单查询</span>
            </Link>
          </div>

          <nav
            aria-label="本页目录"
            className="mt-8 flex flex-wrap items-center gap-2 border-t border-line pt-5"
          >
            {QUICK_NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="inline-flex min-h-[34px] items-center rounded-full border border-line bg-brand-bg px-3.5 py-1 text-xs font-medium text-ink-muted transition hover:text-ink hover:bg-active-surface"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </section>

        {/* 1. 适合谁 */}
        <section id="audience" className="scroll-mt-24">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">WHO IT IS FOR</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-ink">适合谁用</h2>
            <p className="mt-2 text-sm sm:text-base text-ink-muted">
              围绕观望起步、成长进阶、生意破局三类美甲师心智打造，买回家点一次「3 选 1」就能拿到当前阶段专属路线。
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
            {cfg.audiences.map((item) => (
              <article
                key={item.title}
                className="rounded-3xl border border-line bg-surface p-6 sm:p-7 flex flex-col justify-between"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-brand-bg px-3 py-1 text-xs font-semibold text-ink">
                    <UserCheck size={13} />
                    {item.tag}
                  </span>
                  <h3 className="mt-4 text-xl font-bold text-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">{item.summary}</p>
                  <ul className="mt-5 space-y-2.5">
                    {item.points.map((point) => (
                      <li key={point} className="flex items-start gap-2.5 text-sm text-ink">
                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-bg border border-line text-ink">
                          <Check size={12} />
                        </span>
                        <span className="leading-relaxed">{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 2. 功能清单（9 大场景 · 全家桶 1 次安装全打通） */}
        <section id="features" className="scroll-mt-24">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">9 BUSINESS SCENARIOS</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-ink">9 大经营场景清单</h2>
            <p className="mt-2 text-sm sm:text-base text-ink-muted">
              覆盖从零基础起步、招手模求职到开店算账、报价锁单与老客复购的 9 大高频环节；全家桶只需 1 次安装即可全部调用。
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cfg.features.map((feat) => (
              <article
                key={feat.key}
                className="rounded-2xl border border-line bg-surface p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold tracking-wider text-ink-muted">{feat.index}</span>
                    <Layers size={15} className="text-ink-muted" />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-ink">{feat.title}</h3>
                  <p className="mt-2 text-xs sm:text-sm leading-relaxed text-ink-muted">{feat.summary}</p>
                </div>
                <div className="mt-4 rounded-xl border border-line bg-brand-bg p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-ink-muted">示例提问</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(`feat-${feat.key}`, feat.examplePrompt)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink hover:underline"
                    >
                      {copiedKey === `feat-${feat.key}` ? <Check size={11} /> : <Copy size={11} />}
                      <span>{copiedKey === `feat-${feat.key}` ? '已复制' : '复制'}</span>
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink">「{feat.examplePrompt}」</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 2.5 因人而异：只讲结果与体感，不暴露实现机制 */}
        <section id="personalization" className="scroll-mt-24">
          <div className="rounded-[28px] border border-line bg-surface p-6 sm:p-8 lg:p-10 space-y-6">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">TAILORED FOR YOU</p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                不是千篇一律的通用答案，而是更懂你本人情况的建议
              </h2>
              <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-ink-muted">
                同样的问题，杭州 24 岁全职熟手和 33 岁兼职宝妈拿到的建议完全不同。每个技能都会结合你的实际情况给出贴合的结论：
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <article className="rounded-2xl border border-line bg-brand-bg p-5 space-y-2">
                <span className="inline-flex h-7 items-center rounded-full bg-ink px-3 text-[11px] font-bold text-inverse">
                  01 · 越用越懂你
                </span>
                <h3 className="text-base font-bold text-ink">不用每次从头交代背景</h3>
                <p className="text-xs sm:text-sm leading-relaxed text-ink-muted">
                  随着你从入门走到开店，跨阶段切换技能也能延续你的个人情况，越用越省心、越贴合当下。
                </p>
              </article>

              <article className="rounded-2xl border border-line bg-brand-bg p-5 space-y-2">
                <span className="inline-flex h-7 items-center rounded-full bg-ink px-3 text-[11px] font-bold text-inverse">
                  02 · 像顾问聊天一样轻松
                </span>
                <h3 className="text-base font-bold text-ink">不给你一堆网上套话</h3>
                <p className="text-xs sm:text-sm leading-relaxed text-ink-muted">
                  不用填复杂问卷，简单聊几句就能抓住你的现实顾虑与真实目标，给出来的建议更接地气。
                </p>
              </article>

              <article className="rounded-2xl border border-line bg-brand-bg p-5 space-y-2">
                <span className="inline-flex h-7 items-center rounded-full bg-ink px-3 text-[11px] font-bold text-inverse">
                  03 · 敢帮你踩刹车
                </span>
                <h3 className="text-base font-bold text-ink">结论清晰，少走弯路</h3>
                <p className="text-xs sm:text-sm leading-relaxed text-ink-muted">
                  该推进时给你明确步骤，条件还不稳妥时会直接提醒暂缓，并说清接下来先补哪一步。
                </p>
              </article>
            </div>

            <figure className="mt-6 overflow-hidden rounded-2xl border border-line bg-brand-bg">
              <img
                src="/images/ab-compare-quote.png"
                alt="同一道美甲报价真题实测对比：裸问豆包只给模糊区间易漏算，OnlyNail 定价与报价一轮拆清卸甲、建构、钻饰工时并直接给发客话术与 CSV 报价单"
                width={1280}
                height={1000}
                loading="lazy"
                className="block w-full h-auto"
              />
              <figcaption className="border-t border-line px-4 py-3 text-xs text-ink-muted">
                真实对比：同一张立体法式钻款参考图，普通提问容易漏算卸甲与建构少收 ¥60–¥100，OnlyNail 一轮拆清工时与净时薪，直接生成可复制发客话术与 CSV 报价单。
              </figcaption>
            </figure>

            <div className="pt-2 space-y-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">ALL-IN-ONE SYSTEM</p>
                <h3 className="mt-1 text-lg sm:text-xl font-bold text-ink">
                  1 套 9 合 1 全家桶：豆包 AI 技能 × 36 份资料库 × OnlyNail 小程序三层打通
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {[{
                  src: '/images/promo-9in1-value-anchor.png',
                  alt: 'OnlyNail 9合1全能管家全家桶价值拆解：9大场景+36份资料库+1年Pro会员总价值688.1元早鸟49.9元',
                  caption: '价值总账：9 大场景 + 36 份资料 + Pro 会员 1 年（总价 ¥688.1 → 早鸟 ¥49.9）',
                }, {
                  src: '/images/promo-3x3-persona-map.png',
                  alt: '三类美甲师人群3选1千人三面路线图：观望起步、成长进阶、生意破局各走专属路线',
                  caption: '3 选 1 傻瓜引导：按你当前所处阶段自动切路线，纯小白拿到就能用',
                }, {
                  src: '/images/promo-36-materials-vault.png',
                  alt: '36份全周期美甲经营资料库全景：A白皮书、B算账Excel、C话术库、D高清图卡、E协议与H5工具',
                  caption: '36 份全周期资料库：内参白皮书、带公式 Excel、话术库、高清图卡与 H5 伴侣',
                }].map((item) => (
                  <figure key={item.src} className="overflow-hidden rounded-2xl border border-line bg-brand-bg">
                    <img
                      src={item.src}
                      alt={item.alt}
                      width={1080}
                      height={1440}
                      loading="lazy"
                      className="block w-full h-auto"
                    />
                    <figcaption className="border-t border-line px-3.5 py-2.5 text-xs leading-relaxed text-ink-muted">
                      {item.caption}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 3. 技能包与版本价格（优先按后台技能包分阶段展示，未配置时回退默认三档） */}
        <section id="pricing" className="scroll-mt-24">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              {stageGroups.length > 0 ? 'SKILL PACKAGES BY STAGE' : 'PLANS & PRICING'}
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              {stageGroups.length > 0 ? '按阶段选技能包' : '版本与价格'}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-ink-muted">
              {stageGroups.length > 0
                ? '根据你当前所处的接单阶段选择对应技能包；下单后通过限时专属交付链接导入豆包，完整版交付入口仅在有效交付页展示。'
                : '先用免费的体验版确认顺手，再按你的接单阶段选择基础版或进阶版。'}
            </p>
            {promoBannerNote && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink">
                <Sparkles size={13} />
                <span>{promoBannerNote}</span>
              </p>
            )}
          </div>

          {stageGroups.length > 0 ? (
            <div className="mt-6 space-y-8">
              {stageGroups.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  {['全部阶段', ...stageGroups.map((g) => g.stage)].map((stageLabel) => {
                    const active = selectedStage === stageLabel
                    return (
                      <button
                        key={stageLabel}
                        type="button"
                        onClick={() => setSelectedStage(stageLabel)}
                        className={`inline-flex min-h-[36px] items-center rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-ink text-inverse'
                            : 'border border-line bg-surface text-ink-muted hover:bg-active-surface hover:text-ink'
                        }`}
                      >
                        {stageLabel}
                      </button>
                    )
                  })}
                </div>
              )}

              {visibleStageGroups.map((group, groupIdx) => (
                <div key={group.stage} className="space-y-5">
                  <div className="flex items-center justify-between gap-3 border-b border-line pb-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-6 min-w-[26px] items-center justify-center rounded-full bg-ink px-2 text-[11px] font-bold tracking-wider text-inverse tabular-nums">
                        {String(groupIdx + 1).padStart(2, '0')}
                      </span>
                      <h3 className="text-lg sm:text-xl font-bold tracking-tight text-ink">
                        {group.stage}
                      </h3>
                    </div>
                    <span className="text-xs font-medium text-ink-muted tabular-nums">
                      {group.items.length} 个技能包
                    </span>
                  </div>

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
                      const numericPrice = parsePriceNumber(pkg.price)
                      const numericOriginal = pkg.originalPrice
                        ? parsePriceNumber(pkg.originalPrice)
                        : ''

                      const cardSet = getSkillCardSet(pkg.skillCode, pkg.name)
                      const coverSrc = cardSet?.cover || pkg.coverImageUrl || ''

                      return (
                        <article
                          key={pkg.id}
                          className="group rounded-2xl border border-line bg-surface overflow-hidden flex flex-col shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-[0_12px_30px_-16px_rgba(0,0,0,0.18)]"
                        >
                          {coverSrc && (
                            <Link
                              to={`/assistant/packages/${pkg.id}`}
                              className="block aspect-[4/3] w-full overflow-hidden border-b border-line bg-[#FAF8F5]"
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
                                      <span className="text-[22px] font-bold tracking-tight leading-none">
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
                              <UserCheck size={13} className="shrink-0 opacity-75" />
                              <span className="truncate">{pkg.targetAudience}</span>
                            </p>

                            <p className="mt-3.5 text-[13px] leading-[1.65] text-ink-muted whitespace-pre-line line-clamp-3">
                              {pkg.description}
                            </p>

                            {pkg.implementedFeatures && pkg.implementedFeatures.length > 0 && (
                              <ul className="mt-3 flex-1 space-y-1.5 border-t border-line/70 pt-3">
                                {pkg.implementedFeatures.slice(0, 3).map((feat) => (
                                  <li
                                    key={feat}
                                    className="flex items-start gap-1.5 text-[12px] leading-snug text-ink"
                                  >
                                    <Check
                                      size={12}
                                      className="mt-0.5 shrink-0 text-ink-muted"
                                    />
                                    <span className="line-clamp-1">{feat}</span>
                                  </li>
                                ))}
                                {pkg.implementedFeatures.length > 3 && (
                                  <li className="text-[11px] text-ink-muted pl-4">
                                    + 另含 {pkg.implementedFeatures.length - 3} 项已上线功能
                                  </li>
                                )}
                              </ul>
                            )}

                            <div className="mt-5 pt-4 border-t border-line space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <Link
                                  to={`/assistant/packages/${pkg.id}`}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted transition hover:text-ink"
                                >
                                  <span>查看详情</span>
                                  <ArrowRight
                                    size={13}
                                    className="transition-transform group-hover:translate-x-0.5"
                                  />
                                </Link>
                                <div className="flex items-center gap-2">
                                  {pkg.changelog && pkg.changelog.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => setChangelogModalPkg(pkg)}
                                      className="inline-flex items-center gap-1 rounded-full border border-line bg-brand-bg px-2 py-0.5 text-[11px] font-medium text-ink-muted transition hover:border-ink/40 hover:text-ink"
                                    >
                                      <History size={11} />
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
                                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-inverse transition hover:bg-action-pressed active:scale-[0.98]"
                                >
                                  <span>免费导入</span>
                                  <ArrowRight size={13} />
                                </a>
                              ) : (
                                <div className="grid grid-cols-2 gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setWechatModalPkg(pkg)}
                                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-ink px-3 text-xs font-semibold text-inverse transition hover:bg-action-pressed active:scale-[0.98]"
                                  >
                                    <Wallet size={13} />
                                    <span>微信支付</span>
                                  </button>
                                  {isMobile && effectiveXianyuUrl ? (
                                    <a
                                      href={effectiveXianyuUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-line bg-brand-bg px-3 text-xs font-semibold text-ink transition hover:bg-active-surface active:scale-[0.98]"
                                    >
                                      <ShoppingBag size={13} />
                                      <span>闲鱼购买</span>
                                    </a>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setXianyuModalTarget({
                                          pkgName: pkg.name,
                                          stage: pkg.stage,
                                          price: pkg.price,
                                          originalPrice: pkg.originalPrice,
                                          xianyuUrl: effectiveXianyuUrl,
                                        })
                                      }
                                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-line bg-brand-bg px-3 text-xs font-semibold text-ink transition hover:bg-active-surface active:scale-[0.98]"
                                    >
                                      <QrCode size={13} />
                                      <span>闲鱼购买</span>
                                    </button>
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
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-3">
              {mergedPlans.map((plan) => (
                <article
                  key={plan.key}
                  className={`rounded-3xl border p-6 sm:p-7 flex flex-col justify-between ${
                    plan.highlighted
                      ? 'border-ink bg-surface shadow-sm'
                      : 'border-line bg-surface'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xl font-bold text-ink">{plan.name}</h3>
                      {plan.badge && (
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            plan.highlighted
                              ? 'bg-ink text-inverse'
                              : 'border border-line bg-brand-bg text-ink'
                          }`}
                        >
                          {plan.badge}
                        </span>
                      )}
                    </div>

                    <div className="mt-5">
                      <div className="flex items-baseline gap-2">
                        {plan.price ? (
                          <span className="text-3xl font-bold tracking-tight text-ink">{plan.price}</span>
                        ) : (
                          <span className="text-2xl font-bold tracking-tight text-ink">定价公布中</span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{plan.priceNote}</p>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-ink-muted">{plan.summary}</p>

                    <ul className="mt-5 space-y-2.5 border-t border-line pt-5">
                      {plan.features.map((item) => (
                        <li key={item} className="flex items-start gap-2.5 text-sm text-ink">
                          <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-bg border border-line text-ink">
                            <Check size={12} />
                          </span>
                          <span className="leading-relaxed">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-7">
                    <a
                      href={plan.ctaTarget === 'install' ? '#guide' : '#purchase'}
                      className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold transition ${
                        plan.highlighted
                          ? 'bg-ink text-inverse hover:bg-action-pressed'
                          : 'border border-line bg-brand-bg text-ink hover:bg-active-surface'
                      }`}
                    >
                      <span>{plan.ctaLabel}</span>
                      <ArrowRight size={15} />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* 4. 使用说明（导入三步 + 体验版公开入口 + 第一句话 + 常用指令 + 更新方法） */}
        <section id="guide" className="scroll-mt-24 space-y-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">USER GUIDE</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-ink">使用说明</h2>
            <p className="mt-2 text-sm sm:text-base text-ink-muted">
              无需下载文件，手机扫码或点链接即可导入豆包，打开就能直接开始评估和使用，不需要额外看图册文档。
            </p>
          </div>

          {/* 4.1 导入三步 + 公开页仅展示体验版入口 */}
          <div className="rounded-3xl border border-line bg-surface p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-brand-bg text-ink">
                <QrCode size={17} />
              </span>
              <div>
                <h3 className="text-lg font-bold text-ink">导入三步（手机扫码 / 链接直达）</h3>
                <p className="text-xs text-ink-muted">无需下载文件，手机扫码即可导入，后续更新也走同一链接</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {cfg.installSteps.map((s) => (
                <div key={s.step} className="rounded-2xl border border-line bg-brand-bg p-5">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-ink text-xs font-bold text-inverse">
                    {s.step}
                  </span>
                  <h4 className="mt-3 text-base font-bold text-ink">{s.title}</h4>
                  <p className="mt-2 text-xs sm:text-sm leading-relaxed text-ink-muted">{s.detail}</p>
                </div>
              ))}
            </div>

            {/* 体验版公开导入入口（完整版仅在专属交付页展示） */}
            <div className="rounded-2xl border border-line bg-brand-bg p-5 flex flex-col sm:flex-row sm:items-center gap-5">
              {trialShareQrUrl && (
                <img
                  src={trialShareQrUrl}
                  alt="免费体验版导入二维码"
                  className="h-32 w-32 shrink-0 rounded-xl border border-line bg-surface object-contain p-1.5"
                />
              )}
              <div className="flex-1 space-y-2">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-0.5 text-xs font-semibold text-ink">
                  <ShieldCheck size={12} />
                  <span>免费体验版入口</span>
                </div>
                <p className="text-xs sm:text-sm leading-relaxed text-ink-muted">
                  官网公开页提供免费体验版导入；购买基础版或进阶版后，官方会发放限时专属交付链接用于导入完整版。
                </p>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {trialShareUrl ? (
                    <a
                      href={trialShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                    >
                      <span>打开免费体验版导入链接</span>
                      <ExternalLink size={13} />
                    </a>
                  ) : !trialShareQrUrl ? (
                    <button
                      type="button"
                      onClick={() => setShowFollowModal(true)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                    >
                      <QrCode size={14} />
                      <span>扫码联系官方领取体验版链接</span>
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* 4.2 第一句话 */}
          <div className="rounded-3xl border border-line bg-surface p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-brand-bg text-ink">
                  <MessageSquare size={17} />
                </span>
                <div>
                  <h3 className="text-lg font-bold text-ink">打开后的第一句话</h3>
                  <p className="text-xs text-ink-muted">第一句随便发即可触发约 1 分钟接单评估，也可以直接复制下面这句</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('first-sentence', cfg.firstSentence)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
              >
                {copiedKey === 'first-sentence' ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedKey === 'first-sentence' ? '已复制第一句话' : '一键复制'}</span>
              </button>
            </div>
            <div className="mt-4 rounded-2xl border border-line bg-brand-bg p-4 sm:p-5 text-sm sm:text-base leading-relaxed text-ink">
              「{cfg.firstSentence}」
            </div>
          </div>

          {/* 4.3 常用指令 */}
          <div className="rounded-3xl border border-line bg-surface p-6 sm:p-8">
            <h3 className="text-lg font-bold text-ink">日常常用指令</h3>
            <p className="mt-1 text-xs sm:text-sm text-ink-muted">
              点击任意指令右侧「复制」，把【】里的内容换成你的实际情况直接发送即可。
            </p>

            <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {cfg.commonCommands.map((cmd) => {
                const key = `cmd-${cmd.category}`
                return (
                  <div
                    key={cmd.category}
                    className="rounded-2xl border border-line bg-brand-bg p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                          {cmd.category}
                        </span>
                        <span className="text-xs font-medium text-ink-muted">{cmd.label}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(key, cmd.prompt)}
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-ink transition hover:bg-active-surface"
                      >
                        {copiedKey === key ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedKey === key ? '已复制' : '复制'}</span>
                      </button>
                    </div>
                    <p className="text-xs sm:text-sm leading-relaxed text-ink">{cmd.prompt}</p>
                  </div>
                )
              })}
            </div>
          </div>

          {/* 4.4 更新方法 */}
          <div className="rounded-3xl border border-line bg-surface p-6 sm:p-8">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-brand-bg text-ink">
                <RefreshCw size={17} />
              </span>
              <div>
                <h3 className="text-lg font-bold text-ink">更新方法</h3>
                <p className="text-xs text-ink-muted">无需下载文件，后续更新统一走同一分享链接</p>
              </div>
            </div>
            <ol className="mt-5 space-y-3">
              {cfg.updateMethod.map((stepText, idx) => (
                <li key={stepText} className="flex items-start gap-3 text-sm text-ink">
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-brand-bg text-xs font-bold text-ink">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed text-ink-muted">{stepText}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 5. 更新日志 */}
        <section id="changelog" className="scroll-mt-24">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">CHANGELOG</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-ink">更新日志</h2>
            <p className="mt-2 text-sm sm:text-base text-ink-muted">
              每次技能迭代都会在此记录版本号、发布日期与具体改动，方便老用户按需更新。
            </p>
          </div>

          <div className="mt-6 space-y-4">
            {mergedChangelog.map((entry) => (
              <article
                key={`${entry.version}-${entry.date}`}
                className="rounded-3xl border border-line bg-surface p-6 sm:p-7"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1 text-xs font-bold text-inverse">
                    <History size={12} />
                    {entry.version}
                  </span>
                  <time className="text-xs sm:text-sm font-medium text-ink-muted" dateTime={entry.date}>
                    {entry.date}
                  </time>
                  {entry.tag && (
                    <span className="rounded-full border border-line bg-brand-bg px-2.5 py-0.5 text-xs font-medium text-ink">
                      {entry.tag}
                    </span>
                  )}
                </div>
                <ul className="mt-4 space-y-2">
                  {entry.changes.map((line) => (
                    <li key={line} className="flex items-start gap-2.5 text-sm text-ink-muted">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-ink" aria-hidden="true" />
                      <span className="leading-relaxed">{line}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* 6. 购买入口（闲鱼 / 扣子） */}
        <section id="purchase" className="scroll-mt-24">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">GET ACCESS</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-ink">购买与获取入口</h2>
            <p className="mt-2 text-sm sm:text-base text-ink-muted">
              支持通过闲鱼或扣子购买基础版 / 进阶版，下单后发放限时专属交付链接；如需先领免费体验版或咨询问题，也可联系官方客服。
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {mergedPurchaseChannels.map((ch) => (
              <article
                key={ch.key}
                className="rounded-3xl border border-line bg-surface p-6 sm:p-7 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xl font-bold text-ink">{ch.name}</h3>
                    <span className="rounded-full border border-line bg-brand-bg px-3 py-1 text-xs font-semibold text-ink">
                      {ch.badge}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-ink-muted">{ch.description}</p>
                  {ch.key === 'xianyu' && xianyuAccount && (
                    <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-line bg-brand-bg px-3.5 py-2 text-xs">
                      <span className="text-ink-muted">闲鱼号：</span>
                      <span className="font-semibold text-ink">{xianyuAccount}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy('xianyu-id', xianyuAccount)}
                        className="inline-flex items-center gap-1 font-semibold text-ink hover:underline"
                      >
                        {copiedKey === 'xianyu-id' ? <Check size={11} /> : <Copy size={11} />}
                        <span>{copiedKey === 'xianyu-id' ? '已复制' : '复制'}</span>
                      </button>
                    </div>
                  )}
                  {!ch.url && (
                    <p className="mt-3 rounded-xl border border-line bg-brand-bg px-3.5 py-2.5 text-xs leading-relaxed text-ink-muted">
                      {ch.pendingHint}
                    </p>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  {ch.key === 'xianyu' && ch.url && !isMobile ? (
                    <button
                      type="button"
                      onClick={() =>
                        setXianyuModalTarget({
                          pkgName: 'OnlyNail 美甲师助手（闲鱼官方店）',
                          price: '',
                          xianyuUrl: ch.url,
                        })
                      }
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
                    >
                      <QrCode size={15} />
                      <span>扫码去闲鱼下单</span>
                    </button>
                  ) : ch.url ? (
                    <a
                      href={ch.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
                    >
                      <span>{ch.ctaLabel}</span>
                      <ExternalLink size={15} />
                    </a>
                  ) : ch.key === 'xianyu' ? (
                    <button
                      type="button"
                      onClick={() =>
                        setXianyuModalTarget({
                          pkgName: 'OnlyNail 美甲师助手',
                          price: '',
                          xianyuUrl: '',
                        })
                      }
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
                    >
                      <ShoppingBag size={15} />
                      <span>查看闲鱼下单方式</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowFollowModal(true)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
                    >
                      <QrCode size={15} />
                      <span>关注公众号领体验版 / 上架通知</span>
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 7. 常见问题 */}
        <section id="faq" className="scroll-mt-24">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">FAQ</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-ink">常见问题</h2>
            <p className="mt-2 text-sm sm:text-base text-ink-muted">
              关于导入、版本更新与售后退款的说明都在这里。
            </p>
          </div>

          <div className="mt-6 space-y-3">
            {mergedFaqs.map((item, idx) => {
              const isOpen = openFaqIndex === idx
              return (
                <div
                  key={item.q}
                  className="rounded-2xl border border-line bg-surface overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 sm:px-6 py-4 text-left"
                  >
                    <span className="flex items-center gap-2.5 text-sm sm:text-base font-semibold text-ink">
                      <HelpCircle size={17} className="shrink-0 text-ink-muted" />
                      <span>{item.q}</span>
                    </span>
                    <ChevronDown
                      size={18}
                      className={`shrink-0 text-ink-muted transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-line px-5 sm:px-6 py-4 text-sm leading-relaxed text-ink-muted">
                      {item.a}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        {/* 底部辅助入口 */}
        <section className="rounded-3xl border border-line bg-surface p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="text-xl font-bold text-ink">导入遇到问题，或想搭配 OnlyNail 小程序一起用？</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              美甲师助手负责帮你评估、聊单、报价和写文案；接单后的作品主页、客户档案与排期管理可以直接搭配 OnlyNail 免费工作台使用。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            {officialWechatQrUrl ? (
              <div className="flex items-center gap-3 rounded-2xl border border-line bg-brand-bg px-3.5 py-2.5">
                <img
                  src={officialWechatQrUrl}
                  alt="官方微信二维码"
                  className="h-16 w-16 rounded-lg border border-line bg-surface object-cover"
                />
                <div className="text-xs">
                  <p className="font-semibold text-ink">官方微信客服</p>
                  <p className="mt-0.5 text-ink-muted">扫码获取体验版或协助</p>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowFollowModal(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
              >
                <QrCode size={15} />
                <span>联系官方公众号</span>
              </button>
            )}
            <Link
              to="/contact"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-brand-bg px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-active-surface"
            >
              <span>更多联系方式</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />

      {showFollowModal && <ScanQrModal type="follow" onClose={() => setShowFollowModal(false)} />}
      {xianyuModalTarget && (
        <XianyuBuyModal
          pkgName={xianyuModalTarget.pkgName}
          stage={xianyuModalTarget.stage}
          price={xianyuModalTarget.price}
          originalPrice={xianyuModalTarget.originalPrice}
          xianyuUrl={xianyuModalTarget.xianyuUrl}
          xianyuAccount={xianyuAccount}
          onClose={() => setXianyuModalTarget(null)}
        />
      )}
      {wechatModalPkg && (
        <WechatPayBuyModal
          pkg={wechatModalPkg}
          isMobile={isMobile}
          onClose={() => setWechatModalPkg(null)}
          onSwitchToXianyu={() => {
            const target = wechatModalPkg
            setWechatModalPkg(null)
            setXianyuModalTarget({
              pkgName: target.name,
              stage: target.stage,
              price: target.price,
              originalPrice: target.originalPrice,
              xianyuUrl: (target.xianyuUrl || remoteCfg?.xianyuUrl || '').trim(),
            })
          }}
        />
      )}
      {changelogModalPkg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setChangelogModalPkg(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border border-line bg-surface p-6 sm:p-7 shadow-xl"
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
                {changelogModalPkg.version || 'v1.0'}
              </span>
            </div>

            <div className="mt-5 space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
              {(changelogModalPkg.changelog || []).map((line, idx) => (
                <div
                  key={`${idx}-${line}`}
                  className="rounded-2xl border border-line bg-brand-bg px-4 py-3 text-xs sm:text-sm leading-relaxed text-ink"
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
