import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Calculator,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Megaphone,
  Smartphone,
} from 'lucide-react'
import { TOOLS_REGISTRY, type ToolKey } from '../content/tools'

interface ToolsLayoutProps {
  activeTool: ToolKey
  children: ReactNode
  /** 当页面底部有固定操作条时，给底部预留安全间距 */
  bottomSpacerClassName?: string
  /** 是否保留全宽 main 容器 */
  fullWidth?: boolean
  /** 可选顶部细进度条百分比（0–100），用于分步向导类工具 */
  progress?: number
  /** 可选步骤标签（如「第 1 / 3 步」） */
  stepLabel?: string
}

function ToolIcon({ toolKey, size = 15 }: { toolKey: ToolKey; size?: number }) {
  if (toolKey === 'self-check') return <ClipboardCheck size={size} aria-hidden="true" />
  if (toolKey === 'quote') return <FileText size={size} aria-hidden="true" />
  if (toolKey === 'schedule') return <CalendarDays size={size} aria-hidden="true" />
  if (toolKey === 'price-list') return <ClipboardList size={size} aria-hidden="true" />
  if (toolKey === 'promo') return <Megaphone size={size} aria-hidden="true" />
  if (toolKey === 'companion') return <Calculator size={size} aria-hidden="true" />
  return <Smartphone size={size} aria-hidden="true" />
}

export default function ToolsLayout({
  activeTool,
  children,
  bottomSpacerClassName = '',
  fullWidth = false,
  progress,
  stepLabel,
}: ToolsLayoutProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const currentTool = TOOLS_REGISTRY.find((t) => t.key === activeTool)

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [])

  return (
    <div className={`min-h-dvh bg-brand-bg text-ink flex flex-col ${bottomSpacerClassName}`}>
      {/* 极简沉浸式工具顶栏（Airbnb 风格：返回 + 工具名 + 轻量切换） */}
      <header className="sticky top-0 z-40 bg-brand-bg/95 backdrop-blur-md border-b border-line">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-ink-muted transition hover:text-ink shrink-0"
            aria-label="返回 OnlyNail 首页"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>返回</span>
          </Link>

          <div className="min-w-0 text-center">
            <div className="truncate text-sm font-semibold text-ink">
              {currentTool?.shortLabel || 'OnlyNail 工具'}
            </div>
            {stepLabel ? (
              <div className="text-[11px] text-ink-muted leading-none mt-0.5 tabular-nums">
                {stepLabel}
              </div>
            ) : null}
          </div>

          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex min-h-[44px] items-center gap-1 text-sm font-medium text-ink-muted transition hover:text-ink"
            >
              <span>更多工具</span>
              <ChevronDown
                size={14}
                className={`transition-transform ${menuOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-64 rounded-2xl border border-line bg-surface p-2 z-50">
                <div className="px-3 py-1.5 text-xs font-medium text-ink-muted">切换免费工具</div>
                <div className="space-y-0.5">
                  {TOOLS_REGISTRY.filter((t) => t.key !== 'demo').map((tool) => {
                    const isActive = tool.key === activeTool
                    return (
                      <Link
                        key={tool.key}
                        to={tool.to}
                        onClick={() => setMenuOpen(false)}
                        className={`flex min-h-[40px] items-center gap-2.5 rounded-xl px-3 text-sm transition ${
                          isActive
                            ? 'bg-active-surface font-semibold text-ink'
                            : 'text-ink-muted hover:bg-brand-bg hover:text-ink'
                        }`}
                      >
                        <ToolIcon toolKey={tool.key} />
                        <span className="truncate">{tool.label}</span>
                      </Link>
                    )
                  })}
                </div>
                <div className="mt-2 border-t border-line pt-2">
                  <Link
                    to="/pricing"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[40px] items-center justify-between rounded-xl px-3 text-xs font-medium text-ink hover:bg-brand-bg"
                  >
                    <span>技能资料版（赠首年进阶版）</span>
                    <span className="text-ink-muted">¥49.9</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 可选 2.5px 细进度条 */}
        {typeof progress === 'number' ? (
          <div className="h-[2.5px] w-full bg-line overflow-hidden" aria-hidden="true">
            <div
              className="h-full bg-ink transition-all duration-200"
              style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
            />
          </div>
        ) : null}
      </header>

      <main
        id="main"
        className={
          fullWidth
            ? 'flex-1 w-full'
            : 'flex-1 w-full mx-auto max-w-xl px-4 sm:px-5 pt-6 pb-12'
        }
      >
        {children}
      </main>
    </div>
  )
}
