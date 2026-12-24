import { useEffect, useState } from 'react'
import { Menu, X, QrCode, ArrowUpRight } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import ScanQrModal from './ScanQrModal'

const SECTION_IDS = ['features', 'workflow', 'flagship', 'pricing']
const HEADER_OFFSET = 120
const CREATOR_CENTER_URL = import.meta.env.VITE_CREATOR_URL || 'https://tech.lunails.cn'

interface NavLinkItem {
  href: string
  label: string
  sectionId?: string
  badge?: string
}

export default function NavBar() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [activeSection, setActiveSection] = useState<string>('')

  const links: NavLinkItem[] = [
    { href: '/#features', label: '核心功能', sectionId: 'features' },
    { href: '/assistant', label: '美甲师助手', badge: 'AI' },
    { href: '/quote', label: '报价试算', badge: '免费' },
    { href: '/demo', label: '在线演示' },
    { href: '/#pricing', label: '版本价格', sectionId: 'pricing' },
    { href: '/guides', label: '经营指南' },
    { href: '/manual', label: '用户手册' },
  ]

  useEffect(() => {
    if (pathname !== '/') {
      setActiveSection('')
      return
    }

    let ticking = false
    const handleScroll = () => {
      if (ticking) return
      ticking = true
      window.requestAnimationFrame(() => {
        let current = ''

        for (const id of SECTION_IDS) {
          const el = document.getElementById(id)
          if (!el) continue
          const rect = el.getBoundingClientRect()
          if (rect.top <= HEADER_OFFSET && rect.bottom > HEADER_OFFSET) {
            current = id
            break
          }
        }

        if (
          !current &&
          window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 60
        ) {
          current = 'pricing'
        }

        setActiveSection(current)
        ticking = false
      })
    }

    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [pathname])

  const isLinkActive = (link: NavLinkItem) => {
    if (pathname === '/') {
      return link.sectionId ? activeSection === link.sectionId : false
    }
    if (link.href === '/guides') {
      return pathname === '/guides' || pathname.startsWith('/guides/')
    }
    if (link.href === '/manual') {
      return pathname === '/manual' || pathname.startsWith('/manual/')
    }
    return pathname === link.href
  }

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
    sectionId?: string
  ) => {
    if (pathname === '/' && sectionId) {
      e.preventDefault()
      const el = document.getElementById(sectionId)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' })
        window.history.pushState(null, '', href)
        setActiveSection(sectionId)
      }
    }
    setOpen(false)
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur-xl">
        <nav
          className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
          aria-label="主导航"
        >
          <Link
            to="/"
            className="flex items-center gap-2.5 shrink-0"
            aria-label="OnlyNail 首页"
            onClick={() => {
              setOpen(false)
              if (pathname === '/') {
                window.scrollTo({ top: 0, behavior: 'smooth' })
                setActiveSection('')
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

          <div className="hidden lg:flex items-center gap-1">
            {links.map((link) => {
              const active = isLinkActive(link)
              const baseClass = `inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition ${
                active
                  ? 'bg-active-surface text-ink font-semibold'
                  : 'text-ink-muted hover:text-ink hover:bg-brand-bg'
              }`
              return link.href.startsWith('/#') ? (
                <a
                  key={link.href}
                  href={link.href}
                  className={baseClass}
                  aria-current={active ? 'page' : undefined}
                  onClick={(e) => handleNavClick(e, link.href, link.sectionId)}
                >
                  <span>{link.label}</span>
                </a>
              ) : (
                <Link
                  key={link.href}
                  to={link.href}
                  className={baseClass}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setOpen(false)}
                >
                  <span>{link.label}</span>
                  {link.badge ? (
                    <span className="rounded-full bg-brand-bg border border-line px-1.5 py-0.5 text-[10px] font-semibold text-ink leading-none">
                      {link.badge}
                    </span>
                  ) : null}
                </Link>
              )
            })}
          </div>

          <div className="flex items-center gap-2">
            <a
              href={CREATOR_CENTER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex min-h-[38px] items-center gap-1 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-brand-bg"
            >
              美甲师后台
              <ArrowUpRight size={13} />
            </a>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                setScanOpen(true)
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-ink px-4 py-1.5 text-xs font-semibold text-inverse transition hover:bg-action-pressed active:scale-[0.98]"
            >
              <QrCode size={14} />
              <span>扫码免费用</span>
            </button>
            <button
              type="button"
              className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink hover:bg-brand-bg"
              aria-expanded={open}
              aria-controls="mobile-navigation"
              aria-label={open ? '关闭菜单' : '打开菜单'}
              onClick={() => setOpen(!open)}
            >
              {open ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </nav>

        {open && (
          <div
            id="mobile-navigation"
            className="lg:hidden border-t border-line bg-surface px-4 pb-5 pt-3 shadow-lg"
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false)
            }}
          >
            <div className="flex flex-col gap-1">
              {links.map((link) => {
                const active = isLinkActive(link)
                const itemClass = `flex min-h-[44px] items-center justify-between rounded-xl px-3.5 text-sm font-medium transition ${
                  active ? 'bg-active-surface text-ink font-semibold' : 'text-ink-muted hover:bg-brand-bg hover:text-ink'
                }`
                return link.href.startsWith('/#') ? (
                  <a
                    key={link.href}
                    href={link.href}
                    className={itemClass}
                    aria-current={active ? 'page' : undefined}
                    onClick={(e) => handleNavClick(e, link.href, link.sectionId)}
                  >
                    <span>{link.label}</span>
                  </a>
                ) : (
                  <Link
                    key={link.href}
                    to={link.href}
                    className={itemClass}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setOpen(false)}
                  >
                    <span>{link.label}</span>
                    {link.badge ? (
                      <span className="rounded-full bg-brand-bg border border-line px-2 py-0.5 text-[11px] font-semibold text-ink">
                        {link.badge}
                      </span>
                    ) : null}
                  </Link>
                )
              })}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-line pt-4">
              <a
                href={CREATOR_CENTER_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-ink"
                onClick={() => setOpen(false)}
              >
                美甲师后台
                <ArrowUpRight size={13} />
              </a>
              <Link
                to="/register"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-line bg-brand-bg px-4 text-xs font-semibold text-ink"
                onClick={() => setOpen(false)}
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
