import { useEffect, useRef, useState } from 'react'
import { Menu, X, QrCode, ArrowUpRight, ChevronDown } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import ScanQrModal from './ScanQrModal'
import { TOOLS_MATCH_PREFIXES, TOOLS_REGISTRY } from '../content/tools'

const CREATOR_CENTER_URL = import.meta.env.VITE_CREATOR_URL || 'https://tech.lunails.cn'

interface DropdownItem {
  to: string
  label: string
  desc?: string
  badge?: string
}

interface TopNavGroup {
  key: string
  label: string
  to?: string
  badge?: string
  matchPrefixes: string[]
  children?: DropdownItem[]
}

const NAV_GROUPS: TopNavGroup[] = [
  {
    key: 'assistant',
    label: 'AI 技能与资料',
    to: '/assistant',
    badge: '9合1',
    matchPrefixes: ['/assistant'],
  },
  {
    key: 'features',
    label: '小程序工作台',
    to: '/features',
    matchPrefixes: ['/features'],
    children: [
      { to: '/features', label: '小程序功能总览', desc: '痛点对比与一单完整闭环' },
      { to: '/features/quote', label: '10 秒快捷报价单', desc: '发图问价秒出明细报价卡' },
      { to: '/features/schedule', label: '自动锁档与排班', desc: '每日接待上限与到店/上门防撞单' },
      { to: '/features/portfolio', label: '独立主页与作品集', desc: '专属扫码预约门面与高清橱窗' },
      { to: '/features/crm', label: '老客甲型与复购档案', desc: '避坑提醒、实拍归档与换甲提醒' },
    ],
  },
  {
    key: 'pricing',
    label: '版本价格',
    to: '/pricing',
    matchPrefixes: ['/pricing'],
  },
  {
    key: 'tools',
    label: '免费工具',
    matchPrefixes: TOOLS_MATCH_PREFIXES,
    children: TOOLS_REGISTRY.map((tool) => ({
      to: tool.to,
      label: tool.label,
      desc: tool.desc,
      badge: tool.badge,
    })),
  },
  {
    key: 'resources',
    label: '学习资源',
    matchPrefixes: ['/guides', '/manual', '/faq'],
    children: [
      { to: '/guides', label: '独立美甲师经营指南', desc: '获客、定价、排期与老客复购实战' },
      { to: '/manual', label: '用户使用手册', desc: '按步骤上手配置主页、报价与档期' },
      { to: '/faq', label: '常见问题 FAQ', desc: '账号、隐私、免费权益与售后说明' },
    ],
  },
]

