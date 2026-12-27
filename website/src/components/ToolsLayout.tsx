import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  Calculator,
  CalendarDays,
  ClipboardList,
  FileText,
  Megaphone,
  Smartphone,
} from 'lucide-react'
import NavBar from './NavBar'
import SiteFooter from './SiteFooter'
import { TOOLS_REGISTRY, type ToolKey } from '../content/tools'

interface ToolsLayoutProps {
  activeTool: ToolKey
  children: ReactNode
  /** 当页面底部有固定操作条（如报价单）时，给页脚预留安全底部间距 */
  bottomSpacerClassName?: string
  /** 是否保留全宽 main 容器（如双端演示页需要较宽画布） */
  fullWidth?: boolean
}

function ToolIcon({ toolKey, size = 14 }: { toolKey: ToolKey; size?: number }) {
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
}: ToolsLayoutProps) {
  return (
    <div className={`min-h-screen bg-brand-bg text-ink flex flex-col ${bottomSpacerClassName}`}>
      <NavBar />

      {/* 吸顶移动端一致工具切换条 */}
      <div className="sticky top-16 z-30 border-b border-line bg-surface/95 backdrop-blur-xl">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3 py-2.5">
            <nav
              aria-label="免费工具切换"
              className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 -mx-1 px-1"
            >
              {TOOLS_REGISTRY.map((tool) => {
                const isActive = tool.key === activeTool
                return (
                  <Link
                    key={tool.key}
                    to={tool.to}
                    aria-current={isActive ? 'page' : undefined}
                    className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                      isActive
                        ? 'bg-ink text-inverse'
                        : 'border border-line bg-brand-bg text-ink-muted hover:bg-active-surface hover:text-ink'
                    }`}
                  >
                    <ToolIcon toolKey={tool.key} />
                    <span>{tool.shortLabel}</span>
                    {tool.badge && !isActive ? (
                      <span className="rounded-full bg-surface border border-line px-1.5 py-0.5 text-[10px] font-medium text-ink-muted leading-none">
                        {tool.badge}
                      </span>
                    ) : null}
                  </Link>
                )
              })}
            </nav>

            <div className="hidden md:flex items-center shrink-0 text-xs text-ink-muted">
              <span>免登录免费用 · 持续上新</span>
            </div>
          </div>
        </div>
      </div>

      <main
        id="main"
        className={
          fullWidth
            ? 'flex-1 w-full'
            : 'flex-1 w-full mx-auto max-w-xl px-4 sm:px-5 pt-5 pb-12'
        }
      >
        {children}
      </main>

      <SiteFooter />
    </div>
  )
}
