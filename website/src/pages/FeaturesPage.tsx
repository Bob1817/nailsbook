import { useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CalendarDays,
  Check,
  ChevronRight,
  Flower2,
  NotebookPen,
  QrCode,
  ReceiptText,
  X,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import ScanQrModal from '../components/ScanQrModal'
import FlagshipShowcaseSection from '../components/FlagshipShowcaseSection'
import { Meta } from '../components/Meta'

type ModuleKey = 'quote' | 'schedule' | 'portfolio' | 'crm'

interface FeatureModuleDetail {
  key: ModuleKey
  index: string
  shortLabel: string
  title: string
  headline: string
  summary: string
  seoTitle: string
  seoDesc: string
  icon: typeof ReceiptText
  tags: string[]
  before: string[]
  after: string[]
  highlights: Array<{ title: string; desc: string }>
  preview: {
    title: string
    badge: string
    rows: Array<{ label: string; value: string }>
    footerLabel: string
    footerValue: string
  }
  primaryCta: { label: string; to: string }
  manualLinks: Array<{ label: string; to: string }>
  guideCategory: { label: string; to: string }
}

const FEATURE_MODULES: FeatureModuleDetail[] = [
  {
    key: 'quote',
    index: '01',
    shortLabel: '快捷报价',
    title: '10 秒微信快捷报价单',
    headline: '客户发图问价，10 秒回一张明明白白的报价卡',
    summary:
      '提前录好你的基础款、卸甲、延长与钻饰单价，勾选几项自动算总价与预计时长，生成带预约入口的明细卡片直发微信，减少口头算价与现场扯皮。',
    seoTitle: '10 秒微信快捷报价单 — 独立美甲师报价工具',
    seoDesc:
      '客户发图问价时，10 秒勾选基础款、卸甲、建构与饰品自动生成明细报价单直发微信，透明无扯皮，支持直接转化预约。',
    icon: ReceiptText,
    tags: ['10 秒出单', '明细透明', '微信直发'],
    before: [
      '客户发来一张小红书网图，手打文字拆分基础价、卸甲、延长、贴钻要花 10–15 分钟',
      '口头报个大概区间，做到一半客人加饰品或本甲卸甲，结账时容易产生误会和扯皮',
      '报价说完客人没下文，缺少顺手的锁档预约入口',
    ],
    after: [
      '点选预设价目项自动汇总总价与参考耗时，10 秒出单不漏算',
      '每项工艺与加价清清楚楚，支持备注定金说明与最终微调，客人看得放心',
      '报价卡片自带你的专属预约入口，客人确认价格后直接锁档',
    ],
    highlights: [
      {
        title: '按你的真实价目表自由配置',
        desc: '基础款式、本甲/他店卸甲、延长建构、手绘与饰品按需录入，一次配置长期复用。',
      },
      {
        title: '支持实付微调与备注说明',
        desc: '老客抹零、自带饰品减免、定金规则都能在报价单上写清，减少口头解释成本。',
      },
      {
        title: '免登录也能先在线试算',
        desc: '官网内置在线报价试算器，现在就能体验生成一张微信报价单并分享给客户。',
      },
    ],
    preview: {
      title: '微信快捷报价单 · 实时明细',
      badge: '免扯皮',
      rows: [
        { label: '猫眼渐变基础款（含建构）', value: '¥198' },
        { label: '本甲卸甲（他店）', value: '+¥30' },
        { label: '立体蝴蝶结 + 施华洛世奇碎钻', value: '+¥68' },
      ],
      footerLabel: '预计总价 · 支持预约锁档',
      footerValue: '¥296',
    },
    primaryCta: { label: '免登录试算报价单', to: '/quote' },
    manualLinks: [{ label: '《快捷报价单》使用手册', to: '/manual/quick-quote' }],
    guideCategory: { label: '美甲定价与报价指南', to: '/guides/category/pricing' },
  },
  {
    key: 'schedule',
    index: '02',
    shortLabel: '自动锁档',
    title: '自动锁档，到店上门不撞单',
    headline: '每日上限与缓冲间隔自己定，告别备忘录撞单',
    summary:
      '不管是个人工作室到店接待，还是独立上门美甲，都能按你的作息设置可约时段。客户选完时间自动锁位，两单之间自动留出整理与路程缓冲，临近前微信双向提醒。',
    seoTitle: '自动锁档与防撞单排班 — 独立美甲师预约日历',
    seoDesc:
      '自定义每日接待上限、单间缓冲时间、到店导航与上门距离计费，客户预约自动锁档并触发微信双向提醒，彻底告别撞单漏单。',
    icon: CalendarDays,
    tags: ['每日接待上限', '到店 / 上门', '防撞单'],
    before: [
      '微信备忘录或纸质本手工记档期，忙起来极易忘记录入或前后两单时间撞车',
      '新客每次问「周六下午还有空吗」，都要先翻日历再一个个口头回复',
      '上门服务还要手动查距离、算路费、确认安全签到',
    ],
    after: [
      '设定每日最多接几单与每单缓冲时间，系统自动计算并展示实时可约空档',
      '客户自己点选空档提交预约，确认后自动锁位，不再反复私信对时间',
      '同时支持到店地址指引与上门路费规则，临近预约自动微信提醒双方',
    ],
    highlights: [
      {
        title: '每日接待上限 + 自动缓冲',
        desc: '保护你的精力与出品质量，两单之间自动留出 30–60 分钟消毒整理或通勤时间。',
      },
      {
        title: '到店与上门双模式原生支持',
        desc: '个人工作室可配到店指引；上门美甲可设置服务半径与基础路费说明。',
      },
      {
        title: '临时改期一键顺延',
        desc: '客人临时改时间不用全盘重算，后台修改后自动同步释放原空档。',
      },
    ],
    preview: {
      title: '周六接待排期 · 自动计算余位',
      badge: '剩余 1 席',
      rows: [
        { label: '10:30–12:30 · 林女士（到店 · 极光延长）', value: '已锁定' },
        { label: '12:30–13:00 · 整理桌面与工具消毒', value: '30 分钟缓冲' },
        { label: '14:30–16:30 · 可预约空档', value: '开放预约' },
      ],
      footerLabel: '今日接待上限 4 单 · 预约前 1 小时提醒',
      footerValue: '0 撞单',
    },
    primaryCta: { label: '在线体验排班演示', to: '/demo' },
    manualLinks: [
      { label: '《智能排班与锁档》手册', to: '/manual/smart-schedule' },
      { label: '《到店与上门设置》手册', to: '/manual/shop-and-home-service' },
    ],
    guideCategory: { label: '接单排期与防撞单指南', to: '/guides/category/orders' },
  },
  {
    key: 'portfolio',
    index: '03',
    shortLabel: '独立主页',
    title: '专属独立主页与作品橱窗',
    headline: '把作品、价目与预约入口收进体面的独立门面',
    summary:
      '不用再让新客在杂乱的朋友圈里往上翻半小时找款式。生成一个只属于你的微信小程序主页：高清作品按风格分类展示，无同行比价干扰，客户看中直接约。',
    seoTitle: '独立美甲师专属预约主页与作品集橱窗',
    seoDesc:
      '打造无平台抽成、无同行推荐干扰的独立美甲师微信主页，高清作品分类展示、扫码直约，客户资产 100% 归你本人。',
    icon: Flower2,
    tags: ['独立门面', '高清作品集', '扫码直约'],
    before: [
      '新客加了微信要翻几十条朋友圈才能看到你的作品风格和大致价位',
      '入驻大平台不仅抽成高，页面下方还会给客人推荐附近低价同行',
      '发小红书/抖音引流到微信后，缺乏一个能立刻建立专业信任感的门面',
    ],
    after: [
      '一张专属小程序码或链接，客户点开就是你的个人简介、高清作品集与预约入口',
      '纯私域独立空间，页面内绝不展示其他美甲师，不向同行分流',
      '支持一键导出精美作品分享卡，发朋友圈或小红书更显质感',
    ],
    highlights: [
      {
        title: '高清作品按风格标签归类',
        desc: '纯色、猫眼、手绘、延长、新娘款清晰分区，客人 30 秒找到喜欢的风格。',
      },
      {
        title: '0 抽成 · 100% 私域独占',
        desc: '客户仅从你的分享进入，没有平台比价广告，也没有竞品推荐。',
      },
      {
        title: '一键生成社交分享海报',
        desc: '完工实拍顺手归档到作品集，并导出带预约码的卡片发朋友圈。',
      },
    ],
    preview: {
      title: '独立主页 · 听栖美甲工作室',
      badge: '扫码直约',
      rows: [
        { label: '精选作品集（裸色 / 猫眼 / 晕染）', value: '高清原图展示' },
        { label: '本月可约档期与服务方式', value: '实时同步' },
        { label: '私域保护机制', value: '0 同行推荐 · 0 抽成' },
      ],
      footerLabel: '转发微信或发朋友圈，新客扫码直接预约',
      footerValue: '专属门面',
    },
    primaryCta: { label: '在线体验主页演示', to: '/demo' },
    manualLinks: [
      { label: '《个人主页配置》手册', to: '/manual/artist-homepage' },
      { label: '《作品集与社交导出》手册', to: '/manual/works-showcase' },
    ],
    guideCategory: { label: '作品展示与私域获客指南', to: '/guides/category/works' },
  },
  {
    key: 'crm',
    index: '04',
    shortLabel: '老客档案',
    title: '老客甲型档案与复购提醒',
    headline: '记住每位熟客的甲床与偏好，把一次客做成回头客',
    summary:
      '老客复购是独立美甲师最稳的收入来源。每次完工顺手拍张照、记一句避坑备注，系统自动归档；下次她再约时立刻高亮置顶，21–28 天换甲周期自动提醒跟进。',
    seoTitle: '美甲老客档案与换甲复购提醒系统',
    seoDesc:
      '记录熟客甲型特征、偏好色系、敏感避坑与历史实拍，21-28 天换甲周期自动提醒跟进，提升独立美甲师老客复购率。',
    icon: NotebookPen,
    tags: ['避坑穿透', '实拍归档', '换甲复购'],
    before: [
      '老客隔了一个月再来，记不清她上次做过什么款式、花了多少钱',
      '指缘偏薄怕疼、对某类底胶易起翘等细节全靠脑子记，忙起来容易踩坑',
      '不知道哪些熟客已经超过 30 天没来换甲，白白流失复购',
    ],
    after: [
      '每次服务自动沉淀款式实拍、实收金额与消费频次，时间轴一目了然',
      '敏感部位与甲型偏好在下次接单前自动高亮置顶，进门就有默契感',
      '按 21–28 天换甲周期识别可唤醒老客，温和跟进不打扰',
    ],
    highlights: [
      {
        title: '避坑提醒自动穿透到预约单',
        desc: '写过一次「指缘薄打磨需轻柔」「不爱长甲」，以后每次接她的单都会自动置顶提醒。',
      },
      {
        title: '历史实拍与消费时间轴',
        desc: '客人在店里说「我想做上次那款但换个颜色」，翻开档案 3 秒就能找到原图。',
      },
      {
        title: '客户数据随时可导出',
        desc: '你的熟客档案永远属于你本人，不绑定平台，随时支持备份导出。',
      },
    ],
    preview: {
      title: '熟客档案 · 陈小姐（第 5 次到店）',
      badge: '换甲周期到',
      rows: [
        { label: '甲型与偏好', value: '短方圆 · 显白裸透色系' },
        { label: '避坑提醒', value: '指缘偏薄，打磨需轻柔' },
        { label: '上次服务（26 天前）', value: '烟岚水墨大理石 · ¥268' },
      ],
      footerLabel: '累计消费 ¥1,480 · 建议本周提醒换新',
      footerValue: '老客留存',
    },
    primaryCta: { label: '在线体验老客档案演示', to: '/demo' },
    manualLinks: [{ label: '《客户档案与复购》手册', to: '/manual/customer-archive' }],
    guideCategory: { label: '熟客维护与复购提升指南', to: '/guides/category/clients' },
  },
]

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

const WORKFLOW_STEPS = [
  {
    key: 'quote',
    step: '01',
    tab: '快捷报价',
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
    tab: '自动锁档',
    title: '按你设定的每日上限与间隔，自动放出可约时段',
    desc: '每天最多接几单、两单之间留多久消毒整理，全部自己做主。满额自动提示，避免临时插单手忙脚乱，临近预约前微信双向提醒。',
    cardTitle: '周六接待排期 · 自动计算余位',
    cardBadge: '剩余 1 席',
    rows: [
      { label: '10:30–12:30 · 林女士（到店 · 极光延长）', value: '已锁定' },
      { label: '12:30–13:00 · 整理桌面与工具消毒', value: '30 分钟缓冲' },
      { label: '14:30–16:30 · 可预约空档', value: '开放预约' },
    ],
    totalLabel: '今日接待上限 4 单 · 预约前 1 小时提醒',
    totalValue: '0 撞单',
    ctaText: '在线体验完整预约流程',
    ctaTo: '/demo',
  },
  {
    key: 'crm',
    step: '03',
    tab: '老客复购',
    title: '下次见面不用从头再问，老客进门就有默契',
    desc: '完工随手拍张照记一笔实收，系统自动沉淀进客户专属档案。下次她再约时，敏感甲床、偏爱短方圆、上次款式立刻高亮置顶。',
    cardTitle: '熟客档案 · 陈小姐（第 5 次到店）',
    cardBadge: '换甲周期到',
    rows: [
      { label: '甲型与偏好', value: '短方圆 · 显白裸透色系' },
      { label: '避坑提醒', value: '指缘偏薄，打磨需轻柔' },
      { label: '上次服务（26 天前）', value: '烟岚水墨大理石 · ¥268' },
    ],
    totalLabel: '累计消费 ¥1,480 · 建议本周提醒换新',
    totalValue: '老客留存',
    ctaText: '阅读独立美甲师经营指南',
    ctaTo: '/guides',
  },
]

export default function FeaturesPage() {
  const { module: moduleParam } = useParams<{ module?: string }>()
  const activeModule = FEATURE_MODULES.find((m) => m.key === moduleParam) || null
  const [activeWorkflowIdx, setActiveWorkflowIdx] = useState(0)
  const [scan, setScan] = useState<'try' | 'follow' | 'artist' | null>(null)
  const [scanMeta, setScanMeta] = useState<{ workTitle?: string } | null>(null)

  const currentWorkflow = WORKFLOW_STEPS[activeWorkflowIdx] || WORKFLOW_STEPS[0]

  const siteOrigin = ['https:', '', 'lunails.cn'].join('/')
  const featuresJsonLd = activeModule
    ? [
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: '首页', item: `${siteOrigin}/` },
            { '@type': 'ListItem', position: 2, name: '小程序工作台', item: `${siteOrigin}/features` },
            {
              '@type': 'ListItem',
              position: 3,
              name: activeModule.title,
              item: `${siteOrigin}/features/${activeModule.key}`,
            },
          ],
        },
        {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: `OnlyNail — ${activeModule.title}`,
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web, WeChat Mini Program',
          url: `${siteOrigin}/features/${activeModule.key}`,
          description: activeModule.seoDesc,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'CNY' },
        },
      ]
    : [
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: '首页', item: `${siteOrigin}/` },
            { '@type': 'ListItem', position: 2, name: '小程序工作台', item: `${siteOrigin}/features` },
          ],
        },
        {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'OnlyNail 独立美甲师工作台',
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web, WeChat Mini Program',
          url: `${siteOrigin}/features`,
          description:
            '专为独立美甲师打造的 4 大高频功能：10 秒微信快捷报价单、到店/上门防撞单排班、专属预约主页与作品集、老客甲型与复购档案。',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'CNY' },
        },
      ]

  return (
    <div className="min-h-screen bg-brand-bg text-ink">
      <Meta
        title={
          activeModule
            ? activeModule.seoTitle
            : '小程序工作台 — 快捷报价、自动锁档、独立主页与老客档案'
        }
        description={
          activeModule
            ? activeModule.seoDesc
            : '专为独立美甲师打造的 4 大高频功能：10 秒微信快捷报价单、到店/上门防撞单排班、专属预约主页与作品集、老客甲型与复购档案。'
        }
        keywords={
          activeModule
            ? `${activeModule.shortLabel},${activeModule.title},独立美甲师,美甲工作台,OnlyNail`
            : '美甲报价工具,美甲预约排班,美甲师独立主页,美甲老客档案,独立美甲师工作台,OnlyNail'
        }
        canonicalPath={activeModule ? `/features/${activeModule.key}` : '/features'}
        jsonLd={featuresJsonLd}
      />
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <NavBar />

      <main id="main">
        {/* 顶部面包屑与横向可滚动模块切换条 */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-6 space-y-4">
          <nav aria-label="面包屑" className="flex items-center gap-1.5 text-xs text-ink-muted">
            <Link to="/" className="hover:text-ink">
              首页
            </Link>
            <ChevronRight size={13} aria-hidden="true" />
            {activeModule ? (
              <>
                <Link to="/features" className="hover:text-ink">
                  小程序工作台
                </Link>
                <ChevronRight size={13} aria-hidden="true" />
                <span className="font-semibold text-ink">{activeModule.shortLabel}</span>
              </>
            ) : (
              <span className="font-semibold text-ink">小程序工作台</span>
            )}
          </nav>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
            <Link
              to="/features"
              className={`inline-flex min-h-[38px] shrink-0 items-center rounded-full px-4 text-xs font-semibold transition ${
                !activeModule
                  ? 'bg-ink text-inverse'
                  : 'border border-line bg-surface text-ink-muted hover:text-ink hover:bg-sand'
              }`}
            >
              全部总览
            </Link>
            {FEATURE_MODULES.map((m) => {
              const isCurrent = activeModule?.key === m.key
              return (
                <Link
                  key={m.key}
                  to={`/features/${m.key}`}
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition ${
                    isCurrent
                      ? 'bg-ink text-inverse'
                      : 'border border-line bg-surface text-ink-muted hover:text-ink hover:bg-sand'
                  }`}
                >
                  <span className="tabular-nums opacity-70">{m.index}</span>
                  <span>{m.shortLabel}</span>
                </Link>
              )
            })}
          </div>
        </section>

        {activeModule ? (
          /* 单个功能模块深度展示页 (/features/:module) */
          <>
            <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-4 pb-14 sm:pb-20">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                <div className="lg:col-span-6">
                  <p className="text-sm font-medium text-accent-warm">
                    核心功能 {activeModule.index} · {activeModule.title}
                  </p>
                  <h1 className="font-display mt-3 text-[28px] sm:text-[40px] font-bold leading-[1.18] text-ink">
                    {activeModule.headline}
                  </h1>
                  <p className="mt-4 text-[15px] sm:text-base leading-[1.75] text-ink-muted">
                    {activeModule.summary}
                  </p>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {activeModule.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-ink"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="mt-7 flex flex-col sm:flex-row sm:items-center gap-3">
                    <Link
                      to={activeModule.primaryCta.to}
                      className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
                    >
                      <span>{activeModule.primaryCta.label}</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setScan('try')}
                      className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-line bg-surface px-5 text-sm font-semibold text-ink transition hover:bg-sand"
                    >
                      <QrCode size={15} aria-hidden="true" />
                      <span>微信扫码免费用</span>
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="rounded-[24px] border border-line bg-surface p-5 sm:p-7">
                    <div className="flex items-center justify-between gap-2 border-b border-line pb-3.5">
                      <strong className="text-sm font-bold text-ink">{activeModule.preview.title}</strong>
                      <span className="shrink-0 rounded-full bg-sand px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                        {activeModule.preview.badge}
                      </span>
                    </div>
                    <div className="mt-4 space-y-2.5">
                      {activeModule.preview.rows.map((r) => (
                        <div
                          key={r.label}
                          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4 rounded-xl bg-brand-bg border border-line px-4 py-3 text-sm"
                        >
                          <span className="text-ink leading-snug">{r.label}</span>
                          <span className="font-semibold text-ink shrink-0 tabular-nums">{r.value}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-3 rounded-xl bg-ink px-4 py-3.5 text-inverse">
                      <span className="text-xs text-white/80">{activeModule.preview.footerLabel}</span>
                      <strong className="font-display text-base sm:text-lg font-bold tabular-nums">
                        {activeModule.preview.footerValue}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 使用前后对比（燕麦沙色带） */}
            <section className="border-y border-line bg-sand">
              <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="rounded-2xl border border-line bg-surface/75 p-6 sm:p-7">
                    <h2 className="text-sm font-bold text-ink-muted border-b border-line pb-3.5">
                      过去：纯靠微信聊天 + 手工记忆
                    </h2>
                    <ul className="mt-4 space-y-3.5">
                      {activeModule.before.map((text) => (
                        <li key={text} className="flex items-start gap-3 text-sm text-ink-muted">
                          <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line bg-brand-bg">
                            <X size={12} aria-hidden="true" />
                          </span>
                          <span className="leading-[1.7]">{text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl ring-2 ring-ink bg-surface p-6 sm:p-7">
                    <h2 className="text-sm font-bold text-ink border-b border-line pb-3.5">
                      现在：使用 OnlyNail「{activeModule.shortLabel}」
                    </h2>
                    <ul className="mt-4 space-y-3.5">
                      {activeModule.after.map((text) => (
                        <li key={text} className="flex items-start gap-3 text-sm text-ink">
                          <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink text-inverse">
                            <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                          </span>
                          <span className="leading-[1.7]">{text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </section>

            {/* 细节设计 + 配套手册 + 其他模块 */}
            <section className="bg-surface">
              <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-14">
                <div className="space-y-6">
                  <h2 className="font-display text-2xl sm:text-[30px] font-bold text-ink">
                    细节设计
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {activeModule.highlights.map((item, idx) => (
                      <article key={item.title} className="border-t border-ink/15 pt-5">
                        <span className="font-display text-lg font-bold text-ink/35 tabular-nums">
                          0{idx + 1}
                        </span>
                        <h3 className="mt-2.5 text-base font-bold text-ink">{item.title}</h3>
                        <p className="mt-2 text-sm leading-[1.7] text-ink-muted">{item.desc}</p>
                      </article>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-line bg-brand-bg p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-warm">
                      <BookOpen size={14} aria-hidden="true" />
                      <span>配套上手资料</span>
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-ink">想看详细配置步骤或同行实战案例？</h2>
                    <p className="mt-1 text-sm text-ink-muted">
                      我们把操作步骤和独立美甲师经营经验拆成了图文手册与专题指南。
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 shrink-0">
                    {activeModule.manualLinks.map((ml) => (
                      <Link
                        key={ml.to}
                        to={ml.to}
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                      >
                        <span>{ml.label}</span>
                        <ArrowRight size={13} aria-hidden="true" />
                      </Link>
                    ))}
                    <Link
                      to={activeModule.guideCategory.to}
                      className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-ink transition hover:bg-sand"
                    >
                      <span>{activeModule.guideCategory.label}</span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                <div className="space-y-4">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-ink">
                    继续了解其他核心功能
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {FEATURE_MODULES.filter((m) => m.key !== activeModule.key).map((m) => {
                      const Icon = m.icon
                      return (
                        <Link
                          key={m.key}
                          to={`/features/${m.key}`}
                          className="group rounded-2xl border border-line bg-brand-bg p-5 transition hover:border-ink/40"
                        >
                          <div className="flex items-center justify-between">
                            <Icon size={18} className="text-ink" aria-hidden="true" />
                            <span className="font-display text-sm font-bold text-ink/35 tabular-nums">
                              {m.index}
                            </span>
                          </div>
                          <h3 className="mt-3 text-sm font-bold text-ink group-hover:underline underline-offset-4">
                            {m.title}
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted line-clamp-2">
                            {m.summary}
                          </p>
                        </Link>
                      )
                    })}
                  </div>
                </div>
              </div>
            </section>
          </>
        ) : (
          /* 产品功能总览页 (/features) */
          <>
            {/* Band 1（暖米白 #FAF9F6）：Hero + 4 大模块开放式 2×2 网格 */}
            <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-4 pb-14 sm:pb-20 space-y-12">
              <div className="max-w-3xl">
                <p className="text-sm font-medium text-accent-warm">
                  OnlyNail 微信小程序 · 核心功能永久免费
                </p>
                <h1 className="font-display mt-3 text-[30px] sm:text-[42px] font-bold leading-[1.18] text-ink">
                  把每天耗在微信里的琐碎沟通，
                  <br className="hidden sm:inline" />
                  收进一个体面的工作台。
                </h1>
                <p className="mt-4 text-[15px] sm:text-base leading-[1.75] text-ink-muted">
                  不套用连锁大店的复杂收银流程，只做好独立美甲师每天用得上的 4 件事：发图报价、自动锁档、独立主页与老客档案。
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {FEATURE_MODULES.map((item) => {
                  const Icon = item.icon
                  return (
                    <article
                      key={item.key}
                      className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-6 sm:p-7 transition hover:border-ink/35"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sand text-ink">
                            <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
                          </div>
                          <span className="font-display text-lg font-bold text-ink/30 tabular-nums">
                            {item.index}
                          </span>
                        </div>
                        <h2 className="mt-5 text-lg sm:text-xl font-bold text-ink">
                          {item.title}
                        </h2>
                        <p className="mt-2 text-sm leading-[1.7] text-ink-muted">
                          {item.summary}
                        </p>
                      </div>

                      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                        <div className="flex flex-wrap gap-1.5">
                          {item.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full bg-brand-bg px-2.5 py-1 text-[11px] font-medium text-ink-muted"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                        <Link
                          to={`/features/${item.key}`}
                          className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-ink hover:underline underline-offset-4"
                        >
                          <span>查看详情</span>
                          <ArrowRight size={13} aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>

            {/* Band 2（燕麦沙 #F2EDE4）：效率前后对比 */}
            <section className="border-y border-line bg-sand">
              <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 sm:py-24 space-y-8">
                <div className="max-w-2xl">
                  <p className="text-sm font-medium text-accent-warm">日常接单对比</p>
                  <h2 className="font-display mt-2 text-[26px] sm:text-[34px] font-bold leading-[1.2] text-ink">
                    用和不用 OnlyNail，一天能省出多少沟通精力？
                  </h2>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="rounded-2xl border border-line bg-surface/75 p-6 sm:p-7">
                    <div className="flex items-center justify-between gap-2 border-b border-line pb-4">
                      <h3 className="text-sm font-bold text-ink-muted">过去：纯靠微信聊天 + 备忘录</h3>
                      <span className="shrink-0 rounded-full bg-brand-bg px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                        容易漏单扯皮
                      </span>
                    </div>
                    <ul className="mt-5 space-y-4">
                      {COMPARISON_ROWS.map((row) => (
                        <li key={row.topic} className="flex items-start gap-3">
                          <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line bg-brand-bg text-ink-muted">
                            <X size={12} aria-hidden="true" />
                          </span>
                          <div>
                            <p className="text-xs font-bold text-ink-muted">{row.topic}</p>
                            <p className="mt-0.5 text-sm leading-[1.65] text-ink-muted">{row.before}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl ring-2 ring-ink bg-surface p-6 sm:p-7">
                    <div className="flex items-center justify-between gap-2 border-b border-line pb-4">
                      <h3 className="text-sm font-bold text-ink">现在：使用 OnlyNail 独立美甲师工作台</h3>
                      <span className="shrink-0 rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-semibold text-inverse">
                        清晰省心
                      </span>
                    </div>
                    <ul className="mt-5 space-y-4">
                      {COMPARISON_ROWS.map((row) => (
                        <li key={row.topic} className="flex items-start gap-3">
                          <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink text-inverse">
                            <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                          </span>
                          <div>
                            <p className="text-xs font-bold text-ink">{row.topic}</p>
                            <p className="mt-0.5 text-sm leading-[1.65] text-ink">{row.after}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </section>

            {/* Band 3（纯白 #FFFFFF）：交互式 3 步闭环 */}
            <section className="bg-surface">
              <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 sm:py-24">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                  <div className="max-w-2xl">
                    <p className="text-sm font-medium text-accent-warm">一单服务的完整闭环</p>
                    <h2 className="font-display mt-2 text-[26px] sm:text-[34px] font-bold leading-[1.2] text-ink">
                      点一下，看看一笔微信预约怎么跑完
                    </h2>
                  </div>

                  <div
                    role="tablist"
                    aria-label="服务闭环切换"
                    className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
                  >
                    {WORKFLOW_STEPS.map((step, idx) => (
                      <button
                        key={step.key}
                        type="button"
                        role="tab"
                        aria-selected={activeWorkflowIdx === idx}
                        onClick={() => setActiveWorkflowIdx(idx)}
                        className={`min-h-[40px] shrink-0 rounded-full px-4 text-xs font-semibold transition ${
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
                    <span className="font-display text-2xl font-bold text-ink/30 tabular-nums">
                      {currentWorkflow.step}
                    </span>
                    <h3 className="mt-2 text-xl sm:text-2xl font-bold leading-snug text-ink">
                      {currentWorkflow.title}
                    </h3>
                    <p className="mt-3 text-sm sm:text-[15px] leading-[1.7] text-ink-muted">
                      {currentWorkflow.desc}
                    </p>
                    <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-3">
                      <Link
                        to={currentWorkflow.ctaTo}
                        className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-full bg-ink px-5 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                      >
                        <span>{currentWorkflow.ctaText}</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setScan('try')}
                        className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-ink hover:bg-sand"
                      >
                        <QrCode size={14} aria-hidden="true" />
                        <span>小程序里真机体验</span>
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-7">
                    <div className="rounded-2xl border border-line bg-brand-bg p-5 sm:p-6">
                      <div className="flex items-center justify-between gap-2 border-b border-line pb-3.5">
                        <strong className="text-sm font-bold text-ink">{currentWorkflow.cardTitle}</strong>
                        <span className="shrink-0 rounded-full bg-surface border border-line px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                          {currentWorkflow.cardBadge}
                        </span>
                      </div>

                      <div className="mt-4 space-y-2.5">
                        {currentWorkflow.rows.map((r) => (
                          <div
                            key={r.label}
                            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4 rounded-xl bg-surface border border-line px-4 py-3 text-sm"
                          >
                            <span className="text-ink leading-snug">{r.label}</span>
                            <span className="font-semibold text-ink shrink-0 tabular-nums">{r.value}</span>
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-3 rounded-xl bg-ink px-4 py-3.5 text-inverse">
                        <span className="text-xs text-white/80">{currentWorkflow.totalLabel}</span>
                        <strong className="font-display text-base sm:text-lg font-bold tabular-nums">
                          {currentWorkflow.totalValue}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Band 4：样板间真实主页 */}
            <FlagshipShowcaseSection
              onOpenScan={(type, meta) => {
                setScanMeta(meta || null)
                setScan(type)
              }}
            />

            {/* 底部 CTA */}
            <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
              <div className="rounded-[24px] sm:rounded-[28px] bg-ink p-6 sm:p-12 text-inverse">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-7">
                  <div className="max-w-xl">
                    <h2 className="font-display text-2xl sm:text-3xl font-bold leading-[1.24] text-white">
                      以上 4 大核心功能，
                      <br className="sm:hidden" />
                      全部永久免费不限量
                    </h2>
                    <p className="mt-3 text-[15px] leading-[1.7] text-white/75">
                      不限活跃客户数与每月预约单量，现在就可以微信扫码开通，或先免登录试算一张报价单。
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => setScan('try')}
                      className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-ink transition hover:opacity-90"
                    >
                      <QrCode size={16} aria-hidden="true" />
                      <span>微信扫码免费用</span>
                    </button>
                    <Link
                      to="/quote"
                      className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-full border border-white/25 px-5 text-sm font-semibold text-white transition hover:bg-white/10"
                    >
                      <Calculator size={15} aria-hidden="true" />
                      <span>10 秒报价试算</span>
                    </Link>
                    <Link
                      to="/pricing"
                      className="inline-flex min-h-[44px] items-center justify-center gap-1 text-sm font-medium text-white/75 hover:text-white underline-offset-4 hover:underline px-2"
                    >
                      <span>查看版本价格</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <SiteFooter />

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
