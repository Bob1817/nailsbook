import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Plus, Star, Trash2 } from 'lucide-react'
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

interface PriceItem {
  id: string
  name: string
  price: string
  note: string
  hot?: boolean
}

interface PriceCategory {
  id: string
  title: string
  items: PriceItem[]
}

type LayoutMode = 'print-2col' | 'mobile-1col'

const GUARANTEE_OPTIONS = [
  '工具一客一消毒',
  '7 天内非人为掉钻/起翘免费修补',
  '复杂款式以到店确认本甲状态为准',
  '预约制服务，改期请提前 2 小时告知',
]

const MENU_PRESETS: Array<{ name: string; subtitle: string; categories: PriceCategory[] }> = [
  {
    name: '社区日系小店版',
    subtitle: 'PRICE LIST · 透明价目表',
    categories: [
      {
        id: 'c1',
        title: '基础单色与猫眼',
        items: [
          { id: 'i1', name: '本甲精致单色', price: '118', note: '含基础去死皮+建构', hot: true },
          { id: 'i2', name: '冰透晶石猫眼', price: '148', note: '显白宽光猫眼', hot: true },
          { id: 'i3', name: '极细法式 / 腮红甲', price: '158', note: '手工描边晕染' },
        ],
      },
      {
        id: 'c2',
        title: '人气手绘与款式',
        items: [
          { id: 'i4', name: '日系简约跳色款式', price: '168', note: '含少量饰品点缀' },
          { id: 'i5', name: '带图定制手绘晕染', price: '198起', note: '按复杂程度现场确认', hot: true },
        ],
      },
      {
        id: 'c3',
        title: '卸甲与建构延长',
        items: [
          { id: 'i6', name: '本店做款卸本甲', price: '免费', note: '单卸 ¥30' },
          { id: 'i7', name: '他店卸本甲', price: '30', note: '延长/大钻卸甲 ¥50' },
          { id: 'i8', name: '无痕甲片延长', price: '120', note: '全贴/半贴任选' },
        ],
      },
      {
        id: 'c4',
        title: '饰品与单项加价',
        items: [
          { id: 'i9', name: '魔镜粉 / 极光粉', price: '10/指', note: '整手 ¥60' },
          { id: 'i10', name: '堆钻 / 异形轻奢钻', price: '15起/颗', note: '按颗透明计价' },
        ],
      },
    ],
  },
  {
    name: '轻奢建构工作室版',
    subtitle: 'ATELIER MENU · 私定美甲价目',
    categories: [
      {
        id: 'l1',
        title: '高定本甲建构',
        items: [
          { id: 'li1', name: '俄式前置 + 高光建构单色', price: '168', note: '高饱满弧度', hot: true },
          { id: 'li2', name: '日系罐装色胶 / 瓷白猫眼', price: '198', note: '进口树脂胶', hot: true },
        ],
      },
      {
        id: 'l2',
        title: '原创私定款式',
        items: [
          { id: 'li3', name: '主理人当季原创款式', price: '248起', note: '不撞款私定', hot: true },
          { id: 'li4', name: '光疗纸托塑形延长', price: '220', note: '含精准 C 弧塑形' },
        ],
      },
      {
        id: 'l3',
        title: '卸甲与手部护理',
        items: [
          { id: 'li5', name: '他店精细卸甲', price: '40', note: '不伤本甲' },
          { id: 'li6', name: '手部深层磨砂热敷护理', price: '88', note: '约 25 分钟' },
        ],
      },
    ],
  },
  {
    name: '居家 / 上门精简版',
    subtitle: 'PRICE LIST · 预约价目单',
    categories: [
      {
        id: 'h1',
        title: '热门必选项目',
        items: [
          { id: 'hi1', name: '精致纯色（含建构）', price: '98', note: '不限色板任选', hot: true },
          { id: 'hi2', name: '温柔猫眼 / 渐变', price: '128', note: '日常百搭显白', hot: true },
          { id: 'hi3', name: '带图小款式', price: '158起', note: '提前发图报一口价' },
        ],
      },
      {
        id: 'h2',
        title: '附加服务',
        items: [
          { id: 'hi4', name: '卸甲清洁', price: '20', note: '本店复购免卸甲费' },
          { id: 'hi5', name: '甲片延长', price: '88', note: '自然牢固不易掉' },
        ],
      },
    ],
  },
]

