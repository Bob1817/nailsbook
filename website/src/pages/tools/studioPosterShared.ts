export type PosterThemeKey =
  | 'minimal-white'
  | 'oat-cream'
  | 'sakura-soft'
  | 'vintage-emerald'
  | 'festive-red'

export interface PosterTheme {
  key: PosterThemeKey
  name: string
  desc: string
  symbol: string
  bg: string
  cardBg: string
  softBg: string
  border: string
  ink: string
  muted: string
  accent: string
  accentText: string
  badgeBg: string
  badgeText: string
  dangerBg: string
  dangerText: string
  warnBg: string
  warnText: string
  okBg: string
  okText: string
}

export const POSTER_THEMES: PosterTheme[] = [
  {
    key: 'minimal-white',
    name: '极简黑白画廊',
    desc: '高级克制 · 现代工作室',
    symbol: '✦',
    bg: '#F5F5F7',
    cardBg: '#FFFFFF',
    softBg: '#F4F4F6',
    border: '#1D1D1F',
    ink: '#1D1D1F',
    muted: '#6E6E73',
    accent: '#1D1D1F',
    accentText: '#FFFFFF',
    badgeBg: '#1D1D1F',
    badgeText: '#FFFFFF',
    dangerBg: '#FEE2E2',
    dangerText: '#B91C1C',
    warnBg: '#FEF3C7',
    warnText: '#B45309',
    okBg: '#ECFDF5',
    okText: '#047857',
  },
  {
    key: 'oat-cream',
    name: '法式燕麦奶油',
    desc: '温柔质感 · 日系私定',
    symbol: '❖',
    bg: '#F2EDE4',
    cardBg: '#FAF9F6',
    softBg: '#EFE9DF',
    border: '#C8B9A6',
    ink: '#2C2621',
    muted: '#7A6F64',
    accent: '#8B5E3C',
    accentText: '#FFFFFF',
    badgeBg: '#8B5E3C',
    badgeText: '#FFFFFF',
    dangerBg: '#FDE8E8',
    dangerText: '#B91C1C',
    warnBg: '#FEF3C7',
    warnText: '#A16207',
    okBg: '#ECFDF5',
    okText: '#047857',
  },
  {
    key: 'sakura-soft',
    name: '日系柔粉手作',
    desc: '温柔显白 · 甜美客群',
    symbol: '✿',
    bg: '#FAECEE',
    cardBg: '#FFFFFF',
    softBg: '#FDF3F5',
    border: '#D98A96',
    ink: '#2E1F23',
    muted: '#7D6067',
    accent: '#B42332',
    accentText: '#FFFFFF',
    badgeBg: '#FCE3E7',
    badgeText: '#B42332',
    dangerBg: '#FEE2E2',
    dangerText: '#B42332',
    warnBg: '#FEF3C7',
    warnText: '#B45309',
    okBg: '#ECFDF5',
    okText: '#047857',
  },
  {
    key: 'vintage-emerald',
    name: '复古墨绿金奢',
    desc: '典雅轻奢 · 高客单沙龙',
    symbol: '⚜',
    bg: '#162821',
    cardBg: '#1D2F27',
    softBg: '#243A31',
    border: '#D4A843',
    ink: '#F8F5EE',
    muted: '#B5C4BC',
    accent: '#D4A843',
    accentText: '#162821',
    badgeBg: '#2B4A3D',
    badgeText: '#F4CE6A',
    dangerBg: '#4C1D24',
    dangerText: '#FCA5A5',
    warnBg: '#453411',
    warnText: '#FCD34D',
    okBg: '#153F30',
    okText: '#6EE7B7',
  },
  {
    key: 'festive-red',
    name: '暖红节庆限定',
    desc: '元旦春节 · 活动放假',
    symbol: '✺',
    bg: '#FDF2F0',
    cardBg: '#FFFDFB',
    softBg: '#FCE8E4',
    border: '#B92B27',
    ink: '#2B1615',
    muted: '#7C5450',
    accent: '#B92B27',
    accentText: '#FFF8EC',
    badgeBg: '#B92B27',
    badgeText: '#FFF8EC',
    dangerBg: '#FEE2E2',
    dangerText: '#B91C1C',
    warnBg: '#FEF3C7',
    warnText: '#B45309',
    okBg: '#ECFDF5',
    okText: '#047857',
  },
]

export function getPosterTheme(key: PosterThemeKey): PosterTheme {
  return POSTER_THEMES.find((t) => t.key === key) || POSTER_THEMES[0]
}

export interface StudioProfile {
  shopName: string
  artistName: string
  wechatId: string
  phone: string
  address: string
  qrDataUrl: string
  showWatermark: boolean
}

export const STUDIO_PROFILE_STORAGE_KEY = 'onlynail_studio_profile_v1'

export const DEFAULT_STUDIO_PROFILE: StudioProfile = {
  shopName: '我的独立美甲工作室',
  artistName: '',
  wechatId: '',
  phone: '',
  address: '预约制 · 提前微信沟通时间',
  qrDataUrl: '',
  showWatermark: true,
}

