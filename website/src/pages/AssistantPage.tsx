import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, QrCode, Wallet } from 'lucide-react'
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

const CORE_PILLARS = [
  {
    title: '懂美甲行业门道，对每条输出严格把关',
    desc: '内置美甲真实工序工时、耗材成本、城市房租 25% 红线与培训防套盒标准。绝不散漫发散、不给空泛鸡汤，时薪过低或房租超红线直接踩刹车亮红牌，给出的微信报价和防砍价话术拿来就能发客人。',
  },
  {
    title: '有记忆、有成长性，24 小时越用越懂你',
    desc: '配合你的 4 行美甲师档案卡，它会记住你的城市、当前阶段、做单速度、纯色基础价与个人偏好（不想露脸、颈椎怕久坐、求稳不冒进）。从 0 基础学艺陪你走到独立开店，每次打开都接着你的进度往下走。',
  },
]

const INSTALL_STEPS = [
  {
    step: '01',
    title: '选阶段或一步到位成为早鸟会员',
    desc: '微信支付下单后即刻自动发货，无需等待人工审核。',
  },
  {
    step: '02',
    title: '点开交付页一键领进豆包',
    desc: '同时下载配套分阶段 PDF 清单、带公式表格与防砍价话术库，并一键激活赠品 1 年小程序 Pro。',
  },
  {
    step: '03',
    title: '贴上你的 4 行档案卡开始提问',
    desc: '像发微信一样提问或发客人参考图，不会用随时找客服 1 对 1 包教会。',
  },
]