export default function NavBar() {
  const { pathname } = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [openDropdown, setOpenDropdown] = useState<string | null>(null)
  const navRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMobileOpen(false)
    setOpenDropdown(null)
  }, [pathname])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null)
      }
    }
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null)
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

  const isGroupActive = (group: TopNavGroup) =>
    group.matchPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur-xl">
        <nav
          ref={navRef}
          className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
          aria-label="主导航"
        >
          <Link
            to="/"
            className="flex items-center gap-2.5 shrink-0"
            aria-label="OnlyNail 首页"
            onClick={() => {
              setMobileOpen(false)
              setOpenDropdown(null)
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

          {/* 桌面端 5 项清晰主导航 */}
          <div className="hidden lg:flex items-center gap-1">
            {NAV_GROUPS.map((group) => {
              const active = isGroupActive(group)
              const hasDropdown = Boolean(group.children && group.children.length > 0)
              const isOpen = openDropdown === group.key

              const triggerClass = `inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition ${
                active || isOpen
                  ? 'bg-active-surface text-ink font-semibold'
                  : 'text-ink-muted hover:text-ink hover:bg-brand-bg'
              }`

              if (!hasDropdown && group.to) {
                return (
                  <Link
                    key={group.key}
                    to={group.to}
                    className={triggerClass}
                    aria-current={active ? 'page' : undefined}
                  >
                    <span>{group.label}</span>
                    {group.badge ? (
                      <span className="rounded-full bg-brand-bg border border-line px-1.5 py-0.5 text-[10px] font-semibold text-ink leading-none">
                        {group.badge}
                      </span>
                    ) : null}
                  </Link>
                )
              }

              return (
                <div
                  key={group.key}
                  className="relative"
                  onMouseEnter={() => setOpenDropdown(group.key)}
                  onMouseLeave={() => setOpenDropdown((cur) => (cur === group.key ? null : cur))}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenDropdown(isOpen ? null : group.key)}
                    className={triggerClass}
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      size={13}
                      className={`transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {isOpen && group.children && (
                    <div className="absolute left-0 top-full pt-2 w-72 z-50">
                      <div className="rounded-2xl border border-line bg-surface p-2 shadow-lg">
                        {group.children.map((item) => {
                          const itemActive = pathname === item.to
                          return (
                            <Link
                              key={item.to}
                              to={item.to}
                              onClick={() => setOpenDropdown(null)}
                              className={`block rounded-xl px-3.5 py-2.5 transition ${
                                itemActive
                                  ? 'bg-active-surface text-ink'
                                  : 'hover:bg-brand-bg text-ink'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-ink">{item.label}</span>
                                {item.badge ? (
                                  <span className="rounded-full bg-brand-bg border border-line px-1.5 py-0.5 text-[10px] font-semibold text-ink leading-none">
                                    {item.badge}
                                  </span>
                                ) : null}
                              </div>
                              {item.desc ? (
                                <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                                  {item.desc}
                                </p>
                              ) : null}
                            </Link>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={CREATOR_CENTER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-brand-bg"
            >
              <span>美甲师后台</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false)
                setScanOpen(true)
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-3.5 sm:px-4 py-1.5 text-xs font-semibold text-inverse transition hover:bg-action-pressed active:scale-[0.98]"
            >
              <QrCode size={14} aria-hidden="true" />
              <span>扫码免费用</span>
            </button>
            <button
              type="button"
              className="inline-flex lg:hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink hover:bg-brand-bg"
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation"
              aria-label={mobileOpen ? '关闭菜单' : '打开菜单'}
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </nav>

        {/* 移动端分组抽屉 */}
        {mobileOpen && (
          <div
            id="mobile-navigation"
            className="lg:hidden border-t border-line bg-surface px-4 pb-5 pt-3 shadow-lg max-h-[82vh] overflow-y-auto"
          >
            <div className="space-y-3">
              {NAV_GROUPS.map((group) => {
                const active = isGroupActive(group)
                if (!group.children && group.to) {
                  return (
                    <Link
                      key={group.key}
                      to={group.to}
                      onClick={() => setMobileOpen(false)}
                      className={`flex min-h-[44px] items-center justify-between rounded-xl px-3.5 text-sm font-semibold transition ${
                        active
                          ? 'bg-active-surface text-ink'
                          : 'text-ink hover:bg-brand-bg'
                      }`}
                    >
                      <span>{group.label}</span>
                      {group.badge ? (
                        <span className="rounded-full bg-brand-bg border border-line px-2 py-0.5 text-[11px] font-semibold text-ink">
                          {group.badge}
                        </span>
                      ) : null}
                    </Link>
                  )
                }

                return (
                  <div key={group.key} className="rounded-2xl border border-line bg-brand-bg/60 p-2.5">
                    <div className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                      {group.label}
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      {group.children?.map((item) => {
                        const itemActive = pathname === item.to
                        return (
                          <Link
                            key={item.to}
                            to={item.to}
                            onClick={() => setMobileOpen(false)}
                            className={`flex min-h-[40px] items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                              itemActive
                                ? 'bg-surface text-ink font-semibold border border-line'
                                : 'text-ink-muted hover:bg-surface hover:text-ink'
                            }`}
                          >
                            <span>{item.label}</span>
                            {item.badge ? (
                              <span className="rounded-full bg-surface border border-line px-2 py-0.5 text-[10px] font-semibold text-ink">
                                {item.badge}
                              </span>
                            ) : null}
                          </Link>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-line pt-4">
              <a
                href={CREATOR_CENTER_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-ink"
                onClick={() => setMobileOpen(false)}
              >
                美甲师后台
                <ArrowUpRight size={13} />
              </a>
              <Link
                to="/register"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-line bg-brand-bg px-4 text-xs font-semibold text-ink"
                onClick={() => setMobileOpen(false)}
              >
                网页版注册
              </Link>
            </div>
          </div>
        )}
      </header>

      {scanOpen && (
        <ScanQrModal
          type="try"
          onClose={() => setScanOpen(false)}
        />
      )}
    </>
  )
}
