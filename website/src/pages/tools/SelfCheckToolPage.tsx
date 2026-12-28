import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Copy, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import ToolsLayout from '../../components/ToolsLayout'
import { Meta } from '../../components/Meta'

type StageId = 'zero' | 'practice' | 'prepare' | 'solo'
type CityId = 'tier1' | 'newTier1' | 'tier23' | 'county'
type BudgetId = 'under1k' | '1k_5k' | '5k_20k' | 'over20k'
type PainId = 'trap' | 'quote' | 'clients' | 'studio'

const STAGE_CHOICES: Array<{ id: StageId; label: string; hint: string }> = [
  { id: 'zero', label: '刚想学美甲（0 基础）', hint: '还没系统学过，正在看学校或想自学' },
  { id: 'practice', label: '在练手 / 兼职接单', hint: '会做基础款，刚开始接手模或熟人单' },
  { id: 'prepare', label: '准备单干开工作室', hint: '有一定熟客，在看房子或纠结要不要辞职' },
  { id: 'solo', label: '已独立接单 / 开店', hint: '自己管预约、报价和老客，想把利润和复购做稳' },
]

const CITY_CHOICES: Array<{ id: CityId; label: string; rentLine: string; basePriceRef: string }> = [
  { id: 'tier1', label: '一线城市（北上广深）', rentLine: '¥4500/月', basePriceRef: '¥158–¥198' },
  { id: 'newTier1', label: '新一线 / 省会', rentLine: '¥3000/月', basePriceRef: '¥128–¥168' },
  { id: 'tier23', label: '二三线城市', rentLine: '¥2200/月', basePriceRef: '¥98–¥138' },
  { id: 'county', label: '四线 / 县城', rentLine: '¥1500/月', basePriceRef: '¥78–¥118' },
]

const BUDGET_CHOICES: Array<{ id: BudgetId; label: string }> = [
  { id: 'under1k', label: '¥1000 以内（低成本试水）' },
  { id: '1k_5k', label: '¥1000 – ¥5000' },
  { id: '5k_20k', label: '¥5000 – ¥20000' },
  { id: 'over20k', label: '¥20000 以上' },
]

const PAIN_CHOICES: Array<{ id: PainId; label: string }> = [
  { id: 'trap', label: '怕选错培训机构、买一堆积灰胶' },
  { id: 'quote', label: '客人发网图不会报价，怕报低亏本' },
  { id: 'clients', label: '不会做价目表/发圈，招不到稳定客人' },
  { id: 'studio', label: '拿不准房租回本，约档和老客管不过来' },
]

interface DiagnosisResult {
  title: string
  summary: string
  redFlag: string
  steps: string[]
  recommendedTools: Array<{ label: string; desc: string; to: string }>
  recommendedSku: {
    name: string
    price: string
    reason: string
  }
}

