import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, Image as ImageIcon, RotateCcw, Sparkles } from 'lucide-react'
import ToolsLayout from '../../components/ToolsLayout'
import { Meta } from '../../components/Meta'
import { StudioIdentityCard } from './StudioIdentityCard'
import { PosterPreviewModal } from './PosterPreviewModal'
import {
  CANVAS_FONT_SANS,
  POSTER_THEMES,
  drawRoundedRect,
  drawStudioFooter,
  getPosterTheme,
  loadStudioProfile,
  saveStudioProfile,
  wrapCanvasText,
  type PosterThemeKey,
  type StudioProfile,
} from './studioPosterShared'

type ScheduleMode = 'calendar' | 'holiday'
type DayStatus = 'open' | 'few' | 'full' | 'rest'

const STATUS_CYCLE: DayStatus[] = ['open', 'few', 'full', 'rest']
const STATUS_LABELS: Record<DayStatus, string> = {
  open: '可约',
  few: '余少量',
  full: '已约满',
  rest: '店休',
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

const HOLIDAY_PRESETS = [
  {
    name: '元旦闭店 3 天',
    title: '元旦放假闭店通知',
    badge: 'HOLIDAY NOTICE · 节假日公告',
    restRange: '1 月 1 日 — 1 月 3 日（共 3 天）',
    reopenDate: '1 月 4 日（周日）起正常营业接单',
    message:
      '元旦假期小店休息 3 天，期间不安排到店服务。微信消息看到会陆续回复，想约节后档期的姐妹可以先留言告诉我心仪款式和时间，开工第一时间帮您锁档～',
    greeting: '祝各位姐妹新年快乐，指尖闪耀一整年 ✨',
  },
  {
    name: '春节放假公告',
    title: '春节闭店休假公告',
    badge: 'SPRING FESTIVAL · 春节通知',
    restRange: '腊月二十九 — 正月初六',
    reopenDate: '正月初七起恢复正常预约',
    message:
      '感谢各位姐妹一整年的信任与陪伴！春节期间闭店休息，节前档期已全部约满。节后恢复接单后可随时微信预约，提前祝大家新春大吉、平安喜乐！',
    greeting: '新年新美甲，来年继续美美相见 🧧',
  },
  {
    name: '外出进修暂停',
    title: '外出进修 · 暂停接单通知',
    badge: 'STUDIO NOTICE · 营业调整',
    restRange: '本月 15 日 — 17 日（共 3 天）',
    reopenDate: '本月 18 日起恢复正常接单',
    message:
      '为了给姐妹们带来更好看的新款和更稳的建构持久度，这三天外出进修学习新课程，暂时不接单哦～返程后立刻上新色板，欢迎提前微信约档！',
    greeting: '学成归来，给大家解锁更多神仙新款 💅',
  },
  {
    name: '节后恢复接单',
    title: '小店已恢复正常接单啦',
    badge: 'OPEN FOR BOOKING · 开工大吉',
    restRange: '每日接单时段：10:00 / 13:30 / 16:30 / 19:30',
    reopenDate: '即日起可预约本周及下周空档',
    message:
      '假期结束，元气开工！新到一批春夏显白冰透色和晶石猫眼，预约制一对一精细服务，需要卸甲或带图做款的姐妹记得提前微信发图沟通哦～',
    greeting: '开工大吉，欢迎姐妹们来换新美甲 🌸',
  },
]

function getMonthMeta(year: number, month: number) {
  const firstDay = new Date(year, month - 1, 1)
  const daysInMonth = new Date(year, month, 0).getDate()
  // 周一为 0，周日为 6
  const startOffset = (firstDay.getDay() + 6) % 7
  return { daysInMonth, startOffset }
}

export default function SchedulePosterPage() {
  const [profile, setProfile] = useState<StudioProfile>(() => loadStudioProfile())
  const [mode, setMode] = useState<ScheduleMode>('calendar')
  const [themeKey, setThemeKey] = useState<PosterThemeKey>('oat-cream')

  // 日历模式状态（默认指向下个月，如 2027-01）
  const now = useMemo(() => new Date(), [])
  const defaultYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear()
  const defaultMonth = now.getMonth() === 11 ? 1 : now.getMonth() + 2
  const [year, setYear] = useState<number>(defaultYear)
  const [month, setMonth] = useState<number>(defaultMonth)
  const [dayMap, setDayMap] = useState<Record<number, DayStatus>>({
    1: 'rest',
    2: 'rest',
    3: 'rest',
  })
  const [calendarTitle, setCalendarTitle] = useState<string>(`${defaultMonth} 月美甲可约排期表`)
  const [timeSlots, setTimeSlots] = useState<string>('每日可约时段：10:00 / 13:30 / 16:30 / 19:30')
  const [calendarNote, setCalendarNote] = useState<string>(
    '预约制一对一服务，临时改期请提前 2 小时告知，感谢理解～',
  )

  // 放假公告模式状态
  const [holidayTitle, setHolidayTitle] = useState<string>(HOLIDAY_PRESETS[0].title)
  const [holidayBadge, setHolidayBadge] = useState<string>(HOLIDAY_PRESETS[0].badge)
  const [restRange, setRestRange] = useState<string>(HOLIDAY_PRESETS[0].restRange)
  const [reopenDate, setReopenDate] = useState<string>(HOLIDAY_PRESETS[0].reopenDate)
  const [holidayMessage, setHolidayMessage] = useState<string>(HOLIDAY_PRESETS[0].message)
  const [holidayGreeting, setHolidayGreeting] = useState<string>(HOLIDAY_PRESETS[0].greeting)

  // 导出弹窗状态
  const [modalOpen, setModalOpen] = useState(false)
  const [rendering, setRendering] = useState(false)
  const [posterUrl, setPosterUrl] = useState('')

  useEffect(() => {
    saveStudioProfile(profile)
  }, [profile])

  const theme = getPosterTheme(themeKey)
  const { daysInMonth, startOffset } = useMemo(() => getMonthMeta(year, month), [year, month])

  const cycleDay = (day: number) => {
    setDayMap((prev) => {
      const cur = prev[day] || 'open'
      const next = STATUS_CYCLE[(STATUS_CYCLE.indexOf(cur) + 1) % STATUS_CYCLE.length]
      return { ...prev, [day]: next }
    })
  }

  const handleMonthChange = (nextMonth: number) => {
    setMonth(nextMonth)
    setCalendarTitle(`${nextMonth} 月美甲可约排期表`)
    setDayMap({})
  }

  const markWeekendsFew = () => {
    const next: Record<number, DayStatus> = { ...dayMap }
    for (let d = 1; d <= daysInMonth; d++) {
      const dow = new Date(year, month - 1, d).getDay()
      if ((dow === 0 || dow === 6) && (!next[d] || next[d] === 'open')) {
        next[d] = 'few'
      }
    }
    setDayMap(next)
  }

  const applyHolidayPreset = (preset: (typeof HOLIDAY_PRESETS)[number]) => {
    setHolidayTitle(preset.title)
    setHolidayBadge(preset.badge)
    setRestRange(preset.restRange)
    setReopenDate(preset.reopenDate)
    setHolidayMessage(preset.message)
    setHolidayGreeting(preset.greeting)
    if (preset.name.includes('元旦') || preset.name.includes('春节')) {
      setThemeKey('festive-red')
    }
  }

  const renderPoster = async () => {
    setModalOpen(true)
    setRendering(true)
    try {
      const width = 1080
      const height = 1440
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      // 背景底色
      ctx.fillStyle = theme.bg
      ctx.fillRect(0, 0, width, height)

      // 内框主卡
      const pad = 48
      const cardX = pad
      const cardY = pad
      const cardW = width - pad * 2
      const cardH = height - pad * 2
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 36)
      ctx.fillStyle = theme.cardBg
      ctx.fill()
      ctx.lineWidth = 3
      ctx.strokeStyle = theme.border
      ctx.stroke()

      const innerX = cardX + 54
      const innerW = cardW - 108

      if (mode === 'calendar') {
        // 顶部标签
        ctx.textAlign = 'left'
        ctx.fillStyle = theme.accent
        ctx.font = `700 22px ${CANVAS_FONT_SANS}`
        ctx.fillText(`${theme.symbol}  MONTHLY SCHEDULE · ${year}年${month}月`, innerX, cardY + 76)

        // 主标题
        ctx.fillStyle = theme.ink
        ctx.font = `800 54px ${CANVAS_FONT_SANS}`
        ctx.fillText((calendarTitle.trim() || `${month} 月美甲可约排期表`).slice(0, 16), innerX, cardY + 148)

        // 时段小条
        drawRoundedRect(ctx, innerX, cardY + 178, innerW, 56, 16)
        ctx.fillStyle = theme.softBg
        ctx.fill()
        ctx.fillStyle = theme.ink
        ctx.font = `600 22px ${CANVAS_FONT_SANS}`
        ctx.fillText(timeSlots.trim() || '预约制 · 微信沟通时间', innerX + 22, cardY + 214)

        // 图例
        const legendY = cardY + 274
        const legends: Array<{ status: DayStatus; bg: string; fg: string }> = [
          { status: 'open', bg: theme.okBg, fg: theme.okText },
          { status: 'few', bg: theme.warnBg, fg: theme.warnText },
          { status: 'full', bg: theme.softBg, fg: theme.muted },
          { status: 'rest', bg: theme.dangerBg, fg: theme.dangerText },
        ]
        legends.forEach((leg, i) => {
          const lx = innerX + i * 215
          drawRoundedRect(ctx, lx, legendY - 22, 185, 36, 18)
          ctx.fillStyle = leg.bg
          ctx.fill()
          ctx.textAlign = 'center'
          ctx.fillStyle = leg.fg
          ctx.font = `700 18px ${CANVAS_FONT_SANS}`
          ctx.fillText(`● ${STATUS_LABELS[leg.status]}`, lx + 92, legendY + 2)
        })

        // 星期表头
        const gridTop = cardY + 332
        const colGap = 12
        const colW = (innerW - colGap * 6) / 7
        WEEKDAYS.forEach((w, i) => {
          ctx.textAlign = 'center'
          ctx.fillStyle = i >= 5 ? theme.accent : theme.muted
          ctx.font = `700 22px ${CANVAS_FONT_SANS}`
          ctx.fillText(`周${w}`, innerX + i * (colW + colGap) + colW / 2, gridTop)
        })

        // 日期格子
        const totalCells = startOffset + daysInMonth
        const rows = Math.ceil(totalCells / 7)
        const cellH = rows >= 6 ? 94 : 108
        const rowGap = 12

        for (let d = 1; d <= daysInMonth; d++) {
          const cellIdx = startOffset + d - 1
          const row = Math.floor(cellIdx / 7)
          const col = cellIdx % 7
          const cx = innerX + col * (colW + colGap)
          const cy = gridTop + 20 + row * (cellH + rowGap)
          const st: DayStatus = dayMap[d] || 'open'

          let cellBg = theme.okBg
          let cellFg = theme.okText
          if (st === 'few') {
            cellBg = theme.warnBg
            cellFg = theme.warnText
          } else if (st === 'full') {
            cellBg = theme.softBg
            cellFg = theme.muted
          } else if (st === 'rest') {
            cellBg = theme.dangerBg
            cellFg = theme.dangerText
          }

          drawRoundedRect(ctx, cx, cy, colW, cellH, 16)
          ctx.fillStyle = cellBg
          ctx.fill()

          ctx.textAlign = 'center'
          ctx.fillStyle = st === 'full' ? theme.muted : theme.ink
          ctx.font = `800 30px ${CANVAS_FONT_SANS}`
          ctx.fillText(String(d), cx + colW / 2, cy + 44)

          ctx.fillStyle = cellFg
          ctx.font = `700 18px ${CANVAS_FONT_SANS}`
          ctx.fillText(STATUS_LABELS[st], cx + colW / 2, cy + cellH - 20)
        }

        // 预约说明
        const noteY = cardY + cardH - 305
        ctx.textAlign = 'left'
        ctx.fillStyle = theme.muted
        ctx.font = `500 20px ${CANVAS_FONT_SANS}`
        const noteLines = wrapCanvasText(ctx, `温馨提示：${calendarNote.trim()}`, innerW, 2)
        noteLines.forEach((line, idx) => {
          ctx.fillText(line, innerX, noteY + idx * 30)
        })

        await drawStudioFooter(ctx, {
          x: innerX,
          y: cardY + cardH - 228,
          width: innerW,
          theme,
          profile,
          qrLabel: '扫码约档期',
        })
      } else {
        // 放假 / 营业调整公告模式
        ctx.textAlign = 'center'
        drawRoundedRect(ctx, width / 2 - 220, cardY + 70, 440, 48, 24)
        ctx.fillStyle = theme.badgeBg
        ctx.fill()
        ctx.fillStyle = theme.badgeText
        ctx.font = `700 20px ${CANVAS_FONT_SANS}`
        ctx.fillText(holidayBadge.trim() || 'HOLIDAY NOTICE', width / 2, cardY + 101)

        // 主标题
        ctx.fillStyle = theme.ink
        ctx.font = `800 66px ${CANVAS_FONT_SANS}`
        const titleLines = wrapCanvasText(ctx, holidayTitle.trim() || '放假闭店通知', innerW, 2)
        titleLines.forEach((line, idx) => {
          ctx.fillText(line, width / 2, cardY + 210 + idx * 80)
        })

        // 日期高亮盒
        const boxY = cardY + (titleLines.length > 1 ? 335 : 275)
        drawRoundedRect(ctx, innerX, boxY, innerW, 230, 26)
        ctx.fillStyle = theme.softBg
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = theme.border
        ctx.stroke()

        ctx.textAlign = 'center'
        ctx.fillStyle = theme.muted
        ctx.font = `600 22px ${CANVAS_FONT_SANS}`
        ctx.fillText('休假 / 调整时间', width / 2, boxY + 54)

        ctx.fillStyle = theme.accent
        ctx.font = `800 40px ${CANVAS_FONT_SANS}`
        const restLines = wrapCanvasText(ctx, restRange.trim(), innerW - 60, 1)
        ctx.fillText(restLines[0] || '', width / 2, boxY + 114)

        ctx.fillStyle = theme.ink
        ctx.font = `600 24px ${CANVAS_FONT_SANS}`
        const reopenLines = wrapCanvasText(ctx, reopenDate.trim(), innerW - 60, 1)
        ctx.fillText(reopenLines[0] || '', width / 2, boxY + 178)

        // 详细正文
        const msgY = boxY + 295
        ctx.textAlign = 'left'
        ctx.fillStyle = theme.ink
        ctx.font = `500 27px ${CANVAS_FONT_SANS}`
        const msgLines = wrapCanvasText(ctx, holidayMessage.trim(), innerW, 6)
        msgLines.forEach((line, idx) => {
          ctx.fillText(line, innerX, msgY + idx * 46)
        })

        // 底部祝福语
        if (holidayGreeting.trim()) {
          const greetY = cardY + cardH - 300
          ctx.textAlign = 'center'
          ctx.fillStyle = theme.accent
          ctx.font = `700 26px ${CANVAS_FONT_SANS}`
          ctx.fillText(holidayGreeting.trim().slice(0, 28), width / 2, greetY)
        }

        await drawStudioFooter(ctx, {
          x: innerX,
          y: cardY + cardH - 228,
          width: innerW,
          theme,
          profile,
          qrLabel: '提前约节后档期',
        })
      }

      setPosterUrl(canvas.toDataURL('image/png'))
    } finally {
      setRendering(false)
    }
  }

  return (
    <ToolsLayout activeTool="schedule">
      <Meta
        title="美甲排期日历 & 放假公告生成器 — 免费做可约时间表与闭店通知图"
        description="免登录免费制作美甲月度可约排期日历与元旦/春节放假闭店公告，点选日期标记可约、已约满、店休，带微信二维码一键存高清图或打印。"
        keywords="美甲排期表生成器,美甲放假通知模板,美甲约满公告,美甲师朋友圈排期图,OnlyNail"
        canonicalPath="/tools/schedule-poster"
      />

      <div className="space-y-4">
        {/* 顶部标题卡 */}
        <section className="rounded-2xl border border-line bg-ink p-5 text-inverse shadow-xs">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white/90">
            <CalendarDays size={12} className="text-[#F4C95D]" />
            <span>免费出图 · 发圈 / 客户群 / 张贴通用</span>
          </div>
          <h1 className="mt-2.5 text-xl font-bold tracking-tight">
            美甲排期日历 &amp; 放假公告生成器
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-white/80">
            点一下日期标记「可约 / 余少量 / 已约满 / 店休」，或套用元旦、春节放假通知模板，10 秒出高颜值海报。
          </p>
        </section>

        {/* 共用工作室名片底座 */}
        <StudioIdentityCard profile={profile} onChange={setProfile} />

        {/* 模式切换 */}
        <section className="rounded-2xl border border-line bg-surface p-4 shadow-xs space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {[
              { key: 'calendar' as const, label: '月度可约排期日历' },
              { key: 'holiday' as const, label: '放假 / 营业调整公告' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setMode(item.key)}
                className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold transition ${
                  mode === item.key
                    ? 'border-ink bg-ink text-inverse'
                    : 'border-line bg-brand-bg text-ink hover:bg-sand'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {mode === 'calendar' ? (
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-ink">年份</span>
                  <select
                    value={year}
                    onChange={(e) => setYear(Number(e.target.value))}
                    className="w-full min-h-[40px] rounded-xl border border-line bg-brand-bg px-3 text-xs font-semibold text-ink"
                  >
                    {[defaultYear - 1, defaultYear, defaultYear + 1].map((y) => (
                      <option key={y} value={y}>
                        {y} 年
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-ink">月份</span>
                  <select
                    value={month}
                    onChange={(e) => handleMonthChange(Number(e.target.value))}
                    className="w-full min-h-[40px] rounded-xl border border-line bg-brand-bg px-3 text-xs font-semibold text-ink"
                  >
                    {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                      <option key={m} value={m}>
                        {m} 月
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink">排期表标题</span>
                <input
                  type="text"
                  value={calendarTitle}
                  onChange={(e) => setCalendarTitle(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-line bg-brand-bg px-3 text-xs text-ink focus:border-ink focus:bg-surface focus:outline-none"
                />
              </label>

              {/* 快捷操作 */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-ink-muted">
                  点击下方日期循环切换：可约 → 余少量 → 已约满 → 店休
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={markWeekendsFew}
                    className="rounded-full border border-line bg-brand-bg px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-sand"
                  >
                    周末标余少量
                  </button>
                  <button
                    type="button"
                    onClick={() => setDayMap({})}
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-brand-bg px-2.5 py-1 text-[11px] font-semibold text-ink-muted hover:text-ink"
                  >
                    <RotateCcw size={11} />
                    <span>清空</span>
                  </button>
                </div>
              </div>

              {/* 可交互日历网格 */}
              <div className="rounded-2xl border border-line bg-brand-bg p-3">
                <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-ink-muted mb-2">
                  {WEEKDAYS.map((w) => (
                    <div key={w}>周{w}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: startOffset }).map((_, idx) => (
                    <div key={`empty-${idx}`} />
                  ))}
                  {Array.from({ length: daysInMonth }, (_, idx) => idx + 1).map((d) => {
                    const st: DayStatus = dayMap[d] || 'open'
                    const styleMap: Record<DayStatus, string> = {
                      open: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
                      few: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
                      full: 'bg-[#ECECEF] text-[#6E6E73] border-[#D1D1D6]',
                      rest: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
                    }
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => cycleDay(d)}
                        className={`rounded-xl border py-1.5 px-0.5 flex flex-col items-center justify-center transition active:scale-95 ${styleMap[st]}`}
                      >
                        <span className="text-xs font-bold leading-tight">{d}</span>
                        <span className="text-[9px] font-semibold mt-0.5 leading-none">
                          {STATUS_LABELS[st]}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink">每日可约时段说明</span>
                <input
                  type="text"
                  value={timeSlots}
                  onChange={(e) => setTimeSlots(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-line bg-brand-bg px-3 text-xs text-ink focus:border-ink focus:bg-surface focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink">底部预约小提醒</span>
                <input
                  type="text"
                  value={calendarNote}
                  onChange={(e) => setCalendarNote(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-line bg-brand-bg px-3 text-xs text-ink focus:border-ink focus:bg-surface focus:outline-none"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-3.5">
              <div>
                <div className="text-[11px] font-semibold text-ink-muted mb-1.5 flex items-center gap-1">
                  <Sparkles size={12} className="text-accent-warm" />
                  <span>一键套用常见通知模板：</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {HOLIDAY_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => applyHolidayPreset(preset)}
                      className="rounded-full border border-line bg-brand-bg px-3 py-1 text-[11px] font-semibold text-ink hover:bg-sand"
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink">公告主标题</span>
                <input
                  type="text"
                  value={holidayTitle}
                  onChange={(e) => setHolidayTitle(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-line bg-brand-bg px-3 text-xs text-ink focus:border-ink focus:bg-surface focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink">放假 / 调整日期</span>
                <input
                  type="text"
                  value={restRange}
                  onChange={(e) => setRestRange(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-line bg-brand-bg px-3 text-xs font-semibold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink">恢复营业 / 接单说明</span>
                <input
                  type="text"
                  value={reopenDate}
                  onChange={(e) => setReopenDate(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-line bg-brand-bg px-3 text-xs text-ink focus:border-ink focus:bg-surface focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink">通知正文（可自由修改）</span>
                <textarea
                  rows={4}
                  value={holidayMessage}
                  onChange={(e) => setHolidayMessage(e.target.value)}
                  className="w-full rounded-xl border border-line bg-brand-bg p-3 text-xs leading-relaxed text-ink focus:border-ink focus:bg-surface focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink">底部祝福语（选填）</span>
                <input
                  type="text"
                  value={holidayGreeting}
                  onChange={(e) => setHolidayGreeting(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-line bg-brand-bg px-3 text-xs text-ink focus:border-ink focus:bg-surface focus:outline-none"
                />
              </label>
            </div>
          )}
        </section>

        {/* 5 套审美主题切换 */}
        <section className="rounded-2xl border border-line bg-surface p-4 shadow-xs space-y-3">
          <div>
            <h2 className="text-sm font-bold text-ink">选择海报视觉风格</h2>
            <p className="text-[11px] text-ink-muted mt-0.5">支持高清保存发朋友圈 / 小红书，或直接打印张贴</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {POSTER_THEMES.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setThemeKey(t.key)}
                className={`rounded-xl border-2 p-2.5 text-left flex items-center gap-2 transition ${
                  themeKey === t.key
                    ? 'border-ink bg-sand/70'
                    : 'border-line bg-surface hover:border-ink/40'
                }`}
              >
                <span
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 border border-black/10"
                  style={{ backgroundColor: t.bg, color: t.accent }}
                >
                  {t.symbol}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-ink truncate">{t.name}</div>
                  <div className="text-[10px] text-ink-muted truncate">{t.desc}</div>
                </div>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={renderPoster}
            className="w-full min-h-[48px] rounded-xl bg-ink text-inverse text-sm font-bold flex items-center justify-center gap-2 hover:bg-action-pressed active:scale-[0.99] transition"
          >
            <ImageIcon size={16} />
            <span>
              {mode === 'calendar' ? '生成高清月度排期图 / 打印版' : '生成高清放假公告图 / 打印版'}
            </span>
          </button>
        </section>
      </div>

      <PosterPreviewModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={mode === 'calendar' ? `${month} 月排期日历预览` : '放假 / 营业公告预览'}
        downloadName={
          mode === 'calendar'
            ? `${profile.shopName || '美甲'}_${year}年${month}月排期表.png`
            : `${profile.shopName || '美甲'}_${holidayTitle || '放假通知'}.png`
        }
        imageUrl={posterUrl}
        rendering={rendering}
        miniProgramTip="不想每接一单就重新画排期图？微信搜 OnlyNail 小程序，客人点开就能看你实时空档，约完自动锁档。"
        assistantTip="节前涨价或春节放假不知怎么优雅通知老客？OnlyNail 超级助理 10 秒帮你写好。"
      />
    </ToolsLayout>
  )
}
