import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Calculator,
  CalendarDays,
  Check,
  Flower2,
  NotebookPen,
  QrCode,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  X,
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

const COMPARISON_ROWS = [
  {
    topic: '发图问价',
    before: '翻聊天记录口头算价 15 分钟，做到一半容易因为加钻/卸甲产生误会',
    after: '10 秒勾选基础款、卸甲和饰品，自动生成明细报价卡片直发微信',
  },
  {
    topic: '档期排班',
    before: '微信备忘录手工记时间，忙起来极易忘记录入或前后两单时间撞车',
    after: '设好每日接待上限与服务缓冲间隔，客户预约自动锁档并双向提醒',
  },
  {
    topic: '老客复购',
    before: '靠脑子记老客的甲型偏好、色系和敏感部位，每次来都要重新问一遍',
    after: '每次服务自动归档实拍与偏好，下次预约前系统自动高亮避坑提醒',
  },
  {
    topic: '客户归属',
    before: '大平台抽成、强推低价团购，还在你的页面下面给客户推荐同行比价',
    after: '不做支付、不碰资金、0 抽成；客户仅从你的分享进入，资料随时导出',
  },
]

const CORE_BENTO_ITEMS = [
  {
    index: '01',
    icon: ReceiptText,
    title: '10 秒微信快捷报价单',
    desc: '面对客户发图问价，勾选基础款、延长、卸甲与饰品，自动汇总价格与定金建议，生成清晰报价卡直发微信，减少反复扯皮。',
    tags: ['10 秒出单', '明细透明', '微信直发'],
    ctaLabel: '立即免登录试算一次',
    ctaTo: '/quote',
  },
  {
    index: '02',
    icon: CalendarDays,
    title: '自动锁档，到店上门不撞单',
    desc: '自由设定每日接待上限、营业时段与单间缓冲时间，支持到店导航指引和上门距离计费，客户约完自动锁位并触发微信提醒。',
    tags: ['每日接待上限', '到店 / 上门', '防撞单'],
    ctaLabel: '查看排班交互演示',
    ctaTo: '/demo',
  },
  {
    index: '03',
    icon: Flower2,
    title: '专属独立主页与作品橱窗',
    desc: '把精选作品、服务价目和预约入口收进一个精致主页。客户扫你的专属码就能看款约时间，彻底告别朋友圈杂乱拼图。',
    tags: ['独立门面', '高清作品集', '扫码直约'],
    ctaLabel: '看样板间主页效果',
    ctaHref: '#flagship',
  },
  {
    index: '04',
    icon: NotebookPen,
    title: '老客甲型档案与复购提醒',
    desc: '记录每位熟客的甲床特征、常做色系、过敏禁忌与历史实拍图；21–28 天换甲周期自动提醒跟进，把一次客做成长期熟客。',
    tags: ['避坑穿透', '实拍归档', '换甲复购'],
    ctaLabel: '看老客档案怎么记',
    ctaTo: '/demo',
  },
]