export default function PriceListToolPage() {
  const [profile, setProfile] = useState<StudioProfile>(() => loadStudioProfile())
  const [themeKey, setThemeKey] = useState<PosterThemeKey>('minimal-white')
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('print-2col')
  const [menuTitle, setMenuTitle] = useState<string>('美甲服务价目表')
  const [menuSubtitle, setMenuSubtitle] = useState<string>(MENU_PRESETS[0].subtitle)
  const [categories, setCategories] = useState<PriceCategory[]>(MENU_PRESETS[0].categories)
  const [guarantees, setGuarantees] = useState<string[]>([
    GUARANTEE_OPTIONS[0],
    GUARANTEE_OPTIONS[1],
    GUARANTEE_OPTIONS[2],
  ])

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

  const applyPreset = (preset: (typeof MENU_PRESETS)[number]) => {
    setMenuSubtitle(preset.subtitle)
    setCategories(
      preset.categories.map((cat) => ({
        ...cat,
        items: cat.items.map((it) => ({ ...it })),
      })),
    )
  }

  const updateCategoryTitle = (catId: string, title: string) => {
    setCategories((prev) => prev.map((c) => (c.id === catId ? { ...c, title } : c)))
  }

  const addCategory = () => {
    const id = `cat_${Date.now()}`
    setCategories((prev) => [
      ...prev,
      {
        id,
        title: '新增服务分类',
        items: [{ id: `item_${Date.now()}`, name: '新美甲项目', price: '128', note: '' }],
      },
    ])
  }

  const removeCategory = (catId: string) => {
    if (categories.length <= 1) return
    setCategories((prev) => prev.filter((c) => c.id !== catId))
  }

  const addItem = (catId: string) => {
    setCategories((prev) =>
      prev.map((c) =>
        c.id === catId
          ? {
              ...c,
              items: [
                ...c.items,
                { id: `item_${Date.now()}`, name: '自定义项目', price: '98', note: '' },
              ],
            }
          : c,
      ),
    )
  }

  const updateItem = (catId: string, itemId: string, patch: Partial<PriceItem>) => {
    setCategories((prev) =>
      prev.map((c) =>
        c.id === catId
          ? {
              ...c,
              items: c.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
            }
          : c,
      ),
    )
  }

  const removeItem = (catId: string, itemId: string) => {
    setCategories((prev) =>
      prev.map((c) =>
        c.id === catId
          ? { ...c, items: c.items.length > 1 ? c.items.filter((it) => it.id !== itemId) : c.items }
          : c,
      ),
    )
  }

  const toggleGuarantee = (text: string) => {
    setGuarantees((prev) =>
      prev.includes(text) ? prev.filter((g) => g !== text) : [...prev, text],
    )
  }

  const renderPoster = async () => {
    setRendering(true)
    try {
      const isTwoCol = layoutMode === 'print-2col'
      const width = isTwoCol ? 1240 : 1080
      const pad = 48
      const innerPad = 56
      const cardW = width - pad * 2
      const innerW = cardW - innerPad * 2

      // 预估动态高度，保证项目多也不被裁切
      const measureCatHeight = (cat: PriceCategory) => 54 + cat.items.length * 76 + 26
      let bodyHeight = 0
      if (isTwoCol) {
        let leftH = 0
        let rightH = 0
        categories.forEach((cat) => {
          const h = measureCatHeight(cat)
          if (leftH <= rightH) leftH += h
          else rightH += h
        })
        bodyHeight = Math.max(leftH, rightH)
      } else {
        bodyHeight = categories.reduce((acc, cat) => acc + measureCatHeight(cat), 0)
      }

      const headerH = 220
      const guaranteeH = guarantees.length > 0 ? 94 : 24
      const footerH = profile.qrDataUrl ? 236 : 186
      const minH = isTwoCol ? 1754 : 1440
      const height = Math.max(minH, pad * 2 + headerH + bodyHeight + guaranteeH + footerH + 40)

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      ctx.fillStyle = theme.bg
      ctx.fillRect(0, 0, width, height)

      const cardX = pad
      const cardY = pad
      const cardH = height - pad * 2
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32)
      ctx.fillStyle = theme.cardBg
      ctx.fill()
      ctx.lineWidth = 3
      ctx.strokeStyle = theme.border
      ctx.stroke()

      const innerX = cardX + innerPad

      // 顶部标题区
      ctx.textAlign = 'center'
      ctx.fillStyle = theme.accent
      ctx.font = `700 20px ${CANVAS_FONT_SANS}`
      ctx.fillText(
        `${theme.symbol}  ${menuSubtitle.trim() || 'PRICE LIST'}  ${theme.symbol}`,
        width / 2,
        cardY + 72,
      )

      ctx.fillStyle = theme.ink
      ctx.font = `800 58px ${CANVAS_FONT_SANS}`
      ctx.fillText((menuTitle.trim() || '美甲服务价目表').slice(0, 16), width / 2, cardY + 144)

      ctx.fillStyle = theme.muted
      ctx.font = `500 22px ${CANVAS_FONT_SANS}`
      ctx.fillText(profile.shopName.trim() || '我的独立美甲工作室', width / 2, cardY + 186)

      // 分割线
      ctx.strokeStyle = theme.border
      ctx.globalAlpha = 0.25
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(innerX, cardY + 214)
      ctx.lineTo(innerX + innerW, cardY + 214)
      ctx.stroke()
      ctx.globalAlpha = 1

      // 绘制单个分类块
      const drawCategory = (cat: PriceCategory, x: number, y: number, colW: number) => {
        // 分类标题条
        drawRoundedRect(ctx, x, y, colW, 44, 12)
        ctx.fillStyle = theme.softBg
        ctx.fill()
        ctx.textAlign = 'left'
        ctx.fillStyle = theme.accent
        ctx.font = `800 24px ${CANVAS_FONT_SANS}`
        ctx.fillText(`${theme.symbol} ${cat.title.trim() || '服务分类'}`, x + 16, y + 30)

        let curY = y + 78
        cat.items.forEach((item) => {
          ctx.textAlign = 'left'
          ctx.fillStyle = theme.ink
          ctx.font = `700 24px ${CANVAS_FONT_SANS}`
          const nameStr = item.name.trim() || '美甲项目'
          ctx.fillText(nameStr.slice(0, isTwoCol ? 13 : 18), x + 8, curY)

          if (item.hot) {
            const nameW = ctx.measureText(nameStr.slice(0, isTwoCol ? 13 : 18)).width
            drawRoundedRect(ctx, x + 16 + nameW, curY - 22, 54, 26, 13)
            ctx.fillStyle = theme.badgeBg
            ctx.fill()
            ctx.textAlign = 'center'
            ctx.fillStyle = theme.badgeText
            ctx.font = `700 14px ${CANVAS_FONT_SANS}`
            ctx.fillText('招牌', x + 16 + nameW + 27, curY - 4)
          }

          ctx.textAlign = 'right'
          ctx.fillStyle = theme.accent
          ctx.font = `800 26px ${CANVAS_FONT_SANS}`
          const rawPrice = item.price.trim()
          const formattedPrice =
            rawPrice && /^\d/.test(rawPrice) ? `¥${rawPrice}` : rawPrice || '咨询'
          ctx.fillText(formattedPrice, x + colW - 8, curY)

          if (item.note.trim()) {
            ctx.textAlign = 'left'
            ctx.fillStyle = theme.muted
            ctx.font = `400 18px ${CANVAS_FONT_SANS}`
            ctx.fillText(item.note.trim().slice(0, isTwoCol ? 22 : 34), x + 8, curY + 26)
          }

          // 虚线底边
          ctx.strokeStyle = theme.border
          ctx.globalAlpha = 0.14
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.moveTo(x + 8, curY + 42)
          ctx.lineTo(x + colW - 8, curY + 42)
          ctx.stroke()
          ctx.globalAlpha = 1

          curY += 76
        })

        return curY + 12
      }

      const contentStartY = cardY + 248
      if (isTwoCol) {
        const colGap = 40
        const colW = (innerW - colGap) / 2
        let leftY = contentStartY
        let rightY = contentStartY
        categories.forEach((cat) => {
          if (leftY <= rightY) {
            leftY = drawCategory(cat, innerX, leftY, colW)
          } else {
            rightY = drawCategory(cat, innerX + colW + colGap, rightY, colW)
          }
        })
      } else {
        let curY = contentStartY
        categories.forEach((cat) => {
          curY = drawCategory(cat, innerX, curY, innerW)
        })
      }

      // 底部服务须知
      const footerTopY = cardY + cardH - footerH - 22
      if (guarantees.length > 0) {
        const gY = footerTopY - 76
        ctx.textAlign = 'left'
        ctx.fillStyle = theme.muted
        ctx.font = `500 19px ${CANVAS_FONT_SANS}`
        const gText = `服务须知：${guarantees.join('  ·  ')}`
        const gLines = wrapCanvasText(ctx, gText, innerW, 2)
        gLines.forEach((line, idx) => {
          ctx.fillText(line, innerX, gY + idx * 28)
        })
      }

      await drawStudioFooter(ctx, {
        x: innerX,
        y: footerTopY,
        width: innerW,
        theme,
        profile,
        qrLabel: '扫码预约 / 咨询',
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
  }, [step, themeKey, layoutMode])

  const totalItemsCount = categories.reduce((acc, c) => acc + c.items.length, 0)

  return (
    <ToolsLayout
      activeTool="price-list"
      progress={step === 1 ? 33 : step === 2 ? 66 : 100}
      stepLabel={`第 ${step} / 3 步`}
      bottomSpacerClassName={step < 3 ? 'pb-28' : 'pb-12'}
    >
      <Meta
        title="美甲店铺价目表设计器 — 免费排版可打印 A4/A5 桌牌与朋友圈长图"
        description="不会用 PS 也能 3 步做出高颜值美甲价目表！自由添加服务与价格，支持 5 套工作室审美模板，实时预览换肤并一键导出高清 PNG 或打印成 A4/A5 桌牌。"
        keywords="美甲价目表模板,美甲店价目表设计,美甲价格表打印,美甲师价目单生成器,OnlyNail"
        canonicalPath="/tools/price-list"
      />

      {/* 第 1 步：模板、标题与工作室名片 */}
      {step === 1 && (
        <section className="py-2 sm:py-6 space-y-6">
          <div>
            <h1 className="font-display text-[26px] sm:text-[32px] font-bold leading-[1.24] text-ink">
              选一套价目表模板起步
            </h1>
            <p className="mt-2 text-sm sm:text-[15px] leading-[1.7] text-ink-muted">
              套用现成结构再改你的价格，省去从零排版的麻烦。
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5 space-y-4">
            <div>
              <div className="text-xs font-medium text-ink-muted mb-2">常见工作室模板一键套用</div>
              <div className="flex flex-wrap gap-2">
                {MENU_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="min-h-[38px] rounded-full border border-line bg-brand-bg px-3.5 text-xs font-medium text-ink hover:bg-sand transition"
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-ink">价目表主标题</span>
                <input
                  type="text"
                  value={menuTitle}
                  onChange={(e) => setMenuTitle(e.target.value)}
                  className="w-full h-11 rounded-xl border border-line bg-brand-bg px-3.5 text-base sm:text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-ink">顶部小标（选填）</span>
                <input
                  type="text"
                  value={menuSubtitle}
                  onChange={(e) => setMenuSubtitle(e.target.value)}
                  className="w-full h-11 rounded-xl border border-line bg-brand-bg px-3.5 text-base sm:text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
                />
              </label>
            </div>
          </div>

          <StudioIdentityCard profile={profile} onChange={setProfile} />
        </section>
      )}

      {/* 第 2 步：编辑服务项目、价格与须知 */}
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
            <div className="flex items-baseline justify-between gap-2">
              <h1 className="font-display text-[26px] sm:text-[32px] font-bold leading-[1.24] text-ink">
                修改项目与价格
              </h1>
              <span className="text-xs text-ink-muted tabular-nums shrink-0">
                {categories.length} 组 · {totalItemsCount} 项
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="rounded-2xl border border-line bg-surface p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
                  <input
                    type="text"
                    value={cat.title}
                    onChange={(e) => updateCategoryTitle(cat.id, e.target.value)}
                    className="flex-1 text-base font-bold text-ink bg-transparent focus:outline-none"
                    placeholder="分类名称（如：基础单色）"
                  />
                  {categories.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeCategory(cat.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:text-danger"
                      aria-label="删除分类"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {cat.items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-line bg-brand-bg/60 p-3 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => updateItem(cat.id, item.id, { name: e.target.value })}
                          placeholder="项目名称"
                          className="flex-1 min-w-0 text-base sm:text-sm font-medium text-ink bg-transparent focus:outline-none"
                        />
                        <div className="flex items-center rounded-lg border border-line bg-surface px-2.5 py-1.5 w-24 shrink-0">
                          <span className="text-xs font-semibold text-ink-muted mr-1">¥</span>
                          <input
                            type="text"
                            value={item.price}
                            onChange={(e) => updateItem(cat.id, item.id, { price: e.target.value })}
                            placeholder="128"
                            className="w-full text-base sm:text-sm font-semibold text-right tabular-nums text-ink bg-transparent focus:outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => updateItem(cat.id, item.id, { hot: !item.hot })}
                          title="设为招牌推荐"
                          aria-label="设为招牌推荐"
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition ${
                            item.hot
                              ? 'border-accent-warm bg-sand text-accent-warm'
                              : 'border-line bg-surface text-ink-muted'
                          }`}
                        >
                          <Star size={14} className={item.hot ? 'fill-current' : ''} />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(cat.id, item.id)}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:text-danger"
                          aria-label="删除项目"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={item.note}
                        onChange={(e) => updateItem(cat.id, item.id, { note: e.target.value })}
                        placeholder="补充说明（选填，如：含建构找平 / 约 60 分钟）"
                        className="w-full text-xs text-ink-muted bg-transparent focus:outline-none"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => addItem(cat.id)}
                  className="w-full min-h-[44px] rounded-xl border border-dashed border-ink/25 text-xs font-medium text-ink-muted hover:bg-brand-bg hover:text-ink flex items-center justify-center gap-1.5"
                >
                  <Plus size={14} />
                  <span>在此分类添加项目</span>
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={addCategory}
              className="w-full min-h-[44px] rounded-2xl border border-dashed border-ink/30 bg-surface text-xs font-semibold text-ink hover:bg-sand flex items-center justify-center gap-1.5"
            >
              <Plus size={14} />
              <span>新增一个服务分类</span>
            </button>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5">
            <div className="text-xs font-semibold text-ink mb-2.5">印在底部的服务须知（可多选）</div>
            <div className="flex flex-wrap gap-2">
              {GUARANTEE_OPTIONS.map((text) => {
                const active = guarantees.includes(text)
                return (
                  <button
                    key={text}
                    type="button"
                    onClick={() => toggleGuarantee(text)}
                    className={`min-h-[36px] rounded-full border px-3 text-xs font-medium transition ${
                      active
                        ? 'border-ink bg-ink text-inverse'
                        : 'border-line bg-brand-bg text-ink-muted hover:text-ink'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {text}
                  </button>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {/* 第 3 步：全宽实时预览 + 排版/主题切换 + 一键保存 + 后置会员钩子 */}
      {step === 3 && (
        <PosterResultStep
          title="你的店铺价目表已就绪"
          downloadName={`${profile.shopName || '美甲'}_店铺价目表.png`}
          imageUrl={posterUrl}
          rendering={rendering}
          themeKey={themeKey}
          onThemeChange={setThemeKey}
          onBack={() => goStep(2)}
          extraControls={
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { key: 'print-2col' as const, label: 'A4 / A5 双栏打印版' },
                { key: 'mobile-1col' as const, label: '手机发圈单栏版' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setLayoutMode(opt.key)}
                  className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition ${
                    layoutMode === opt.key
                      ? 'border-ink bg-ink text-inverse'
                      : 'border-line bg-surface text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          }
          hookTitle="以后调价或上新款，不想每次重新做图打印？"
          hookDesc="在 OnlyNail 小程序建一次电子价目表随时改价、客人扫码直约；进阶版 ¥19.9/月（年付 ¥199 免 2 个月），买 ¥49.9 技能资料版直赠首年进阶版免费。"
        />
      )}

      {/* 第 1、2 步吸底栏：仅 1 个全宽主按钮 */}
      {step < 3 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-brand-bg/95 backdrop-blur-md px-4 pt-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-xl">
            <p className="mb-2 text-center text-xs text-ink-muted tabular-nums truncate">
              {step === 1
                ? `${menuTitle || '美甲价目表'} · ${categories.length} 个分类`
                : `共 ${categories.length} 组 · ${totalItemsCount} 个服务项目`}
            </p>
            <button
              type="button"
              onClick={() => goStep(step === 1 ? 2 : 3)}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-inverse transition hover:bg-action-pressed active:scale-[0.99]"
            >
              <span>{step === 1 ? '下一步：编辑项目与价格' : '下一步：实时预览与换肤'}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </ToolsLayout>
  )
}
