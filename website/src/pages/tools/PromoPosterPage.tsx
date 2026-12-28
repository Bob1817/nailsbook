import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import ToolsLayout from '../../components/ToolsLayout'
import { Meta } from '../../components/Meta'
import { StudioIdentityCard } from './StudioIdentityCard'
import { PosterResultStep } from './PosterResultStep'
import {
  CANVAS_FONT_SANS,
  drawRoundedRect,
  drawStudioFooter,
  getPosterTheme,
  loadStudioProfile,
  saveStudioProfile,
  wrapCanvasText,
  type PosterThemeKey,
  type StudioProfile,
} from './studioPosterShared'

type PromoMode = 'discount' | 'model'
type ExportSize = 'social-3x4' | 'table-a5' | 'banner-2x5'

const DISCOUNT_PRESETS = [
  {
    name: '新年美甲早鸟',
    badge: 'LIMITED OFFER · 新年宠粉活动',
    title: '新年美甲早鸟专享',
    highlight: '¥128 任选显白猫眼',
    subtitle: '含基础去死皮 + 建构加固找平 + 7天修补保障',
    period: '活动时间：即日起 — 本月 31 日',
    rules: '1. 仅限提前微信预约享早鸟价\n2. 不含他店卸甲与复杂手绘排钻\n3. 每日限量 4 个早鸟名额，约满即止',
  },
  {
    name: '闺蜜同行立减',
    badge: 'BESTIE DEAL · 闺蜜同行礼',
    title: '和闺蜜一起做美甲',
    highlight: '两人同行立减 ¥40',
    subtitle: '一人减 ¥20 · 不限单色或人气款式均可叠加',
    period: '活动时间：本周一至周日有效',
    rules: '1. 需两人预约同日到店体验\n2. 凭本海报转发或截图即可核销\n3. 到店再赠指缘油护理体验一次',
  },
  {
    name: '新客首次体验',
    badge: 'NEW CLIENT · 新客见面礼',
    title: '新客首次到店体验价',
    highlight: '立减 ¥30 现金券',
    subtitle: '精致纯色 / 冰透猫眼 / 简约款式均可使用',
    period: '活动时间：长期有效（每人限享 1 次）',
    rules: '1. 仅限首次到店新客使用\n2. 预约制一对一精细服务，请提前约档\n3. 工具一客一消毒，拒绝低价劣质胶',
  },
]

const MODEL_PRESETS = [
  {
    name: '仅收耗材招手模',
    badge: 'HAND MODEL · 作品集手模招募',
    title: '招募美甲作品集手模',
    highlight: '仅收耗材费 ¥39',
    subtitle: '用于拍摄当季新款作品图，款式可共同商议，成品超精致',
    period: '约拍时间：工作日 10:30 / 14:00（约 2.5 小时）',
    requirements: ['本甲修长/甲床偏长优先', '需配合拍摄手部细节图', '不赶时间约 2.5 小时', '谢绝临时放鸽子'],
  },
  {
    name: '免费拍摄手模',
    badge: 'FREE MODEL · 免费高定手模',
    title: '免费招募高定款式手模',
    highlight: '全程免费 · 0 隐形消费',
    subtitle: '主理人上新指定韩系/日系新款，用进口树脂胶精细制作',
    period: '约拍时间：本周二至周五白天',
    requirements: ['本甲修长/甲床偏长优先', '需配合发小红书/朋友圈打卡', '不赶时间约 2.5 小时', '谢绝临时放鸽子'],
  },
  {
    name: '提速练习手模',
    badge: 'PRACTICE MODEL · 练习手模招募',
    title: '招募单色/猫眼练习手模',
    highlight: '免费体验 · 仅需耐心',
    subtitle: '认真负责、温和不伤本甲，可任选店里热门显白色板',
    period: '约拍时间：每日 10:00 — 18:00 可商议',
    requirements: ['不限手型欢迎报名', '不赶时间约 2.5 小时', '谢绝临时放鸽子'],
  },
]

const MODEL_REQ_OPTIONS = [
  '本甲修长/甲床偏长优先',
  '不限手型欢迎报名',
  '需配合拍摄手部细节图',
  '需配合发小红书/朋友圈打卡',
  '不赶时间约 2.5 小时',
  '谢绝临时放鸽子',
]

