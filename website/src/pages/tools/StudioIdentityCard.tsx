import React, { useRef, useState } from 'react'
import { ChevronDown, QrCode, Store, Trash2, Upload } from 'lucide-react'
import type { StudioProfile } from './studioPosterShared'

interface StudioIdentityCardProps {
  profile: StudioProfile
  onChange: (next: StudioProfile) => void
  defaultExpanded?: boolean
}

export const StudioIdentityCard: React.FC<StudioIdentityCardProps> = ({
  profile,
  onChange,
  defaultExpanded = false,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const update = <K extends keyof StudioProfile>(key: K, value: StudioProfile[K]) => {
    onChange({ ...profile, [key]: value })
  }

  const handleQrUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 4 * 1024 * 1024) {
      alert('二维码图片建议小于 4MB')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        update('qrDataUrl', reader.result)
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  return (
    <section className="rounded-2xl border border-line bg-surface shadow-xs overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-brand-bg/60 transition"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-sand flex items-center justify-center text-ink shrink-0">
            <Store size={16} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-ink flex items-center gap-1.5">
              <span>工作室名片 &amp; 二维码</span>
              <span className="rounded-full bg-brand-bg border border-line px-2 py-0.5 text-[10px] font-medium text-ink-muted">
                填一次 3 个工具通用
              </span>
            </div>
            <p className="text-[11px] text-ink-muted truncate mt-0.5">
              {profile.shopName || '未填店名'}
              {profile.wechatId ? ` · 微信 ${profile.wechatId}` : ''}
              {profile.qrDataUrl ? ' · 已上传二维码' : ' · 可上传微信/小程序码'}
            </p>
          </div>
        </div>
        <ChevronDown
          size={17}
          className={`shrink-0 text-ink-muted transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>

      {expanded && (
        <div className="border-t border-line px-4 py-4 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="font-semibold text-ink">工作室 / 店铺名称</span>
              <input
                type="text"
                value={profile.shopName}
                onChange={(e) => update('shopName', e.target.value)}
                placeholder="如：小鹿日式美甲工作室"
                className="w-full min-h-[40px] rounded-xl border border-line bg-brand-bg px-3 text-xs text-ink focus:border-ink focus:bg-surface focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-ink">美甲师称呼（选填）</span>
              <input
                type="text"
                value={profile.artistName}
                onChange={(e) => update('artistName', e.target.value)}
                placeholder="如：琪琪 / Amy"
                className="w-full min-h-[40px] rounded-xl border border-line bg-brand-bg px-3 text-xs text-ink focus:border-ink focus:bg-surface focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="font-semibold text-ink">微信号（选填）</span>
              <input
                type="text"
                value={profile.wechatId}
                onChange={(e) => update('wechatId', e.target.value)}
                placeholder="方便客人加微信约"
                className="w-full min-h-[40px] rounded-xl border border-line bg-brand-bg px-3 text-xs text-ink focus:border-ink focus:bg-surface focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-ink">手机号（选填）</span>
              <input
                type="text"
                value={profile.phone}
                onChange={(e) => update('phone', e.target.value)}
                placeholder="如：138xxxx8888"
                className="w-full min-h-[40px] rounded-xl border border-line bg-brand-bg px-3 text-xs text-ink focus:border-ink focus:bg-surface focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-semibold text-ink">门店地址 / 预约提示（选填）</span>
            <input
              type="text"
              value={profile.address}
              onChange={(e) => update('address', e.target.value)}
              placeholder="如：杭州拱墅区万达广场旁 · 预约制"
              className="w-full min-h-[40px] rounded-xl border border-line bg-brand-bg px-3 text-xs text-ink focus:border-ink focus:bg-surface focus:outline-none"
            />
          </label>

          {/* 二维码上传 */}
          <div className="rounded-xl border border-line bg-brand-bg p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {profile.qrDataUrl ? (
                <img
                  src={profile.qrDataUrl}
                  alt="工作室二维码"
                  className="h-12 w-12 rounded-lg border border-line bg-white object-contain p-0.5 shrink-0"
                />
              ) : (
                <div className="h-12 w-12 rounded-lg border border-dashed border-ink/25 bg-surface flex items-center justify-center text-ink-muted shrink-0">
                  <QrCode size={18} />
                </div>
              )}
              <div className="min-w-0">
                <div className="font-semibold text-ink">微信 / 小程序二维码</div>
                <p className="text-[11px] text-ink-muted">
                  印在海报右下角，仅存在你的手机本地，不上传服务器
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleQrUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-ink px-3 text-[11px] font-semibold text-inverse hover:bg-action-pressed"
              >
                <Upload size={12} />
                <span>{profile.qrDataUrl ? '换图' : '上传'}</span>
              </button>
              {profile.qrDataUrl && (
                <button
                  type="button"
                  onClick={() => update('qrDataUrl', '')}
                  className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-full border border-line bg-surface text-ink-muted hover:text-[#B42332]"
                  aria-label="清除二维码"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          </div>

          <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer">
            <span className="text-[11px] text-ink-muted">底部保留极简小字署名（可随时关闭）</span>
            <input
              type="checkbox"
              checked={profile.showWatermark}
              onChange={(e) => update('showWatermark', e.target.checked)}
              className="h-4 w-4 accent-[#181715]"
            />
          </label>
        </div>
      )}
    </section>
  )
}
