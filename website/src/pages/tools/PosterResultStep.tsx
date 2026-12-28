import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Download, Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { POSTER_THEMES, type PosterThemeKey } from './studioPosterShared'

interface PosterResultStepProps {
  title: string
  downloadName: string
  imageUrl: string
  rendering: boolean
  themeKey: PosterThemeKey
  onThemeChange: (key: PosterThemeKey) => void
  onBack: () => void
  extraControls?: ReactNode
  hookTitle: string
  hookDesc: string
}

export function PosterResultStep({
  title,
  downloadName,
  imageUrl,
  rendering,
  themeKey,
  onThemeChange,
  onBack,
  extraControls,
  hookTitle,
  hookDesc,
}: PosterResultStepProps) {
  const handleDownload = () => {
    if (!imageUrl) return
    const a = document.createElement('a')
    a.href = imageUrl
    a.download = downloadName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  return (
    <section className="py-2 sm:py-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft size={13} aria-hidden="true" />
          <span>返回修改内容</span>
        </button>
        <span className="text-xs text-ink-muted">切换风格实时预览</span>
      </div>

      <div>
        <h1 className="font-display text-[26px] sm:text-[32px] font-bold leading-[1.24] text-ink">
          {title}
        </h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          点选下方风格实时换肤，满意直接保存发朋友圈或打印。
        </p>
      </div>

      {extraControls ? <div>{extraControls}</div> : null}

      {/* 5 套视觉风格实时切换 */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {POSTER_THEMES.map((t) => {
          const active = t.key === themeKey
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => onThemeChange(t.key)}
              className={`min-h-[44px] shrink-0 rounded-full border px-4 text-xs font-semibold transition flex items-center gap-2 ${
                active
                  ? 'border-ink bg-ink text-inverse'
                  : 'border-line bg-surface text-ink-muted hover:text-ink'
              }`}
            >
              <span
                className="h-3.5 w-3.5 rounded-full border border-ink/20 shrink-0"
                style={{ backgroundColor: t.bg }}
                aria-hidden="true"
              />
              <span>{t.name}</span>
            </button>
          )
        })}
      </div>

      {/* 占满宽度的高清海报实时预览舞台 */}
      <div className="rounded-2xl border border-line bg-sand/70 p-3 sm:p-5 flex items-center justify-center min-h-[320px]">
        {rendering || !imageUrl ? (
          <div className="flex flex-col items-center gap-2.5 py-16 text-ink-muted">
            <Loader2 size={24} className="animate-spin text-ink" aria-hidden="true" />
            <span className="text-xs font-medium">正在渲染高清预览图…</span>
          </div>
        ) : (
          <img
            src={imageUrl}
            alt={title}
            className="w-full max-w-md rounded-xl border border-line bg-surface shadow-xs"
          />
        )}
      </div>

      {/* 顺手保存主动作 */}
      <div className="space-y-2">
        <button
          type="button"
          disabled={rendering || !imageUrl}
          onClick={handleDownload}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-inverse transition hover:bg-action-pressed disabled:opacity-50"
        >
          <Download size={16} aria-hidden="true" />
          <span>保存高清图片（发朋友圈 / 打印）</span>
        </button>
        <p className="text-center text-xs text-ink-muted">
          手机端也可直接长按上方图片保存到相册
        </p>
      </div>

      {/* 仅在结果页出现一次的后置会员钩子 */}
      <div className="rounded-2xl bg-ink p-6 text-inverse">
        <div className="text-sm font-semibold text-inverse">{hookTitle}</div>
        <p className="mt-2 text-sm leading-[1.7] text-inverse/80">{hookDesc}</p>
        <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-3">
          <Link
            to="/pricing"
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full bg-surface px-5 text-sm font-semibold text-ink transition hover:opacity-90"
          >
            <span>查看早鸟永久会员</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
          <Link
            to="/assistant"
            className="inline-flex min-h-[44px] items-center justify-center text-sm text-inverse/80 hover:text-inverse hover:underline underline-offset-4 px-2"
          >
            了解美甲助理
          </Link>
        </div>
      </div>
    </section>
  )
}
