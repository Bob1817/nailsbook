import { useState } from 'react'
import { ArrowUpRight, QrCode, Smartphone, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLang } from '../../i18n/LanguageContext'

type CategoryKey = 'all' | 'booking' | 'storefront' | 'crm'

interface ScreenshotItem {
  id: string
  category: Exclude<CategoryKey, 'all'>
  titleZh: string
  titleEn: string
  descZh: string
  descEn: string
  src: string
}

const CATEGORIES: Array<{ key: CategoryKey; labelZh: string; labelEn: string }> = [
  { key: 'all', labelZh: '全部真实界面', labelEn: 'All Screens' },
  { key: 'booking', labelZh: '快捷报价与预约', labelEn: 'Quote & Booking' },
  { key: 'storefront', labelZh: '作品主页与指引', labelEn: 'Storefront & Works' },
  { key: 'crm', labelZh: '客户档案与服务', labelEn: 'Client CRM & Services' },
]

const SCREENSHOTS: ScreenshotItem[] = [
  {
    id: 'quick-quote',
    category: 'booking',
    titleZh: '10 秒快捷报价单',
    titleEn: '10s Quick Quote',
    descZh: '勾选基础服务、加价项与耗时，自动生成透明报价单发给客户确认。',
    descEn: 'Combine services and add-ons into a clear quote in seconds.',
    src: '/images/campaign-cases/case-quick-quote.webp',
  },
  {
    id: 'booking-confirm',
    category: 'booking',
    titleZh: '预约确认与避坑提醒',
    titleEn: 'Booking & Nail Alerts',
    descZh: '客户发起预约时，自动高亮显示该客户的甲型偏好与敏感禁忌。',
    descEn: 'Highlights client nail traits and sensitivities on every booking.',
    src: '/images/campaign-cases/case-booking-confirm.webp',
  },
  {
    id: 'schedule-calendar',
    category: 'booking',
    titleZh: '智能档期与休息日历',
    titleEn: 'Schedule & Capacity',
    descZh: '自定义每日接单上限、服务间隔与休息时段，避免撞单。',
    descEn: 'Manage daily limits, buffer times, and blocked slots.',
    src: '/images/campaign-cases/case-schedule-calendar.webp',
  },
  {
    id: 'artist-home',
    category: 'storefront',
    titleZh: '独立美甲师个人主页',
    titleEn: 'Artist Storefront',
    descZh: '沉淀个人风格标签、营业时间与作品橱窗，分享微信即刻接单。',
    descEn: 'Share your own branded storefront directly in WeChat.',
    src: '/images/campaign-cases/case-artist-home.webp',
  },
  {
    id: 'work-detail',
    category: 'storefront',
    titleZh: '作品详情与透明定价',
    titleEn: 'Work Detail & Pricing',
    descZh: '清晰展示款式细节、参考价格与预计耗时，减少反复询价。',
    descEn: 'Clear pricing and duration estimates for every nail design.',
    src: '/images/campaign-cases/case-work-detail.webp',
  },
  {
    id: 'shop-home',
    category: 'storefront',
    titleZh: '工作室定位与到店指引',
    titleEn: 'Studio & Arrival Guide',
    descZh: '支持到店定位导航或自定义上门服务范围与阶梯路费。',
    descEn: 'Studio map navigation and home-visit radius rules.',
    src: '/images/campaign-cases/case-shop-home.webp',
  },
  {
    id: 'customer-crm',
    category: 'crm',
    titleZh: '专属客户档案管理',
    titleEn: 'Client Nail CRM',
    descZh: '记录每一位客人的甲型、常用底胶、色号偏好与历史消费记录。',
    descEn: 'Track nail shapes, color preferences, and visit history.',
    src: '/images/campaign-cases/case-customer-crm.webp',
  },
  {
    id: 'service-list',
    category: 'crm',
    titleZh: '服务项目与价目管理',
    titleEn: 'Service Catalog',
    descZh: '自由配置基础护理、纯色、手绘设计与延长卸甲等服务条目。',
    descEn: 'Configure base care, gel color, art, and extension services.',
    src: '/images/campaign-cases/case-service-list.webp',
  },
]

interface ReadOnlyShowcaseSectionProps {
  onOpenScan?: (type: 'artist' | 'try' | 'follow', meta?: { workTitle?: string }) => void
}

