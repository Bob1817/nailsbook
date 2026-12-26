import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  MapPin,
  Clock,
  ShieldCheck,
  QrCode,
  ArrowUpRight,
} from 'lucide-react'
import { useLang } from '../i18n/LanguageContext'

export interface ShowcaseWork {
  id: number
  title: string
  coverUrl: string
  fallbackUrl?: string
  style?: string
  tags: string[]
  price: number
}

const STATIC_WORKS: ShowcaseWork[] = [
  {
    id: 24,
    title: '烟岚流银水墨大理石',
    coverUrl: '/images/showcase/showcase-work-24.webp',
    fallbackUrl: '/images/showcase/showcase-work-24.jpg',
    style: '新中式水墨',
    tags: ['水墨大理石', '新中式', '气质显白'],
    price: 268,
  },
  {
    id: 23,
    title: '巴洛克哥特暗黑高定',
    coverUrl: '/images/showcase/showcase-work-23.webp',
    fallbackUrl: '/images/showcase/showcase-work-23.jpg',
    style: '哥特巴洛克',
    tags: ['重工高定', '施华洛世奇钻', '暗夜女王'],
    price: 428,
  },
  {
    id: 20,
    title: '极光流金微波延长甲',
    coverUrl: '/images/showcase/showcase-work-20.webp',
    fallbackUrl: '/images/showcase/showcase-work-20.jpg',
    style: '轻奢老钱风',
    tags: ['尖圆延长', '流光金线', '修长显手细'],
    price: 328,
  },
  {
    id: 21,
    title: '法式琥珀金箔立体雕花',
    coverUrl: '/images/campaign-cases/case-work-detail.webp',
    fallbackUrl: '/images/campaign-cases/case-work-detail.jpg',
    style: '复古法式',
    tags: ['法式高定', '立体浮雕', '精致优雅'],
    price: 358,
  },
]

interface FlagshipShowcaseSectionProps {
  onOpenScan: (type: 'artist' | 'try' | 'follow', meta?: { workTitle?: string }) => void
}

