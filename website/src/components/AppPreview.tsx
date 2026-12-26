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
    <div className="flex flex-col items-center gap-3.5">
      <div className="relative w-[150px] sm:w-[192px] lg:w-[216px] rounded-[34px] sm:rounded-[40px] bg-surface p-1.5 shadow-[0_28px_56px_-18px_rgba(24,23,21,0.24)] ring-1 ring-ink/8">
        <img
          src={resolvedSrc}
          alt={alt}
          onError={handleImageError}
          className="w-full h-auto block rounded-[28px] sm:rounded-[34px] select-none pointer-events-none"
          loading="eager"
        />
      </div>
      <span className="text-xs font-medium text-ink-muted text-center tracking-tight">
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
      <div className="flex justify-center mb-6">
        <div
          role="tablist"
          aria-label="界面视角切换"
          className="inline-flex rounded-full bg-surface/90 p-1 ring-1 ring-ink/8"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === 'overview'}
            onClick={() => setView('overview')}
            className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold transition ${
              view === 'overview'
                ? 'bg-ink text-inverse'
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
                ? 'bg-ink text-inverse'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            高定款式与老客档案
          </button>
        </div>
      </div>

      <div className="flex items-start justify-center gap-4 sm:gap-7">
        <div className="transition-transform duration-200 hover:-translate-y-1">
          <PhoneFrame
            src={view === 'overview' ? '/preview-technician.webp' : '/preview-technician-crm.webp'}
            fallbackSrc={view === 'overview' ? '/preview-technician.png' : '/preview-technician-crm.png'}
            alt="美甲师端真实界面"
            label={view === 'overview' ? '美甲师端 · 经营看板' : '美甲师端 · 老客复购提醒'}
          />
        </div>

        <div className="mt-6 sm:mt-8 transition-transform duration-200 hover:-translate-y-1">
          <PhoneFrame
            src={view === 'overview' ? '/preview-client.webp' : '/preview-work-detail.webp'}
            fallbackSrc={view === 'overview' ? '/preview-client.png' : '/preview-work-detail.png'}
            alt="顾客端真实界面"
            label={view === 'overview' ? '顾客端 · 作品与预约' : '顾客端 · 高定明码标价'}
          />
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-ink-muted">
        微信小程序实机截图 · 无需下载 App · 客户扫码直达主页
      </p>
    </div>
  )
}
