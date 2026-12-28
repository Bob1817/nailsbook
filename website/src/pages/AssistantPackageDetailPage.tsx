import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Heart,
  History,
  Layers,
  Lock,
  Play,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UserCheck,
  Wallet,
  FileSearch,
  BookOpen,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  Code2,
  BarChart3,
  Wrench,
  ShoppingCart,
  Star,
  Bot,
  Crown,
  Smartphone,
  Gift,
} from 'lucide-react'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import WechatPayBuyModal from '../components/WechatPayBuyModal'
import { Meta } from '../components/Meta'
import {
  getPublicAssistantConfig,
  type PublicAssistantConfig,
  type PublicAssistantMaterialCatalogItem,
  type PublicAssistantSkillPackage,
} from '../services/api'
import { getSkillCardSet } from '../utils/skillCards'

function formatPrice(raw: string): string {
  const trimmed = (raw || '').trim()
  if (!trimmed) return ''
  if (trimmed === '免费' || trimmed.startsWith('¥') || trimmed.startsWith('￥')) return trimmed
  return `¥${trimmed}`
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

export default function AssistantPackageDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [loading, setLoading] = useState(true)
  const [config, setConfig] = useState<PublicAssistantConfig | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [showWechatModal, setShowWechatModal] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [activeCardIdx, setActiveCardIdx] = useState(0)
  const [catalogLayerFilter, setCatalogLayerFilter] = useState<'all' | 'industry' | 'practice' | 'selection'>('all')
  const [catalogStageFilter, setCatalogStageFilter] = useState<number | 'all'>('all')
  const [catalogP0Only, setCatalogP0Only] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setActiveCardIdx(0)
    setCatalogLayerFilter('all')
    setCatalogStageFilter('all')
    setCatalogP0Only(false)
    getPublicAssistantConfig()
      .then((data) => {
        if (!cancelled) setConfig(data)
      })
      .catch(() => {
        if (!cancelled) setConfig(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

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

  const allPackages = useMemo(
    () => (Array.isArray(config?.packages) ? config.packages : []),
    [config?.packages],
  )

  const pkg: PublicAssistantSkillPackage | null = useMemo(() => {
    if (!id) return null
    return allPackages.find((item) => String(item.id) === String(id)) || null
  }, [allPackages, id])

  const cardSet = useMemo(
    () => (pkg ? getSkillCardSet(pkg.skillCode, pkg.name) : null),
    [pkg],
  )
  const primaryCoverUrl = cardSet?.cover || pkg?.coverImageUrl || ''
  const activeCard = cardSet ? cardSet.items[activeCardIdx] || cardSet.items[0] : null

  const catalogItems: PublicAssistantMaterialCatalogItem[] = useMemo(
    () => (Array.isArray(pkg?.materialsCatalog) ? pkg!.materialsCatalog : []),
    [pkg],
  )

  const catalogStats = useMemo(() => {
    const byLayer = { industry: 0, practice: 0, selection: 0 }
    const stageSet = new Set<number>()
    let p0Count = 0
    for (const item of catalogItems) {
      if (item.layer === 'industry') byLayer.industry += 1
      else if (item.layer === 'selection') byLayer.selection += 1
      else byLayer.practice += 1
      stageSet.add(item.stage)
      if (item.priority === 'P0') p0Count += 1
    }
    return {
      total: catalogItems.length,
      p0Count,
      byLayer,
      stages: Array.from(stageSet).sort((a, b) => a - b),
    }
  }, [catalogItems])

  const filteredCatalogItems = useMemo(() => {
    return catalogItems.filter((item) => {
      if (catalogLayerFilter !== 'all' && item.layer !== catalogLayerFilter) return false
      if (catalogStageFilter !== 'all' && item.stage !== catalogStageFilter) return false
      if (catalogP0Only && item.priority !== 'P0') return false
      return true
    })
  }, [catalogItems, catalogLayerFilter, catalogStageFilter, catalogP0Only])

  const groupedCatalogByStage = useMemo(() => {
    const map = new Map<number, PublicAssistantMaterialCatalogItem[]>()
    for (const item of filteredCatalogItems) {
      const list = map.get(item.stage) || []
      list.push(item)
      map.set(item.stage, list)
    }
    const stageTitles: Record<number, { title: string; subtitle: string }> = {
      0: { title: '通用必读与随身工具', subtitle: '入手即用的说明书与 H5 算账伴侣' },
      1: { title: '阶段一 · 入门避坑与配胶', subtitle: '解决行不行、怎么学、怎么选课、首批不踩坑配胶' },
      2: { title: '阶段二 · 接单报价与个人进阶', subtitle: '解决报价底气、高端面试作品集、手机拍片与设备升级' },
      3: { title: '阶段三 · 开店经营与同城获客', subtitle: '解决选址装修、办证合规、美团/小红书/抖音获客与财务复盘' },
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([stage, items]) => ({
        stage,
        title: stageTitles[stage]?.title || `阶段 ${stage}`,
        subtitle: stageTitles[stage]?.subtitle || '',
        items,
      }))
  }, [filteredCatalogItems])

  const relatedPackages = useMemo(() => {
    if (!pkg) return []
    const sameStage = allPackages.filter(
      (item) => item.id !== pkg.id && item.stage === pkg.stage,
    )
    if (sameStage.length > 0) return sameStage.slice(0, 3)
    return allPackages.filter((item) => item.id !== pkg.id).slice(0, 3)
  }, [allPackages, pkg])

  const isFree = Boolean(
    pkg &&
      (pkg.price === '0' ||
        pkg.price === '¥0' ||
        pkg.price === '免费' ||
        pkg.price === '￥0'),
  )

  const siteOrigin = ['https:', '', 'lunails.cn'].join('/')
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/assistant/packages/${id || ''}`
      : `${siteOrigin}/assistant/packages/${id || ''}`

  const handleCopy = (key: string, text: string) => {
    copyToClipboard(text, () => {
      setCopiedKey(key)
      setTimeout(() => {
        setCopiedKey((cur) => (cur === key ? null : cur))
      }, 2000)
    })
  }

  const numericPrice = pkg
    ? (pkg.price || '').replace(/[^\d.]/g, '') || '0'
    : '0'

  const packageJsonLd = pkg
    ? [
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: '首页', item: `${siteOrigin}/` },
            { '@type': 'ListItem', position: 2, name: 'AI 美甲师助手', item: `${siteOrigin}/assistant` },
            { '@type': 'ListItem', position: 3, name: pkg.name, item: shareUrl },
          ],
        },
        {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: `${pkg.name}（OnlyNail AI 美甲师助手技能包）`,
          description: pkg.description,
          category: pkg.stage,
          ...(primaryCoverUrl ? { image: primaryCoverUrl.startsWith('http') ? primaryCoverUrl : `${siteOrigin}${primaryCoverUrl}` } : {}),
          brand: { '@type': 'Brand', name: 'OnlyNail' },
          offers: {
            '@type': 'Offer',
            price: numericPrice,
            priceCurrency: 'CNY',
            availability: 'https://schema.org/InStock',
            url: shareUrl,
          },
        },
      ]
    : undefined

  return (
    <div className="min-h-screen bg-brand-bg text-ink">
      <Meta
        title={pkg ? `${pkg.name} — OnlyNail AI 美甲师助手技能包` : '技能包详情 — OnlyNail AI 美甲师助手'}
        description={
          pkg
            ? `${pkg.stage}阶段 · 适用${pkg.targetAudience}。${pkg.description.slice(0, 110)}`
            : '查看 OnlyNail AI 美甲师助手分阶段技能包详情、适用人群与下单交付说明。'
        }
        keywords={
          pkg
            ? `${pkg.name},${pkg.stage},美甲师AI助手,豆包美甲技能包,独立美甲师,OnlyNail`
            : '美甲师AI助手,豆包美甲技能包,独立美甲师,OnlyNail'
        }
        canonicalPath={id ? `/assistant/packages/${id}` : '/assistant'}
        image={primaryCoverUrl || undefined}
        jsonLd={packageJsonLd}
      />
      <NavBar />

      <main id="main" className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
        {/* 面包屑 */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="面包屑" className="flex items-center gap-1.5 text-xs text-ink-muted">
            <Link to="/" className="hover:text-ink">
              首页
            </Link>
            <ChevronRight size={13} />
            <Link to="/assistant" className="hover:text-ink">
              AI 美甲师助手
            </Link>
            <ChevronRight size={13} />
            <span className="font-semibold text-ink">{pkg ? pkg.name : '技能包详情'}</span>
          </nav>

          <Link
            to="/assistant#pricing"
            className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted hover:text-ink"
          >
            <ArrowLeft size={13} />
            <span>返回全部技能包</span>
          </Link>
        </div>

        {loading ? (
          <div className="rounded-3xl border border-line bg-surface p-10 text-center text-sm text-ink-muted">
            正在加载技能包详情...
          </div>
        ) : !pkg ? (
          <div className="rounded-3xl border border-line bg-surface p-10 text-center space-y-4">
            <h1 className="text-xl font-bold text-ink">未找到该技能包，或已下架</h1>
            <p className="text-sm text-ink-muted">
              你可以返回 AI 美甲师助手总览页，按阶段挑选当前已上架的技能包。
            </p>
            <div>
              <Link
                to="/assistant#pricing"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-ink px-6 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
              >
                <span>查看全部上架技能包</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* 主信息卡片 */}
            <section className="rounded-3xl border border-line bg-surface overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-12">
                <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-line bg-[#FAF9F7] p-4 sm:p-5 flex flex-col justify-center gap-3">
                  {activeCard ? (
                    <>
                      <div className={`${activeCard.key === 'cover' ? 'aspect-square' : 'aspect-[3/4]'} w-full overflow-hidden rounded-2xl border border-line bg-[#FAF8F5]`}>
                        <img
                          src={activeCard.src}
                          alt={`${pkg.name} ${activeCard.label}`}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {cardSet!.items.map((item, idx) => {
                          const isActive = idx === activeCardIdx
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => setActiveCardIdx(idx)}
                              className={`group rounded-xl border p-1 transition text-center ${
                                isActive
                                  ? 'border-ink bg-surface shadow-sm'
                                  : 'border-line bg-surface/60 hover:border-ink/40'
                              }`}
                            >
                              <div className="aspect-square w-full overflow-hidden rounded-lg bg-[#FAF8F5]">
                                <img
                                  src={item.src}
                                  alt={item.label}
                                  className="h-full w-full object-cover"
                                  loading="lazy"
                                />
                              </div>
                              <span
                                className={`mt-1 block text-[10px] font-semibold truncate ${
                                  isActive ? 'text-ink' : 'text-ink-muted'
                                }`}
                              >
                                {item.label}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </>
                  ) : pkg.coverImageUrl ? (
                    <img
                      src={pkg.coverImageUrl}
                      alt={pkg.name}
                      className="h-full w-full max-h-[380px] rounded-2xl object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-3 p-10 text-center text-ink-muted">
                      <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface text-ink">
                        <Layers size={24} />
                      </span>
                      <span className="text-xs font-semibold text-ink">{pkg.stage}</span>
                      <span className="text-xs">OnlyNail AI 美甲师助手技能包</span>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-brand-bg px-3 py-1 text-xs font-semibold text-ink">
                          <Sparkles size={12} />
                          <span>{pkg.stage}</span>
                        </span>
                        {pkg.version && (
                          <span className="inline-flex items-center rounded-full border border-line bg-brand-bg px-2.5 py-1 text-xs font-semibold text-ink-muted">
                            {pkg.version}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy('pkg-url', shareUrl)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-medium text-ink-muted transition hover:bg-brand-bg hover:text-ink"
                      >
                        {copiedKey === 'pkg-url' ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedKey === 'pkg-url' ? '已复制分享链接' : '复制本包链接'}</span>
                      </button>
                    </div>

                    <h1 className="mt-4 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
                      {pkg.name}
                    </h1>

                    <div className="mt-3 inline-flex items-center gap-1.5 text-xs sm:text-sm text-ink-muted">
                      <UserCheck size={15} className="shrink-0 text-ink" />
                      <span>适用对象：{pkg.targetAudience}</span>
                    </div>

                    <div className="mt-5 flex items-baseline gap-2.5">
                      <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-ink">
                        {formatPrice(pkg.price)}
                      </span>
                      {pkg.originalPrice ? (
                        <span className="text-sm text-ink-muted line-through">
                          {formatPrice(pkg.originalPrice)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-line pt-5">
                    <div className="flex flex-wrap items-center gap-3">
                      {(() => {
                        const effectiveXianyuUrl = (
                          pkg.xianyuUrl ||
                          config?.xianyuUrl ||
                          ''
                        ).trim()
                        const effectiveXhsUrl = (
                          pkg.xiaohongshuUrl ||
                          config?.xiaohongshuUrl ||
                          ''
                        ).trim()
                        const effectiveDouyinUrl = (
                          pkg.douyinUrl ||
                          config?.douyinUrl ||
                          ''
                        ).trim()
                        if (isFree) {
                          return (
                            <Link
                              to="/assistant#guide"
                              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-bold text-inverse transition hover:bg-action-pressed"
                            >
                              <span>前往体验版导入入口</span>
                              <ArrowRight size={15} />
                            </Link>
                          )
                        }
                        return (
                          <>
                            <button
                              type="button"
                              onClick={() => setShowWechatModal(true)}
                              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#07C160] px-6 text-sm font-bold text-white transition hover:bg-[#06AD56]"
                            >
                              <Wallet size={15} />
                              <span>微信支付购买</span>
                            </button>
                            {effectiveXianyuUrl && (
                              <a
                                href={effectiveXianyuUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#FFE600] px-5 text-sm font-bold text-[#181715] transition hover:bg-[#F2D900]"
                              >
                                <ShoppingBag size={15} />
                                <span>闲鱼购买</span>
                                <ExternalLink size={14} />
                              </a>
                            )}
                            {effectiveXhsUrl && (
                              <a
                                href={effectiveXhsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#FF2442] px-5 text-sm font-bold text-white transition hover:bg-[#E61E3A]"
                              >
                                <Heart size={14} className="fill-white" />
                                <span>小红书购买 / 关注</span>
                                <ExternalLink size={14} />
                              </a>
                            )}
                            {effectiveDouyinUrl && (
                              <a
                                href={effectiveDouyinUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#161823] px-5 text-sm font-bold text-white transition hover:bg-[#262938]"
                              >
                                <Play size={14} className="fill-[#FE2C55] text-[#FE2C55]" />
                                <span>抖音购买 / 关注</span>
                                <ExternalLink size={14} />
                              </a>
                            )}
                            <Link
                              to="/assistant/orders"
                              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-ink-muted transition hover:bg-brand-bg hover:text-ink"
                            >
                              <FileSearch size={14} />
                              <span>已购查单</span>
                            </Link>
                          </>
                        )
                      })()}

                      {config?.xianyuAccount ? (
                        <button
                          type="button"
                          onClick={() => handleCopy('xianyu-account', config.xianyuAccount)}
                          className="inline-flex min-h-[46px] items-center gap-1.5 rounded-full border border-line bg-brand-bg px-4 text-xs font-semibold text-ink transition hover:bg-active-surface"
                        >
                          {copiedKey === 'xianyu-account' ? <Check size={13} /> : <Copy size={13} />}
                          <span>
                            {copiedKey === 'xianyu-account'
                              ? '已复制闲鱼号'
                              : `复制闲鱼号：${config.xianyuAccount}`}
                          </span>
                        </button>
                      ) : null}
                    </div>

                    <p className="text-xs text-ink-muted">
                      无需下载安装包，手机扫码或点链接即可一键导入豆包使用。
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* 技能包完整说明 */}
            <section className="rounded-3xl border border-line bg-surface p-6 sm:p-8 space-y-3">
              <h2 className="text-lg font-bold text-ink">技能包内容与解决的问题</h2>
              <div className="text-sm sm:text-[15px] leading-relaxed text-ink-muted whitespace-pre-line">
                {pkg.description}
              </div>
            </section>

            {/* 下单即得 · 4 大核心交付物全景（AI 超级助理 + 资料库 + H5 随身工具 + SaaS Pro 会员 1 年） */}
            <section
              id="whats-included"
              className="rounded-3xl border border-line bg-surface p-6 sm:p-8 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-inverse">
                    <Gift size={18} />
                  </span>
                  <div>
                    <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-ink">
                      下单即得 · 4 大核心交付物全景
                    </h2>
                    <p className="text-xs text-ink-muted">
                      买一份不止是资料包：AI 超级助理 + 全量资料库 + 随身 H5 工具 + 小程序 Pro 最高等级会员 1 年全套交付
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-line bg-brand-bg px-3 py-1 text-xs font-bold text-ink">
                  买即赠 Pro 最高等级会员 1 年
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="rounded-2xl border border-line bg-brand-bg p-4 sm:p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-ink">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-surface border border-line text-ink">
                        <Bot size={15} />
                      </span>
                      <span>1. OnlyNail AI 美甲师超级助理</span>
                    </span>
                    <span className="rounded-full bg-surface border border-line px-2 py-0.5 text-[11px] font-semibold text-ink">
                      豆包 / WorkBuddy
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    深度理解本资料库全部方法论与数据的 1 对 1 专属智能体，手机扫码一键导入。看图报价拆工时、写客片文案、高情商回客诉、算账选址随时发问，秒出可执行答案。
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-brand-bg p-4 sm:p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-ink">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-surface border border-line text-ink">
                        <BookOpen size={15} />
                      </span>
                      <span>2. 美甲师实战资料库（{catalogStats.total > 0 ? `共 ${catalogStats.total} 份` : '全套'}）</span>
                    </span>
                    <span className="rounded-full bg-surface border border-line px-2 py-0.5 text-[11px] font-semibold text-ink">
                      含互动报价单表格
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    100% 美甲师专用，覆盖行业市场调研、日常实战表格/话术/手册、选品设备装修避坑三大层面；全包标配「自动算总价互动报价单 Excel」，交付页支持免下载在线预览与持续免费更新。
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-brand-bg p-4 sm:p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-ink">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-surface border border-line text-ink">
                        <Smartphone size={15} />
                      </span>
                      <span>3. 随身 H5 交互工具（E-32 算账伴侣）</span>
                    </span>
                    <span className="rounded-full bg-surface border border-line px-2 py-0.5 text-[11px] font-semibold text-ink">
                      手机即开即用
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    无需安装 App，手机浏览器直接打开离线运行：内置单品净时薪计算器、开店房租红线审计器、4 行美甲师个人档案卡，填完一键复制喂给 AI 助理生成专属方案。
                  </p>
                </div>

                <div className="rounded-2xl border border-ink/25 bg-[#FAF6F0] p-4 sm:p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-ink">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-ink text-inverse">
                        <Crown size={15} />
                      </span>
                      <span>4. 赠 OnlyNail SaaS Pro 最高等级会员 1 年</span>
                    </span>
                    <span className="rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-bold text-inverse">
                      免费直充 365 天
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    下单后在专属交付页输入手机号即可一键免费激活 1 年 OnlyNail 美甲师工作台小程序最高等级 Pro 会员（未注册也可先登记，注册后自动到账），解锁极速报价单、智能排期日历、客户档案与作品集全部高阶权益。
                  </p>
                </div>
              </div>
            </section>

            {/* 本资料包包含的全部资料明细（按 3 大层面 + 阶段分类清晰展示） */}
            {catalogItems.length > 0 && (
              <section
                id="materials-catalog"
                className="rounded-3xl border border-line bg-surface p-6 sm:p-8 space-y-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-5">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-brand-bg text-ink">
                        <BookOpen size={16} />
                      </span>
                      <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-ink">
                        本资料包包含的全部资料明细
                      </h2>
                      <span className="rounded-full bg-ink px-3 py-0.5 text-xs font-bold text-inverse">
                        共 {catalogStats.total} 份
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-ink-muted">
                      100% 美甲师专用资料库 · 覆盖行业调研、实战经营工具与选品设备避坑三大层面。下单后在专属交付页支持全格式在线预览与一键打包下载。
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setCatalogP0Only((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        catalogP0Only
                          ? 'border-ink bg-ink text-inverse'
                          : 'border-line bg-brand-bg text-ink hover:border-ink/50'
                      }`}
                    >
                      <Star size={12} className={catalogP0Only ? 'fill-current' : ''} />
                      <span>只看 P0 必看（{catalogStats.p0Count} 份）</span>
                    </button>
                  </div>
                </div>

                {/* 三大层面切换卡片 */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {([
                    {
                      key: 'all' as const,
                      label: '全部资料',
                      count: catalogStats.total,
                      desc: '完整清单浏览',
                      icon: <Layers size={14} />,
                    },
                    {
                      key: 'industry' as const,
                      label: '行业与市场调研',
                      count: catalogStats.byLayer.industry,
                      desc: '前景/收入/城市成本/赛事',
                      icon: <BarChart3 size={14} />,
                    },
                    {
                      key: 'practice' as const,
                      label: '日常实战与经营工具',
                      count: catalogStats.byLayer.practice,
                      desc: '算账表/话术/美团小红书抖音',
                      icon: <Wrench size={14} />,
                    },
                    {
                      key: 'selection' as const,
                      label: '选品与设备装修避坑',
                      count: catalogStats.byLayer.selection,
                      desc: '甲油胶/打磨机/灯具/装修',
                      icon: <ShoppingCart size={14} />,
                    },
                  ]).map((tab) => {
                    const active = catalogLayerFilter === tab.key
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setCatalogLayerFilter(tab.key)}
                        className={`rounded-2xl border p-3.5 text-left transition ${
                          active
                            ? 'border-ink bg-ink text-inverse shadow-sm'
                            : 'border-line bg-brand-bg text-ink hover:border-ink/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                            {tab.icon}
                            <span>{tab.label}</span>
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              active
                                ? 'bg-white/15 text-inverse'
                                : 'bg-surface text-ink border border-line'
                            }`}
                          >
                            {tab.count}
                          </span>
                        </div>
                        <p
                          className={`mt-1 text-[11px] truncate ${
                            active ? 'text-white/75' : 'text-ink-muted'
                          }`}
                        >
                          {tab.desc}
                        </p>
                      </button>
                    )
                  })}
                </div>

                {/* 多阶段 SKU 时提供阶段快捷切换 */}
                {catalogStats.stages.length > 1 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-ink-muted mr-1">按阶段筛选：</span>
                    {([
                      { value: 'all' as const, label: '全部阶段' },
                      { value: 0, label: '通用工具' },
                      { value: 1, label: '阶段一 · 入门' },
                      { value: 2, label: '阶段二 · 进阶' },
                      { value: 3, label: '阶段三 · 经营' },
                    ] as Array<{ value: number | 'all'; label: string }>)
                      .filter((s) => s.value === 'all' || catalogStats.stages.includes(s.value))
                      .map((s) => {
                        const active = catalogStageFilter === s.value
                        return (
                          <button
                            key={String(s.value)}
                            type="button"
                            onClick={() => setCatalogStageFilter(s.value)}
                            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                              active
                                ? 'border-ink bg-ink text-inverse'
                                : 'border-line bg-surface text-ink-muted hover:text-ink hover:border-ink/40'
                            }`}
                          >
                            {s.label}
                          </button>
                        )
                      })}
                  </div>
                )}

                {/* 分阶段资料卡片清单 */}
                {groupedCatalogByStage.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-line bg-brand-bg py-10 text-center text-xs text-ink-muted">
                    当前筛选条件下暂无匹配资料，可切换上方层面或阶段查看完整清单。
                  </div>
                ) : (
                  <div className="space-y-6">
                    {groupedCatalogByStage.map((group) => (
                      <div key={group.stage} className="space-y-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div>
                            <h3 className="text-sm sm:text-base font-bold text-ink">
                              {group.title}
                            </h3>
                            {group.subtitle && (
                              <p className="text-xs text-ink-muted mt-0.5">{group.subtitle}</p>
                            )}
                          </div>
                          <span className="text-xs font-semibold text-ink-muted">
                            {group.items.length} 份资料
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {group.items.map((item) => {
                            const formatInfo =
                              item.category === 'xlsx'
                                ? { label: 'Excel 表格', icon: <FileSpreadsheet size={12} /> }
                                : item.category === 'image'
                                  ? { label: '高清图卡', icon: <ImageIcon size={12} /> }
                                  : item.category === 'html'
                                    ? { label: 'H5 工具', icon: <Code2 size={12} /> }
                                    : item.category === 'text'
                                      ? { label: '文本文档', icon: <FileText size={12} /> }
                                      : { label: 'PDF 手册', icon: <FileText size={12} /> }

                            const priorityBadge =
                              item.priority === 'P0'
                                ? 'bg-ink text-inverse border-ink'
                                : item.priority === 'P1'
                                  ? 'bg-surface text-ink border-line'
                                  : 'bg-transparent text-ink-muted border-line'

                            return (
                              <div
                                key={item.id}
                                className="rounded-2xl border border-line bg-brand-bg p-4 flex flex-col justify-between gap-2.5 transition hover:border-ink/40"
                              >
                                <div className="space-y-2">
                                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-mono text-[11px] font-bold rounded-md bg-surface border border-line px-1.5 py-0.5 text-ink">
                                        {item.code}
                                      </span>
                                      <span className="inline-flex items-center gap-1 rounded-md bg-surface border border-line px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                                        {formatInfo.icon}
                                        <span>{formatInfo.label}</span>
                                      </span>
                                      <span
                                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${priorityBadge}`}
                                      >
                                        {item.priority === 'P0'
                                          ? 'P0 必看'
                                          : item.priority === 'P1'
                                            ? 'P1 推荐'
                                            : 'P2 进阶'}
                                      </span>
                                    </div>
                                    <span className="text-[11px] font-medium text-ink-muted">
                                      {item.layerLabel}
                                    </span>
                                  </div>

                                  <h4 className="text-sm font-bold text-ink leading-snug">
                                    {item.title}
                                  </h4>

                                  {item.summary && (
                                    <p className="text-xs leading-relaxed text-ink-muted">
                                      {item.summary}
                                    </p>
                                  )}
                                </div>

                                {item.tags && item.tags.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                    {item.tags.slice(0, 4).map((tag) => (
                                      <span
                                        key={tag}
                                        className="rounded-full bg-surface border border-line/80 px-2 py-0.5 text-[10px] text-ink-muted"
                                      >
                                        #{tag}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="rounded-2xl border border-line bg-brand-bg px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock size={13} className="text-ink shrink-0" />
                    <span>以上为本资料包完整目录与内容说明；下单后在专属交付页即可在线预览全文并一键下载最新整包 ZIP。</span>
                  </span>
                  <span className="font-semibold text-ink">资料持续更新 · 免费同步</span>
                </div>
              </section>
            )}

            {/* 已实现功能清单（仅公开已上线能力，不暴露内部待办） */}
            {pkg.implementedFeatures && pkg.implementedFeatures.length > 0 && (
              <section className="rounded-3xl border border-line bg-surface p-6 sm:p-8 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-ink">已上线功能清单</h2>
                  <span className="rounded-full border border-line bg-brand-bg px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                    共 {pkg.implementedFeatures.length} 项
                  </span>
                </div>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {pkg.implementedFeatures.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 rounded-2xl border border-line bg-brand-bg px-4 py-3 text-sm text-ink"
                    >
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
                        <Check size={12} />
                      </span>
                      <span className="leading-relaxed">{feat}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* 更新记录 */}
            {pkg.changelog && pkg.changelog.length > 0 && (
              <section className="rounded-3xl border border-line bg-surface p-6 sm:p-8 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-brand-bg text-ink">
                      <History size={17} />
                    </span>
                    <div>
                      <h2 className="text-lg font-bold text-ink">更新记录</h2>
                      <p className="text-xs text-ink-muted">持续维护迭代，购买后享受版本更新</p>
                    </div>
                  </div>
                  {pkg.version && (
                    <span className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-inverse">
                      当前 {pkg.version}
                    </span>
                  )}
                </div>
                <div className="space-y-2.5">
                  {pkg.changelog.map((line, idx) => (
                    <div
                      key={`${idx}-${line}`}
                      className="rounded-2xl border border-line bg-brand-bg px-4 py-3 text-xs sm:text-sm leading-relaxed text-ink"
                    >
                      {line}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 安全交付与使用保障说明（公开页绝不展示付费二维码/交付链接） */}
            <section className="rounded-3xl border border-line bg-surface p-6 sm:p-8 space-y-5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-brand-bg text-ink">
                  <ShieldCheck size={18} />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-ink">下单后如何安全交付？</h2>
                  <p className="text-xs text-ink-muted">
                    为保障已购用户权益，完整版交付二维码与导入链接不在公开页展示
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-line bg-brand-bg p-4 space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
                    <Lock size={14} />
                    <span>1. 发放专属交付链接</span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    下单确认后，官方为你生成本技能包的专属交付页链接（仅你本人使用）。
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-brand-bg p-4 space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
                    <Clock size={14} />
                    <span>2. 4 小时 / 5 次防泄漏机制</span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    交付链接 4 小时内有效、最多打开 5 次，防恶意转发；若过期可凭订单记录免费补发。
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-brand-bg p-4 space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
                    <QrCode size={14} />
                    <span>3. 自动带出专属安装说明</span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    打开交付页即可看到本包专属的豆包导入二维码、导入链接和一步步安装指引。
                  </p>
                </div>
              </div>
            </section>

            {/* 同阶段或相关技能包推荐 */}
            {relatedPackages.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-ink">同阶段或相关技能包</h2>
                  <Link
                    to="/assistant#pricing"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted hover:text-ink"
                  >
                    <span>查看全部阶段</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {relatedPackages.map((item) => {
                    const relCards = getSkillCardSet(item.skillCode, item.name)
                    const relCover = relCards?.cover || item.coverImageUrl || ''
                    return (
                      <Link
                        key={item.id}
                        to={`/assistant/packages/${item.id}`}
                        className="group rounded-2xl border border-line bg-surface overflow-hidden flex flex-col justify-between transition hover:border-ink/50"
                      >
                        <div>
                          {relCover && (
                            <div className="aspect-square w-full overflow-hidden border-b border-line bg-[#FAF8F5]">
                              <img
                                src={relCover}
                                alt={item.name}
                                className="h-full w-full object-contain transition duration-300 group-hover:scale-[1.02]"
                                loading="lazy"
                              />
                            </div>
                          )}
                          <div className="p-5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded-full border border-line bg-brand-bg px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                                {item.stage}
                              </span>
                              <span className="text-sm font-bold text-ink">{formatPrice(item.price)}</span>
                            </div>
                            <h3 className="mt-3 text-base font-bold text-ink group-hover:underline">
                              {item.name}
                            </h3>
                            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted line-clamp-2">
                              {item.description}
                            </p>
                            <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-ink">
                              <span>查看详情</span>
                              <ArrowRight size={12} />
                            </span>
                          </div>
                        </div>
                      </Link>
                    )
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <SiteFooter />

      {showWechatModal && pkg && (
        <WechatPayBuyModal
          pkg={pkg}
          isMobile={isMobile}
          onClose={() => setShowWechatModal(false)}
          onSwitchToXianyu={
            (pkg.xianyuUrl || config?.xianyuUrl || '').trim()
              ? () => {
                  const url = (pkg.xianyuUrl || config?.xianyuUrl || '').trim()
                  setShowWechatModal(false)
                  if (url) window.open(url, '_blank', 'noopener,noreferrer')
                }
              : undefined
          }
        />
      )}
    </div>
  )
}