export default function FlagshipShowcaseSection({ onOpenScan }: FlagshipShowcaseSectionProps) {
  const { isZh } = useLang()
  const [works] = useState<ShowcaseWork[]>(STATIC_WORKS)

  return (
    <section id="flagship" className="border-t border-line bg-sand">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 sm:py-24">
        <div className="mb-8 max-w-2xl">
          <p className="text-sm font-medium text-accent-warm">
            {isZh ? '独立预约主页预览' : 'Artist Page Preview'}
          </p>
          <h2 className="font-display mt-2 text-[26px] sm:text-[36px] font-bold leading-[1.2] text-ink">
            {isZh ? (
              <>
                用上 OnlyNail 后，
                <br className="sm:hidden" />
                你的专属主页长这样
              </>
            ) : (
              'See what your own artist page can look like.'
            )}
          </h2>
          <p className="mt-3 text-[15px] leading-[1.7] text-ink-muted">
            {isZh
              ? '免费注册就能拥有独立小程序主页与专属预约码，客人只通过你的分享进入，页面里不会出现附近同行比价。'
              : 'Register free and get your own private storefront and QR code with zero client cross-routing.'}
          </p>
        </div>

        <div className="rounded-[24px] border border-line bg-surface p-5 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 border-b border-line pb-6">
            <div className="flex items-start gap-4">
              <div
                aria-label="栖木美甲工作室"
                className="flex h-13 w-13 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl bg-sand text-base font-bold tracking-tight text-ink"
              >
                栖木
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-sand px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                    {isZh ? '演示样板间' : 'Demo Showcase'}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {isZh ? '主页效果示例' : 'Showcase preview'}
                  </span>
                </div>
                <h3 className="mt-1.5 text-lg sm:text-xl font-bold text-ink">
                  {isZh ? '栖木美甲工作室' : 'Qimu Nail Studio'}
                </h3>
                <p className="mt-0.5 text-xs sm:text-sm text-ink-muted">
                  {isZh
                    ? '独立预约门面 · 风格作品集 · 透明价目与预约须知'
                    : 'Independent Artist Storefront · Style Tags · Transparent Rules'}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-2 shrink-0">
              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5">
                <Link
                  to="/demo"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-ink transition hover:bg-sand"
                >
                  <span>{isZh ? '在线体验演示' : 'View Demo'}</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => onOpenScan('try')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-ink px-5 text-xs font-semibold text-inverse transition hover:bg-action-pressed active:scale-[0.98]"
                >
                  <QrCode size={14} aria-hidden="true" />
                  <span>{isZh ? '微信扫码预览' : 'Preview in WeChat'}</span>
                </button>
              </div>
              <span className="text-[11px] text-ink-muted">
                {isZh ? '支持网页直接体验，或微信扫码看真实客户视角' : 'Interactive web preview or WeChat scan'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 py-4 text-xs sm:text-sm text-ink-muted border-b border-line">
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={14} className="text-accent-warm shrink-0" aria-hidden="true" />
              <span>{isZh ? '支持到店定位指引 / 上门服务范围' : 'Studio map or home-visit zone'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock size={14} className="text-accent-warm shrink-0" aria-hidden="true" />
              <span>{isZh ? '自定义每日接待上限与服务间隔' : 'Custom daily capacity & gaps'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-accent-warm shrink-0" aria-hidden="true" />
              <span>{isZh ? '明码标价 · 客户仅绑定你本人' : 'Clear pricing · Private client binding'}</span>
            </span>
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between gap-3 mb-3.5">
              <h4 className="text-sm font-bold text-ink">
                {isZh ? '作品集展示效果' : 'Portfolio Layout Example'}
              </h4>
              <button
                type="button"
                onClick={() => onOpenScan('try')}
                className="text-xs font-semibold text-ink hover:underline inline-flex min-h-[36px] items-center gap-1"
              >
                <span>{isZh ? '扫码看完整主页' : 'Preview full page'}</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              {works.map((work) => (
                <article
                  key={work.id}
                  onClick={() => onOpenScan('try', { workTitle: work.title })}
                  className="group cursor-pointer overflow-hidden rounded-xl border border-line bg-surface transition hover:-translate-y-0.5 hover:border-ink/30"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-sand">
                    <img
                      src={work.coverUrl}
                      alt={work.title}
                      loading="lazy"
                      data-fallback-src={work.fallbackUrl}
                      onError={(event) => {
                        const img = event.currentTarget
                        const fallback = img.dataset.fallbackSrc
                        if (fallback && img.getAttribute('src') !== fallback) {
                          delete img.dataset.fallbackSrc
                          img.src = fallback
                        }
                      }}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="absolute top-2 right-2 rounded-full bg-ink/80 px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                      ¥{work.price}
                    </span>
                  </div>
                  <div className="p-2.5 sm:p-3">
                    <h5 className="line-clamp-1 text-xs sm:text-sm font-semibold text-ink">
                      {work.title}
                    </h5>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-ink-muted">
                      <span className="truncate">{work.style}</span>
                      <span className="shrink-0 ml-1 group-hover:text-ink">预览</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="mt-6 rounded-2xl bg-brand-bg p-4 sm:p-5 text-xs sm:text-sm text-ink-muted flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="leading-relaxed">
              <strong className="font-semibold text-ink">
                {isZh ? '你的专属主页同样如此：' : 'Your page works the same way:'}
              </strong>
              {isZh
                ? '自主上传作品、自由定价，一键生成朋友圈名片海报与微信快捷报价单。'
                : 'Upload your own works, set your own prices, and share quote cards directly in WeChat.'}
            </p>
            <button
              type="button"
              onClick={() => onOpenScan('try')}
              className="inline-flex min-h-[40px] items-center gap-1 font-semibold text-ink hover:underline shrink-0 self-start sm:self-auto"
            >
              <span>{isZh ? '免费拥有同款主页' : 'Register free, get your own page'}</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
