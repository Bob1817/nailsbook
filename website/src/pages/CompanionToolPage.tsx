import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Calculator,
  Check,
  Copy,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Store,
  UserSquare2,
} from 'lucide-react'
import ToolsLayout from '../components/ToolsLayout'
import { Meta } from '../components/Meta'

type CompanionTab = 'pricing' | 'studio' | 'profile'
type CalcMode = 'quote' | 'group'

const STORAGE_KEY = 'onlynail_companion_profile_v32'

const PREF_OPTIONS = [
  '不想露脸',
  '颈椎怕久坐',
  '求稳不冒进',
  '不卷低价团购',
]

const STAGE_OPTIONS = [
  '零基础/自学起步',
  '店内学徒/员工进阶',
  '稳定员工准备独立',
  '已开个人工作室/居家',
]

const CITY_TIER_OPTIONS = [
  { value: '一线（北上广深）', label: '一线（北上广深 · 警戒月租 >¥4500）' },
  { value: '新一线（杭蓉宁苏渝等）', label: '新一线（杭蓉宁苏渝等 · 警戒月租 >¥3200）' },
  { value: '二线/省会', label: '二线/省会（警戒月租 >¥2400）' },
  { value: '三四线/县城', label: '三四线/县城（警戒月租 >¥1500）' },
]

function parseNum(raw: string, fallback = 0): number {
  const cleaned = String(raw || '').replace(/[^\d.]/g, '')
  const val = parseFloat(cleaned)
  return Number.isFinite(val) ? val : fallback
}

function copyText(text: string, onDone: () => void) {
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
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
    onDone()
  } catch {
    // 静默降级
  }
}

