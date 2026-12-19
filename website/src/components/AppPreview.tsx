import { useEffect, useState } from 'react'
import { reportWebsiteResourceError } from '../utils/errorMonitor'

interface PhoneFrameProps {
  src: string
  fallbackSrc?: string
  alt: string
  label: string
}

function PhoneFrame({ src, fallbackSrc, alt, label }: PhoneFrameProps) {
  const [resolvedSrc, setResolvedSrc] = useState(src)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    setResolvedSrc(src)
    setAttempt(0)
  }, [src])

  const handleImageError = () => {
    if (attempt === 0 && fallbackSrc && fallbackSrc !== src) {
      setAttempt(1)
      setResolvedSrc(fallbackSrc)
      return
    }
    reportWebsiteResourceError({
      url: src,
      tagName: 'IMG',
      alt,
      reason: 'load failed',
    })
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative w-[150px] sm:w-[196px] lg:w-[224px] rounded-[34px] sm:rounded-[42px] bg-surface p-1.5 shadow-[0_24px_48px_-16px_rgba(29,29,31,0.22)] ring-1 ring-line">
        <img
          src={resolvedSrc}
          alt={alt}
          onError={handleImageError}
          className="w-full h-auto block rounded-[28px] sm:rounded-[36px] select-none pointer-events-none"
          loading="eager"
        />
      </div>
      <span className="inline-flex items-center rounded-full bg-surface border border-line px-3 py-1 text-[11px] font-semibold text-ink shadow-xs text-center whitespace-nowrap">
        {label}
      </span>
    </div>
  )
}

export default function AppPreview() {
  const [view, setView] = useState<'overview' | 'detail'>('overview')

  useEffect(() => {
    [
      '/preview-technician.webp',
      '/preview-client.webp',
      '/preview-technician-crm.webp',
      '/preview-work-detail.webp',
    ].forEach((src) => {
      const img = new Image()
      img.src = src
    })
  }, [])

  return (
    <div className="w-full">
      <div className="flex justify-center mb-5">
        <div
          role="tablist"
          aria-label="界面视角切换"
          className="inline-flex rounded-full bg-surface p-1 border border-line shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === 'overview'}
            onClick={() => setView('overview')}
            className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold transition ${
              view === 'overview'
                ? 'bg-ink text-inverse shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            日常经营与预约
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'detail'}
            onClick={() => setView('detail')}
            className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold transition ${
              view === 'detail'
                ? 'bg-ink text-inverse shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            高定款式与老客档案
          </button>
        </div>
      </div>

      <div className="flex items-start justify-center gap-3.5 sm:gap-6">
        <div className="-rotate-1 transition-transform duration-300 hover:rotate-0 hover:-translate-y-1">
          <PhoneFrame
            src={view === 'overview' ? '/preview-technician.webp' : '/preview-technician-crm.webp'}
            fallbackSrc={view === 'overview' ? '/preview-technician.png' : '/preview-technician-crm.png'}
            alt="美甲师端真实界面"
            label={view === 'overview' ? '美甲师端 · 经营看板与待报价' : '美甲师端 · 复购提醒与老客档案'}
          />
        </div>

        <div className="mt-5 sm:mt-7 rotate-1 transition-transform duration-300 hover:rotate-0 hover:-translate-y-1">
          <PhoneFrame
            src={view === 'overview' ? '/preview-client.webp' : '/preview-work-detail.webp'}
            fallbackSrc={view === 'overview' ? '/preview-client.png' : '/preview-work-detail.png'}
            alt="顾客端真实界面"
            label={view === 'overview' ? '顾客端 · 作品主页与在线预约' : '顾客端 · 高定款式与明码标价'}
          />
        </div>
      </div>

      <p className="mt-5 text-center text-xs text-ink-muted">
        微信小程序实机截图 · 无需下载 App · 客户扫码直达你的专属主页
      </p>
    </div>
  )
}
