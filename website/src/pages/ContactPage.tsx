import { useState } from 'react'
import { Link } from 'react-router-dom'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import ScanQrModal from '../components/ScanQrModal'
import { Meta } from '../components/Meta'
import { useLang } from '../i18n/LanguageContext'
import { recruitment } from '../content/recruitment'

export default function ContactPage() {
  const { lang, isZh } = useLang()
  const c = recruitment[lang]
  const [showCode, setShowCode] = useState(false)
  const [showTry, setShowTry] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [content, setContent] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = content.trim()
    if (!trimmed || submitting) return
    setSubmitting(true)
    setStatusMsg(null)
    try {
      const res = await fetch('/api/public/customer-service/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim() || undefined,
          phone: phone.trim() || undefined,
          content: trimmed,
          source: 'website_contact',
          role: 'guest',
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.message || (isZh ? '提交失败，请稍后重试' : 'Submission failed, please retry'))
      }
      setName('')
      setPhone('')
      setContent('')
      setStatusMsg({
        type: 'success',
        text: isZh
          ? '留言已实时通知官方客服！我们会尽快通过你留下的联系方式回复。'
          : 'Message sent! Our support team has been notified and will reply soon.',
      })
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : (isZh ? '网络异常，请稍后重试' : 'Network error'),
      })
    } finally {
      setSubmitting(false)
    }
  }

  const siteOrigin = ['https:', '', 'lunails.cn'].join('/')
  const contactJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'ContactPage',
      name: c.contactTitle,
      url: `${siteOrigin}/contact`,
      description: c.contactIntro,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: `${siteOrigin}/` },
        { '@type': 'ListItem', position: 2, name: c.contact, item: `${siteOrigin}/contact` },
      ],
    },
  ]

  return (
    <div className="recruitment-site">
      <Meta
        title={c.contact}
        description={c.contactIntro}
        canonicalPath="/contact"
        jsonLd={contactJsonLd}
      />
      <NavBar />
      <main className="site-container reading-page">
        <Link className="text-button" to="/">
          ← {c.back}
        </Link>
        <p className="eyebrow">LET’S TALK</p>
        <h1>{c.contactTitle}</h1>
        <p className="section-intro">{c.contactIntro}</p>

        {/* 通道一：微信公众号 / 小程序直连 */}
        <div className="button-row">
          <button className="site-button" onClick={() => setShowCode(true)}>
            {c.follow}
          </button>
          <button className="site-button secondary" onClick={() => setShowTry(true)}>
            {c.apply}
          </button>
        </div>

        {/* 通道二：官网在线客服留言（实时推送钉钉 + 超管后台工单） */}
        <section className="mt-8 rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-ink">
            {isZh ? '在线客服留言' : 'Send a Message'}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            {isZh
              ? '提交后将实时通知管理员并进入超管后台跟进，无需加好友也能随时咨询产品、试用或合作事宜。'
              : 'Your message alerts our team immediately. Leave your WeChat or phone for a quick reply.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isZh ? '你的称呼（选填）' : 'Your name (optional)'}
                className="w-full rounded-xl border border-line bg-[var(--nb-page)] px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
              />
              <input
                type="text"
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={isZh ? '微信号或手机号（方便回复）' : 'WeChat ID or phone'}
                className="w-full rounded-xl border border-line bg-[var(--nb-page)] px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
              />
            </div>
            <textarea
              rows={4}
              maxLength={500}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                isZh
                  ? '请描述你想咨询的问题、使用卡点或定制需求...'
                  : 'Tell us what you need help with...'
              }
              className="w-full rounded-xl border border-line bg-[var(--nb-page)] p-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting || !content.trim()}
              className="site-button w-full justify-center disabled:opacity-50"
            >
              {submitting
                ? isZh ? '正在发送...' : 'Sending...'
                : isZh ? '发送留言给客服' : 'Send to Support'}
            </button>
            {statusMsg && (
              <p className="rounded-xl border border-line bg-[var(--nb-pressed)] p-3 text-xs leading-relaxed text-ink">
                {statusMsg.text}
              </p>
            )}
          </form>
        </section>

        <p className="contact-note mt-6">{c.contactNote}</p>
        <p className="fine-print">{c.brandNote}</p>
      </main>
      <SiteFooter />
      {showCode && <ScanQrModal type="follow" onClose={() => setShowCode(false)} />}
      {showTry && <ScanQrModal type="try" onClose={() => setShowTry(false)} />}
    </div>
  )
}