export function loadStudioProfile(): StudioProfile {
  try {
    const raw = localStorage.getItem(STUDIO_PROFILE_STORAGE_KEY)
    if (!raw) return DEFAULT_STUDIO_PROFILE
    const parsed = JSON.parse(raw)
    return {
      shopName: typeof parsed.shopName === 'string' ? parsed.shopName : DEFAULT_STUDIO_PROFILE.shopName,
      artistName: typeof parsed.artistName === 'string' ? parsed.artistName : '',
      wechatId: typeof parsed.wechatId === 'string' ? parsed.wechatId : '',
      phone: typeof parsed.phone === 'string' ? parsed.phone : '',
      address: typeof parsed.address === 'string' ? parsed.address : DEFAULT_STUDIO_PROFILE.address,
      qrDataUrl: typeof parsed.qrDataUrl === 'string' ? parsed.qrDataUrl : '',
      showWatermark: typeof parsed.showWatermark === 'boolean' ? parsed.showWatermark : true,
    }
  } catch {
    return DEFAULT_STUDIO_PROFILE
  }
}

export function saveStudioProfile(profile: StudioProfile): void {
  try {
    localStorage.setItem(STUDIO_PROFILE_STORAGE_KEY, JSON.stringify(profile))
  } catch {
    // 忽略本地存储配额异常
  }
}

export const CANVAS_FONT_SANS =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'

export function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null)
      return
    }
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

export function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4,
): string[] {
  const paragraphs = String(text || '').split('\n')
  const lines: string[] = []
  for (const para of paragraphs) {
    let current = ''
    for (const ch of para) {
      const test = current + ch
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current)
        current = ch
        if (lines.length >= maxLines) break
      } else {
        current = test
      }
    }
    if (current && lines.length < maxLines) {
      lines.push(current)
    }
    if (lines.length >= maxLines) break
  }
  return lines
}

export async function drawStudioFooter(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number
    y: number
    width: number
    theme: PosterTheme
    profile: StudioProfile
    qrLabel?: string
  },
): Promise<number> {
  const { x, y, width, theme, profile, qrLabel = '微信扫码预约' } = opts
  const qrSize = profile.qrDataUrl ? 124 : 0
  const boxHeight = qrSize > 0 ? 164 : 118

  drawRoundedRect(ctx, x, y, width, boxHeight, 20)
  ctx.fillStyle = theme.softBg
  ctx.fill()

  const textX = x + 26
  const textMaxW = qrSize > 0 ? width - qrSize - 70 : width - 52

  ctx.textAlign = 'left'
  ctx.fillStyle = theme.ink
  ctx.font = `700 26px ${CANVAS_FONT_SANS}`
  const titleText = profile.shopName.trim() || '我的独立美甲工作室'
  ctx.fillText(titleText.slice(0, 22), textX, y + 44)

  const contactParts: string[] = []
  if (profile.artistName.trim()) contactParts.push(`美甲师：${profile.artistName.trim()}`)
  if (profile.wechatId.trim()) contactParts.push(`微信：${profile.wechatId.trim()}`)
  if (profile.phone.trim()) contactParts.push(`电话：${profile.phone.trim()}`)

  ctx.fillStyle = theme.muted
  ctx.font = `500 20px ${CANVAS_FONT_SANS}`
  const line1 = contactParts.join('  ·  ') || '欢迎微信咨询预约档期'
  const wrapped1 = wrapCanvasText(ctx, line1, textMaxW, 2)
  wrapped1.forEach((line, idx) => {
    ctx.fillText(line, textX, y + 80 + idx * 28)
  })

  if (profile.address.trim()) {
    ctx.font = `400 18px ${CANVAS_FONT_SANS}`
    const wrappedAddr = wrapCanvasText(ctx, profile.address.trim(), textMaxW, 1)
    if (wrappedAddr[0]) {
      ctx.fillText(wrappedAddr[0], textX, y + (wrapped1.length > 1 ? 136 : 112))
    }
  }

  if (profile.qrDataUrl) {
    const qrImg = await loadHtmlImage(profile.qrDataUrl)
    const qrX = x + width - qrSize - 22
    const qrY = y + 14
    drawRoundedRect(ctx, qrX - 6, qrY - 6, qrSize + 12, qrSize + 12, 12)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    if (qrImg) {
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize)
    }
    ctx.textAlign = 'center'
    ctx.fillStyle = theme.muted
    ctx.font = `500 14px ${CANVAS_FONT_SANS}`
    ctx.fillText(qrLabel, qrX + qrSize / 2, qrY + qrSize + 20)
  }

  if (profile.showWatermark) {
    ctx.textAlign = 'center'
    ctx.fillStyle = theme.muted
    ctx.globalAlpha = 0.65
    ctx.font = `400 15px ${CANVAS_FONT_SANS}`
    ctx.fillText('OnlyNail 独立美甲师免费工具生成 · 微信搜 OnlyNail 小程序在线预约', x + width / 2, y + boxHeight + 34)
    ctx.globalAlpha = 1
    return boxHeight + 48
  }

  return boxHeight + 16
}

export function printPosterImage(dataUrl: string, title: string): void {
  if (!dataUrl || typeof window === 'undefined') return
  const win = window.open('', '_blank', 'width=900,height=1000')
  if (!win) {
    alert('浏览器拦截了打印弹窗，请先保存高清 PNG 图片后打印')
    return
  }
  win.document.write(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    @page { margin: 8mm; }
    body { margin: 0; display: flex; justify-content: center; align-items: flex-start; background: #fff; }
    img { max-width: 100%; max-height: 96vh; object-fit: contain; display: block; }
  </style>
</head>
<body>
  <img src="${dataUrl}" alt="${title}" onload="setTimeout(function(){ window.print(); }, 180);" />
</body>
</html>`)
  win.document.close()
}
