import { useState } from 'react'
import { ArrowRight, QrCode } from 'lucide-react'
import { Link } from 'react-router-dom'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import ScanQrModal from '../components/ScanQrModal'
import { Meta } from '../components/Meta'
import { useLang } from '../i18n/LanguageContext'
import { recruitment } from '../content/recruitment'

export default function FAQPage() {
  const { lang } = useLang()
  const c = recruitment[lang]
  const [scan, setScan] = useState(false)
  const siteOrigin = ['https:', '', 'lunails.cn'].join('/')
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: c.faqs.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: `${siteOrigin}/` },
        { '@type': 'ListItem', position: 2, name: c.faqTitle, item: `${siteOrigin}/faq` },
      ],
    },
  ]

  return (
    <div className="min-h-screen bg-brand-bg text-ink">
      <Meta
        title="常见问题 FAQ — 免费工具、美甲助理与小程序说明 | OnlyNail"
        description="解答纯小白与独立美甲师使用 OnlyNail 的常见问题：免费工具、早鸟永久陪伴会员、0 抽成不碰资金承诺、客户数据与小程序预约配置。"
        keywords="OnlyNail常见问题,美甲预约系统收费吗,独立美甲师软件安全吗,美甲客户数据导出"
        canonicalPath="/faq"
        jsonLd={jsonLd}
      />
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <NavBar />

      <main id="main" className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 pt-12 pb-20 sm:pt-18 sm:pb-24">
        <div className="max-w-2xl">
          <h1 className="font-display text-[32px] sm:text-[42px] font-bold leading-[1.18] tracking-[-0.02em] text-ink text-balance">
            {c.faqTitle}
          </h1>
          <p className="mt-4 text-[15px] leading-[1.75] text-ink-muted">
            本页解答 OnlyNail 产品本身的收费、会员权益、数据与使用问题；想看接单、定价和客户管理实战方法，请查看{' '}
            <Link to="/guides" className="font-semibold text-ink underline underline-offset-4">
              独立美甲师经营指南
            </Link>
            。
          </p>
        </div>

        <div className="mt-12 divide-y divide-line border-y border-line">
          {c.faqs.map((item) => (
            <details key={item.q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] sm:text-base font-semibold text-ink">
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

        <div className="mt-14 rounded-2xl bg-sand p-7 sm:p-9 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-ink">
              还有没解答的疑问，或想先试一下？
            </h2>
            <p className="mt-1.5 text-sm text-ink-muted">
              6 款手机工具免登录免费用，小程序核心预约永久免费。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/tools/self-check"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-ink px-5 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
            >
              <span>30 秒起步自测</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setScan(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-ink/20 bg-surface px-5 text-sm font-semibold text-ink transition hover:bg-brand-bg"
            >
              <QrCode size={14} aria-hidden="true" />
              <span>扫码用小程序</span>
            </button>
          </div>
        </div>
      </main>

      <SiteFooter />
      {scan && <ScanQrModal type="try" onClose={() => setScan(false)} />}
    </div>
  )
}