function buildDiagnosis(
  stage: StageId,
  city: CityId,
  budget: BudgetId,
  pain: PainId,
): DiagnosisResult {
  const cityInfo = CITY_CHOICES.find((c) => c.id === city) || CITY_CHOICES[1]

  if (stage === 'zero') {
    const budgetHint =
      budget === 'under1k'
        ? '你的预算非常适合先低成本试水：首批只买基础工具和 12 瓶高频通勤色，别碰动辄三五千的学校大套盒。'
        : '你手头有一定预算，最容易被培训机构推销“包教包会高价套盒”；建议把首批工具和基础胶压在 ¥1200 内，留出练手和单项进修余地。'

    return {
      title: '0 基础入门避坑期',
      summary: `${budgetHint} 所在${cityInfo.label}纯色参考客单约 ${cityInfo.basePriceRef}，先练稳建构与单色，比盲目囤花哨饰品重要得多。`,
      redFlag: '红牌提醒：凡是“学费很低但强制买 ¥2000+ 指定套盒”或“7 天包开店月入过万”的机构，直接绕道。',
      steps: [
        '第 1 周：先算清当地客单和真实时薪，锁定自己能承受的起步总预算。',
        '第 2–3 周：只配 80/20 高频基础胶（底胶/建构/封层/奶白/裸粉/猫眼），每天练 1 组甲片把单色涂匀。',
        '第 4 周：发一张干净的招手模海报，攒出第一批 6–9 张实拍作品。',
      ],
      recommendedTools: [
        { label: '时薪与房租红线体检', desc: '先算清入行真实时薪与成本底线', to: '/tools/companion' },
        { label: '活动与招手模海报', desc: '练手期体面招募手模，减少放鸽子', to: '/tools/promo-poster' },
      ],
      recommendedSku: {
        name: '阶段 01 · 入门避坑版',
        price: '¥16.9',
        reason: '内含《培训防套盒 20 条清单》《首批不积灰配胶表》与 4 周练习路线，赠 1 年小程序 Pro。',
      },
    }
  }

  if (stage === 'practice') {
    const painFocus =
      pain === 'quote'
        ? '你现在最紧迫的是把“看图报价”和“隐形工时”算清楚，别再按纯色随便加 20–30 块做复杂钻款。'
        : '你现在最紧迫的是把零散练手变成体面门面：有一张清楚的价目表和稳定出图节奏，客人才敢放心约你。'

    return {
      title: '练手到稳定接单成长期',
      summary: `${painFocus} 在${cityInfo.label}，把本甲纯色稳在 ${cityInfo.basePriceRef} 区间、复杂款按工序明码拆价，比低价走量更容易攒下优质熟客。`,
      redFlag: '红牌提醒：客人发复杂网图砍价时，千万不要为了留客硬降价；每单净时薪低于 ¥25 都是在消耗自己的体力。',
      steps: [
        '把基础纯色、卸甲、建构、延长、钻饰的加价规则做成一张手机价目表，发圈置顶。',
        '客人发图问价时，用 10 秒报价单勾选工序发清晰明细卡，减少到店后加价扯皮。',
        '用免费小程序建好自己的独立作品主页，让每位做完的客人都留档，21 天后自然提醒换甲。',
      ],
      recommendedTools: [
        { label: '10 秒美甲报价单', desc: '发图问价时秒拆工时与报价，附防砍价话术', to: '/quote' },
        { label: '店铺价目表设计器', desc: '免 PS 做出干净的手机发圈价目表', to: '/tools/price-list' },
      ],
      recommendedSku: {
        name: '阶段 02 · 接单提升版',
        price: '¥16.9',
        reason: '发客人网图 1 轮拆清工时并给 3 档防砍价微信回复，赠 1 年小程序 Pro 管作品和老客。',
      },
    }
  }

  const isPrepare = stage === 'prepare'
  return {
    title: isPrepare ? '单干开店筹备期' : '独立工作室稳步经营期',
    summary: isPrepare
      ? `你在${cityInfo.label}准备单干，首要原则是“先算清 25% 房租红线再签约”。当地单人工作室警戒月租约 ${cityInfo.rentLine}，如果自有熟客还不到 15 人，优先考虑居家或合租工位过渡。`
      : `你已经跑通独立接单，下一阶段的核心不是盲目打折拉新，而是把预约防撞单、月度排期公告和老客甲型档案系统化，靠高复购稳住月入。`,
    redFlag: `红牌提醒：单人工作室月租超过预估月营收 25%（${cityInfo.label}约 ${cityInfo.rentLine}）时，淡季极易被房租拖垮，签约前务必留足 6 个月备用金。`,
    steps: [
      isPrepare
        ? '签房租前先做一次房租红线与三档回本体检，确认淡季只接 35–40 单也能覆盖固定成本。'
        : '每月 1 号固定发一张清晰排期与放假公告图，把空档透明化，减少微信反复问“几点有空”。',
      '把预约入口切到 OnlyNail 免费小程序，设好每日接待上限与缓冲时间，到店/上门自动锁档不撞单。',
      '每次服务后顺手记录老客甲床薄软度、偏好色系与忌口，30 天换甲周期自然问候提升复购。',
    ],
    recommendedTools: [
      { label: '排期日历与放假公告', desc: '点选约满/可约/店休状态，10 秒发圈通知客人', to: '/tools/schedule-poster' },
      { label: '时薪与房租红线体检', desc: '测清房租占比红线与团购扣佣真实利润', to: '/tools/companion' },
    ],
    recommendedSku: {
      name: '阶段 03 · 开店经营版',
      price: '¥16.9',
      reason: '含四线到一线城市房租红线表、看房签约 10 问与 30/45 天老客唤醒话术，赠 1 年小程序 Pro。',
    },
  }
}

