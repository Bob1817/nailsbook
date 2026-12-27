import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Download, Printer, Sparkles, X } from 'lucide-react'
import { printPosterImage } from './studioPosterShared'

interface PosterPreviewModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  downloadName: string
  imageUrl: string
  rendering?: boolean
  miniProgramTip: string
  assistantTip: string
}

export const PosterPreviewModal: React.FC<PosterPreviewModalProps> = ({
  isOpen,
  onClose,
  title,
  downloadName,
  imageUrl,
  rendering = false,
  miniProgramTip,
  assistantTip,
}) => {
  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-3xl border border-line bg-surface shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-line">
          <span className="text-sm font-bold text-ink">{title}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭预览"
            className="h-9 w-9 -mr-1.5 rounded-full flex items-center justify-center text-ink-muted hover:bg-brand-bg"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 bg-brand-bg overflow-y-auto flex-1 space-y-3">
          {rendering || !imageUrl ? (
            <div className="py-20 text-center text-xs text-ink-muted">高清图片生成中…</div>
          ) : (
            <div className="space-y-2">
              <img
                src={imageUrl}
                alt={title}
                className="w-full rounded-2xl border border-line shadow-sm bg-white"
              />
              <p className="text-[11px] text-center text-ink-muted">
                手机可直接长按图片保存相册，或点下方按钮下载 / 打印为 PDF
              </p>
            </div>
          )}

          {/* 自然转化提示：无丑水印，靠下一步痛点引导 */}
          <div className="rounded-2xl border border-line bg-surface p-3.5 space-y-2">
            <div className="flex items-center gap-2">
              <img
                src="/images/persona-v4.1/mascot-avatar-transparent.png"
                alt="OnlyNail 超级助理"
                className="h-9 w-9 shrink-0 rounded-xl bg-sand object-contain p-0.5"
              />
              <div className="text-[11px] leading-relaxed text-ink">
                <p className="font-semibold">{miniProgramTip}</p>
                <p className="text-ink-muted mt-0.5">{assistantTip}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Link
                to="/assistant"
                onClick={onClose}
                className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-full bg-ink px-3 text-[11px] font-semibold text-inverse hover:bg-action-pressed"
              >
                <Sparkles size={12} className="text-[#F4C95D]" />
                <span>认识美甲超级助理</span>
                <ArrowRight size={12} />
              </Link>
              <Link
                to="/demo"
                onClick={onClose}
                className="inline-flex min-h-[34px] items-center justify-center rounded-full border border-line bg-brand-bg px-3 text-[11px] font-semibold text-ink hover:bg-sand"
              >
                <span>看小程序演示</span>
              </Link>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-line bg-surface flex items-center gap-2.5">
          <button
            type="button"
            disabled={!imageUrl}
            onClick={() => printPosterImage(imageUrl, title)}
            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-brand-bg px-3 text-xs font-bold text-ink hover:bg-sand disabled:opacity-50"
          >
            <Printer size={15} />
            <span>打印 / 存 PDF</span>
          </button>

          {imageUrl && (
            <a
              href={imageUrl}
              download={downloadName}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-ink px-3 text-xs font-bold text-inverse hover:bg-action-pressed"
            >
              <Download size={15} />
              <span>保存高清 PNG</span>
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
