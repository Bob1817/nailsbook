import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Menu, QrCode, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import ScanQrModal from './ScanQrModal'
import { TOOLS_MATCH_PREFIXES, TOOLS_REGISTRY } from '../content/tools'

const FREE_TOOL_ITEMS = TOOLS_REGISTRY.filter((tool) => tool.key !== 'demo')

export default function NavBar() {
  const { pathname } = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [toolsOpen, setToolsOpen] = useState(false)
  const navRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMobileOpen(false)
    setToolsOpen(false)
  }, [pathname])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setToolsOpen(false)
      }
    }
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setToolsOpen(false)
        setMobileOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  const isToolsActive = TOOLS_MATCH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
  const isAssistantActive = pathname === '/assistant' || pathname.startsWith('/assistant/')
  const isFeaturesActive = pathname === '/features' || pathname.startsWith('/features/')
  const isPricingActive = pathname === '/pricing'

  const navLinkClass = (active: boolean) =>
    `inline-flex min-h-[44px] items-center rounded-full px-3.5 text-sm font-medium transition ${
      active ? 'bg-active-surface text-ink font-semibold' : 'text-ink-muted hover:text-ink'
    }`

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-brand-bg/95 backdrop-blur-md">
        <nav
          ref={navRef}
          className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
          aria-label="主导航"
        >
          <Link
            to="/"
            className="flex items-center gap-2.5 shrink-0 min-h-[44px]"
            aria-label="OnlyNail 首页"
            onClick={() => {
              setMobileOpen(false)
              setToolsOpen(false)
              if (pathname === '/') {
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }
            }}
          >
            <img
              src="/onlynail-wordmark.jpg"
              alt="OnlyNail"
              width="104"
              height="36"
              className="h-8 w-auto rounded-md object-contain"
            />
          </Link>

          {/* 4 个纯独立页面入口（零 #hash 锚点跳转） */}
          <div className="hidden lg:flex items-center gap-1">
            <div
              className="relative"
              onMouseEnter={() => setToolsOpen(true)}
              onMouseLeave={() => setToolsOpen(false)}
            >
              <button
                type="button"
                aria-expanded={toolsOpen}
                onClick={() => setToolsOpen((prev) => !prev)}
                className={`${navLinkClass(isToolsActive || toolsOpen)} gap-1`}
              >
                <span>免费工具</span>
                <ChevronDown
                  size={14}
                  className={`transition-transform ${toolsOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {toolsOpen && (
                <div className="absolute left-0 top-full pt-2 w-72 z-50">
                  <div className="rounded-2xl border border-line bg-surface p-2">
                    {FREE_TOOL_ITEMS.map((item) => {
                      const itemActive = pathname === item.to
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setToolsOpen(false)}
                          className={`block rounded-xl px-3.5 py-2.5 transition ${
                            itemActive ? 'bg-active-surface text-ink' : 'hover:bg-brand-bg text-ink'
                          }`}
                        >
                          <div className="text-sm font-medium text-ink">{item.label}</div>
                          <p className="mt-0.5 text-xs leading-snug text-ink-muted">{item.desc}</p>
                        </Link>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/assistant"
              className={navLinkClass(isAssistantActive)}
              aria-current={isAssistantActive ? 'page' : undefined}
            >
              美甲助理
            </Link>

            <Link
              to="/features"
              className={navLinkClass(isFeaturesActive)}
              aria-current={isFeaturesActive ? 'page' : undefined}
            >
              小程序工作台
            </Link>

            <Link
              to="/pricing"
              className={navLinkClass(isPricingActive)}
              aria-current={isPricingActive ? 'page' : undefined}
            >
              会员方案
            </Link>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false)
                setScanOpen(true)
              }}
              className="hidden sm:inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-sm font-medium text-ink-muted transition hover:text-ink"
            >
              <QrCode size={15} aria-hidden="true" />
              <span>小程序</span>
            </button>

            <Link
              to="/tools/self-check"
              className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full bg-ink px-4 sm:px-5 text-sm font-semibold text-inverse transition hover:bg-action-pressed active:scale-[0.98]"
            >
              先免费体验
            </Link>

            <button
              type="button"
              className="inline-flex lg:hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink hover:bg-sand"
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation"
              aria-label={mobileOpen ? '关闭菜单' : '打开菜单'}
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </nav>

        {mobileOpen && (
          <div
            id="mobile-navigation"
            className="lg:hidden border-t border-line bg-surface px-4 pb-6 pt-4 max-h-[82vh] overflow-y-auto"
          >
            <div className="space-y-1">
              <Link
                to="/assistant"
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-[44px] items-center rounded-xl px-3 text-base font-medium ${
                  isAssistantActive ? 'bg-active-surface text-ink font-semibold' : 'text-ink hover:bg-brand-bg'
                }`}
              >
                美甲助理
              </Link>
              <Link
                to="/features"
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-[44px] items-center rounded-xl px-3 text-base font-medium ${
                  isFeaturesActive ? 'bg-active-surface text-ink font-semibold' : 'text-ink hover:bg-brand-bg'
                }`}
              >
                小程序工作台
              </Link>
              <Link
                to="/pricing"
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-[44px] items-center rounded-xl px-3 text-base font-medium ${
                  isPricingActive ? 'bg-active-surface text-ink font-semibold' : 'text-ink hover:bg-brand-bg'
                }`}
              >
                会员方案
              </Link>
            </div>

            <div className="mt-4 border-t border-line pt-4">
              <div className="px-3 pb-2 text-xs font-medium text-ink-muted">6 款免费工具</div>
              <div className="space-y-1">
                {FREE_TOOL_ITEMS.map((item) => {
                  const itemActive = pathname === item.to
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={`flex min-h-[44px] items-center rounded-xl px-3 text-sm ${
                        itemActive
                          ? 'bg-active-surface text-ink font-semibold'
                          : 'text-ink-muted hover:bg-brand-bg hover:text-ink'
                      }`}
                    >
                      {item.label}
                    </Link>
                  )
                })}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-line pt-4">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false)
                  setScanOpen(true)
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-4 text-sm font-medium text-ink"
              >
                <QrCode size={15} aria-hidden="true" />
                <span>扫码进小程序</span>
              </button>
              <Link
                to="/tools/self-check"
                onClick={() => setMobileOpen(false)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-ink px-4 text-sm font-semibold text-inverse"
              >
                先免费体验
              </Link>
            </div>
          </div>
        )}
      </header>

      {scanOpen && <ScanQrModal type="try" onClose={() => setScanOpen(false)} />}
    </>
  )
}