export default function SelfCheckToolPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [stage, setStage] = useState<StageId>('zero')
  const [city, setCity] = useState<CityId>('newTier1')
  const [budget, setBudget] = useState<BudgetId>('1k_5k')
  const [pain, setPain] = useState<PainId>('trap')
  const [copied, setCopied] = useState(false)

  const result = useMemo(
    () => buildDiagnosis(stage, city, budget, pain),
    [stage, city, budget, pain],
  )

  const stageLabel = STAGE_CHOICES.find((s) => s.id === stage)?.label || ''
  const cityLabel = CITY_CHOICES.find((c) => c.id === city)?.label || ''
  const budgetLabel = BUDGET_CHOICES.find((b) => b.id === budget)?.label || ''

  const handleCopyReport = () => {
    const text = [
      `【OnlyNail 美甲师阶段自测解读】`,
      `当前情况：${stageLabel} · ${cityLabel} · 预算 ${budgetLabel}`,
      `阶段定位：${result.title}`,
      `${result.summary}`,
      `${result.redFlag}`,
      `接下来 4 周行动建议：`,
      ...result.steps.map((s, idx) => `${idx + 1}. ${s}`),
    ].join('\n')

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      })
    }
  }

  const goStep = (next: 1 | 2 | 3) => {
    setStep(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <ToolsLayout
      activeTool="self-check"
      progress={step === 1 ? 33 : step === 2 ? 66 : 100}
      stepLabel={`第 ${step} / 3 步`}
      bottomSpacerClassName={step < 3 ? 'pb-28' : 'pb-12'}
    >
      <Meta
        title="30 秒美甲师起步自测 — 免登录生成个人避坑与行动解读 | OnlyNail"
        description="纯小白美甲师免登录自测工具：3 步点选当前阶段、城市与预算，立刻生成专属避坑红牌提醒、4 周行动路线与趁手免费工具推荐。"
        keywords="学美甲自测,零基础学美甲避坑,美甲培训防坑,美甲开店评估,新手美甲师路线,OnlyNail"
        canonicalPath="/tools/self-check"
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: '30 秒美甲师起步自测 — OnlyNail',
            applicationCategory: 'BusinessApplication',
            operatingSystem: 'Web',
            url: 'https://lunails.cn/tools/self-check',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'CNY' },
          },
        ]}
      />

      {/* 第 1 步：选当前阶段（一屏一步） */}
      {step === 1 && (
        <section className="py-2 sm:py-6">
          <h1 className="font-display text-[26px] sm:text-[32px] font-bold leading-[1.24] text-ink text-balance">
            你现在处于美甲哪一步？
          </h1>
          <p className="mt-2 text-sm sm:text-[15px] leading-[1.7] text-ink-muted">
            选最贴近你现状的一项，我们按你的阶段定制避坑与行动建议。
          </p>

          <div className="mt-7 space-y-3">
            {STAGE_CHOICES.map((item) => {
              const active = item.id === stage
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStage(item.id)}
                  className={`w-full min-h-[64px] rounded-2xl border px-5 py-4 text-left transition ${
                    active
                      ? 'border-ink bg-ink text-inverse'
                      : 'border-line bg-surface text-ink hover:border-ink/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-base font-semibold">{item.label}</span>
                    {active ? <Check size={17} aria-hidden="true" /> : null}
                  </div>
                  <p
                    className={`mt-1 text-sm ${
                      active ? 'text-inverse/75' : 'text-ink-muted'
                    }`}
                  >
                    {item.hint}
                  </p>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* 第 2 步：城市、预算与当前最大卡点 */}
      {step === 2 && (
        <section className="py-2 sm:py-6 space-y-8">
          <div>
            <button
              type="button"
              onClick={() => goStep(1)}
              className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink mb-3"
            >
              <ArrowLeft size={13} aria-hidden="true" />
              <span>返回上一步</span>
            </button>
            <h1 className="font-display text-[26px] sm:text-[32px] font-bold leading-[1.24] text-ink text-balance">
              补充 3 个情况，解读更贴合你
            </h1>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-ink">所在城市类型</h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {CITY_CHOICES.map((item) => {
                const active = item.id === city
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCity(item.id)}
                    className={`min-h-[48px] rounded-xl border px-3.5 py-2.5 text-sm font-medium transition ${
                      active
                        ? 'border-ink bg-ink text-inverse'
                        : 'border-line bg-surface text-ink hover:border-ink/40'
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-ink">当前可投入预算</h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {BUDGET_CHOICES.map((item) => {
                const active = item.id === budget
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setBudget(item.id)}
                    className={`min-h-[48px] rounded-xl border px-3.5 py-2.5 text-sm font-medium transition ${
                      active
                        ? 'border-ink bg-ink text-inverse'
                        : 'border-line bg-surface text-ink hover:border-ink/40'
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-ink">眼下最卡壳的一件事</h2>
            <div className="mt-3 space-y-2.5">
              {PAIN_CHOICES.map((item) => {
                const active = item.id === pain
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPain(item.id)}
                    className={`w-full min-h-[48px] rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                      active
                        ? 'border-ink bg-ink text-inverse'
                        : 'border-line bg-surface text-ink hover:border-ink/40'
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {/* 第 3 步：放大结果展示 + 唯一后置会员钩子 */}
      {step === 3 && (
        <section className="py-2 sm:py-6 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-ink-muted">
              {stageLabel} · {cityLabel}
            </span>
            <button
              type="button"
              onClick={() => goStep(1)}
              className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink"
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>重新测试</span>
            </button>
          </div>

          {/* 大焦点结果卡 */}
          <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
            <h1 className="font-display text-[26px] sm:text-[32px] font-bold leading-[1.24] text-ink">
              {result.title}
            </h1>
            <p className="mt-3 text-[15px] leading-[1.75] text-ink-muted">{result.summary}</p>

            <div className="mt-5 rounded-xl bg-danger-surface px-4 py-3.5 text-sm leading-[1.7] text-danger">
              {result.redFlag}
            </div>

            <div className="mt-6 border-t border-line pt-6">
              <h2 className="text-sm font-bold text-ink">接下来 4 周建议这样走</h2>
              <ol className="mt-3.5 space-y-3 text-sm leading-[1.75] text-ink">
                {result.steps.map((line, i) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <span className="font-display font-bold text-ink-muted tabular-nums">
                      0{i + 1}
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-7">
              <button
                type="button"
                onClick={handleCopyReport}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
              >
                {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                <span>{copied ? '已复制这份专属解读，可直接存微信' : '一键复制这份专属解读'}</span>
              </button>
            </div>
          </div>

          {/* 顺手下一步：2 个最匹配的免费工具 */}
          <div className="space-y-2.5">
            <h2 className="text-xs font-medium text-ink-muted px-1">现在就能免费用的 2 个工具</h2>
            {result.recommendedTools.map((tool) => (
              <Link
                key={tool.to}
                to={tool.to}
                className="group flex min-h-[60px] items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-5 py-3.5 transition hover:border-ink/40"
              >
                <div>
                  <div className="text-sm font-semibold text-ink">{tool.label}</div>
                  <div className="text-xs text-ink-muted mt-0.5">{tool.desc}</div>
                </div>
                <ArrowRight
                  size={16}
                  className="shrink-0 text-ink-muted group-hover:translate-x-0.5 group-hover:text-ink"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>

          {/* 仅在结果页出现一次的后置会员钩子 */}
          <div className="rounded-2xl bg-ink p-6 sm:p-7 text-inverse">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold text-inverse">
                想把这份解读直接发给 24 小时美甲助理深度算账？
              </span>
            </div>
            <p className="mt-2 text-sm leading-[1.7] text-inverse/80">
              ¥49.9 一次买断技能资料版（早鸟永久会员），解锁 24 小时越用越懂你的全周期美甲助理、官网后续持续上新模板，并直赠首年小程序进阶版免费（价值 ¥199/年）。
            </p>
            <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-3">
              <Link
                to="/pricing"
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full bg-surface px-5 text-sm font-semibold text-ink transition hover:opacity-90"
              >
                <span>查看早鸟永久会员方案</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
              <Link
                to="/assistant"
                className="inline-flex min-h-[44px] items-center justify-center text-sm text-inverse/80 hover:text-inverse hover:underline underline-offset-4 px-2"
              >
                看助理真实对话
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 第 1、2 步吸底操作栏：仅 1 个全宽主按钮 + 上方一行小字摘要 */}
      {step < 3 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-brand-bg/95 backdrop-blur-md px-4 pt-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-xl">
            <p className="mb-2 text-center text-xs text-ink-muted truncate">
              {step === 1 ? `已选：${stageLabel}` : `${stageLabel} · ${cityLabel} · ${budgetLabel}`}
            </p>
            <button
              type="button"
              onClick={() => goStep(step === 1 ? 2 : 3)}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-inverse transition hover:bg-action-pressed active:scale-[0.99]"
            >
              <span>{step === 1 ? '下一步：补充城市与预算' : '生成我的专属解读'}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </ToolsLayout>
  )
}