export default function CompanionToolPage() {
  const [activeTab, setActiveTab] = useState<CompanionTab>('pricing')
  const [toastMap, setToastMap] = useState<Record<string, string>>({})

  // Tab 1: 报价与团购算账器
  const [calcMode, setCalcMode] = useState<CalcMode>('quote')
  const [pPrice, setPPrice] = useState('120')
  const [pMinutes, setPMinutes] = useState('120')
  const [pMaterial, setPMaterial] = useState('18')
  const [pCommission, setPCommission] = useState('8')

  // Tab 2: 开店房租与独立体检
  const [sTier, setSTier] = useState('新一线（杭蓉宁苏渝等）')
  const [sRent, setSRent] = useState('2800')
  const [sTicket, setSTicket] = useState('168')
  const [sSavings, setSSavings] = useState('20000')
  const [sExpense, setSExpense] = useState('4000')
  const [sClients, setSClients] = useState('10')

  // Tab 3: 4 行美甲师档案卡
  const [fCity, setFCity] = useState('杭州（新一线）')
  const [fStage, setFStage] = useState('稳定员工准备独立')
  const [fSpeed, setFSpeed] = useState('85')
  const [fBasePrice, setFBasePrice] = useState('128')
  const [fClients, setFClients] = useState('10')
  const [fRunway, setFRunway] = useState('4')
  const [fPrefs, setFPrefs] = useState<string[]>(['不想露脸', '求稳不冒进'])
  const [profileLoaded, setProfileLoaded] = useState(false)

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
      if (saved) {
        if (saved.city) setFCity(saved.city)
        if (saved.stage) setFStage(saved.stage)
        if (saved.speed) setFSpeed(saved.speed)
        if (saved.baseprice) setFBasePrice(saved.baseprice)
        if (saved.clients) setFClients(saved.clients)
        if (saved.runway) setFRunway(saved.runway)
        if (Array.isArray(saved.prefs)) setFPrefs(saved.prefs)
      }
    } catch {
      // 隐私模式下忽略存储异常
    } finally {
      setProfileLoaded(true)
    }
  }, [])

  useEffect(() => {
    if (!profileLoaded) return
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          city: fCity,
          stage: fStage,
          speed: fSpeed,
          baseprice: fBasePrice,
          clients: fClients,
          runway: fRunway,
          prefs: fPrefs,
        }),
      )
    } catch {
      // 忽略存储配额异常
    }
  }, [profileLoaded, fCity, fStage, fSpeed, fBasePrice, fClients, fRunway, fPrefs])

  const showToast = (key: string, msg: string) => {
    setToastMap((prev) => ({ ...prev, [key]: msg }))
    setTimeout(() => {
      setToastMap((prev) => (prev[key] === msg ? { ...prev, [key]: '' } : prev))
    }, 2800)
  }

  // 1. 报价与团购算账（与 math-verifier.mjs 1:1 一致）
  const pricingCalc = useMemo(() => {
    const isGroup = calcMode === 'group'
    const price = Math.max(0, parseNum(pPrice, 0))
    const minutes = Math.max(1, parseNum(pMinutes, 60))
    const material = Math.max(0, parseNum(pMaterial, 0))
    const commPct = isGroup ? Math.min(99, Math.max(0, parseNum(pCommission, 8))) : 0

    const hours = minutes / 60
    const net = +(price * (1 - commPct / 100) - material).toFixed(2)
    const hourly = +(net / hours).toFixed(2)
    const targetPrice35 = Math.ceil((35 * hours + material) / (1 - commPct / 100))
    const maxMin35 = Math.max(15, Math.floor((Math.max(0, net) / 35) * 60))

    let level: 'ok' | 'warn' | 'danger' = 'ok'
    let badge = '[绿标 健康] 利润可控，可直接接单'
    if (hourly < 20) {
      level = 'danger'
      badge = '[红牌 高危] 低于 ¥20/时 亏本线，倒贴工时'
    } else if (hourly < 35) {
      level = 'warn'
      badge = '[黄牌 警戒] 低于 ¥35/时（未扣房租推广）'
    }

    const formulaText = isGroup
      ? `验算：净额 = ¥${price}×(1-${commPct}%) - ¥${material} = ¥${net}｜工时 = ${minutes}分÷60 = ${hours.toFixed(2)}时｜时薪 = ¥${hourly}/时`
      : `验算：净额 = ¥${price} - ¥${material} = ¥${net}｜工时 = ${minutes}分÷60 = ${hours.toFixed(2)}时｜时薪 = ¥${hourly}/时`

    const copyPayload = `${badge}\n${formulaText}\n翻盘路径：① 提价至 ≥¥${targetPrice35}；② 耗时压至 ≤${maxMin35}分钟${isGroup ? '并锁周末档' : ''}。请按这个精准算账结果帮我出话术和调整方案。`

    return {
      isGroup,
      hourly,
      level,
      badge,
      formulaText,
      targetPrice35,
      maxMin35,
      copyPayload,
    }
  }, [calcMode, pPrice, pMinutes, pMaterial, pCommission])

  // 2. 开店房租与独立体检（与 math-verifier.mjs 1:1 一致）
  const studioCalc = useMemo(() => {
    const rent = Math.max(0, parseNum(sRent, 0))
    const ticket = Math.max(1, parseNum(sTicket, 1))
    const savings = Math.max(0, parseNum(sSavings, 0))
    const expense = Math.max(1, parseNum(sExpense, 1))
    const clients = Math.max(0, parseNum(sClients, 0))

    const conservativeOrders = 50
    const breakevenOrders = +(rent / ticket).toFixed(1)
    const conservativeRev = ticket * conservativeOrders
    const rentRatio = +((rent / conservativeRev) * 100).toFixed(1)
    const safeMaxRent = Math.floor(conservativeRev * 0.25)
    const neededTicket25 = Math.ceil(rent / 0.25 / conservativeOrders)
    const runway = +(savings / expense).toFixed(1)
    const target6m = expense * 6
    const gap6m = Math.max(0, target6m - savings)

    const flags: string[] = []
    if (rentRatio > 25) flags.push(`房租占比 ${rentRatio}% > 25% 红线`)
    if (runway < 3) flags.push(`兜底备用金 ${runway} 个月 < 3 个月红线`)
    if (clients < 15) flags.push(`自有熟客 ${clients} 人 < 15 人红线`)

    let level: 'ok' | 'warn' | 'danger' = 'ok'
    let badge = '[绿标 健康] 房租与安全垫达标'
    if (rentRatio > 25 || runway < 3) {
      level = 'danger'
      badge = `[红牌 高危] 命中 ${flags.length} 条红线，暂缓重投入`
    } else if (rentRatio > 15 || clients < 15) {
      level = 'warn'
      badge = '[黄牌 警戒] 建议先兼职过渡或砍房租'
    }

    const formulaText = `验算：保本房租 = ¥${rent}÷¥${ticket} = ${breakevenOrders}单｜租金占比 = ¥${rent}÷(¥${ticket}×50) = ${rentRatio}%｜兜底 = ¥${savings}÷¥${expense} = ${runway}个月`
    const copyPayload = `城市：${sTier}｜月租¥${rent}｜客单¥${ticket}｜存款¥${savings}｜月支¥${expense}｜熟客${clients}人\n${badge}\n${formulaText}\n请基于以上精准算账帮我做开店/过渡审计。`

    return {
      rentRatio,
      level,
      badge,
      formulaText,
      safeMaxRent,
      target6m,
      gap6m,
      neededTicket25,
      copyPayload,
    }
  }, [sTier, sRent, sTicket, sSavings, sExpense, sClients])

  // 3. 4 行美甲师档案卡
  const profileText = useMemo(() => {
    const city = fCity.trim() || '未填城市'
    const speed = fSpeed.trim() || '90'
    const baseprice = fBasePrice.trim() || '128'
    const clients = fClients.trim() || '0'
    const runway = fRunway.trim() || '3'
    return [
      '【OnlyNail 美甲师档案卡】',
      `- 城市与阶段：${city}｜${fStage}`,
      `- 技术与客单：本甲单色 ${speed} 分钟｜平时纯色 ¥${baseprice}`,
      `- 客源与底盘：自有熟客 ${clients} 人｜兜底备用金 ${runway} 个月`,
      `- 个人偏好：${fPrefs.length ? fPrefs.join('、') : '无特殊忌口'}`,
    ].join('\n')
  }, [fCity, fStage, fSpeed, fBasePrice, fClients, fRunway, fPrefs])

  const togglePref = (val: string) => {
    setFPrefs((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val],
    )
  }

  const resetProfile = () => {
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // 忽略
    }
    setFCity('杭州（新一线）')
    setFStage('稳定员工准备独立')
    setFSpeed('85')
    setFBasePrice('128')
    setFClients('10')
    setFRunway('4')
    setFPrefs(['不想露脸', '求稳不冒进'])
    showToast('profile', '已恢复默认值')
  }

  const levelCardClass = (level: 'ok' | 'warn' | 'danger') => {
    if (level === 'danger') {
      return 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
    }
    if (level === 'warn') {
      return 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
    }
    return 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
  }

  const siteOrigin = ['https:', '', 'lunails.cn'].join('/')
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'OnlyNail 美甲师算账计算器与 4 行档案卡',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      isAccessibleForFree: true,
      url: `${siteOrigin}/tools/companion`,
      description:
        '免登录在线测算美甲单次/团购净时薪红线、开店房租占比与独立安全垫，并生成 4 行美甲师个人档案卡一键复制给豆包 AI 技能使用。',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'CNY' },
    },
  ]

  return (
    <ToolsLayout activeTool="companion">
      <Meta
        title="美甲算账与 4 行档案卡 — 免费测时薪红线、开店体检与豆包 AI 档案"
        description="免登录免费测算美甲单次/团购真实净时薪、开店房租占比红线与独立安全垫，并生成 4 行美甲师个人档案卡，一键复制贴给豆包 AI 技能直接出话术与方案。"
        keywords="美甲算账计算器,美甲团购扣佣测算,美甲开店房租占比,美甲师档案卡,豆包美甲技能伴侣,OnlyNail"
        canonicalPath="/tools/companion"
        jsonLd={jsonLd}
      />

      <div className="space-y-4">
        {/* 顶部标题卡片 */}
        <section className="rounded-2xl border border-line bg-ink p-5 text-inverse shadow-xs flex items-center gap-3.5">
          <img
            src="/images/persona-v4.1/mascot-avatar-transparent.png"
            alt="OnlyNail 美甲超级助理"
            className="h-16 w-16 shrink-0 rounded-2xl bg-white/10 object-contain p-1"
          />
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white/90">
              <Sparkles size={12} />
              <span>免费测算 · 免登录</span>
            </div>
            <h1 className="mt-1.5 text-lg sm:text-xl font-bold tracking-tight">
              美甲时薪体检 &amp; 开店算账工具
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-white/80">
              10 秒算清一单到底赚不赚钱、房租有没有超红线；数据只留在你手机里，算完也能一键发给超级助理出方案。
            </p>
          </div>
        </section>

        {/* 主交互卡片 */}
        <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-xs">
          {/* 3 项功能 Tab */}
          <div
            role="tablist"
            aria-label="算账与档案卡切换"
            className="grid grid-cols-3 border-b border-line bg-brand-bg/70"
          >
            {[
              { key: 'pricing' as const, label: '报价/团购算账', icon: Calculator },
              { key: 'studio' as const, label: '开店/独立体检', icon: Store },
              { key: 'profile' as const, label: '4 行档案卡', icon: UserSquare2 },
            ].map((tab) => {
              const Icon = tab.icon
              const isSelected = activeTab === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(tab.key)}
                  className={`relative flex min-h-[48px] items-center justify-center gap-1 px-2 text-xs sm:text-[13px] font-semibold transition ${
                    isSelected
                      ? 'bg-surface text-ink'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Icon size={14} className="shrink-0 hidden sm:inline-block" />
                  <span className="truncate">{tab.label}</span>
                  {isSelected ? (
                    <span className="absolute inset-x-3 bottom-0 h-[2.5px] rounded-full bg-ink" />
                  ) : null}
                </button>
              )
            })}
          </div>

          <div className="p-4 sm:p-5">
            {/* Panel 1: 报价与团购算账 */}
            {activeTab === 'pricing' && (
              <div className="space-y-4">
                <div>
                  <div className="text-xs font-semibold text-ink mb-2">算账模式</div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { value: 'quote' as const, label: '单次款式报价' },
                      { value: 'group' as const, label: '团购/扣佣核账' },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setCalcMode(opt.value)}
                        className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition ${
                          calcMode === opt.value
                            ? 'border-ink bg-ink text-inverse'
                            : 'border-line bg-brand-bg text-ink hover:bg-active-surface'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink">报价 / 团购价（元）</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={pPrice}
                      onChange={(e) => setPPrice(e.target.value)}
                      className="w-full min-h-[46px] rounded-xl border border-line bg-brand-bg px-3 text-base sm:text-sm font-semibold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink">预计总耗时（分钟）</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={pMinutes}
                      onChange={(e) => setPMinutes(e.target.value)}
                      className="w-full min-h-[46px] rounded-xl border border-line bg-brand-bg px-3 text-base sm:text-sm font-semibold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-ink">基础耗材（元）</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={pMaterial}
                        onChange={(e) => setPMaterial(e.target.value)}
                        className="w-full min-h-[46px] rounded-xl border border-line bg-brand-bg px-3 text-base sm:text-sm font-semibold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                      />
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: '纯色 ¥12', val: '12' },
                        { label: '款式 ¥22', val: '22' },
                      ].map((chip) => (
                        <button
                          key={chip.label}
                          type="button"
                          onClick={() => setPMaterial(chip.val)}
                          className="rounded-full border border-line bg-brand-bg px-2.5 py-1 text-[11px] font-medium text-ink-muted hover:text-ink"
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {calcMode === 'group' && (
                    <div className="space-y-1.5">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold text-ink">平台抽佣 + 达人（%）</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={pCommission}
                          onChange={(e) => setPCommission(e.target.value)}
                          className="w-full min-h-[46px] rounded-xl border border-line bg-brand-bg px-3 text-base sm:text-sm font-semibold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                        />
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: '美团 8%', val: '8' },
                          { label: '抖音+达人 15%', val: '15' },
                        ].map((chip) => (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => setPCommission(chip.val)}
                            className="rounded-full border border-line bg-brand-bg px-2.5 py-1 text-[11px] font-medium text-ink-muted hover:text-ink"
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 算账结果卡 */}
                <div className={`rounded-2xl border p-4 space-y-2.5 ${levelCardClass(pricingCalc.level)}`}>
                  <div className="flex items-start justify-between gap-2 text-sm font-bold">
                    <span className="leading-snug">{pricingCalc.badge}</span>
                    <span className="shrink-0 tabular-nums">¥{pricingCalc.hourly}/时</span>
                  </div>
                  <div className="rounded-xl bg-white/80 px-3 py-2 font-mono text-[11px] leading-relaxed text-ink break-all">
                    {pricingCalc.formulaText}
                  </div>
                  <ul className="space-y-1.5 pl-4 list-disc text-xs leading-relaxed text-ink">
                    <li>
                      <strong>翻盘路径 ①（保工艺提价）</strong>：至少调至{' '}
                      <strong>¥{pricingCalc.targetPrice35}</strong>，净时薪可回到 ¥35/时 以上。
                    </li>
                    <li>
                      <strong>翻盘路径 ②（保价格减工时）</strong>：若不涨价，总耗时需压到{' '}
                      <strong>≤ {pricingCalc.maxMin35} 分钟</strong>
                      {pricingCalc.isGroup ? '，且立刻锁掉周末黄金档' : ''}。
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    copyText(pricingCalc.copyPayload, () =>
                      showToast('pricing', '已复制精准算账结果，直接粘贴给豆包技能即可'),
                    )
                  }
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 text-sm font-bold text-inverse transition hover:bg-action-pressed active:scale-[0.99]"
                >
                  {toastMap.pricing ? <Check size={16} /> : <Copy size={16} />}
                  <span>
                    {toastMap.pricing ? '已复制，去豆包粘贴发送' : '一键复制算账结果（贴给豆包）'}
                  </span>
                </button>
                {toastMap.pricing ? (
                  <p className="text-center text-xs font-semibold text-[#047857]">{toastMap.pricing}</p>
                ) : null}
              </div>
            )}

            {/* Panel 2: 开店房租与独立体检 */}
            {activeTab === 'studio' && (
              <div className="space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink">所在城市层级（2026 参考基准）</span>
                  <select
                    value={sTier}
                    onChange={(e) => setSTier(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-line bg-brand-bg px-3 text-base sm:text-sm font-medium text-ink focus:border-ink focus:bg-surface focus:outline-none"
                  >
                    {CITY_TIER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink">月租含物业（元）</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={sRent}
                      onChange={(e) => setSRent(e.target.value)}
                      className="w-full min-h-[46px] rounded-xl border border-line bg-brand-bg px-3 text-base sm:text-sm font-semibold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink">平均客单价（元）</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={sTicket}
                      onChange={(e) => setSTicket(e.target.value)}
                      className="w-full min-h-[46px] rounded-xl border border-line bg-brand-bg px-3 text-base sm:text-sm font-semibold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink">可用存款（元）</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={sSavings}
                      onChange={(e) => setSSavings(e.target.value)}
                      className="w-full min-h-[46px] rounded-xl border border-line bg-brand-bg px-3 text-base sm:text-sm font-semibold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink">月刚性生活费（元）</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={sExpense}
                      onChange={(e) => setSExpense(e.target.value)}
                      className="w-full min-h-[46px] rounded-xl border border-line bg-brand-bg px-3 text-base sm:text-sm font-semibold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink">能跟走的复购熟客数（人）</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={sClients}
                    onChange={(e) => setSClients(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-line bg-brand-bg px-3 text-base sm:text-sm font-semibold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                  />
                  <span className="block text-[11px] text-ink-muted">
                    保守单人月产能按 50 单计算，用于校验房租占比红线（≤15% 健康 / &gt;25% 红牌）。
                  </span>
                </label>

                <div className={`rounded-2xl border p-4 space-y-2.5 ${levelCardClass(studioCalc.level)}`}>
                  <div className="flex items-start justify-between gap-2 text-sm font-bold">
                    <span className="leading-snug">{studioCalc.badge}</span>
                    <span className="shrink-0 tabular-nums">占比 {studioCalc.rentRatio}%</span>
                  </div>
                  <div className="rounded-xl bg-white/80 px-3 py-2 font-mono text-[11px] leading-relaxed text-ink break-all">
                    {studioCalc.formulaText}
                  </div>
                  <ul className="space-y-1.5 pl-4 list-disc text-xs leading-relaxed text-ink">
                    <li>
                      <strong>路径 A（砍房租线）</strong>：月租压到{' '}
                      <strong>≤ ¥{studioCalc.safeMaxRent}</strong>，且备用金补齐至 6 个月安全线 ¥
                      {studioCalc.target6m}（还差 ¥{studioCalc.gap6m}）。
                    </li>
                    <li>
                      <strong>路径 B（提营收线）</strong>：若点位不换，先攒满{' '}
                      <strong>≥ 15 位熟客</strong>，并将平均客单拉升至{' '}
                      <strong>≥ ¥{studioCalc.neededTicket25}</strong>。
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    copyText(studioCalc.copyPayload, () =>
                      showToast('studio', '已复制体检结果，直接粘贴给《开店与选址》或《独立与过渡》'),
                    )
                  }
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 text-sm font-bold text-inverse transition hover:bg-action-pressed active:scale-[0.99]"
                >
                  {toastMap.studio ? <Check size={16} /> : <Copy size={16} />}
                  <span>
                    {toastMap.studio ? '已复制，去豆包粘贴发送' : '一键复制体检数据（贴给豆包）'}
                  </span>
                </button>
                {toastMap.studio ? (
                  <p className="text-center text-xs font-semibold text-[#047857]">{toastMap.studio}</p>
                ) : null}
              </div>
            )}

            {/* Panel 3: 4 行美甲师档案卡 */}
            {activeTab === 'profile' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink">城市</span>
                    <input
                      type="text"
                      value={fCity}
                      onChange={(e) => setFCity(e.target.value)}
                      className="w-full min-h-[46px] rounded-xl border border-line bg-brand-bg px-3 text-base sm:text-sm font-medium text-ink focus:border-ink focus:bg-surface focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink">当前阶段</span>
                    <select
                      value={fStage}
                      onChange={(e) => setFStage(e.target.value)}
                      className="w-full min-h-[46px] rounded-xl border border-line bg-brand-bg px-3 text-base sm:text-sm font-medium text-ink focus:border-ink focus:bg-surface focus:outline-none"
                    >
                      {STAGE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink">本甲单色耗时（分钟）</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={fSpeed}
                      onChange={(e) => setFSpeed(e.target.value)}
                      className="w-full min-h-[46px] rounded-xl border border-line bg-brand-bg px-3 text-base sm:text-sm font-semibold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink">平时纯色价（元）</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={fBasePrice}
                      onChange={(e) => setFBasePrice(e.target.value)}
                      className="w-full min-h-[46px] rounded-xl border border-line bg-brand-bg px-3 text-base sm:text-sm font-semibold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink">自有熟客（人）</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={fClients}
                      onChange={(e) => setFClients(e.target.value)}
                      className="w-full min-h-[46px] rounded-xl border border-line bg-brand-bg px-3 text-base sm:text-sm font-semibold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink">兜底备用金（个月）</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={fRunway}
                      onChange={(e) => setFRunway(e.target.value)}
                      className="w-full min-h-[46px] rounded-xl border border-line bg-brand-bg px-3 text-base sm:text-sm font-semibold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                    />
                  </label>
                </div>

                <div>
                  <div className="text-xs font-semibold text-ink mb-2">
                    个人约束与偏好（自动写进档案卡）
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {PREF_OPTIONS.map((pref) => {
                      const checked = fPrefs.includes(pref)
                      return (
                        <button
                          key={pref}
                          type="button"
                          onClick={() => togglePref(pref)}
                          className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 text-xs font-medium transition ${
                            checked
                              ? 'border-ink bg-active-surface text-ink font-semibold'
                              : 'border-line bg-brand-bg text-ink-muted hover:text-ink'
                          }`}
                        >
                          <span
                            className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] ${
                              checked
                                ? 'border-ink bg-ink text-inverse'
                                : 'border-ink-muted/50 bg-surface text-transparent'
                            }`}
                          >
                            ✓
                          </span>
                          <span className="truncate">{pref}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-line bg-brand-bg p-3.5 text-xs leading-relaxed text-ink whitespace-pre-wrap font-mono">
                  {profileText}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      copyText(profileText, () =>
                        showToast('profile', '已复制 4 行档案卡，贴进任意 OnlyNail 豆包技能首句免重填'),
                      )
                    }
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-ink px-4 text-sm font-bold text-inverse transition hover:bg-action-pressed active:scale-[0.99]"
                  >
                    {toastMap.profile ? <Check size={16} /> : <Copy size={16} />}
                    <span>{toastMap.profile ? '已复制档案卡' : '一键复制 4 行档案卡'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={resetProfile}
                    className="inline-flex min-h-[48px] items-center justify-center gap-1 rounded-xl border border-line bg-surface px-4 text-xs font-semibold text-ink hover:bg-brand-bg"
                  >
                    <RotateCcw size={14} />
                    <span>重置</span>
                  </button>
                </div>
                {toastMap.profile ? (
                  <p className="text-center text-xs font-semibold text-[#047857]">{toastMap.profile}</p>
                ) : null}
              </div>
            )}
          </div>

          <div className="border-t border-line bg-brand-bg/60 px-4 py-3 text-[11px] leading-relaxed text-ink-muted flex items-start gap-2">
            <ShieldAlert size={14} className="shrink-0 mt-0.5 text-ink-muted" />
            <span>
              所有数据仅保存在你的手机本地浏览器，不上传服务器；算账红线与 OnlyNail 美甲超级助理（v4.1）保持同步。
            </span>
          </div>
        </section>

        {/* 自然转化引导卡：把刚复制好的结果带进超级助理或小程序 */}
        <section className="rounded-2xl border border-line bg-surface p-5 space-y-4 shadow-xs">
          <div className="flex items-start gap-3">
            <img
              src="/images/persona-v4.1/mascot-avatar-transparent.png"
              alt="OnlyNail 美甲超级助理"
              className="h-12 w-12 shrink-0 rounded-2xl bg-sand object-contain p-1"
            />
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-brand-bg px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                <Sparkles size={12} />
                <span>算完下一步 · 交给美甲超级助理出具体方案</span>
              </span>
              <h2 className="text-base font-bold text-ink">
                把刚算完的结果发给 OnlyNail 超级助理，直接拿话术和排雷清单
              </h2>
              <p className="text-xs leading-relaxed text-ink-muted">
                不用懂任何 AI 技巧，像发微信一样粘贴进去就能拿到发客话术、选址建议与提价步骤。1 个月首发促销分阶段版 ¥16.9（原价 ¥19.9），三合一全周期完整版 ¥39.9（原价 ¥49.9），均附赠分阶段 PDF 资料与 1 年 OnlyNail 微信小程序 Pro 会员。
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <Link
              to="/assistant#pricing"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-5 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
            >
              <span>了解美甲超级助理（首发 ¥16.9 起）</span>
              <ArrowRight size={14} />
            </Link>
            <Link
              to="/quote"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-line bg-brand-bg px-5 text-xs font-semibold text-ink transition hover:bg-active-surface"
            >
              <span>免费生成美甲报价单</span>
            </Link>
          </div>
        </section>
      </div>
    </ToolsLayout>
  )
}
