import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import QRCode from 'qrcode'
import {
  X,
  Copy,
  Check,
  ExternalLink,
  Heart,
  Smartphone,
  Sparkles,
} from 'lucide-react'

export interface XiaohongshuBuyModalProps {
  pkgName?: string
  price?: string
  originalPrice?: string
  xiaohongshuUrl?: string
  xiaohongshuAccount?: string
  onClose: () => void
}

function formatPriceDisplay(raw?: string): string {
  const trimmed = (raw || '').trim()
  if (!trimmed) return ''
  if (trimmed === '免费' || trimmed.startsWith('¥') || trimmed.startsWith('￥')) {
    return trimmed
  }
  return `¥${trimmed}`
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
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    document.execCommand('copy')
    document.body.removeChild(textarea)
    onDone()
  } catch {
    // 静默降级
  }
}

export default function XiaohongshuBuyModal({
  pkgName,
  price,
  originalPrice,
  xiaohongshuUrl,
  xiaohongshuAccount = 'OnlyNail',
  onClose,
}: XiaohongshuBuyModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const trimmedUrl = (xiaohongshuUrl || '').trim()
  const searchKeyword = pkgName ? `OnlyNail ${pkgName}` : 'OnlyNail 美甲师助手'

  useEffect(() => {
    let cancelled = false
    if (!trimmedUrl) {
      setQrDataUrl(null)
      return
    }
    QRCode.toDataURL(trimmedUrl, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url)
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null)
      })
    return () => {
      cancelled = true
    }
  }, [trimmedUrl])

  useEffect(() => {
    if (typeof document === 'undefined') return
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    const root = document.getElementById('root')
    const wasInert = root?.inert ?? false
    if (root) root.inert = true

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      if (root) root.inert = wasInert
      previousFocus?.focus()
    }
  }, [onClose])

  if (typeof document === 'undefined') return null

  const handleCopy = (key: string, value: string) => {
    copyText(value, () => {
      setCopiedKey(key)
      setTimeout(() => {
        setCopiedKey((cur) => (cur === key ? null : cur))
      }, 2000)
    })
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 backdrop-blur-[2px] px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-label="小红书关注或购买 OnlyNail"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="relative my-auto max-h-[90dvh] w-full max-w-[390px] overflow-y-auto rounded-[24px] border border-line bg-surface p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition hover:bg-brand-bg hover:text-ink"
          aria-label="关闭弹窗"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* 顶部小红书品牌标识 */}
        <div className="pr-8">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#FFC7D0] bg-[#FFF1F3] px-2.5 py-0.5 text-[11px] font-semibold text-[#C8142E]">
            <Heart className="h-3 w-3 fill-[#FF2442] text-[#FF2442]" aria-hidden="true" />
            <span>小红书官方号 · 关注干货 / 店铺购买</span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-3">
            <h3 className="text-lg font-bold tracking-tight text-ink leading-snug">
              {pkgName || 'OnlyNail 美甲师经营助手'}
            </h3>
            {price && (
              <div className="shrink-0 flex items-baseline gap-1.5 tabular-nums">
                <span className="text-xl font-bold text-[#FF2442]">
                  {formatPriceDisplay(price)}
                </span>
                {originalPrice && (
                  <span className="text-xs text-ink-muted line-through">
                    {formatPriceDisplay(originalPrice)}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {trimmedUrl ? (
          <div className="mt-5 flex flex-col items-center">
            <div className="rounded-2xl border-2 border-[#FF2442]/25 bg-white p-3.5 shadow-sm">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="小红书官方主页与店铺二维码"
                  width={200}
                  height={200}
                  className="h-[200px] w-[200px] rounded-lg object-contain"
                />
              ) : (
                <div className="flex h-[200px] w-[200px] items-center justify-center rounded-lg bg-brand-bg text-xs text-ink-muted">
                  正在生成小红书二维码...
                </div>
              )}
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Smartphone className="h-4 w-4 shrink-0 text-[#FF2442]" aria-hidden="true" />
              <span>打开小红书 App 扫一扫关注或购买</span>
            </div>
            <div className="mt-4 grid w-full grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleCopy('xhs-url', trimmedUrl)}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[#FFC7D0] bg-[#FFF1F3] px-3 text-xs font-semibold text-[#C8142E] transition hover:bg-[#FFE4E8]"
              >
                {copiedKey === 'xhs-url' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'xhs-url' ? '已复制链接' : '复制小红书链接'}</span>
              </button>
              <a
                href={trimmedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-[#FF2442] px-3 text-xs font-semibold text-white transition hover:bg-[#E61E3A]"
              >
                <span>打开小红书</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-[#FFC7D0] bg-[#FFF1F3]/60 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Smartphone className="h-4 w-4 shrink-0 text-[#FF2442]" aria-hidden="true" />
              <span>在小红书 App 关注或购买</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-muted">
              打开小红书搜索下方关键词，关注官方账号查看美甲报价实测与免费干货，也可在主页店铺直接拍下（与官网同价同权益）：
            </p>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FFC7D0] bg-surface px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-[11px] text-ink-muted">小红书搜索关键词</p>
                <p className="truncate text-sm font-bold text-ink">{searchKeyword}</p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('xhs-keyword', searchKeyword)}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full bg-[#FF2442] px-3.5 text-xs font-semibold text-white transition hover:bg-[#E61E3A]"
              >
                {copiedKey === 'xhs-keyword' ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedKey === 'xhs-keyword' ? '已复制' : '复制搜小红书'}</span>
              </button>
            </div>

            {xiaohongshuAccount && (
              <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2 text-xs">
                <span className="text-ink-muted">
                  官方品牌词：<strong className="font-semibold text-ink">{xiaohongshuAccount}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('xhs-account', xiaohongshuAccount)}
                  className="inline-flex items-center gap-1 font-semibold text-[#C8142E] hover:underline"
                >
                  {copiedKey === 'xhs-account' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedKey === 'xhs-account' ? '已复制' : '复制'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-line bg-brand-bg px-3.5 py-2.5 text-[11px] leading-relaxed text-ink-muted">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF2442]" aria-hidden="true" />
          <span>
            关注小红书可免费看美甲师报价拆解、选址避坑与版本更新动态；通过小红书店铺拍下后同样秒发限时专属交付链接，打开交付页填手机号即可免费激活 1 年 OnlyNail 小程序最高版会员（无需激活码，同一账号不可累加）。
          </span>
        </div>
      </div>
    </div>,
    document.body,
  )
}
