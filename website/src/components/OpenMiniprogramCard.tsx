import { useEffect, useState } from 'react'
import { ArrowUpRight, Check, Copy, ExternalLink, Smartphone } from 'lucide-react'
import { useLang } from '../i18n/LanguageContext'

export interface LaunchLinkResponse {
  appId: string | null
  path: string
  urlLink: string | null
  schemeUrl: string | null
  expiresAt: string | null
}

interface OpenMiniprogramCardProps {
  target?: 'login' | 'artist' | 'home'
  phone?: string
  artistId?: number
  qrSrc?: string
  qrAlt?: string
}

export default function OpenMiniprogramCard({
  target = 'login',
  phone,
  artistId,
  qrSrc = '/miniprogram-code.jpg',
  qrAlt,
}: OpenMiniprogramCardProps) {
  const { isZh } = useLang()
  const [env, setEnv] = useState<{ isMobile: boolean; isWeChat: boolean }>({
    isMobile: false,
    isWeChat: false,
  })
  const [links, setLinks] = useState<LaunchLinkResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const ua = navigator.userAgent || ''
    setEnv({
      isMobile: /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua),
      isWeChat: /MicroMessenger/i.test(ua),
    })

    const params = new URLSearchParams({ target })
    if (phone) params.set('phone', phone)
    if (artistId) params.set('artistId', String(artistId))

    let cancelled = false
    fetch(`/api/public/miniprogram/launch-link?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LaunchLinkResponse | null) => {
        if (!cancelled && data) setLinks(data)
      })
      .catch(() => {
        // 降级展示小程序码与复制名称
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [target, phone, artistId])

  const primaryHref = env.isWeChat
    ? links?.urlLink || null
    : links?.urlLink || links?.schemeUrl || null

  const fallbackOfficialUrl =
    !env.isWeChat && links?.urlLink && links?.schemeUrl ? links.schemeUrl : null

  const handleCopyName = async () => {
    try {
      await navigator.clipboard.writeText('OnlyNail')
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const resolvedQrAlt = qrAlt || (isZh ? 'OnlyNail 微信小程序码' : 'OnlyNail WeChat Mini Program QR Code')

  // 移动端：优先直接按钮拉起，不再让用户截屏扫码
  if (env.isMobile) {
    return (
      <div className="mt-4 space-y-3">
        {primaryHref ? (
          <a
            href={primaryHref}
            className="site-button small w-full"
            style={{ minHeight: '48px' }}
          >
            <Smartphone size={16} />
            {isZh ? '一键打开 OnlyNail 小程序' : 'Open OnlyNail Mini Program'}
            <ArrowUpRight size={15} />
          </a>
        ) : loading ? (
          <div className="flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--nb-line)] bg-[var(--nb-surface)] text-xs text-[var(--nb-muted)]">
            {isZh ? '正在准备快捷跳转链接...' : 'Preparing quick launch link...'}
          </div>
        ) : null}

        {fallbackOfficialUrl && (
          <a
            href={fallbackOfficialUrl}
            className="site-button secondary small w-full"
            style={{ minHeight: '44px' }}
          >
            <ExternalLink size={15} />
            {isZh ? '未自动跳转？用微信官方短链打开' : 'Use official WeChat link instead'}
          </a>
        )}

        {env.isWeChat ? (
          <div className="flex flex-col items-center rounded-xl border border-[var(--nb-line)] bg-[var(--nb-surface)] p-4">
            <img
              src={qrSrc}
              alt={resolvedQrAlt}
              width={156}
              height={156}
              className="h-[156px] w-[156px] object-contain"
            />
            <span className="mt-2 text-xs text-[var(--nb-muted)]">
              {isZh ? '也可直接长按上方小程序码进入' : 'Or long-press the QR code above'}
            </span>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--nb-line)] bg-[var(--nb-surface)] px-3.5 py-2.5 text-xs text-[var(--nb-secondary)]">
            <span>
              {isZh
                ? '也可在微信搜「OnlyNail」进入'
                : 'Or search "OnlyNail" in WeChat'}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyName()}
              className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--nb-ink)]"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? (isZh ? '已复制' : 'Copied') : isZh ? '复制名称' : 'Copy'}
            </button>
          </div>
        )}
      </div>
    )
  }

  // PC 桌面端：微信扫一扫最顺手
  return (
    <div className="mt-4 flex flex-col items-center rounded-xl border border-[var(--nb-line)] bg-[var(--nb-surface)] p-4">
      <img
        src={qrSrc}
        alt={resolvedQrAlt}
        width={180}
        height={180}
        className="h-[180px] w-[180px] object-contain"
      />
      <span className="mt-2 text-xs text-[var(--nb-muted)]">
        {isZh ? '打开微信「扫一扫」直接进入小程序' : 'Scan with WeChat to open Mini Program'}
      </span>
    </div>
  )
}
