const REPORT_ENDPOINT = '/api/public/error-reports'
const reportedKeys = new Set<string>()
let initialized = false
let pageUnloading = false

interface WebsiteErrorPayload {
  source: 'website'
  errorType: 'resource_error' | 'js_error' | 'unhandled_rejection'
  message: string
  stack?: string
  route?: string
  method?: string
  statusCode?: number
  userRole?: string
  deviceInfo?: string
  networkType?: string
}

function getDeviceInfo(): string {
  try {
    const nav = navigator as Navigator & {
      connection?: { effectiveType?: string }
    }
    return JSON.stringify({
      userAgent: navigator.userAgent,
      language: navigator.language,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      dpr: window.devicePixelRatio || 1,
      href: window.location.href,
      effectiveType: nav.connection?.effectiveType || undefined,
    })
  } catch {
    return ''
  }
}

function getNetworkType(): string | undefined {
  try {
    const nav = navigator as Navigator & {
      connection?: { effectiveType?: string }
    }
    return nav.connection?.effectiveType || (navigator.onLine ? 'online' : 'offline')
  } catch {
    return undefined
  }
}

function sendErrorReport(payload: WebsiteErrorPayload): void {
  if (typeof window === 'undefined') return
  const dedupeKey = `${payload.errorType}|${payload.route || ''}|${payload.message.slice(0, 140)}`
  if (reportedKeys.has(dedupeKey)) return
  reportedKeys.add(dedupeKey)
  if (reportedKeys.size > 100) {
    reportedKeys.clear()
  }

  const body = JSON.stringify({
    ...payload,
    route: payload.route || `${window.location.pathname}${window.location.search}`,
    userRole: payload.userRole || 'guest',
    deviceInfo: payload.deviceInfo || getDeviceInfo(),
    networkType: payload.networkType || getNetworkType(),
  })

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' })
      if (navigator.sendBeacon(REPORT_ENDPOINT, blob)) {
        return
      }
    }
  } catch {
    // Fallback to fetch below
  }

  try {
    void fetch(REPORT_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {})
  } catch {
    // Ignore monitoring transport errors
  }
}

function isFirstPartyResourceUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof window === 'undefined') return false
  if (rawUrl.startsWith('/') && !rawUrl.startsWith('//')) return true
  try {
    const parsed = new URL(rawUrl, window.location.origin)
    return parsed.origin === window.location.origin
  } catch {
    return false
  }
}

export function reportWebsiteResourceError(params: {
  url: string
  tagName?: string
  alt?: string
  reason?: string
}): void {
  const tag = (params.tagName || 'IMG').toUpperCase()
  const url = String(params.url || '').trim()
  if (!url) return
  if (!isFirstPartyResourceUrl(url)) return
  const altSuffix = params.alt ? ` (${params.alt})` : ''
  const reasonSuffix = params.reason ? ` - ${params.reason}` : ''
  sendErrorReport({
    source: 'website',
    errorType: 'resource_error',
    message: `官网静态资源加载失败 [${tag}] ${url}${altSuffix}${reasonSuffix}`,
    route: typeof window !== 'undefined' ? window.location.pathname : '/',
    method: 'GET',
  })
}

function scanBrokenImages(): void {
  if (typeof document === 'undefined' || pageUnloading || navigator.onLine === false) return
  const images = document.querySelectorAll('img')
  images.forEach((img) => {
    const src = img.currentSrc || img.getAttribute('src') || ''
    if (!src || src.startsWith('data:')) return
    const fallbackSrc = img.dataset.fallbackSrc
    if (fallbackSrc && img.getAttribute('src') !== fallbackSrc) return
    if (img.complete && img.naturalWidth === 0) {
      reportWebsiteResourceError({
        url: src,
        tagName: 'IMG',
        alt: img.alt || undefined,
        reason: 'naturalWidth=0',
      })
    }
  })
}

export function initWebsiteErrorMonitor(): void {
  if (typeof window === 'undefined' || initialized) return
  initialized = true

  window.addEventListener('beforeunload', () => {
    pageUnloading = true
  })
  window.addEventListener('pagehide', () => {
    pageUnloading = true
  })
  window.addEventListener('pageshow', () => {
    pageUnloading = false
  })

  // Capture phase is mandatory because resource load errors (<img>, <script>, <link>) do not bubble.
  window.addEventListener(
    'error',
    (event: Event) => {
      const target = event.target as HTMLElement | null
      if (target && target !== (window as unknown as EventTarget) && 'tagName' in target) {
        const tagName = String(target.tagName || '').toUpperCase()
        if (['IMG', 'SCRIPT', 'LINK', 'VIDEO', 'AUDIO', 'SOURCE'].includes(tagName)) {
          if (pageUnloading || navigator.onLine === false) {
            return
          }
          if (tagName === 'IMG') {
            const imgEl = target as HTMLImageElement
            const fallbackSrc = imgEl.dataset?.fallbackSrc
            if (fallbackSrc && imgEl.getAttribute('src') !== fallbackSrc) {
              return
            }
          }
          const url =
            (target as HTMLImageElement).currentSrc ||
            (target as HTMLImageElement).src ||
            (target as HTMLLinkElement).href ||
            target.getAttribute('src') ||
            target.getAttribute('href') ||
            ''
          if (url && !url.includes(REPORT_ENDPOINT)) {
            reportWebsiteResourceError({
              url,
              tagName,
              alt: (target as HTMLImageElement).alt || undefined,
            })
          }
          return
        }
      }

      const errEvent = event as ErrorEvent
      if (errEvent.message) {
        sendErrorReport({
          source: 'website',
          errorType: 'js_error',
          message: errEvent.message,
          stack: errEvent.error?.stack || `${errEvent.filename || ''}:${errEvent.lineno || 0}:${errEvent.colno || 0}`,
        })
      }
    },
    true,
  )

  window.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
    const reason = event.reason
    const message =
      reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
          ? reason
          : JSON.stringify(reason || 'Unhandled promise rejection')
    sendErrorReport({
      source: 'website',
      errorType: 'unhandled_rejection',
      message: message || 'Unhandled promise rejection',
      stack: reason instanceof Error ? reason.stack : undefined,
    })
  })

  // Catch images that already failed during SSR HTML parse before JS hydration ran.
  if (document.readyState === 'complete') {
    window.setTimeout(scanBrokenImages, 300)
  } else {
    window.addEventListener('load', () => window.setTimeout(scanBrokenImages, 300), { once: true })
  }
}
