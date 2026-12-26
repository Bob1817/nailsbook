import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import QRCode from 'qrcode'
import {
  X,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Smartphone,
  ShoppingBag,
} from 'lucide-react'

export interface XianyuBuyModalProps {
  pkgName: string
  stage?: string
  price: string
  originalPrice?: string
  xianyuUrl?: string
  xianyuAccount?: string
  onClose: () => void
}

function formatPriceDisplay(raw: string): string {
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

export default function XianyuBuyModal({
  pkgName,
  stage,
  price,
  originalPrice,
  xianyuUrl,
  xianyuAccount,
  onClose,
}: XianyuBuyModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [qrError, setQrError] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const trimmedUrl = (xianyuUrl || '').trim()
  const trimmedAccount = (xianyuAccount || '').trim()
  const searchKeyword = `OnlyNail ${pkgName}`.trim()

  useEffect(() => {
    let cancelled = false
    if (!trimmedUrl) {
      setQrDataUrl(null)
      setQrError(false)
      return
    }
    QRCode.toDataURL(trimmedUrl, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url)
          setQrError(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl(null)
          setQrError(true)
        }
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
    dialogRef.current?.querySelector<HTMLButtonElement>('button')?.focus()

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key !== 'Tab') return
      const controls = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button, a[href]',
      )
      if (!controls?.length) return
      const first = controls[0]
      const last = controls[controls.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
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
      aria-label={`闲鱼购买 ${pkgName}`}
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="relative my-auto max-h-[90dvh] w-full max-w-[380px] overflow-y-auto rounded-[24px] border border-line bg-surface p-6 shadow-2xl"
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

        {/* 顶部商品信息 */}
        <div className="pr-8">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F5E16B] bg-[#FFFBE6] px-2.5 py-0.5 text-[11px] font-semibold text-[#6B5800]">
            <ShoppingBag className="h-3 w-3 text-[#181715]" aria-hidden="true" />
            <span>{stage ? `${stage} · 闲鱼下单` : '闲鱼官方直购'}</span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-3">
            <h3 className="text-lg font-bold tracking-tight text-ink leading-snug">
              {pkgName}
            </h3>
            {price && (
              <div className="shrink-0 flex items-baseline gap-1.5 tabular-nums">
                <span className="text-xl font-bold text-ink">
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

        {/* 二维码区（有闲鱼链接时展示可扫二维码，未填链接时引导闲鱼搜索/复制闲鱼号） */}
        {trimmedUrl ? (
          <div className="mt-5 flex flex-col items-center">
            <div className="rounded-2xl border-2 border-[#FFE600] bg-white p-3.5 shadow-sm">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`${pkgName} 闲鱼购买二维码`}
                  width={208}
                  height={208}
                  className="h-[208px] w-[208px] rounded-lg object-contain"
                />
              ) : (
                <div className="flex h-[208px] w-[208px] items-center justify-center rounded-lg bg-brand-bg text-xs text-ink-muted">
                  {qrError ? '二维码生成失败，请点下方链接打开' : '正在生成闲鱼二维码...'}
                </div>
              )}
            </div>

            <div className="mt-3.5 flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Smartphone className="h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
              <span>打开闲鱼 App 扫一扫购买</span>
            </div>
            <p className="mt-1 text-center text-xs text-ink-muted">
              也可使用手机相机扫码跳转闲鱼商品页直接拍下
            </p>

            <div className="mt-4 grid w-full grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleCopy('xianyu-url', trimmedUrl)}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-line bg-brand-bg px-3 text-xs font-semibold text-ink transition hover:bg-active-surface"
              >
                {copiedKey === 'xianyu-url' ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedKey === 'xianyu-url' ? '已复制链接' : '复制闲鱼链接'}</span>
              </button>
              <a
                href={trimmedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-[#FFE600] px-3 text-xs font-semibold text-[#181715] transition hover:bg-[#F2D900]"
              >
                <span>直接打开闲鱼</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-line bg-brand-bg p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>前往闲鱼 App 下单</span>
            </div>
            {trimmedAccount ? (
              <>
                <p className="text-xs leading-relaxed text-ink-muted">
                  该技能包商品链接同步中，可直接打开闲鱼 App 搜索官方闲鱼号，找到「{pkgName}」拍下：
                </p>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[11px] text-ink-muted">官方闲鱼号</p>
                    <p className="truncate text-sm font-bold text-ink">{trimmedAccount}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('xianyu-account', trimmedAccount)}
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full bg-[#FFE600] px-3.5 text-xs font-semibold text-[#181715] transition hover:bg-[#F2D900]"
                  >
                    {copiedKey === 'xianyu-account' ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedKey === 'xianyu-account' ? '已复制' : '复制闲鱼号'}</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-xs leading-relaxed text-ink-muted">
                  该技能包闲鱼商品链接正在补充中，请打开闲鱼 App 搜索关键词查找下单：
                </p>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5">
                  <span className="truncate text-xs font-semibold text-ink">
                    {searchKeyword}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('xianyu-keyword', searchKeyword)}
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full bg-[#FFE600] px-3.5 text-xs font-semibold text-[#181715] transition hover:bg-[#F2D900]"
                  >
                    {copiedKey === 'xianyu-keyword' ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedKey === 'xianyu-keyword' ? '已复制' : '复制搜闲鱼'}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* 如果有链接同时也配置了闲鱼号，提供快捷复制 */}
        {trimmedUrl && trimmedAccount && (
          <div className="mt-3 flex items-center justify-between rounded-xl border border-line bg-brand-bg px-3.5 py-2 text-xs">
            <span className="text-ink-muted">
              官方闲鱼号：<strong className="font-semibold text-ink">{trimmedAccount}</strong>
            </span>
            <button
              type="button"
              onClick={() => handleCopy('xianyu-account-sub', trimmedAccount)}
              className="inline-flex items-center gap-1 font-semibold text-ink hover:underline"
            >
              {copiedKey === 'xianyu-account-sub' ? (
                <Check className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Copy className="h-3 w-3" aria-hidden="true" />
              )}
              <span>{copiedKey === 'xianyu-account-sub' ? '已复制' : '复制'}</span>
            </button>
          </div>
        )}

        {/* 底部安全交付提示 */}
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-line bg-brand-bg px-3.5 py-2.5 text-[11px] leading-relaxed text-ink-muted">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink" aria-hidden="true" />
          <span>
            拍下后在闲鱼聊天窗口发放专属限时交付链接（4 小时内有效、最多打开 3 次），打开即可一键导入豆包并查看本包专属安装说明。
          </span>
        </div>
      </div>
    </div>,
    document.body,
  )
}
