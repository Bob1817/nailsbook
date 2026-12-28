import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Copy, Mail, MessageCircle, QrCode } from 'lucide-react'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import ScanQrModal from '../components/ScanQrModal'
import { Meta } from '../components/Meta'
import { useLang } from '../i18n/LanguageContext'
import { recruitment } from '../content/recruitment'

function copyText(text: string, onSuccess: () => void) {
  if (navigator?.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(onSuccess).catch(() => {})
  }
}

const PRODUCT_PRINCIPLES = [
  {
    title: '只服务独立美甲师与纯小白',
    desc: '不套用多员工提成排班、不做连锁大店收银，所有工具与文案都围绕一个人起步和独立经营设计。',
  },
  {
    title: '不碰资金、0 抽成',
    desc: '客人照常微信转账给你本人，我们不经手交易资金，也不做团购低价抽佣。',
  },
  {
    title: '客户与作品 100% 归你本人',
    desc: '专属主页没有附近低价同行推荐，老客甲型与避坑档案始终掌握在你自己手里。',
  },
  {
    title: '先免费用顺手，再按需升级',
    desc: '6 款手机免费工具与小程序核心预约永久免费，绝不强制捆绑，也不设自动续费套路。',
  },
]

export default function AboutPage() {
  const { lang } = useLang()
  const c = recruitment[lang]
  const [showQr, setShowQr] = useState(false)
  const [showTry, setShowTry] = useState(false)
  const [copiedEmail, setCopiedEmail] = useState(false)
  const [copiedWechat, setCopiedWechat] = useState(false)

  const handleCopyEmail = () => {
    copyText(c.aboutEmailAddress, () => {
      setCopiedEmail(true)
      setTimeout(() => setCopiedEmail(false), 2000)
    })
  }

  const handleCopyWechat = () => {
    copyText(c.aboutWechatAccount, () => {
      setCopiedWechat(true)
      setTimeout(() => setCopiedWechat(false), 2000)
    })
  }

  const siteOrigin = ['https:', '', 'lunails.cn'].join('/')
  const aboutJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'OnlyNail',
      alternateName: 'NailBook',
      url: `${siteOrigin}/`,
      logo: `${siteOrigin}/onlynail-logo.jpg`,
      email: c.aboutEmailAddress,
      description:
        'OnlyNail 是面向纯小白与独立美甲师的全周期陪伴助理与个人工作台，提供免费手机美甲工具、24 小时专业美甲助理与永久免费的微信预约小程序。',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: `${siteOrigin}/` },
        { '@type': 'ListItem', position: 2, name: '关于我们', item: `${siteOrigin}/about` },
      ],
    },
  ]

  return (
    <div className="min-h-screen bg-brand-bg text-ink">
      <Meta
        title="关于 OnlyNail — 陪独立美甲师从 0 起步的陪伴助理"
        description="了解 OnlyNail 的出发点与产品底线：不卖高价培训套盒、不做抽成平台，专注为纯小白与独立美甲师提供好用的免费工具、24 小时专业美甲助理与独立预约小程序。"
        canonicalPath="/about"
        jsonLd={aboutJsonLd}
      />
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <NavBar />

      <main id="main">
        <section className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-18 sm:pb-24">
          <h1 className="font-display text-[32px] sm:text-[44px] font-bold leading-[1.18] tracking-[-0.02em] text-ink text-balance">
            把复杂留给我们，把体面和省心留给独立美甲师
          </h1>
          <p className="mt-5 text-[15px] sm:text-[17px] leading-[1.75] text-ink-muted">
            OnlyNail（官方公众号 NailBook）专为纯小白与独立美甲师打造。很多手艺人手艺很好，却被选课套盒、算不清报价、微信撞单和忘记老客甲型耗尽心力。我们想做你身边一个懂美甲门道、24 小时随时能问、越用越懂你的陪伴助理。
          </p>

          <div className="mt-14 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
            {PRODUCT_PRINCIPLES.map((item) => (
              <div key={item.title} className="border-t border-ink/20 pt-5">
                <h2 className="text-base font-bold text-ink">{item.title}</h2>
                <p className="mt-2 text-sm leading-[1.75] text-ink-muted">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-sand py-16 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8">
            <div>
              <h2 className="font-display text-[26px] sm:text-[32px] font-bold text-ink">
                联系我们
              </h2>
              <p className="mt-2 text-sm sm:text-[15px] text-ink-muted">
                有任何使用问题、工具建议或合作想法，欢迎随时联系。
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="rounded-2xl bg-surface p-6 space-y-4">
                <div className="flex items-center gap-2.5 text-sm font-bold text-ink">
                  <MessageCircle size={16} aria-hidden="true" />
                  <span>官方微信公众号</span>
                </div>
                <p className="text-sm text-ink-muted">
                  微信搜索 <strong className="text-ink">{c.aboutWechatAccount}</strong>，获取 1 对 1 上手协助与更新通知。
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopyWechat}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-line bg-brand-bg px-4 text-xs font-medium text-ink hover:bg-sand"
                  >
                    {copiedWechat ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedWechat ? '已复制公众号名' : '复制公众号名'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQr(true)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-inverse hover:bg-action-pressed"
                  >
                    <QrCode size={13} />
                    <span>扫码关注</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-surface p-6 space-y-4">
                <div className="flex items-center gap-2.5 text-sm font-bold text-ink">
                  <Mail size={16} aria-hidden="true" />
                  <span>官方联系邮箱</span>
                </div>
                <p className="text-sm text-ink-muted break-all">{c.aboutEmailAddress}</p>
                <div>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-line bg-brand-bg px-4 text-xs font-medium text-ink hover:bg-sand"
                  >
                    {copiedEmail ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedEmail ? '已复制邮箱' : '复制邮箱地址'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-4">
              <Link
                to="/tools/self-check"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-ink px-7 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
              >
                <span>先免费做 30 秒起步自测</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => setShowTry(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-ink hover:underline underline-offset-4"
              >
                <QrCode size={15} aria-hidden="true" />
                <span>扫码免费用小程序</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />

      {showQr && <ScanQrModal type="follow" onClose={() => setShowQr(false)} />}
      {showTry && <ScanQrModal type="try" onClose={() => setShowTry(false)} />}
    </div>
  )
}
