import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, QrCode, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import ScanQrModal from '../components/ScanQrModal'
import SubscriptionWechatPayModal from '../components/SubscriptionWechatPayModal'
import WechatPayBuyModal from '../components/WechatPayBuyModal'
import { Meta } from '../components/Meta'
import {
  getPublicAssistantConfig,
  type PublicAssistantSkillPackage,
} from '../services/api'

const CREATOR_CONSOLE_URL = import.meta.env.VITE_CREATOR_URL || 'https://tech.lunails.cn'

interface PublicPlanApiItem {
  id: number
  code: string
  name: string
  price: number
  originalPrice?: number
  effectivePrice?: number
  billingCycle: string
}

const PRICING_FAQS = [
  {
    q: '买了 ¥49.9 技能资料版，首年还需要单独花钱开小程序进阶版吗？',
    a: '不需要。¥49.9 技能资料版是一次性买断费用，购买即直赠首年 OnlyNail 小程序进阶版免费（价值 ¥199/年），首年内无需再付任何月费或年费。',
  },
  {
    q: '小程序进阶版的月付和年付怎么算？',
    a: '小程序进阶版月付 ¥19.9/月；选择年会员直接免 2 个月费用，仅需付 10 个月价格（¥199/年）。没有自动续费套路，到期可自由选择续费或切回免费版。',
  },
  {
    q: '如果到期后不续费进阶版，免费版还能继续用吗？数据会丢吗？',
    a: '可以继续用，数据不会丢失。切回免费版后，官网 6 款手机工具、小程序核心预约接单与老客资料依然正常使用，0 抽成、不碰资金。',
  },
  {
    q: '¥49.9 一次性费用具体包含哪些后续更新？',
    a: '24 小时专业美甲助理后续版本迭代、3 阶段实战资料库以及官网后续持续上新的工具模板、防砍价话术库全部免费同步，无额外补差价。',
  },
]

const ROADMAP_ITEMS = [
  {
    status: '已上线',
    title: '6 款免登录免费手机工具',
    desc: '30 秒起步自测、10 秒报价单、排期公告、店铺价目表、招手模海报、时薪房租体检。',
  },
  {
    status: '已上线',
    title: '24 小时专业美甲助理 + 3 阶段实战资料库',
    desc: '内置美甲工序工时、25% 房租红线与 4 行档案卡记忆，覆盖入门、接单、开店全周期。',
  },
  {
    status: '持续上新',
    title: '当季流行款报价模板与节假日海报皮肤',
    desc: '按季节与春节/七夕/国庆等节点持续更新高颜值模板与话术库，技能资料版永久免费同步。',
  },
  {
    status: '持续上新',
    title: '各线城市开店基准与新工具优先体验',
    desc: '持续更新一至四线城市房租/客单参考基准及新上线的经营小工具，一次买断无补差价。',
  },
]