export default function ReadOnlyShowcaseSection(_props: ReadOnlyShowcaseSectionProps) {
  const { isZh } = useLang()
  const [activeCategory, setActiveCategory] = useState<CategoryKey>('all')
  const [previewItem, setPreviewItem] = useState<ScreenshotItem | null>(null)

  const visibleItems =
    activeCategory === 'all'
      ? SCREENSHOTS
      : SCREENSHOTS.filter((item) => item.category === activeCategory)

  return (
    <section className="site-section site-container border-b border-line pb-12">
      {/* 顶部：小程序 Demo 扫码免密体验卡片 */}
      <div className="mb-10 rounded-3xl border border-line bg-surface p-6 sm:p-8 shadow-sm">
        <div className="grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-brand-bg px-3 py-1 text-xs font-semibold text-ink">
              <Smartphone size={14} />
              {isZh ? '微信小程序真实工作台 · 免密体验' : 'WeChat Mini Program Live Demo'}
            </span>
            <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              {isZh
                ? '扫码进入真实小程序，免密试用全套美甲师工作台'
                : 'Scan to Try the Real OnlyNail Mini Program'}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
              {isZh
                ? '下方为 OnlyNail 线上真实功能界面实拍。如需亲手体验发作品、记客户甲型档案、10 秒快捷报价与预约排班，直接微信扫码打开小程序即可免注册进入。'
                : 'Browse real product screens below, or scan the WeChat Mini Program QR code to test the full workbench without registering.'}
            </p>
            <ol className="mt-4 space-y-1.5 text-xs sm:text-sm text-ink">
              <li>
                <span className="font-bold">1.</span>{' '}
                {isZh ? '微信扫描右侧小程序码，打开 OnlyNail' : 'Scan the QR code with WeChat'}
              </li>
              <li>
                <span className="font-bold">2.</span>{' '}
                {isZh ? '点击登录页底部「Demo 试用」（无需手机号或验证码）' : 'Tap "Demo 试用" at the bottom of the login screen'}
              </li>
              <li>
                <span className="font-bold">3.</span>{' '}
                {isZh ? '直接进入体验账号操作全部工作台功能（数据每日凌晨自动重置）' : 'Explore the full artist workbench freely (resets daily)'}
              </li>
            </ol>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/register"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-ink px-5 py-2 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
              >
                {isZh ? '免费开通我的工作台' : 'Create My Studio'}
                <ArrowUpRight size={14} />
              </Link>
              <a
                href="#real-screens-gallery"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-surface px-5 py-2 text-xs font-semibold text-ink transition hover:bg-active-surface"
              >
                <QrCode size={14} />
                {isZh ? '先看各模块真实截图 ↓' : 'View Real Screenshots ↓'}
              </a>
            </div>
          </div>

          <div className="flex flex-col items-center rounded-2xl border border-line bg-brand-bg p-4 text-center">
            <img
              src="/miniprogram-code.jpg"
              alt="OnlyNail 小程序 Demo 二维码"
              width={168}
              height={168}
              className="h-42 w-42 rounded-xl border border-line bg-white object-contain p-1.5"
            />
            <span className="mt-2.5 text-xs font-semibold text-ink">
              {isZh ? '微信扫码 · 点底部「Demo 试用」' : 'Scan · Tap "Demo 试用"'}
            </span>
          </div>
        </div>
      </div>

      {/* 按功能分类的真实项目截图展示 */}
      <div id="real-screens-gallery">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-ink">
              {isZh ? '功能界面实拍展示' : 'Real Product Screens by Feature'}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {isZh ? '点击任意截图可放大查看细节' : 'Click any screenshot to enlarge'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const active = activeCategory === cat.key
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setActiveCategory(cat.key)}
                  className={`min-h-[44px] rounded-full px-4 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-ink text-inverse'
                      : 'border border-line bg-surface text-ink hover:bg-active-surface'
                  }`}
                >
                  {isZh ? cat.labelZh : cat.labelEn}
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {visibleItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPreviewItem(item)}
              className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface text-left transition hover:border-ink/40"
            >
              <div className="aspect-[9/16] w-full overflow-hidden bg-brand-bg border-b border-line">
                <img
                  src={item.src}
                  alt={isZh ? item.titleZh : item.titleEn}
                  loading="lazy"
                  className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-[1.02]"
                />
              </div>
              <div className="p-4">
                <h3 className="text-sm font-bold text-ink">
                  {isZh ? item.titleZh : item.titleEn}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  {isZh ? item.descZh : item.descEn}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* 放大预览弹窗 */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 py-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-surface p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewItem(null)}
              aria-label="Close"
              className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-ink"
            >
              <X size={18} />
            </button>
            <h3 className="pr-12 text-base font-bold text-ink">
              {isZh ? previewItem.titleZh : previewItem.titleEn}
            </h3>
            <p className="mt-1 text-xs text-ink-muted">
              {isZh ? previewItem.descZh : previewItem.descEn}
            </p>
            <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-brand-bg">
              <img
                src={previewItem.src}
                alt={isZh ? previewItem.titleZh : previewItem.titleEn}
                className="w-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