export default function PromoPosterPage() {
  const [profile, setProfile] = useState<StudioProfile>(() => loadStudioProfile())
  const [mode, setMode] = useState<PromoMode>('discount')
  const [themeKey, setThemeKey] = useState<PosterThemeKey>('festive-red')
  const [exportSize, setExportSize] = useState<ExportSize>('social-3x4')

  // 共享海报核心文案
  const [badge, setBadge] = useState<string>(DISCOUNT_PRESETS[0].badge)
  const [title, setTitle] = useState<string>(DISCOUNT_PRESETS[0].title)
  const [highlight, setHighlight] = useState<string>(DISCOUNT_PRESETS[0].highlight)
  const [subtitle, setSubtitle] = useState<string>(DISCOUNT_PRESETS[0].subtitle)
  const [period, setPeriod] = useState<string>(DISCOUNT_PRESETS[0].period)
  const [rules, setRules] = useState<string>(DISCOUNT_PRESETS[0].rules)
  const [modelReqs, setModelReqs] = useState<string[]>(MODEL_PRESETS[0].requirements)

  const [step, setStep] = useState<1 | 2 | 3>(1)
  const goStep = (next: 1 | 2 | 3) => {
    setStep(next)
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const [rendering, setRendering] = useState(false)
  const [posterUrl, setPosterUrl] = useState('')

  useEffect(() => {
    saveStudioProfile(profile)
  }, [profile])

  const theme = getPosterTheme(themeKey)

  const switchMode = (nextMode: PromoMode) => {
    setMode(nextMode)
    if (nextMode === 'discount') {
      const p = DISCOUNT_PRESETS[0]
      setBadge(p.badge)
      setTitle(p.title)
      setHighlight(p.highlight)
      setSubtitle(p.subtitle)
      setPeriod(p.period)
      setRules(p.rules)
      setThemeKey('festive-red')
    } else {
      const p = MODEL_PRESETS[0]
      setBadge(p.badge)
      setTitle(p.title)
      setHighlight(p.highlight)
      setSubtitle(p.subtitle)
      setPeriod(p.period)
      setModelReqs(p.requirements)
      setThemeKey('sakura-soft')
    }
  }

  const toggleReq = (req: string) => {
    setModelReqs((prev) => (prev.includes(req) ? prev.filter((r) => r !== req) : [...prev, req]))
  }

  const renderPoster = async () => {
    setRendering(true)
    try {
      const dims: Record<ExportSize, { w: number; h: number }> = {
        'social-3x4': { w: 1080, h: 1440 },
        'table-a5': { w: 1080, h: 1528 },
        'banner-2x5': { w: 900, h: 2250 },
      }
      const { w: width, h: height } = dims[exportSize]
      const isBanner = exportSize === 'banner-2x5'

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      // 背景底色
      ctx.fillStyle = theme.bg
      ctx.fillRect(0, 0, width, height)

      const pad = isBanner ? 40 : 48
      const cardX = pad
      const cardY = pad
      const cardW = width - pad * 2
      const cardH = height - pad * 2
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 36)
      ctx.fillStyle = theme.cardBg
      ctx.fill()
      ctx.lineWidth = 3
      ctx.strokeStyle = theme.border
      ctx.stroke()

      const innerX = cardX + (isBanner ? 48 : 56)
      const innerW = cardW - (isBanner ? 96 : 112)

      // 顶部装饰标签
      ctx.textAlign = 'center'
      const badgeW = Math.min(innerW, 460)
      drawRoundedRect(ctx, width / 2 - badgeW / 2, cardY + (isBanner ? 96 : 70), badgeW, 50, 25)
      ctx.fillStyle = theme.badgeBg
      ctx.fill()
      ctx.fillStyle = theme.badgeText
      ctx.font = `700 20px ${CANVAS_FONT_SANS}`
      ctx.fillText(badge.trim() || 'SPECIAL EVENT', width / 2, cardY + (isBanner ? 128 : 102))

      // 主标题
      ctx.fillStyle = theme.ink
      ctx.font = `800 ${isBanner ? 74 : 64}px ${CANVAS_FONT_SANS}`
      const titleLines = wrapCanvasText(ctx, title.trim() || '美甲专属活动', innerW, 2)
      const titleStartY = cardY + (isBanner ? 260 : 206)
      titleLines.forEach((line, idx) => {
        ctx.fillText(line, width / 2, titleStartY + idx * (isBanner ? 94 : 80))
      })

      // 核心价格 / 利益点大横幅
      const heroBoxY = titleStartY + titleLines.length * (isBanner ? 94 : 80) + (isBanner ? 42 : 24)
      const heroBoxH = isBanner ? 220 : 185
      drawRoundedRect(ctx, innerX, heroBoxY, innerW, heroBoxH, 28)
      ctx.fillStyle = theme.accent
      ctx.fill()

      ctx.textAlign = 'center'
      ctx.fillStyle = theme.accentText
      ctx.font = `900 ${isBanner ? 64 : 58}px ${CANVAS_FONT_SANS}`
      const hlLines = wrapCanvasText(ctx, highlight.trim() || '限时特惠', innerW - 48, 1)
      ctx.fillText(hlLines[0] || '', width / 2, heroBoxY + (isBanner ? 105 : 88))

      ctx.globalAlpha = 0.92
      ctx.font = `500 ${isBanner ? 26 : 23}px ${CANVAS_FONT_SANS}`
      const subLines = wrapCanvasText(ctx, subtitle.trim(), innerW - 60, 2)
      subLines.forEach((line, idx) => {
        ctx.fillText(line, width / 2, heroBoxY + (isBanner ? 156 : 136) + idx * 32)
      })
      ctx.globalAlpha = 1

      // 活动时间 / 约拍时间条
      const periodY = heroBoxY + heroBoxH + (isBanner ? 56 : 36)
      drawRoundedRect(ctx, innerX, periodY, innerW, 64, 18)
      ctx.fillStyle = theme.softBg
      ctx.fill()
      ctx.textAlign = 'center'
      ctx.fillStyle = theme.ink
      ctx.font = `700 24px ${CANVAS_FONT_SANS}`
      ctx.fillText((period.trim() || '欢迎提前微信预约').slice(0, 30), width / 2, periodY + 41)

      // 详细规则 / 手模要求卡
      const detailY = periodY + (isBanner ? 104 : 90)
      const footerTopY = cardY + cardH - (profile.qrDataUrl ? 248 : 196)
      const detailH = Math.max(220, footerTopY - detailY - 36)

      drawRoundedRect(ctx, innerX, detailY, innerW, detailH, 24)
      ctx.fillStyle = theme.softBg
      ctx.fill()

      ctx.textAlign = 'left'
      ctx.fillStyle = theme.accent
      ctx.font = `800 26px ${CANVAS_FONT_SANS}`
      ctx.fillText(
        mode === 'discount' ? `${theme.symbol} 活动说明与参与方式` : `${theme.symbol} 手模招募要求与说明`,
        innerX + 32,
        detailY + 54,
      )

      ctx.fillStyle = theme.ink
      ctx.font = `500 ${isBanner ? 28 : 24}px ${CANVAS_FONT_SANS}`
      const bodyLines =
        mode === 'discount'
          ? wrapCanvasText(ctx, rules.trim(), innerW - 64, isBanner ? 10 : 6)
          : modelReqs.map((r, i) => `${i + 1}. ${r}`)

      bodyLines.forEach((line, idx) => {
        ctx.fillText(line, innerX + 32, detailY + 108 + idx * (isBanner ? 56 : 44))
      })

      if (mode === 'model') {
        const extraY = detailY + 108 + bodyLines.length * (isBanner ? 56 : 44) + 16
        if (extraY < detailY + detailH - 24) {
          ctx.fillStyle = theme.muted
          ctx.font = `500 20px ${CANVAS_FONT_SANS}`
          ctx.fillText('报名方式：微信发一张自然光下双手照片，备注“手模报名”', innerX + 32, extraY)
        }
      }

      await drawStudioFooter(ctx, {
        x: innerX,
        y: footerTopY,
        width: innerW,
        theme,
        profile,
        qrLabel: mode === 'discount' ? '扫码抢名额' : '扫码发手图报名',
      })

      setPosterUrl(canvas.toDataURL('image/png'))
    } finally {
      setRendering(false)
    }
  }

  useEffect(() => {
    if (step === 3) {
      void renderPoster()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, themeKey, exportSize])

  return (
    <ToolsLayout
      activeTool="promo"
      progress={step === 1 ? 33 : step === 2 ? 66 : 100}
      stepLabel={`第 ${step} / 3 步`}
      bottomSpacerClassName={step < 3 ? 'pb-28' : 'pb-12'}
    >
      <Meta
        title="美甲活动 & 招手模海报生成器 — 免费做朋友圈、桌牌与易拉宝"
        description="免登录免费生成美甲门店优惠活动海报与作品集手模招募图，支持朋友圈 3:4、桌牌 A5 与 2:5 易拉宝比例，实时预览换肤并一键下载打印。"
        keywords="美甲活动海报模板,美甲招手模海报,美甲易拉宝设计,美甲师朋友圈宣传图,OnlyNail"
        canonicalPath="/tools/promo-poster"
      />

      {/* 第 1 步：选海报类型与工作室名片 */}
      {step === 1 && (
        <section className="py-2 sm:py-6 space-y-6">
          <div>
            <h1 className="font-display text-[26px] sm:text-[32px] font-bold leading-[1.24] text-ink">
              你要做什么类型的宣传海报？
            </h1>
            <p className="mt-2 text-sm sm:text-[15px] leading-[1.7] text-ink-muted">
              选好类型并填一下工作室名片（选填），下一步直接套模板改字出图。
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                key: 'discount' as const,
                label: '门店优惠活动海报',
                desc: '节假日特惠、新客体验、老带新立减',
              },
              {
                key: 'model' as const,
                label: '招手模 / 作品集招募',
                desc: '练手提速、拍 9 图作品集，自带手模要求',
              },
            ].map((item) => {
              const active = mode === item.key
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => switchMode(item.key)}
                  className={`min-h-[76px] rounded-2xl border p-4 text-left transition ${
                    active
                      ? 'border-ink bg-ink text-inverse'
                      : 'border-line bg-surface text-ink hover:border-ink/40'
                  }`}
                >
                  <div className="text-base font-semibold">{item.label}</div>
                  <div className={`mt-1 text-xs ${active ? 'text-inverse/75' : 'text-ink-muted'}`}>
                    {item.desc}
                  </div>
                </button>
              )
            })}
          </div>

          <StudioIdentityCard profile={profile} onChange={setProfile} />
        </section>
      )}

      {/* 第 2 步：填写活动或招手模文案 */}
      {step === 2 && (
        <section className="py-2 sm:py-6 space-y-6">
          <div>
            <button
              type="button"
              onClick={() => goStep(1)}
              className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink mb-3"
            >
              <ArrowLeft size={13} aria-hidden="true" />
              <span>返回上一步</span>
            </button>
            <h1 className="font-display text-[26px] sm:text-[32px] font-bold leading-[1.24] text-ink">
              {mode === 'discount' ? '填写活动优惠与规则' : '填写招手模福利与要求'}
            </h1>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5 space-y-4">
            <div>
              <div className="text-xs font-medium text-ink-muted mb-2">常见模板一键套用</div>
              <div className="flex flex-wrap gap-2">
                {mode === 'discount'
                  ? DISCOUNT_PRESETS.map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => {
                          setBadge(p.badge)
                          setTitle(p.title)
                          setHighlight(p.highlight)
                          setSubtitle(p.subtitle)
                          setPeriod(p.period)
                          setRules(p.rules)
                        }}
                        className="min-h-[36px] rounded-full border border-line bg-brand-bg px-3.5 text-xs font-medium text-ink hover:bg-sand"
                      >
                        {p.name}
                      </button>
                    ))
                  : MODEL_PRESETS.map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => {
                          setBadge(p.badge)
                          setTitle(p.title)
                          setHighlight(p.highlight)
                          setSubtitle(p.subtitle)
                          setPeriod(p.period)
                          setModelReqs(p.requirements)
                        }}
                        className="min-h-[36px] rounded-full border border-line bg-brand-bg px-3.5 text-xs font-medium text-ink hover:bg-sand"
                      >
                        {p.name}
                      </button>
                    ))}
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-ink">主标题</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full h-11 rounded-xl border border-line bg-brand-bg px-3.5 text-base sm:text-sm font-semibold text-ink focus:border-ink focus:bg-surface focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-ink">
                {mode === 'discount' ? '醒目优惠 / 价格标签' : '手模收费 / 福利标签'}
              </span>
              <input
                type="text"
                value={highlight}
                onChange={(e) => setHighlight(e.target.value)}
                className="w-full h-11 rounded-xl border border-line bg-brand-bg px-3.5 text-base sm:text-sm font-semibold text-accent-warm focus:border-ink focus:bg-surface focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-ink">一句话补充亮点</span>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full h-11 rounded-xl border border-line bg-brand-bg px-3.5 text-base sm:text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-ink">
                {mode === 'discount' ? '活动有效时间' : '约拍时间说明'}
              </span>
              <input
                type="text"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full h-11 rounded-xl border border-line bg-brand-bg px-3.5 text-base sm:text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
              />
            </label>

            {mode === 'discount' ? (
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-ink">活动规则（换行即分条）</span>
                <textarea
                  rows={4}
                  value={rules}
                  onChange={(e) => setRules(e.target.value)}
                  className="w-full rounded-xl border border-line bg-brand-bg p-3.5 text-base sm:text-sm leading-relaxed text-ink focus:border-ink focus:bg-surface focus:outline-none"
                />
              </label>
            ) : (
              <div>
                <div className="text-xs font-semibold text-ink mb-2">勾选手模要求</div>
                <div className="flex flex-wrap gap-2">
                  {MODEL_REQ_OPTIONS.map((req) => {
                    const active = modelReqs.includes(req)
                    return (
                      <button
                        key={req}
                        type="button"
                        onClick={() => toggleReq(req)}
                        className={`min-h-[36px] rounded-full border px-3 text-xs font-medium transition ${
                          active
                            ? 'border-ink bg-ink text-inverse'
                            : 'border-line bg-brand-bg text-ink-muted hover:text-ink'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {req}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 第 3 步：全宽实时预览 + 尺寸/主题切换 + 一键保存 + 后置会员钩子 */}
      {step === 3 && (
        <PosterResultStep
          title={mode === 'discount' ? '你的活动海报已就绪' : '你的招手模海报已就绪'}
          downloadName={`${profile.shopName || '美甲'}_${title || '活动海报'}.png`}
          imageUrl={posterUrl}
          rendering={rendering}
          themeKey={themeKey}
          onThemeChange={setThemeKey}
          onBack={() => goStep(2)}
          extraControls={
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: 'social-3x4' as const, label: '朋友圈 / 小红书', sub: '3:4 竖图' },
                { key: 'table-a5' as const, label: '门店桌牌', sub: 'A5 比例' },
                { key: 'banner-2x5' as const, label: '易拉宝', sub: '2:5 竖版' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setExportSize(opt.key)}
                  className={`min-h-[52px] rounded-xl border p-2 text-center transition ${
                    exportSize === opt.key
                      ? 'border-ink bg-ink text-inverse'
                      : 'border-line bg-surface text-ink-muted hover:text-ink'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[10px] opacity-75 mt-0.5">{opt.sub}</div>
                </button>
              ))}
            </div>
          }
          hookTitle="发完海报怕手模放鸽子，或拿不准活动怎么定价不亏？"
          hookDesc="¥49.9 一次买断技能资料版，让 24 小时越用越懂你的美甲助理帮你写防放鸽子规则与活动测算，含后续持续上新模板并直赠首年小程序进阶版免费。"
        />
      )}

      {/* 第 1、2 步吸底栏：仅 1 个全宽主按钮 */}
      {step < 3 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-brand-bg/95 backdrop-blur-md px-4 pt-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-xl">
            <p className="mb-2 text-center text-xs text-ink-muted truncate">
              {step === 1
                ? `已选：${mode === 'discount' ? '门店优惠活动海报' : '招手模 / 作品集招募'}`
                : `${title || '活动海报'} · ${highlight}`}
            </p>
            <button
              type="button"
              onClick={() => goStep(step === 1 ? 2 : 3)}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-inverse transition hover:bg-action-pressed active:scale-[0.99]"
            >
              <span>{step === 1 ? '下一步：填写海报内容' : '下一步：实时预览与换肤'}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </ToolsLayout>
  )
}