export default function PricingPage() {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly')
  const [scanOpen, setScanOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [publicPlans, setPublicPlans] = useState<PublicPlanApiItem[]>([])
  const [subModalOpen, setSubModalOpen] = useState(false)
  const [masterPkg, setMasterPkg] = useState<PublicAssistantSkillPackage | null>(null)
  const [assistantPayOpen, setAssistantPayOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch('/api/public/plans')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return
        const list = Array.isArray(data) ? data : Array.isArray(data.plans) ? data.plans : []
        setPublicPlans(list)
      })
      .catch(() => {})

    getPublicAssistantConfig()
      .then((cfg) => {
        if (cancelled || !cfg?.packages) return
        const found =
          cfg.packages.find(
            (pkg) =>
              pkg.skillCode === 'onlynail-master' || /全家桶|9合1|全周期|三合一/.test(pkg.name),
          ) || cfg.packages[0] || null
        setMasterPkg(found)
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

  // 匹配后端可用的付费套餐 code，用于微信支付订阅弹窗
  const targetPlanCode = useMemo(() => {
    const paid = publicPlans.filter((p) => p.code !== 'free' && Number(p.effectivePrice ?? p.price) > 0)
    const matched =
      paid.find((p) => p.billingCycle === billingCycle) ||
      paid.find((p) => /pro|advanced/i.test(p.code)) ||
      paid[0]
    return matched?.code || (billingCycle === 'yearly' ? 'pro_yearly' : 'pro_monthly')
  }, [publicPlans, billingCycle])

  const proUnitPrice = billingCycle === 'yearly' ? 199 : 19.9
  const proOriginalPrice = billingCycle === 'yearly' ? 238.8 : undefined

  const siteOrigin = ['https:', '', 'lunails.cn'].join('/')
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: `${siteOrigin}/` },
        { '@type': 'ListItem', position: 2, name: '会员方案', item: `${siteOrigin}/pricing` },
      ],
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
        title="会员方案与价格 — 技能资料版 ¥49.9 & 小程序进阶版 ¥19.9/月 | OnlyNail"
        description="OnlyNail 极简双轨方案：技能资料版 ¥49.9 一次性买断（直赠首年小程序进阶版免费）；小程序工具分免费版与进阶版（¥19.9/月，年付 ¥199 免 2 个月）。"
        keywords="OnlyNail价格,美甲超级助理价格,美甲小程序收费,独立美甲师软件免费版"
        canonicalPath="/pricing"
        jsonLd={jsonLd}
      />
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <NavBar />

      <main id="main">
        {/* Band 1：极简 2 大类 SKU 清晰总览 */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-18 sm:pb-24">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <div className="max-w-2xl">
              <h1 className="font-display text-[32px] sm:text-[44px] font-bold leading-[1.18] tracking-[-0.02em] text-ink text-balance">
                两套极简方案，一眼看懂怎么选
              </h1>
              <p className="mt-4 text-[15px] sm:text-[17px] leading-[1.75] text-ink-muted">
                想一次配齐 24 小时美甲助理与实战资料，选 ¥49.9 一次性买断（直接送首年小程序进阶版）；只想日常用小程序管预约和老客，免费起步，按需 ¥19.9/月 升级进阶版。
              </p>
            </div>
            <Link
              to="/assistant/orders"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full border border-line bg-surface px-5 text-sm font-medium text-ink transition hover:bg-sand"
            >
              已购订单查询
            </Link>
          </div>

          <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* SKU 1：技能 / 资料版（¥49.9 一次性买断 · 主推） */}
            <article className="lg:col-span-7 rounded-2xl bg-ink p-7 sm:p-10 text-inverse flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-2xl sm:text-[28px] font-bold text-inverse">
                    技能 / 资料版（全周期陪伴会员）
                  </h2>
                  <span className="text-xs font-medium text-inverse/75">
                    一次性买断 · 永久有效
                  </span>
                </div>

                <div className="mt-5 flex items-baseline gap-3">
                  <span className="font-display text-5xl font-bold tabular-nums text-inverse">
                    ¥49.9
                  </span>
                  <span className="text-sm text-inverse/75">
                    一次性费用 · 直赠首年小程序进阶版（价值 ¥199）
                  </span>
                </div>

                <p className="mt-4 text-sm sm:text-[15px] leading-[1.75] text-inverse/80">
                  适合从 0 基础学美甲、练手接单到独立开店的纯小白：买断 24 小时懂行且有记忆的专业美甲助理、全套实战资料与官网后续持续上新模板，首年小程序进阶版直接免费送。
                </p>

                <ul className="mt-7 space-y-3 border-t border-inverse/15 pt-6 text-sm text-inverse/90">
                  {[
                    '24 小时专业美甲助理永久使用与迭代升级（懂美甲门道、记住你的成长）',
                    '入门避坑、看图报价、开店选址全周期实战资料库与防砍价话术库',
                    '官网后续持续上新的报价模板、海报皮肤与工具权益全部免费同步',
                    '直赠首年 OnlyNail 小程序进阶版免费（价值 ¥199/年）+ 纯小白 1 对 1 包教会',
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check size={16} className="mt-0.5 shrink-0 text-inverse" aria-hidden="true" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3">
                {masterPkg ? (
                  <button
                    type="button"
                    onClick={() => setAssistantPayOpen(true)}
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-[#07C160] px-6 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(7,193,96,0.55)] transition hover:bg-[#06AD56] active:scale-[0.99]"
                  >
                    <Wallet size={15} aria-hidden="true" />
                    <span>微信支付 ¥{masterPkg.price.replace(/^[¥￥]+/, '')} 买断（赠首年进阶版）</span>
                  </button>
                ) : (
                  <Link
                    to="/assistant#pricing"
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-[#07C160] px-6 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(7,193,96,0.55)] transition hover:bg-[#06AD56] active:scale-[0.99]"
                  >
                    <span>¥39.9 一次性买断（赠首年进阶版）</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                )}
                <Link
                  to="/assistant"
                  className="inline-flex min-h-[44px] items-center justify-center text-sm text-inverse/80 hover:text-inverse hover:underline underline-offset-4 px-2"
                >
                  看助理真实对话
                </Link>
              </div>
            </article>

            {/* SKU 2：小程序 / 工具进阶版（按月 ¥19.9 / 按年 ¥199 免 2 个月） */}
            <article className="lg:col-span-5 rounded-2xl border border-line bg-surface p-7 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-2xl font-bold text-ink">
                    小程序进阶版
                  </h2>
                  <span className="text-xs font-medium text-ink-muted">
                    按月 / 按年订阅
                  </span>
                </div>

                {/* Apple 分段月付/年付切换 */}
                <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-sand/70 p-1">
                  <button
                    type="button"
                    onClick={() => setBillingCycle('monthly')}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold transition focus:outline-none ${
                      billingCycle === 'monthly'
                        ? 'bg-surface text-ink shadow-2xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    按月付 · ¥19.9/月
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('yearly')}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold transition focus:outline-none ${
                      billingCycle === 'yearly'
                        ? 'bg-surface text-ink shadow-2xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    年会员 · 省 2 个月
                  </button>
                </div>

                <div className="mt-5 flex items-baseline gap-2.5">
                  <span className="font-display text-4xl font-bold tabular-nums text-ink">
                    ¥{proUnitPrice}
                  </span>
                  <span className="text-sm text-ink-muted">
                    / {billingCycle === 'yearly' ? '年（付 10 个月免 2 个月）' : '月'}
                  </span>
                  {proOriginalPrice ? (
                    <span className="text-xs line-through text-ink-muted tabular-nums">
                      原价 ¥{proOriginalPrice}
                    </span>
                  ) : null}
                </div>

                <p className="mt-3 text-sm leading-[1.7] text-ink-muted">
                  适合日常接单变多、需要更大高清作品云空间与完整老客档案管理的美甲师。免费版永久可用，按需升级。
                </p>

                <ul className="mt-6 space-y-3 border-t border-line pt-6 text-sm text-ink">
                  {[
                    '高清作品云空间大幅扩容，展示更多原创款式',
                    '完整老客甲型档案、避坑穿透提醒与复购周期提醒',
                    '永久电子价目库保存，报价单直达客户在线锁档预约',
                    '0 抽成、不碰资金，到期无自动续费套路',
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check size={16} className="mt-0.5 shrink-0 text-ink" aria-hidden="true" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setSubModalOpen(true)}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#07C160] px-6 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(7,193,96,0.5)] transition hover:bg-[#06AD56] active:scale-[0.99]"
                >
                  <Wallet size={15} aria-hidden="true" />
                  <span>
                    {billingCycle === 'yearly'
                      ? '开通年会员（¥199/年）'
                      : '按月开通进阶版（¥19.9/月）'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setScanOpen(true)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border border-line bg-brand-bg px-5 text-xs font-medium text-ink transition hover:bg-sand"
                >
                  <QrCode size={14} aria-hidden="true" />
                  <span>或先微信扫码免费用基础版（¥0）</span>
                </button>
              </div>
            </article>
          </div>

          {/* 风险逆转保障条 */}
          <div className="mt-8 rounded-2xl border border-line bg-surface px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-ink">
              <span className="inline-flex items-center gap-1.5">
                <Check size={14} aria-hidden="true" />
                付款后即刻自动发货
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check size={14} aria-hidden="true" />
                纯小白不会用客服 1 对 1 包教会
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check size={14} aria-hidden="true" />
                无任何自动续费套路
              </span>
            </div>
            <span className="text-xs text-ink-muted">
              0 抽成 · 不碰资金 · 客户与作品归你本人
            </span>
          </div>
        </section>

        {/* Band 2：小程序免费版 vs 进阶版（仅 2 档极简对比） */}
        <section className="bg-sand py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-[28px] sm:text-[36px] font-bold leading-[1.22] text-ink text-balance">
                小程序工作台只有两个版本：免费版与进阶版
              </h2>
              <p className="mt-3 text-[15px] leading-[1.75] text-ink-muted">
                不搞复杂多档位套路，起步先用免费版，接单量上来后再升级进阶版（买 ¥49.9 技能资料版首年已直接赠送）。
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-surface p-7 space-y-5">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-xl font-bold text-ink">免费版</h3>
                  <span className="font-display text-2xl font-bold text-ink tabular-nums">
                    ¥0 永久
                  </span>
                </div>
                <p className="text-sm leading-[1.7] text-ink-muted">
                  适合刚起步练手、兼职接单的美甲师，核心接单链路完全免费。
                </p>
                <ul className="space-y-2.5 border-t border-line pt-5 text-sm text-ink">
                  <li className="flex items-start gap-2">
                    <Check size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>官网 6 款手机免费工具免登录不限次使用</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>小程序基础预约排班、防撞单与快捷报价</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>专属预约主页与基础作品展示，0 抽成</span>
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl bg-surface border border-ink/20 p-7 space-y-5">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-xl font-bold text-ink">进阶版</h3>
                  <span className="font-display text-2xl font-bold text-ink tabular-nums">
                    ¥19.9/月 · ¥199/年
                  </span>
                </div>
                <p className="text-sm leading-[1.7] text-ink-muted">
                  适合稳定接单与独立工作室，买 ¥49.9 技能资料版直赠首年免费。
                </p>
                <ul className="space-y-2.5 border-t border-line pt-5 text-sm text-ink">
                  <li className="flex items-start gap-2">
                    <Check size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>包含免费版全部权益，高清作品云空间大幅扩容</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>完整老客甲型特征、忌口避坑穿透提醒与复购管理</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>永久电子价目库、完整经营数据导出与年付免 2 个月优惠</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Band 3：持续上新路线图 + FAQ */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-20">
          <div>
            <div className="max-w-2xl">
              <h2 className="font-display text-[28px] sm:text-[36px] font-bold leading-[1.22] text-ink text-balance">
                技能资料版持续上新计划
              </h2>
              <p className="mt-3 text-[15px] leading-[1.75] text-ink-muted">
                ¥49.9 一次买断后，以下内容与工具模板持续更新全部免费同步，不补差价。
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
              {ROADMAP_ITEMS.map((item) => (
                <div key={item.title} className="border-t border-line pt-5">
                  <span className="text-xs font-semibold text-accent-warm">{item.status}</span>
                  <h3 className="mt-1.5 text-lg font-bold text-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-[1.75] text-ink-muted">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-4 mb-6">
              <h2 className="font-display text-2xl sm:text-[32px] font-bold text-ink">
                关于收费与权益的常见问题
              </h2>
              <Link
                to="/faq"
                className="inline-flex min-h-[44px] items-center gap-1 text-sm font-medium text-ink hover:underline underline-offset-4"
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

            <div className="mt-14 flex flex-wrap items-center justify-between gap-4 text-sm text-ink-muted">
              <span>需要网页端大屏管理客户与作品？</span>
              <a
                href={CREATOR_CONSOLE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1 font-medium text-ink hover:underline underline-offset-4"
              >
                <span>打开美甲师网页后台</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />

      {scanOpen && <ScanQrModal type="try" onClose={() => setScanOpen(false)} />}
      {subModalOpen && (
        <SubscriptionWechatPayModal
          plan={{
            code: targetPlanCode,
            name: billingCycle === 'yearly' ? '小程序进阶版（年会员）' : '小程序进阶版（月付）',
            unitPrice: proUnitPrice,
            originalPrice: proOriginalPrice,
            billingCycle,
            storageHighlight:
              billingCycle === 'yearly'
                ? '年会员免 2 个月费用（付 10 个月享 12 个月）'
                : '按月灵活订阅，无自动续费',
          }}
          isMobile={isMobile}
          onClose={() => setSubModalOpen(false)}
          onOpenMiniProgramQr={() => setScanOpen(true)}
        />
      )}
      {assistantPayOpen && masterPkg && (
        <WechatPayBuyModal
          pkg={{
            id: masterPkg.id,
            name: '技能 / 资料版（全周期陪伴会员）',
            version: masterPkg.version,
            stage: masterPkg.stage,
            price: masterPkg.price,
            originalPrice: masterPkg.originalPrice,
          }}
          isMobile={isMobile}
          onClose={() => setAssistantPayOpen(false)}
        />
      )}
    </div>
  )
}
