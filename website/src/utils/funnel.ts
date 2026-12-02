export type FunnelEventType =
  | 'home_view'
  | 'register_view'
  | 'guest_enter'
  | 'register_submit'

const VISITOR_STORAGE_KEY = 'onlynail_funnel_visitor_id'
const CHANNEL_STORAGE_KEY = 'onlynail_funnel_source_channel'

function generateVisitorId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `web_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`
  }
  return `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}

function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return ''
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY)
    if (existing) return existing
    const next = generateVisitorId()
    window.localStorage.setItem(VISITOR_STORAGE_KEY, next)
    return next
  } catch {
    return generateVisitorId()
  }
}

function detectSourceChannel(): string {
  if (typeof window === 'undefined') return 'direct'
  try {
    const params = new URLSearchParams(window.location.search)
    const utm = (params.get('utm_source') || params.get('from') || params.get('channel') || '').trim().toLowerCase()
    let channel = ''
    if (utm) {
      if (utm.includes('douyin') || utm.includes('dy')) channel = 'douyin'
      else if (utm.includes('xhs') || utm.includes('xiaohongshu') || utm.includes('red')) channel = 'xiaohongshu'
      else if (utm.includes('wechat') || utm.includes('wx') || utm.includes('mp')) channel = 'wechat'
      else if (utm.includes('baidu') || utm.includes('google') || utm.includes('bing') || utm.includes('search')) channel = 'search'
      else channel = 'other'
    } else if (document.referrer) {
      const ref = document.referrer.toLowerCase()
      if (ref.includes('douyin')) channel = 'douyin'
      else if (ref.includes('xiaohongshu') || ref.includes('xhscdn')) channel = 'xiaohongshu'
      else if (ref.includes('weixin') || ref.includes('wechat')) channel = 'wechat'
      else if (ref.includes('baidu.com') || ref.includes('google.') || ref.includes('bing.com') || ref.includes('sogou.com')) channel = 'search'
    }

    if (channel) {
      window.sessionStorage.setItem(CHANNEL_STORAGE_KEY, channel)
      return channel
    }
    return window.sessionStorage.getItem(CHANNEL_STORAGE_KEY) || 'direct'
  } catch {
    return 'direct'
  }
}

export function trackFunnelEvent(eventType: FunnelEventType, pagePath?: string): void {
  if (typeof window === 'undefined') return
  const visitorId = getOrCreateVisitorId()
  if (!visitorId) return

  const payload = JSON.stringify({
    visitorId,
    eventType,
    platform: 'website',
    sourceChannel: detectSourceChannel(),
    pagePath: pagePath || window.location.pathname,
  })

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' })
      if (navigator.sendBeacon('/api/public/funnel-events', blob)) {
        return
      }
    }
    void fetch('/api/public/funnel-events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {})
  } catch {
    // Silent failure: tracking must never affect user flow
  }
}
