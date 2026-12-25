import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Copy,
  ExternalLink,
  MessageSquare,
  QrCode,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import ScanQrModal from '../components/ScanQrModal'
import { Meta } from '../components/Meta'
import { ASSISTANT_CONFIG } from '../content/assistant'
import {
  consumeAssistantDelivery,
  type AssistantDeliveryResponse,
} from '../services/api'

function copyText(text: string, onDone: () => void) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    navigator.clipboard
      .writeText(text)
      .then(onDone)
      .catch(() => fallbackCopy(text, onDone))
    return
  }
  fallbackCopy(text, onDone)
}

function fallbackCopy(text: string, onDone: () => void) {
  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    document.execCommand('copy')
    document.body.removeChild(textarea)
    onDone()
  } catch {
    // 静默降级
  }
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return '00:00:00'
  const totalSec = Math.floor(ms / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(h)}:${pad(m)}:${pad(s)}`
}

export default function AssistantDeliverPage() {
  const { token = '' } = useParams<{ token: string }>()
  const cfg = ASSISTANT_CONFIG
  const fetchedTokenRef = useRef<string | null>(null)

  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [result, setResult] = useState<AssistantDeliveryResponse | null>(null)
  const [remainingMs, setRemainingMs] = useState<number>(0)
  const [generatedQrDataUrl, setGeneratedQrDataUrl] = useState<string>('')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [showFollowModal, setShowFollowModal] = useState(false)

  const handleCopy = (key: string, text: string) => {
    copyText(text, () => {
      setCopiedKey(key)
      setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr))
      }, 2000)
    })
  }

  useEffect(() => {
    if (!token || fetchedTokenRef.current === token) return
    fetchedTokenRef.current = token
    let cancelled = false

    setLoading(true)
    setErrorMsg(null)
    consumeAssistantDelivery(token)
      .then((data) => {
        if (cancelled) return
        setResult(data)
        if (data.valid) {
          const serverTime = new Date(data.serverNow).getTime()
          const expiresTime = new Date(data.expiresAt).getTime()
          setRemainingMs(Math.max(0, expiresTime - serverTime))
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setErrorMsg(err instanceof Error ? err.message : '加载失败，请稍后重试')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [token])

  useEffect(() => {
    if (!result?.valid) return
    if (remainingMs <= 0) return
    const timer = window.setInterval(() => {
      setRemainingMs((prev) => Math.max(0, prev - 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [result?.valid, remainingMs > 0])

  useEffect(() => {
    let cancelled = false
    if (!result?.valid || !result.shareUrl) {
      setGeneratedQrDataUrl('')
      return
    }
    QRCode.toDataURL(result.shareUrl, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: 'M',
    })
      .then((dataUrl) => {
        if (!cancelled) setGeneratedQrDataUrl(dataUrl)
      })
      .catch(() => {
        if (!cancelled) setGeneratedQrDataUrl('')
      })
    return () => {
      cancelled = true
    }
  }, [result?.valid, result?.valid ? result.shareUrl : ''])

  const isExpiredByTimer = Boolean(result?.valid && remainingMs <= 0)
  const effectiveQrSrc = result?.valid
    ? generatedQrDataUrl || result.shareQrUrl || ''
    : ''
  const displayVersion = result?.valid ? result.version || 'v1.0' : 'v1.0'

  const renderSupportCard = (officialWechatQrUrl?: string, xianyuAccount?: string) => (
    <div className="mt-6 rounded-2xl border border-line bg-brand-bg p-5 text-left">
      <h3 className="text-sm font-bold text-ink">需要协助或重新获取交付链接？</h3>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        请通过以下方式联系官方客服，备注你的订单号即可协助处理。
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        {officialWechatQrUrl ? (
          <div className="flex items-center gap-3">
            <img
              src={officialWechatQrUrl}
              alt="官方微信二维码"
              className="h-24 w-24 rounded-xl border border-line object-cover bg-surface"
            />
            <div className="text-xs text-ink-muted">
              <p className="font-semibold text-ink">扫码添加官方微信</p>
              <p className="mt-1">手机长按识别或截图扫一扫</p>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowFollowModal(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
          >
            <QrCode size={14} />
            <span>联系官方公众号客服</span>
          </button>
        )}

        {xianyuAccount && (
          <div className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs">
            <span className="text-ink-muted">闲鱼号：</span>
            <span className="font-semibold text-ink">{xianyuAccount}</span>
            <button
              type="button"
              onClick={() => handleCopy('xianyu-account', xianyuAccount)}
              className="ml-2 inline-flex items-center gap-1 font-semibold text-ink hover:underline"
            >
              {copiedKey === 'xianyu-account' ? <Check size={12} /> : <Copy size={12} />}
              <span>{copiedKey === 'xianyu-account' ? '已复制' : '复制'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )

  const displayName = result?.valid
    ? result.packageName || result.tierLabel
    : '美甲师助手'

  const customInstallLines =
    result?.valid && result.installGuide
      ? result.installGuide
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
      : []

  return (
    <div className="min-h-screen bg-brand-bg text-ink">
      <Meta
        title="专属交付页 — OnlyNail 美甲师助手"
        description="OnlyNail 美甲师助手专属限时交付页面"
        noIndex
      />

      <NavBar />

      <main id="main" className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {loading ? (
          <section className="rounded-3xl border border-line bg-surface p-10 text-center">
            <p className="text-sm text-ink-muted">正在验证专属交付链接...</p>
          </section>
        ) : errorMsg ? (
          <section className="rounded-3xl border border-line bg-surface p-8 sm:p-10 text-center">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-brand-bg text-ink">
              <AlertTriangle size={22} />
            </div>
            <h1 className="mt-4 text-2xl font-bold text-ink">暂时无法验证交付链接</h1>
            <p className="mt-2 text-sm text-ink-muted">{errorMsg}</p>
            <div className="mt-6">
              <Link
                to="/assistant"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-line bg-brand-bg px-5 py-2 text-sm font-semibold text-ink transition hover:bg-active-surface"
              >
                <ArrowLeft size={15} />
                <span>返回美甲师助手介绍页</span>
              </Link>
            </div>
          </section>
        ) : !result || !result.valid || isExpiredByTimer ? (
          <section className="rounded-3xl border border-line bg-surface p-8 sm:p-10 text-center">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-brand-bg text-ink">
              <AlertTriangle size={22} />
            </div>
            <h1 className="mt-4 text-2xl font-bold text-ink">该专属交付链接已失效</h1>
            <p className="mt-2 max-w-xl mx-auto text-sm leading-relaxed text-ink-muted">
              {isExpiredByTimer
                ? '该专属交付链接已超过 4 小时有效期，为保障权益安全页面已自动关闭。'
                : result && !result.valid
                  ? result.message
                  : '交付链接无效或已失效。'}
            </p>

            {renderSupportCard(
              result?.officialWechatQrUrl,
              result?.xianyuAccount,
            )}

            <div className="mt-6">
              <Link
                to="/assistant"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-line bg-brand-bg px-5 py-2 text-sm font-semibold text-ink transition hover:bg-active-surface"
              >
                <ArrowLeft size={15} />
                <span>查看美甲师助手公开介绍页</span>
              </Link>
            </div>
          </section>
        ) : (
          <div className="space-y-8">
            {/* 头部：技能包信息 + 版本 + 倒计时 + 剩余打开次数 */}
            <section className="rounded-3xl border border-line bg-surface p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1 text-xs font-semibold text-inverse">
                    <Sparkles size={13} />
                    <span>OnlyNail AI助手 · {displayName}</span>
                  </span>
                  <span className="inline-flex items-center rounded-full border border-line bg-brand-bg px-3 py-1 text-xs font-semibold text-ink">
                    版本 {displayVersion}
                  </span>
                  {result.stage && (
                    <span className="inline-flex items-center rounded-full border border-line bg-brand-bg px-3 py-1 text-xs font-semibold text-ink">
                      {result.stage}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full border border-line bg-brand-bg px-3 py-1 text-xs font-medium text-ink-muted">
                    <ShieldCheck size={13} />
                    <span>第 {result.openCount} / {result.maxOpens} 次打开（剩余 {result.remainingOpens} 次）</span>
                  </span>
                </div>

                <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-brand-bg px-3.5 py-1.5 text-xs font-semibold text-ink tabular-nums">
                  <Clock size={13} />
                  <span>倒计时：{formatCountdown(remainingMs)}</span>
                </div>
              </div>

              <div className="mt-5 flex flex-col sm:flex-row gap-5 items-start">
                {result.coverImageUrl && (
                  <img
                    src={result.coverImageUrl}
                    alt={displayName}
                    className="h-24 w-36 shrink-0 rounded-2xl border border-line object-cover bg-brand-bg"
                  />
                )}
                <div className="flex-1">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                    {displayName}
                    <span className="ml-2.5 align-middle text-sm font-semibold text-ink-muted">
                      {displayVersion}
                    </span>
                  </h1>
                  {result.targetAudience && (
                    <p className="mt-1.5 text-xs sm:text-sm font-medium text-ink">
                      适用对象：{result.targetAudience}
                    </p>
                  )}
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    {result.description ||
                      '请尽快在有效期内完成扫码或一键导入，导入豆包后可长期在「我的技能」中使用。'}
                  </p>
                </div>
              </div>

              {/* 核心交付区：由源链接自动生成的导入二维码 + 一键导入按钮 */}
              <div className="mt-6 rounded-2xl border border-line bg-brand-bg p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
                  {effectiveQrSrc ? (
                    <div className="shrink-0 text-center">
                      <img
                        src={effectiveQrSrc}
                        alt={`${displayName}豆包导入二维码`}
                        className="h-44 w-44 rounded-2xl border border-line bg-surface object-contain p-2"
                      />
                      <p className="mt-2 text-[11px] text-ink-muted">手机扫码导入豆包</p>
                    </div>
                  ) : null}

                  <div className="flex-1 space-y-3">
                    <h2 className="text-base font-bold text-ink">
                      {displayName} · 一键导入豆包
                    </h2>
                    <p className="text-xs sm:text-sm leading-relaxed text-ink-muted">
                      无需下载任何文件，手机端可直接点击「一键导入豆包」，电脑端可用手机扫描左侧二维码完成导入。
                    </p>

                    {result.shareUrl ? (
                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <a
                          href={result.shareUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
                        >
                          <span>一键导入豆包</span>
                          <ExternalLink size={15} />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopy('share-url', result.shareUrl)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-active-surface"
                        >
                          {copiedKey === 'share-url' ? <Check size={15} /> : <Copy size={15} />}
                          <span>{copiedKey === 'share-url' ? '已复制导入链接' : '复制导入链接'}</span>
                        </button>
                      </div>
                    ) : !effectiveQrSrc ? (
                      <p className="rounded-xl border border-line bg-surface px-4 py-3 text-xs text-ink-muted">
                        管理员暂未配置该技能包的导入源链接，请通过下方官方客服联系获取。
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            </section>

            {/* 安装与使用说明（优先自动带出该包专属安装说明，未配置时回退默认三步） */}
            <section className="rounded-3xl border border-line bg-surface p-6 sm:p-8 space-y-6">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-brand-bg text-ink">
                  <BookOpen size={17} />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-ink">
                    {customInstallLines.length > 0 ? `${displayName} · 安装说明` : '导入与上手三步'}
                  </h2>
                  <p className="text-xs sm:text-sm text-ink-muted">
                    {customInstallLines.length > 0
                      ? '请按以下专属步骤完成导入与初始化'
                      : '约 1 分钟即可完成初始化评估，之后随时发图报价、回客户、写文案。'}
                  </p>
                </div>
              </div>

              {customInstallLines.length > 0 ? (
                <div className="rounded-2xl border border-line bg-brand-bg p-5 space-y-2.5">
                  {customInstallLines.map((line, idx) => (
                    <div key={`${idx}-${line}`} className="flex items-start gap-2.5 text-sm text-ink">
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-inverse">
                        {idx + 1}
                      </span>
                      <p className="leading-relaxed whitespace-pre-wrap">{line}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {cfg.installSteps.map((s) => (
                    <div key={s.step} className="rounded-2xl border border-line bg-brand-bg p-4">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-ink text-xs font-bold text-inverse">
                        {s.step}
                      </span>
                      <h3 className="mt-3 text-sm font-bold text-ink">{s.title}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{s.detail}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-2xl border border-line bg-brand-bg p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-ink">
                    <MessageSquare size={15} />
                    <span>打开后的第一句话（随便发也行，或直接复制）</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('deliver-first', cfg.firstSentence)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-ink px-3.5 py-1 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                  >
                    {copiedKey === 'deliver-first' ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedKey === 'deliver-first' ? '已复制' : '一键复制'}</span>
                  </button>
                </div>
                <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-ink">
                  「{cfg.firstSentence}」
                </p>
              </div>

              {renderSupportCard(result.officialWechatQrUrl, result.xianyuAccount)}
            </section>
          </div>
        )}
      </main>

      <SiteFooter />

      {showFollowModal && <ScanQrModal type="follow" onClose={() => setShowFollowModal(false)} />}
    </div>
  )
}