export default function AssistantPage() {
  const cfg = ASSISTANT_CONFIG
  const [remoteCfg, setRemoteCfg] = useState<PublicAssistantConfig | null>(null)
  const [activeDialogueKey, setActiveDialogueKey] = useState<'start' | 'quote' | 'studio'>('quote')
  const [showFollowModal, setShowFollowModal] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [wechatModalPkg, setWechatModalPkg] = useState<PublicAssistantSkillPackage | null>(null)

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

  // 仅当后端配置了明确的 3 阶段分包时才展示，彻底过滤历史 9 个细分单包
  const stagePackages = useMemo(
    () =>
      dynamicPackages.filter(
        (pkg) =>
          pkg.id !== masterPackage?.id &&
          /^(onlynail-stage[123]|stage[123])$/i.test(pkg.skillCode || '') ||
          /入门避坑版|接单提升版|开店经营版/.test(pkg.name || ''),
      ),
    [dynamicPackages, masterPackage],
  )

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

  const masterDisplayPrice = masterPackage?.price
    ? `¥${masterPackage.price.replace(/^[¥￥]+/, '')}`
    : fullFallbackPlan.price
  const masterOriginalPrice = masterPackage?.originalPrice
    ? `¥${masterPackage.originalPrice.replace(/^[¥￥]+/, '')}`
    : fullFallbackPlan.originalPrice

  const mergedFaqs = useMemo(() => {
    if (remoteCfg?.faqs && remoteCfg.faqs.length > 0) {
      return remoteCfg.faqs
    }
    return cfg.faqs
  }, [cfg.faqs, remoteCfg])

  const shareUrl =
    typeof window !== 'undefined'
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
        price: masterDisplayPrice.replace(/^[¥￥]+/, ''),
        priceCurrency: 'CNY',
        description:
          `技能资料版 ${masterDisplayPrice} 一次性买断：24 小时全周期专业美甲助理 + 3 阶段实战资料 + 官网后续持续上新模板 + 直赠首年小程序进阶版免费（价值 ¥199/年）`,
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
        title="OnlyNail 美甲超级助理 — 懂行、有记忆、24 小时陪你成长的专业搭档"
        description="不是散漫聊天的通用 AI，而是深耕美甲行业、对输出严格把关、还会记住你成长轨迹的 24 小时专属美甲助理。支持选校避坑、看图拆工时报价与开店房租红线把关。"
        keywords="美甲AI助理,豆包美甲技能,美甲看图报价,美甲防砍价话术,美甲培训避坑,美甲开店选址,OnlyNail"
        canonicalPath="/assistant"
        jsonLd={jsonLd}
      />
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <NavBar />

      <main id="main">
        {/* Band 1：Hero — 丰满助理两大核心特质 */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-18 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7">
              <h1 className="font-display text-[32px] sm:text-[44px] lg:text-[48px] font-bold leading-[1.18] tracking-[-0.02em] text-ink text-balance">
                懂美甲门道、对结果把关，24 小时越用越懂你的私人助理
              </h1>
              <p className="mt-5 text-[15px] sm:text-[17px] leading-[1.75] text-ink-muted max-w-2xl">
                小到客人发一张网图怎么拆工时报价、怎么回砍价微信，大到你所在城市学美甲避坑与开店房租红线，像给懂 10 年门道的同行前辈发微信一样问它就行。
              </p>

              <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3">
                {masterPackage ? (
                  <button
                    type="button"
                    onClick={() => setWechatModalPkg(masterPackage)}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#07C160] px-7 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(7,193,96,0.5)] transition hover:bg-[#06AD56] active:scale-[0.99]"
                  >
                    <Wallet size={15} aria-hidden="true" />
                    <span>{masterDisplayPrice} 立即开通（赠首年进阶版）</span>
                  </button>
                ) : (
                  <Link
                    to="/pricing"
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#07C160] px-7 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(7,193,96,0.5)] transition hover:bg-[#06AD56] active:scale-[0.99]"
                  >
                    <span>{masterDisplayPrice} 立即开通（赠首年进阶版）</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                )}
                <Link
                  to="/tools/self-check"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-ink/20 bg-surface px-6 text-sm font-semibold text-ink transition hover:bg-sand"
                >
                  先免费做 30 秒起步自测
                </Link>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-muted">
                <Link to="/assistant/orders" className="hover:text-ink hover:underline underline-offset-4">
                  已购订单查询
                </Link>
                <span className="text-line" aria-hidden="true">·</span>
                <Link to="/tools/companion" className="hover:text-ink hover:underline underline-offset-4">
                  免费生成 4 行美甲师档案卡
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-sand p-6 sm:p-8 flex flex-col items-center text-center">
                <img
                  src="/images/persona-v4.1/mascot-halfbody-transparent.png"
                  alt="OnlyNail 24 小时美甲超级助理"
                  className="h-56 sm:h-64 w-auto object-contain"
                />
                <p className="mt-4 text-sm font-semibold text-ink">
                  OnlyNail 全周期美甲超级助理
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted max-w-xs">
                  记住你的城市、阶段与偏好 · 24 小时随时答疑 · 纯小白 1 对 1 包教会
                </p>
              </div>
            </div>
          </div>

          <div className="mt-14 grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
            {CORE_PILLARS.map((pillar) => (
              <div key={pillar.title} className="border-t border-ink/20 pt-6">
                <h2 className="text-lg font-bold text-ink">{pillar.title}</h2>
                <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.75] text-ink-muted">
                  {pillar.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Band 2：真实问答样张 + 为什么不直接用普通豆包 */}
        <section className="bg-sand py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-14">
            <div>
              <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
                <div className="max-w-xl">
                  <h2 className="font-display text-[28px] sm:text-[36px] font-bold leading-[1.22] text-ink text-balance">
                    看一眼真实对话：1 轮给到能照做的答案
                  </h2>
                  <p className="mt-2.5 text-[15px] leading-[1.75] text-ink-muted">
                    切一下不同阶段，看助理怎么帮你排雷、拆工时和守住底线。
                  </p>
                </div>

                <div
                  className="flex items-center gap-2 shrink-0"
                  role="tablist"
                  aria-label="切换不同阶段真实问答"
                >
                  {cfg.heroDialogues.map((item) => {
                    const active = item.key === activeDialogueKey
                    return (
                      <button
                        key={item.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveDialogueKey(item.key)}
                        className={`min-h-[44px] rounded-full px-4 text-sm font-medium transition ${
                          active
                            ? 'bg-ink text-inverse'
                            : 'bg-brand-bg text-ink-muted hover:text-ink'
                        }`}
                      >
                        {item.tabLabel}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-5 rounded-2xl bg-brand-bg p-6">
                  <div className="text-xs font-medium text-ink-muted">小白真实提问</div>
                  <p className="mt-2.5 text-[15px] leading-[1.75] font-medium text-ink">
                    “{activeDialogue.userQuestion}”
                  </p>
                </div>
                <div className="lg:col-span-7 rounded-2xl bg-surface p-6 sm:p-7">
                  <div className="text-xs font-medium text-accent-warm">
                    OnlyNail 美甲助理 · 1 轮落地把关回复
                  </div>
                  <p className="mt-2.5 text-base font-semibold leading-[1.65] text-ink">
                    {activeDialogue.assistantSummary}
                  </p>
                  <ul className="mt-4 space-y-2.5 text-sm leading-[1.7] text-ink-muted">
                    {activeDialogue.assistantBullets.map((line) => (
                      <li key={line} className="flex items-start gap-2.5">
                        <Check size={15} className="mt-1 shrink-0 text-ink" aria-hidden="true" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-5 border-t border-line pt-3.5 text-xs text-ink-muted">
                    {activeDialogue.footnote}
                  </p>
                </div>
              </div>
            </div>

            {/* 与普通通用 AI 对比 */}
            <div>
              <h3 className="font-display text-2xl sm:text-[30px] font-bold text-ink">
                和直接问普通 AI 有什么区别？
              </h3>
              <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                {cfg.comparisons.map((row) => (
                  <div key={row.dimension} className="rounded-2xl bg-surface p-6 space-y-3">
                    <div className="text-base font-bold text-ink">{row.dimension}</div>
                    <p className="text-xs leading-[1.7] text-ink-muted">
                      普通通用 AI：{row.rawDoubao}
                    </p>
                    <p className="border-t border-line pt-3 text-sm leading-[1.7] text-ink font-medium">
                      OnlyNail 助理：{row.onlynailAssistant}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Band 3：版本选择与直接微信支付下单（保留完整线上支付能力） */}
        <section id="pricing" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="max-w-2xl">
            <h2 className="font-display text-[28px] sm:text-[36px] font-bold leading-[1.22] text-ink text-balance">
              选一个适合你的版本，付款即刻自动发货
            </h2>
            <p className="mt-3 text-[15px] leading-[1.75] text-ink-muted">
              一次买断无自动续费。推荐直接选 {masterDisplayPrice} 技能资料版（全周期陪伴会员），3 个阶段全覆盖且官网后续持续上新模板免费同步，直赠首年小程序进阶版免费（价值 ¥199/年）。
            </p>
          </div>

          {/* 主推：早鸟永久陪伴会员（全周期三合一） */}
          <div className="mt-10 rounded-2xl bg-ink p-7 sm:p-10 text-inverse">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="font-display text-2xl sm:text-[30px] font-bold text-inverse">
                    早鸟永久陪伴会员（全周期三合一）
                  </h3>
                  <span className="text-xs font-medium text-inverse/75">
                    推荐 · 一次买断永久同步
                  </span>
                </div>
                <p className="text-sm sm:text-[15px] leading-[1.75] text-inverse/80">
                  {masterPackage?.description || fullFallbackPlan.summary}
                </p>
                <ul className="space-y-2.5 pt-2 text-sm text-inverse/90">
                  {[
                    '全周期、有记忆的 24 小时美甲超级助理永久使用与版本升级',
                    '全部 3 阶段 PDF 实战手册、公式表格、话术库 + 官网后续持续上新模板',
                    '免费赠送首年 OnlyNail 微信小程序进阶版（价值 ¥199/年）',
                    '纯小白 1 对 1 协助上手包教会，无任何隐形续费',
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check size={16} className="mt-0.5 shrink-0 text-inverse" aria-hidden="true" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-5 lg:border-l lg:border-inverse/15 lg:pl-8 space-y-5">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="font-display text-5xl font-bold tabular-nums text-inverse">
                    {masterDisplayPrice}
                  </span>
                  {masterOriginalPrice && masterOriginalPrice !== masterDisplayPrice && (
                    <span className="text-base line-through tabular-nums text-inverse/55">
                      {masterOriginalPrice}
                    </span>
                  )}
                  <span className="text-sm text-inverse/75">
                    一次性买断 · 赠首年小程序进阶版
                  </span>
                </div>
                <p className="text-xs text-inverse/75">
                  早鸟一次买断 · 后续新模板与助理更新免费同步
                </p>

                <div className="space-y-2.5">
                  {masterPackage ? (
                    <button
                      type="button"
                      onClick={() => setWechatModalPkg(masterPackage)}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#07C160] px-6 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(7,193,96,0.55)] transition hover:bg-[#06AD56] active:scale-[0.99]"
                    >
                      <Wallet size={16} aria-hidden="true" />
                      <span>微信支付立即领取（¥{masterPackage.price.replace(/^[¥￥]+/, '')}）</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowFollowModal(true)}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#07C160] px-6 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(7,193,96,0.55)] transition hover:bg-[#06AD56] active:scale-[0.99]"
                    >
                      <QrCode size={16} aria-hidden="true" />
                      <span>联系客服 / 扫码领取（{fullFallbackPlan.price}）</span>
                    </button>
                  )}

                  {masterPackage ? (
                    <Link
                      to={`/assistant/packages/${masterPackage.id}`}
                      className="inline-flex min-h-[44px] w-full items-center justify-center text-sm text-inverse/80 hover:text-inverse hover:underline underline-offset-4"
                    >
                      查看完整资料目录与详情 →
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* 若后端已配置 3 个阶段分包则展示；否则仅展示简洁的 3 阶段全包含说明，不再平铺 9 个细分旧包 */}
          {stagePackages.length > 0 ? (
            <div className="mt-10">
              <h3 className="text-lg font-bold text-ink">或按当前阶段，单独选购 1 个阶段版</h3>
              <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-6">
                {stagePackages.map((pkg) => (
                  <article
                    key={pkg.id}
                    className="rounded-2xl border border-line bg-surface p-6 flex flex-col justify-between"
                  >
                    <div>
                      <div className="text-xs font-medium text-ink-muted">
                        {pkg.stage || '阶段版'}
                      </div>
                      <h4 className="mt-1.5 text-lg font-bold text-ink">{pkg.name}</h4>
                      <div className="mt-3 flex items-baseline gap-2">
                        <span className="font-display text-3xl font-bold tabular-nums text-ink">
                          ¥{pkg.price.replace(/^[¥￥]+/, '')}
                        </span>
                        {pkg.originalPrice ? (
                          <span className="text-xs line-through text-ink-muted tabular-nums">
                            {pkg.originalPrice}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-3 text-sm leading-[1.7] text-ink-muted">
                        {pkg.description || '本阶段专属美甲超级助理与实战资料。'}
                      </p>
                    </div>

                    <div className="mt-6 space-y-2">
                      <button
                        type="button"
                        onClick={() => setWechatModalPkg(pkg)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#07C160] px-5 text-sm font-semibold text-white shadow-[0_6px_16px_-6px_rgba(7,193,96,0.5)] transition hover:bg-[#06AD56] active:scale-[0.99]"
                      >
                        <Wallet size={15} aria-hidden="true" />
                        <span>微信支付 ¥{pkg.price.replace(/^[¥￥]+/, '')}</span>
                      </button>
                      <Link
                        to={`/assistant/packages/${pkg.id}`}
                        className="inline-flex min-h-[40px] w-full items-center justify-center text-xs font-medium text-ink-muted hover:text-ink hover:underline underline-offset-4"
                      >
                        查看本阶段资料详情
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              {cfg.audiences.map((stage) => (
                <div
                  key={stage.stageName}
                  className="rounded-2xl border border-line bg-surface p-6 space-y-2.5"
                >
                  <div className="text-xs font-medium text-accent-warm">{stage.tag}</div>
                  <h3 className="text-base font-bold text-ink">{stage.stageName} · 已全部包含在 {masterDisplayPrice} 内</h3>
                  <p className="text-sm leading-[1.7] text-ink-muted">{stage.summary}</p>
                </div>
              ))}
            </div>
          )}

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
                买即赠首年小程序进阶版（价值 ¥199）
              </span>
            </div>
            <Link to="/assistant/orders" className="font-medium text-ink hover:underline underline-offset-4">
              已购订单查询 →
            </Link>
          </div>
        </section>

        {/* Band 4：3 步上手 + 常见问题 */}
        <section className="bg-sand py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-16">
            <div>
              <h2 className="font-display text-[26px] sm:text-[32px] font-bold text-ink">
                纯小白 3 步上手，无需折腾配置
              </h2>
              <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8">
                {INSTALL_STEPS.map((s) => (
                  <div key={s.step} className="border-t border-ink/20 pt-5">
                    <span className="font-display text-lg font-bold text-ink/40 tabular-nums">
                      {s.step}
                    </span>
                    <h3 className="mt-2 text-base font-bold text-ink">{s.title}</h3>
                    <p className="mt-2 text-sm leading-[1.7] text-ink-muted">{s.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h2 className="font-display text-[26px] sm:text-[32px] font-bold text-ink mb-6">
                常见问题
              </h2>
              <div className="divide-y divide-ink/15 border-y border-ink/15">
                {mergedFaqs.slice(0, 6).map((item) => (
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
          </div>
        </section>
      </main>

      <SiteFooter />

      {showFollowModal && (
        <ScanQrModal type="follow" onClose={() => setShowFollowModal(false)} />
      )}

      {wechatModalPkg && (
        <WechatPayBuyModal
          pkg={{
            id: wechatModalPkg.id,
            name: wechatModalPkg.name,
            version: wechatModalPkg.version,
            stage: wechatModalPkg.stage,
            price: wechatModalPkg.price,
            originalPrice: wechatModalPkg.originalPrice,
          }}
          isMobile={isMobile}
          onClose={() => setWechatModalPkg(null)}
        />
      )}
    </div>
  )
}