const WORKFLOW_STEPS = [
  {
    key: 'quote',
    step: '01',
    tab: '发图问价 → 10 秒报价',
    title: '客户微信发来参考图，10 秒回一张明细报价卡',
    desc: '不再手打长文字算加减法。选好基础款、卸甲、建构与钻饰，一键发出带预约入口的明细报价单，客户看得明明白白、更快拍板。',
    cardTitle: '微信快捷报价单 · 实时明细',
    cardBadge: '免扯皮',
    rows: [
      { label: '猫眼渐变基础款（含建构）', value: '¥198' },
      { label: '本甲卸甲（他店）', value: '+¥30' },
      { label: '立体蝴蝶结 + 施华洛世奇碎钻', value: '+¥68' },
    ],
    totalLabel: '预计总价 · 支持预约锁档',
    totalValue: '¥296',
    ctaText: '现在就试算一张报价单',
    ctaTo: '/quote',
  },
  {
    key: 'schedule',
    step: '02',
    tab: '自动锁档 → 防撞单提醒',
    title: '按你设定的每日上限与间隔，自动放出可约时段',
    desc: '每天最多接几单、两单之间留多久消毒整理，全部自己做主。满额自动提示，避免临时插单手忙脚乱，临近预约前微信双向提醒。',
    cardTitle: '周六接待排期 · 自动计算余位',
    cardBadge: '剩余 1 席',
    rows: [
      { label: '10:30 – 12:30 · 林女士（到店 · 极光延长）', value: '已锁定' },
      { label: '12:30 – 13:00 · 整理桌面与工具消毒', value: '30 分钟缓冲' },
      { label: '14:30 – 16:30 · 可预约空档', value: '开放预约' },
    ],
    totalLabel: '今日接待上限 4 单 · 预约前 1 小时自动提醒',
    totalValue: '0 撞单',
    ctaText: '在线体验完整预约流程',
    ctaTo: '/demo',
  },
  {
    key: 'crm',
    step: '03',
    tab: '服务归档 → 老客复购',
    title: '下次见面不用从头再问，老客进门就有默契',
    desc: '完工随手拍张照记一笔实收，系统自动沉淀进客户专属档案。下次她再约时，敏感甲床、偏爱短方圆、上次款式立刻高亮置顶。',
    cardTitle: '熟客档案 · 陈小姐（第 5 次到店）',
    cardBadge: '换甲周期到',
    rows: [
      { label: '甲型与偏好', value: '短方圆 · 显白裸透色系' },
      { label: '避坑提醒', value: '指缘偏薄，打磨需轻柔' },
      { label: '上次服务（26 天前）', value: '烟岚水墨大理石 · ¥268' },
    ],
    totalLabel: '累计消费 ¥1,480 · 建议本周提醒卸甲换新',
    totalValue: '老客留存',
    ctaText: '阅读独立美甲师经营指南',
    ctaTo: '/guides',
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

export default function HomePage() {
  const c = recruitment.zh
  const [scan, setScan] = useState<'try' | 'follow' | 'artist' | null>(null)
  const [scanMeta, setScanMeta] = useState<{ workTitle?: string } | null>(null)
  const [showMobileApply, setShowMobileApply] = useState(false)
  const [livePlans, setLivePlans] = useState<PublicPlanApiItem[] | null>(null)
  const [activeWorkflowIdx, setActiveWorkflowIdx] = useState(0)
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

  const currentWorkflow = WORKFLOW_STEPS[activeWorkflowIdx] || WORKFLOW_STEPS[0]

  return (
    <div className="min-h-screen bg-brand-bg text-ink pb-20 lg:pb-0">
      <Meta />
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <NavBar />

      <main id="main">
        {/* HERO 首屏：扫码即用主链路 + 10 秒报价试算钩子 + WebP 实机界面 */}
        <section
          ref={hero}
          className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-16 sm:pb-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink shadow-xs">
                <Sparkles size={13} className="shrink-0" />
                <span>独立美甲师专属微信工作台 · 核心接单工具永久免费</span>
              </div>

              <h1 className="mt-5 text-[34px] sm:text-[46px] lg:text-[52px] font-extrabold tracking-tight leading-[1.12] text-ink">
                报价、预约、记熟客，
                <br />
                一个小程序全搞定。
              </h1>

              <p className="mt-5 text-[15px] sm:text-base leading-relaxed text-ink-muted max-w-xl">
                不做交易支付、不碰资金、不抽成。10 秒发微信明细报价单、自动锁档防撞单、沉淀熟客甲型与避坑档案——
                <strong className="font-semibold text-ink">不限客户数与预约单量</strong>，仅作品相册大容量按需扩容。
              </p>

              <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={() => setScan('try')}
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-ink px-7 py-3 text-sm font-bold text-inverse shadow-sm transition hover:bg-action-pressed active:scale-[0.98]"
                >
                  <QrCode size={17} />
                  <span>微信扫码免费用</span>
                </button>
                <Link
                  to="/quote"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full border border-line bg-surface px-6 py-3 text-sm font-semibold text-ink transition hover:bg-active-surface"
                >
                  <Calculator size={16} />
                  <span>10 秒报价单试算</span>
                  <ArrowRight size={15} />
                </Link>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted">
                <Link to="/register" className="inline-flex items-center gap-1 hover:text-ink hover:underline">
                  <span>电脑端使用？网页版免费注册</span>
                  <ArrowRight size={12} />
                </Link>
                <span aria-hidden="true">·</span>
                <Link to="/demo" className="inline-flex items-center gap-1 hover:text-ink hover:underline">
                  <span>在线看完整演示</span>
                  <ArrowUpRight size={12} />
                </Link>
              </div>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-2.5 border-t border-line pt-6">
                <div className="flex items-center gap-2 text-xs font-medium text-ink">
                  <ShieldCheck size={15} className="shrink-0 text-ink" />
                  <span>不限客户与预约单量</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-ink">
                  <ShieldCheck size={15} className="shrink-0 text-ink" />
                  <span>0 抽成 · 不碰资金</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-ink">
                  <ShieldCheck size={15} className="shrink-0 text-ink" />
                  <span>客户资产 100% 私域独占</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-line bg-surface/70 p-5 sm:p-7">
                <AppPreview />
              </div>
            </div>
          </div>
        </section>

        {/* 01 / 痛点前后对比 */}
        <section id="comparison" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">
              01 / 效率对比
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
              把每天消耗在微信里的琐碎沟通，收进一个工作台。
            </h2>
            <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-ink-muted">
              不用改变客人在微信找你的习惯，只是把「翻聊天记录算价、备忘录排期、靠脑子记熟客」换成顺手工具。
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-3xl border border-line bg-surface/60 p-6 sm:p-7">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <h3 className="text-sm font-bold text-ink-muted">过去：纯靠微信聊天 + 备忘录</h3>
                <span className="rounded-full border border-line bg-brand-bg px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                  容易漏单扯皮
                </span>
              </div>
              <ul className="mt-5 space-y-4">
                {COMPARISON_ROWS.map((row) => (
                  <li key={row.topic} className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line bg-brand-bg text-ink-muted">
                      <X size={12} />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-ink-muted">{row.topic}</p>
                      <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">{row.before}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-3xl border-2 border-ink bg-surface p-6 sm:p-7 shadow-xs">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <h3 className="text-sm font-bold text-ink">现在：使用 OnlyNail 独立美甲师工作台</h3>
                <span className="rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-semibold text-inverse">
                  清晰省心
                </span>
              </div>
              <ul className="mt-5 space-y-4">
                {COMPARISON_ROWS.map((row) => (
                  <li key={row.topic} className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink text-inverse">
                      <Check size={12} strokeWidth={2.5} />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-ink">{row.topic}</p>
                      <p className="mt-0.5 text-sm leading-relaxed text-ink">{row.after}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 02 / 四大核心能力 Bento Grid */}
        <section id="features" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">
              02 / 核心功能
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
              只解决独立美甲师每天最烦的 4 件事。
            </h2>
            <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-ink-muted">
              不套用连锁大店的复杂收银与会员卡流程，只保留一个人接单真正高频用得上的核心工具。
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            {CORE_BENTO_ITEMS.map((item) => {
              const Icon = item.icon
              return (
                <article
                  key={item.title}
                  className="flex flex-col justify-between rounded-3xl border border-line bg-surface p-6 sm:p-7 transition hover:border-ink/40"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-line bg-brand-bg text-ink">
                        <Icon size={20} strokeWidth={1.7} />
                      </div>
                      <span className="font-mono text-xs font-semibold text-ink-muted">
                        {item.index}
                      </span>
                    </div>

                    <h3 className="mt-5 text-lg font-bold tracking-tight text-ink">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                      {item.desc}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                    <div className="flex flex-wrap gap-1.5">
                      {item.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full border border-line bg-brand-bg px-2.5 py-1 text-[11px] font-medium text-ink-muted"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    {item.ctaTo ? (
                      <Link
                        to={item.ctaTo}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:underline"
                      >
                        <span>{item.ctaLabel}</span>
                        <ArrowRight size={13} />
                      </Link>
                    ) : (
                      <a
                        href={item.ctaHref}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:underline"
                      >
                        <span>{item.ctaLabel}</span>
                        <ArrowRight size={13} />
                      </a>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        {/* 03 / 交互式 3 步体验流 */}
        <section id="workflow" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="rounded-3xl border border-line bg-surface p-6 sm:p-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">
                  03 / 一单服务的完整闭环
                </p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
                  点一下，看看一笔微信预约怎么跑完。
                </h2>
              </div>

              <div
                role="tablist"
                aria-label="服务闭环切换"
                className="flex flex-wrap gap-2"
              >
                {WORKFLOW_STEPS.map((step, idx) => (
                  <button
                    key={step.key}
                    type="button"
                    role="tab"
                    aria-selected={activeWorkflowIdx === idx}
                    onClick={() => setActiveWorkflowIdx(idx)}
                    className={`min-h-[40px] rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                      activeWorkflowIdx === idx
                        ? 'bg-ink text-inverse'
                        : 'border border-line bg-brand-bg text-ink-muted hover:text-ink'
                    }`}
                  >
                    {step.step} · {step.tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5">
                <span className="inline-flex rounded-full border border-line bg-brand-bg px-3 py-1 font-mono text-xs font-bold text-ink">
                  STEP {currentWorkflow.step}
                </span>
                <h3 className="mt-4 text-xl sm:text-2xl font-bold tracking-tight text-ink">
                  {currentWorkflow.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                  {currentWorkflow.desc}
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link
                    to={currentWorkflow.ctaTo}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                  >
                    <span>{currentWorkflow.ctaText}</span>
                    <ArrowRight size={14} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setScan('try')}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-ink hover:bg-brand-bg"
                  >
                    <QrCode size={14} />
                    <span>小程序里真机体验</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-2xl border border-line bg-brand-bg p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2 border-b border-line pb-3.5">
                    <strong className="text-sm font-bold text-ink">{currentWorkflow.cardTitle}</strong>
                    <span className="rounded-full bg-surface border border-line px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                      {currentWorkflow.cardBadge}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    {currentWorkflow.rows.map((r) => (
                      <div
                        key={r.label}
                        className="flex items-center justify-between gap-4 rounded-xl bg-surface border border-line px-4 py-3 text-sm"
                      >
                        <span className="text-ink">{r.label}</span>
                        <span className="font-semibold text-ink shrink-0">{r.value}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-ink px-4 py-3 text-inverse">
                    <span className="text-xs opacity-85">{currentWorkflow.totalLabel}</span>
                    <strong className="text-base font-extrabold">{currentWorkflow.totalValue}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 04 / 真实主页效果预览 */}
        <FlagshipShowcaseSection
          onOpenScan={(type, meta) => {
            setScanMeta(meta || null)
            setScan(type)
          }}
        />

        {/* 05 / 透明定价：顶部统一免费能力通栏 + 4 档差异卡片 */}
        <section id="pricing" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">
              05 / 工具免费 · 相册按需扩容
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
              {c.pricingTitle}
            </h2>
            <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-ink-muted">
              {c.pricingIntro}
            </p>
          </div>

          {/* 全版本永久免费包含通栏 */}
          <div className="mt-6 rounded-2xl border border-line bg-surface p-4 sm:p-5">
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

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                      onClick={() => setScan('try')}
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

          <p className="mt-4 text-xs text-ink-muted">
            {c.pricingNote}
          </p>
        </section>

        {/* 06 / 3 步上手 + 精选 FAQ + 黑曜石收口 Banner */}
        <section id="flow" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">
              06 / 开始使用
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
              {c.flowTitle}
            </h2>
            <p className="mt-2 text-sm text-ink-muted">{c.flowNote}</p>
          </div>

          <ol className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            {c.steps.map((step, i) => (
              <li
                key={step}
                className="rounded-2xl border border-line bg-surface p-5 sm:p-6"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand-bg border border-line font-mono text-xs font-bold text-ink">
                  0{i + 1}
                </span>
                <h3 className="mt-3.5 text-base font-bold text-ink">{step}</h3>
              </li>
            ))}
          </ol>

          <div className="mt-12 rounded-3xl border border-line bg-surface p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="text-base sm:text-lg font-bold text-ink">{c.faqTitle}</h3>
              <Link
                to="/faq"
                className="inline-flex min-h-[40px] items-center gap-1 text-xs font-semibold text-ink-muted hover:text-ink"
              >
                <span>{c.allFaq}</span>
                <ArrowRight size={14} />
              </Link>
            </div>
            <div className="divide-y divide-line">
              {c.faqs.slice(0, 4).map((item) => (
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
          </div>

          {/* 高对比黑曜石收口 Banner */}
          <div className="mt-10 rounded-3xl bg-ink p-7 sm:p-10 text-inverse">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="max-w-xl">
                <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                  {c.finalTitle}
                </h3>
                <p className="mt-2 text-sm leading-relaxed opacity-85">
                  {c.finalIntro}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setScan('try')}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-inverse px-6 py-2.5 text-sm font-bold text-ink transition hover:opacity-90"
                >
                  <QrCode size={16} />
                  <span>微信扫码免费用</span>
                </button>
                <Link
                  to="/quote"
                  className="inline-flex min-h-[48px] items-center gap-1.5 rounded-full border border-inverse/30 px-5 py-2.5 text-sm font-semibold text-inverse transition hover:bg-inverse/10"
                >
                  <span>10 秒报价试算</span>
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
          </div>
        </section>
      </main>

      <SiteFooter />

      {showMobileApply && !scan && (
        <div className="fixed inset-x-0 bottom-0 z-30 lg:hidden border-t border-line bg-surface/95 backdrop-blur-md px-4 py-3">
          <div className="grid grid-cols-2 gap-2.5">
            <Link
              to="/quote"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-semibold text-ink"
            >
              <Calculator size={14} />
              <span>10 秒报价试算</span>
            </Link>
            <button
              type="button"
              onClick={() => setScan('try')}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-ink px-3 text-xs font-bold text-inverse"
            >
              <QrCode size={14} />
              <span>微信扫码免费用</span>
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
