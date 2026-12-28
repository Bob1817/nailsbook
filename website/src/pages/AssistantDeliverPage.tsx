import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FolderOpen,
  Gift,
  MessageSquare,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import ScanQrModal from '../components/ScanQrModal'
import { Meta } from '../components/Meta'
import { ASSISTANT_CONFIG } from '../content/assistant'
import {
  ALL_MATERIALS_VAULT,
  DELIVER_STAGES,
  V4_MATERIALS_ZIP_URL,
  V4_README_URL,
} from '../content/assistantMaterials'
import {
  activateAssistantDeliveryVip,
  consumeAssistantDelivery,
  previewAssistantDeliveryMaterial,
  type AssistantDeliveryMaterialItem,
  type AssistantDeliveryMaterialPreviewResponse,
  type AssistantDeliveryResponse,
} from '../services/api'
import { getSkillCardSet } from '../utils/skillCards'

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

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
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
  const [showTryQrModal, setShowTryQrModal] = useState(false)
  const [showVipModal, setShowVipModal] = useState(false)
  const [vipPhone, setVipPhone] = useState('')
  const [vipConfirmPhone, setVipConfirmPhone] = useState('')
  const [vipConfirmedRule, setVipConfirmedRule] = useState(false)
  const [vipSubmitting, setVipSubmitting] = useState(false)
  const [vipError, setVipError] = useState<string | null>(null)
  const [vipResultMsg, setVipResultMsg] = useState<string | null>(null)
  const [vipActivation, setVipActivation] = useState<{
    claimed: boolean
    maskedPhone?: string
    planName?: string
    expiredAt?: string | null
  } | null>(null)
  const [installTab, setInstallTab] = useState<'doubao' | 'workbuddy'>('doubao')
  const [selectedStage, setSelectedStage] = useState<1 | 2 | 3>(1)
  const activeStage =
    DELIVER_STAGES.find((stage) => stage.id === selectedStage) || DELIVER_STAGES[0]

  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [previewSourceItem, setPreviewSourceItem] = useState<AssistantDeliveryMaterialItem | null>(null)
  const [previewData, setPreviewData] = useState<AssistantDeliveryMaterialPreviewResponse | null>(null)
  const [previewSheetIdx, setPreviewSheetIdx] = useState(0)

  const handleOpenMaterialPreview = async (mat: AssistantDeliveryMaterialItem) => {
    setPreviewSourceItem(mat)
    setPreviewOpen(true)
    setPreviewLoading(true)
    setPreviewError(null)
    setPreviewData(null)
    setPreviewSheetIdx(0)
    try {
      const data = await previewAssistantDeliveryMaterial(token, mat.id)
      setPreviewData(data)
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : '加载在线预览失败，请稍后重试')
    } finally {
      setPreviewLoading(false)
    }
  }

  const handleCopy = (key: string, text: string) => {
    copyText(text, () => {
      setCopiedKey(key)
      setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr))
      }, 2000)
    })
  }

  const handleActivateVip = async (e: React.FormEvent) => {
    e.preventDefault()
    setVipError(null)
    setVipResultMsg(null)

    const p1 = vipPhone.trim()
    const p2 = vipConfirmPhone.trim()
    if (!/^1[3-9]\d{9}$/.test(p1)) {
      setVipError('请输入正确的 11 位中国大陆手机号')
      return
    }
    if (p1 !== p2) {
      setVipError('两次输入的手机号不一致，请仔细核对')
      return
    }
    if (!vipConfirmedRule) {
      setVipError('请先勾选确认手机号与不可累加规则')
      return
    }

    setVipSubmitting(true)
    try {
      const res = await activateAssistantDeliveryVip(token, {
        phone: p1,
        confirmPhone: p2,
      })
      setVipActivation({
        claimed: true,
        maskedPhone: res.maskedPhone || `${p1.slice(0, 3)}****${p1.slice(7)}`,
        planName: res.planName || '最高版会员',
        expiredAt: res.expiredAt || null,
      })
      setVipResultMsg(res.message)
    } catch (err) {
      setVipError(err instanceof Error ? err.message : '激活失败，请稍后重试')
    } finally {
      setVipSubmitting(false)
    }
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
          if (data.vipActivation) {
            setVipActivation(data.vipActivation)
          }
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
    <div className="mt-6 rounded-2xl border border-line bg-brand-bg p-5 text-left space-y-4">
      <div>
        <h3 className="text-sm font-bold text-ink">官网 AI 助手中心与官方客服</h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          使用过程中想查教程、看新版本更新记录、找回链接或联系官方客服，可直接从下面进入官网统一入口：
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <Link
          to="/assistant"
          className="flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs font-semibold text-ink transition hover:bg-active-surface"
        >
          <span>官网 AI 助手 · 教程与全部技能</span>
          <ExternalLink size={13} className="shrink-0 text-ink-muted" />
        </Link>
        <Link
          to="/assistant/orders"
          className="flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs font-semibold text-ink transition hover:bg-active-surface"
        >
          <span>订单查询 · 补发与获取新版</span>
          <ExternalLink size={13} className="shrink-0 text-ink-muted" />
        </Link>
        <Link
          to="/contact"
          className="flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs font-semibold text-ink transition hover:bg-active-surface"
        >
          <span>联系官方客服 · 售后协助</span>
          <ExternalLink size={13} className="shrink-0 text-ink-muted" />
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-line/70">
        {officialWechatQrUrl ? (
          <div className="flex items-center gap-3">
            <img
              src={officialWechatQrUrl}
              alt="官方微信二维码"
              className="h-24 w-24 rounded-xl border border-line object-cover bg-surface"
            />
            <div className="text-xs text-ink-muted">
              <p className="font-semibold text-ink">扫码添加官方微信</p>
              <p className="mt-1">备注订单号即可协助处理</p>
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

  const materialsBundle = result?.valid ? result.materialsBundle || null : null
  const serverMaterialsByCode = new Map<string, AssistantDeliveryMaterialItem>(
    (materialsBundle?.items || []).map((item) => [item.code, item]),
  )
  const groupedServerMaterials = (() => {
    if (!materialsBundle?.items?.length) return []
    const map = new Map<string, AssistantDeliveryMaterialItem[]>()
    for (const item of materialsBundle.items) {
      const key = item.stageLabel || `阶段 ${item.stage}`
      const list = map.get(key) || []
      list.push(item)
      map.set(key, list)
    }
    return Array.from(map.entries()).map(([stageLabel, items]) => ({ stageLabel, items }))
  })()
  const readmeMaterial = materialsBundle?.items?.find(
    (item) => item.code === '00-README' || item.fileName.includes('说明') || item.fileName.includes('README'),
  )
  const effectiveZipUrl = materialsBundle?.bundleZipUrl || V4_MATERIALS_ZIP_URL
  const effectiveZipLabel = materialsBundle?.bundleZipUrl
    ? `一键下载最新资料包 (${materialsBundle.bundleVersion}${materialsBundle.bundleZipSizeBytes ? ` · ${formatFileSize(materialsBundle.bundleZipSizeBytes)}` : ''})`
    : '一键下载三阶段资料包 (ZIP)'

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
            {renderSupportCard()}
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
                {(() => {
                  const deliverCards = getSkillCardSet(result.skillCode, displayName)
                  const deliverCover = deliverCards?.cover || result.coverImageUrl || ''
                  return deliverCover ? (
                    <img
                      src={deliverCover}
                      alt={displayName}
                      className="h-24 w-32 shrink-0 rounded-2xl border border-line object-cover bg-[#FAF8F5]"
                    />
                  ) : null
                })()}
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

              {result.hasUpdate && (
                <div className="mt-5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900">
                  <p className="font-semibold">
                    发现新版本：该技能包已更新至 {result.latestVersion}（你当前链接快照为 {displayVersion}）
                  </p>
                  {result.latestReleaseNotes && (
                    <p className="mt-1 text-amber-800">{result.latestReleaseNotes}</p>
                  )}
                  <p className="mt-1 text-[11px] text-amber-700">
                    如需获取最新版本的导入链接，请通过下方官方客服联系免费重发。
                  </p>
                </div>
              )}

              {/* 核心交付区：支持「使用链接」与「下载技能包」双选 */}
              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* 方式一：直接用链接打开（豆包 / WorkBuddy） */}
                <div className="rounded-2xl border border-line bg-brand-bg p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-ink">方式一：使用链接直接导入</h2>
                      <span className="rounded-full bg-ink px-2.5 py-0.5 text-[10px] font-semibold text-inverse">
                        推荐
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-ink-muted">
                      手机端点击下方按钮直接导入豆包（或 WorkBuddy），电脑端可扫二维码导入，导入后永久在「我的技能」中使用。
                    </p>
                    <p className="rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
                      防踩坑提醒：微信内置浏览器点击导入链接可能无响应，请点击右上角「在浏览器打开」或直接用豆包 App 扫一扫二维码。
                    </p>

                    {effectiveQrSrc ? (
                      <div className="flex items-center gap-4 pt-1">
                        <img
                          src={effectiveQrSrc}
                          alt={`${displayName}豆包导入二维码`}
                          className="h-28 w-28 shrink-0 rounded-xl border border-line bg-surface object-contain p-1.5"
                        />
                        <p className="text-xs leading-relaxed text-ink-muted">
                          用豆包 App 或微信扫一扫，打开后点「添加到我的技能」。
                        </p>
                      </div>
                    ) : null}
                  </div>

                  {result.shareUrl || result.workbuddyUrl ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {result.shareUrl && (
                        <>
                          <a
                            href={result.shareUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-ink px-5 py-2 text-xs sm:text-sm font-semibold text-inverse transition hover:bg-action-pressed"
                          >
                            <span>导入豆包</span>
                            <ExternalLink size={14} />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopy('share-url', result.shareUrl)}
                            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-xs sm:text-sm font-semibold text-ink transition hover:bg-active-surface"
                          >
                            {copiedKey === 'share-url' ? <Check size={14} /> : <Copy size={14} />}
                            <span>{copiedKey === 'share-url' ? '已复制链接' : '复制豆包链接'}</span>
                          </button>
                        </>
                      )}
                      {result.workbuddyUrl && (
                        <a
                          href={result.workbuddyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-xs sm:text-sm font-semibold text-ink transition hover:bg-active-surface"
                        >
                          <span>打开 WorkBuddy</span>
                          <ExternalLink size={14} />
                        </a>
                      )}
                    </div>
                  ) : !effectiveQrSrc ? (
                    <p className="rounded-xl border border-line bg-surface px-4 py-3 text-xs text-ink-muted">
                      平台导入链接正在同步中，你可以先用右侧「下载技能包」直接导入使用。
                    </p>
                  ) : null}
                </div>

                {/* 方式二：下载技能包（标准 SKILL.md） */}
                <div className="rounded-2xl border border-line bg-brand-bg p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-ink">方式二：下载技能包文件</h2>
                      <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[10px] font-semibold text-ink">
                        SKILL.md
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-ink-muted">
                      下载标准技能包文件（<span className="font-mono">{`${result.skillCode || 'onlynail-skill'}-SKILL.md`}</span>），上传至豆包 / WorkBuddy 的「添加技能」或直接发给 AI 说「按这个技能帮我执行」即可使用。
                    </p>
                  </div>

                  {result.skillMarkdown ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const filename = `${result.skillCode || 'onlynail-skill'}-SKILL.md`
                          const blob = new Blob([result.skillMarkdown!], {
                            type: 'text/markdown;charset=utf-8',
                          })
                          const url = URL.createObjectURL(blob)
                          const a = document.createElement('a')
                          a.href = url
                          a.download = filename
                          document.body.appendChild(a)
                          a.click()
                          document.body.removeChild(a)
                          URL.revokeObjectURL(url)
                        }}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-ink px-5 py-2 text-xs sm:text-sm font-semibold text-inverse transition hover:bg-action-pressed"
                      >
                        <Download size={14} />
                        <span>下载技能包</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy('skill-md', result.skillMarkdown!)}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-xs sm:text-sm font-semibold text-ink transition hover:bg-active-surface"
                      >
                        {copiedKey === 'skill-md' ? <Check size={14} /> : <Copy size={14} />}
                        <span>{copiedKey === 'skill-md' ? '已复制技能正文' : '复制技能正文'}</span>
                      </button>
                    </div>
                  ) : (
                    <p className="rounded-xl border border-line bg-surface px-4 py-3 text-xs text-ink-muted">
                      该技能包暂未同步独立下载文件，请使用左侧链接直接导入，或联系客服获取安装包。
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* v4.0 一源双轨：3 选 1 傻瓜起步引导 + 三阶段完整资料库 */}
            <section className="rounded-3xl border border-line bg-surface p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-brand-bg px-3 py-1 text-xs font-semibold text-ink">
                    <Sparkles size={12} />
                    <span>一源双轨 · 想用 AI 聊天或直接翻 PDF 手册都可以</span>
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
                    你现在在哪一步？点一下，只看你今天要做的 3 件事
                  </h2>
                  <p className="text-xs sm:text-sm text-ink-muted">
                    交付链接 4 小时有效；豆包点一次导入永久有效。三阶段 PDF 手册、Excel 表格、手机图卡与新手说明书建议先点右侧「一键打包下载」存到手机/电脑，随时离线查阅。
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {readmeMaterial ? (
                    <button
                      type="button"
                      onClick={() => handleOpenMaterialPreview(readmeMaterial)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-line bg-brand-bg px-4 py-2 text-xs font-semibold text-ink transition hover:bg-active-surface"
                    >
                      <BookOpen size={14} />
                      <span>新手必读说明</span>
                    </button>
                  ) : (
                    <a
                      href={V4_README_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-line bg-brand-bg px-4 py-2 text-xs font-semibold text-ink transition hover:bg-active-surface"
                    >
                      <BookOpen size={14} />
                      <span>新手必读说明</span>
                    </a>
                  )}
                  <a
                    href={effectiveZipUrl}
                    download
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                  >
                    <Download size={14} />
                    <span>{effectiveZipLabel}</span>
                  </a>
                </div>
              </div>

              {/* OnlyNail 小程序 1 年最高版会员 · 手机号直接激活卡片（无需激活码） */}
              <div
                className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  vipActivation?.claimed
                    ? 'border-[#B7EBC8] bg-[#ECFDF3]'
                    : 'border-[#B7EBC8] bg-brand-bg'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#07C160] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      <Gift size={11} aria-hidden="true" />
                      <span>{vipActivation?.claimed ? '已登记 / 激活附赠会员' : '标配直赠 · 无需激活码'}</span>
                    </span>
                    <h3 className="text-sm sm:text-base font-bold text-ink">
                      {vipActivation?.claimed
                        ? `已为 ${vipActivation.maskedPhone || '当前手机号'} 开通 1 年「${vipActivation.planName || '最高版会员'}」`
                        : '免费激活 1 年 OnlyNail 小程序最高版会员'}
                    </h3>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    {vipActivation?.claimed
                      ? `怎么用？打开微信 → 顶部搜索栏输入「OnlyNail」进入小程序 → 用刚才填的同一个手机号登录即可生效${vipActivation.expiredAt ? `（当前会员有效期至 ${vipActivation.expiredAt.slice(0, 10)}）` : ''}。同一账号不可重复累加。`
                      : '无需激活码，还没注册小程序也可以先填 11 位手机号：已注册立刻到账，未注册系统会自动挂账；之后打开微信 → 顶部搜索栏搜「OnlyNail」进入小程序 → 用同一个手机号一键登录即自动生效。'}
                  </p>
                </div>
                {vipActivation?.claimed ? (
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-[#B7EBC8] bg-white px-4 py-2 text-xs font-semibold text-[#067A3D] shrink-0">
                    <CheckCircle2 size={14} className="text-[#07C160]" aria-hidden="true" />
                    <span>已自动匹配</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setVipError(null)
                      setVipResultMsg(null)
                      setShowVipModal(true)
                    }}
                    className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#07C160] px-5 text-xs sm:text-sm font-semibold text-white transition hover:bg-[#06AD56]"
                  >
                    <Smartphone size={14} aria-hidden="true" />
                    <span>填手机号免费激活 1 年会员</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {DELIVER_STAGES.map((stage) => {
                  const active = stage.id === selectedStage
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => setSelectedStage(stage.id)}
                      className={`rounded-2xl border p-4 text-left transition ${
                        active
                          ? 'border-ink bg-ink text-inverse shadow-sm'
                          : 'border-line bg-brand-bg text-ink hover:border-ink/40 hover:bg-active-surface'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            active
                              ? 'bg-white/15 text-inverse'
                              : 'border border-line bg-surface text-ink'
                          }`}
                        >
                          阶段 {stage.id}
                        </span>
                        {active && <Check size={14} className="shrink-0" />}
                      </div>
                      <p className="mt-2.5 text-sm font-bold leading-snug">{stage.label}</p>
                      <p
                        className={`mt-1.5 text-xs leading-relaxed ${
                          active ? 'text-white/80' : 'text-ink-muted'
                        }`}
                      >
                        {stage.shortSub}
                      </p>
                    </button>
                  )
                })}
              </div>

              <div className="rounded-2xl border border-line bg-brand-bg p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
                  <h3 className="text-base sm:text-lg font-bold text-ink">
                    {activeStage.routeTitle}
                  </h3>
                  <span className="text-xs font-medium text-ink-muted">
                    豆包 × 配套资料 × OnlyNail 小程序三层联动
                  </span>
                </div>

                <div className="rounded-xl border border-line bg-surface px-4 py-3 text-xs sm:text-sm leading-relaxed text-ink">
                  <span className="font-bold">OnlyNail 小程序 Pro VIP 使用提示：</span>
                  <span className="text-ink-muted">{activeStage.vipTip}</span>
                </div>

                <div className="space-y-4">
                  {activeStage.steps.map((step, idx) => (
                    <div
                      key={`${activeStage.id}-${idx}`}
                      className="rounded-2xl border border-line bg-surface p-4 sm:p-5 space-y-3"
                    >
                      <span className="inline-flex rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-semibold text-inverse">
                        {step.badge}
                      </span>
                      <h4 className="text-sm sm:text-base font-bold text-ink">{step.title}</h4>
                      <p className="text-xs sm:text-sm leading-relaxed text-ink-muted">
                        {step.desc}
                      </p>

                      {step.prompt && (
                        <div className="rounded-xl border border-line bg-brand-bg p-3.5 space-y-2.5">
                          <p className="text-xs sm:text-sm leading-relaxed text-ink">
                            「{step.prompt}」
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(`stage-${activeStage.id}-step-${idx}`, step.prompt!)
                            }
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-ink px-3.5 py-1 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                          >
                            {copiedKey === `stage-${activeStage.id}-step-${idx}` ? (
                              <Check size={12} />
                            ) : (
                              <Copy size={12} />
                            )}
                            <span>
                              {copiedKey === `stage-${activeStage.id}-step-${idx}`
                                ? '已复制，去豆包粘贴发送'
                                : '一键复制这句话去豆包'}
                            </span>
                          </button>
                        </div>
                      )}

                      {step.mats.length > 0 && (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {step.mats.map((mat) => {
                            const liveMat = serverMaterialsByCode.get(mat.code)
                            if (liveMat) {
                              return (
                                <div
                                  key={mat.code}
                                  className="flex items-center justify-between gap-2 rounded-xl border border-line bg-brand-bg px-3.5 py-2.5 text-xs font-medium text-ink"
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleOpenMaterialPreview(liveMat)}
                                    className="min-w-0 flex-1 truncate text-left hover:underline"
                                  >
                                    <span className="mr-1.5 font-mono font-bold text-ink-muted">
                                      [{liveMat.code}]
                                    </span>
                                    {liveMat.title}
                                  </button>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleOpenMaterialPreview(liveMat)}
                                      className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink hover:bg-active-surface"
                                    >
                                      <Eye size={11} />
                                      <span>预览</span>
                                    </button>
                                    <a
                                      href={liveMat.downloadUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink hover:bg-active-surface"
                                    >
                                      <Download size={11} />
                                    </a>
                                  </div>
                                </div>
                              )
                            }
                            return (
                              <a
                                key={mat.code}
                                href={mat.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-between gap-2 rounded-xl border border-line bg-brand-bg px-3.5 py-2.5 text-xs font-medium text-ink transition hover:border-ink/40 hover:bg-active-surface"
                              >
                                <span className="min-w-0 truncate">
                                  <span className="mr-1.5 font-mono font-bold text-ink-muted">
                                    [{mat.code}]
                                  </span>
                                  {mat.name}
                                </span>
                                <ExternalLink size={12} className="shrink-0 text-ink-muted" />
                              </a>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <details className="group rounded-2xl border border-line bg-brand-bg">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-bold text-ink">
                  <span className="inline-flex items-center gap-2">
                    <FolderOpen size={16} className="text-ink-muted" />
                    <span>
                      {groupedServerMaterials.length > 0
                        ? `展开查看服务器最新完整资料库（共 ${materialsBundle!.items.length} 份 · 支持免下载在线预览）`
                        : '展开查看全部三阶段完整资料库（3 本 PDF 竖屏手册 + Excel 算账表 + 手机图卡 + H5 工具）'}
                    </span>
                  </span>
                  <ChevronDown
                    size={16}
                    className="shrink-0 text-ink-muted transition-transform group-open:rotate-180"
                  />
                </summary>
                <div className="border-t border-line px-5 py-5 space-y-5">
                  {groupedServerMaterials.length > 0
                    ? groupedServerMaterials.map((group) => (
                        <div key={group.stageLabel} className="space-y-2">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                            {group.stageLabel}
                          </h4>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {group.items.map((mat) => (
                              <div
                                key={mat.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="truncate font-medium">
                                    <span className="mr-1.5 font-mono font-semibold text-ink-muted">
                                      {mat.code}
                                    </span>
                                    {mat.title}
                                  </div>
                                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-muted">
                                    <span>{mat.version}</span>
                                    {mat.sizeBytes > 0 && <span>{formatFileSize(mat.sizeBytes)}</span>}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenMaterialPreview(mat)}
                                    className="inline-flex items-center gap-1 rounded-full border border-line bg-brand-bg px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:bg-active-surface"
                                  >
                                    <Eye size={12} />
                                    <span>在线预览</span>
                                  </button>
                                  <a
                                    href={mat.downloadUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-[11px] font-semibold text-inverse transition hover:bg-action-pressed"
                                  >
                                    <Download size={12} />
                                    <span>下载</span>
                                  </a>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))
                    : ALL_MATERIALS_VAULT.map((group) => (
                        <div key={group.mod} className="space-y-2">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                            {group.mod}
                          </h4>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {group.items.map(([code, name, href]) => (
                              <a
                                key={code}
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink transition hover:border-ink/40 hover:bg-active-surface"
                              >
                                <span className="min-w-0 truncate">
                                  <span className="mr-1.5 font-mono font-semibold text-ink-muted">
                                    {code}
                                  </span>
                                  {name}
                                </span>
                                <ExternalLink size={12} className="shrink-0 text-ink-muted" />
                              </a>
                            ))}
                          </div>
                        </div>
                      ))}
                </div>
              </details>
            </section>

            {/* 安装与使用说明（优先自动带出该包专属安装说明，未配置时回退默认三步） */}
            <section className="rounded-3xl border border-line bg-surface p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-brand-bg text-ink">
                    <BookOpen size={17} />
                  </span>
                  <div>
                    <h2 className="text-lg font-bold text-ink">
                      {installTab === 'workbuddy'
                        ? `${displayName} · WorkBuddy 安装说明`
                        : customInstallLines.length > 0
                          ? `${displayName} · 豆包安装说明`
                          : '导入与上手三步'}
                    </h2>
                    <p className="text-xs sm:text-sm text-ink-muted">
                      {installTab === 'workbuddy'
                        ? '支持下载 SKILL.md 文件或通过 WorkBuddy 链接直接导入'
                        : '请用豆包 App 扫一扫或系统浏览器打开；微信内点击可能无响应'}
                    </p>
                  </div>
                </div>
                <div className="inline-flex rounded-full border border-line bg-brand-bg p-1">
                  <button
                    type="button"
                    onClick={() => setInstallTab('doubao')}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                      installTab === 'doubao'
                        ? 'bg-ink text-inverse'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    豆包安装说明
                  </button>
                  <button
                    type="button"
                    onClick={() => setInstallTab('workbuddy')}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                      installTab === 'workbuddy'
                        ? 'bg-ink text-inverse'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    WorkBuddy 安装说明
                  </button>
                </div>
              </div>

              {installTab === 'workbuddy' ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {[
                    {
                      step: '01',
                      title: '下载技能包文件',
                      detail: `在上方「方式二」点击「下载技能包」，保存 ${result.skillCode || 'onlynail-skill'}-SKILL.md（仅几 KB）。`,
                    },
                    {
                      step: '02',
                      title: '导入到 WorkBuddy',
                      detail: '打开 WorkBuddy 的技能管理 / 本地技能导入该 SKILL.md；若已开通直达链接，也可直接点「打开 WorkBuddy」。',
                    },
                    {
                      step: '03',
                      title: '对话选中即可使用',
                      detail: '新建对话选中该技能，直接发一句话或贴入【OnlyNail 美甲师档案卡】即可开始个性化分析。',
                    },
                  ].map((s) => (
                    <div key={s.step} className="rounded-2xl border border-line bg-brand-bg p-4">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-ink text-xs font-bold text-inverse">
                        {s.step}
                      </span>
                      <h3 className="mt-3 text-sm font-bold text-ink">{s.title}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{s.detail}</p>
                    </div>
                  ))}
                </div>
              ) : customInstallLines.length > 0 ? (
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
      {showTryQrModal && <ScanQrModal type="try" onClose={() => setShowTryQrModal(false)} />}

      {previewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="物料在线预览"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-[24px] border border-line bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {previewSourceItem && (
                    <span className="rounded-full border border-line bg-brand-bg px-2.5 py-0.5 font-mono text-[11px] font-bold text-ink">
                      {previewSourceItem.code}
                    </span>
                  )}
                  <h3 className="truncate text-sm sm:text-base font-bold text-ink">
                    {previewData?.title || previewSourceItem?.title || '物料在线预览'}
                  </h3>
                  {(previewData?.version || previewSourceItem?.version) && (
                    <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-semibold text-inverse">
                      {previewData?.version || previewSourceItem?.version}
                    </span>
                  )}
                </div>
                {previewData?.releaseNotes && (
                  <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                    更新说明：{previewData.releaseNotes}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {(previewData?.downloadUrl || previewSourceItem?.downloadUrl) && (
                  <a
                    href={previewData?.downloadUrl || previewSourceItem?.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                  >
                    <Download size={13} />
                    <span>下载此文件</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-brand-bg hover:text-ink"
                  aria-label="关闭预览"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 sm:p-5 bg-brand-bg">
              {previewLoading ? (
                <div className="py-20 text-center text-sm text-ink-muted">
                  正在加载在线预览内容...
                </div>
              ) : previewError ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-center text-xs text-red-700">
                  {previewError}
                </div>
              ) : !previewData ? (
                <div className="py-20 text-center text-sm text-ink-muted">
                  暂无可预览内容
                </div>
              ) : previewData.mode === 'pdf' ? (
                <iframe
                  title={previewData.title}
                  src={previewData.inlineUrl}
                  className="h-[72vh] w-full rounded-xl border border-line bg-surface"
                />
              ) : previewData.mode === 'image' ? (
                <div className="flex justify-center">
                  <img
                    src={previewData.inlineUrl}
                    alt={previewData.title}
                    className="max-h-[72vh] w-auto rounded-xl border border-line object-contain bg-surface"
                  />
                </div>
              ) : previewData.mode === 'html' ? (
                <iframe
                  title={previewData.title}
                  srcDoc={previewData.html || ''}
                  sandbox="allow-scripts allow-same-origin"
                  className="h-[72vh] w-full rounded-xl border border-line bg-surface"
                />
              ) : previewData.mode === 'text' ? (
                <pre className="max-h-[72vh] overflow-auto rounded-xl border border-line bg-surface p-4 text-xs sm:text-sm leading-relaxed text-ink whitespace-pre-wrap break-words">
                  {previewData.text || ''}
                </pre>
              ) : previewData.mode === 'xlsx' && previewData.sheets && previewData.sheets.length > 0 ? (
                <div className="space-y-3">
                  {previewData.sheets.length > 1 && (
                    <div className="flex flex-wrap gap-1.5">
                      {previewData.sheets.map((s, idx) => (
                        <button
                          key={`${idx}-${s.name}`}
                          type="button"
                          onClick={() => setPreviewSheetIdx(idx)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                            idx === previewSheetIdx
                              ? 'bg-ink text-inverse'
                              : 'border border-line bg-surface text-ink hover:bg-active-surface'
                          }`}
                        >
                          {s.name} ({s.totalRows}行)
                        </button>
                      ))}
                    </div>
                  )}
                  {(() => {
                    const activeSheet = previewData.sheets[previewSheetIdx] || previewData.sheets[0]
                    const maxCols = activeSheet.rows.reduce((m, r) => Math.max(m, r.length), 0)
                    const header = activeSheet.rows[0] || []
                    const body = activeSheet.rows.slice(1)
                    return (
                      <div className="space-y-2">
                        {activeSheet.truncated && (
                          <p className="text-xs text-ink-muted">
                            当前工作表共 {activeSheet.totalRows} 行，在线预览展示前 200 行；如需编辑公式或查看全部请点右上角「下载此文件」。
                          </p>
                        )}
                        <div className="max-h-[64vh] overflow-auto rounded-xl border border-line bg-surface">
                          <table className="min-w-full border-collapse text-xs">
                            <thead className="sticky top-0 bg-brand-bg">
                              <tr>
                                {Array.from({ length: maxCols }, (_, cIdx) => (
                                  <th
                                    key={cIdx}
                                    className="border-b border-r border-line px-3 py-2 text-left font-semibold text-ink whitespace-nowrap"
                                  >
                                    {header[cIdx] || `列 ${cIdx + 1}`}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {body.map((row, rIdx) => (
                                <tr key={rIdx} className="odd:bg-surface even:bg-brand-bg/40">
                                  {Array.from({ length: maxCols }, (_, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className="border-b border-r border-line px-3 py-1.5 text-ink whitespace-nowrap"
                                    >
                                      {row[cIdx] ?? ''}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )
                  })()}
                </div>
              ) : (
                <div className="py-16 text-center text-sm text-ink-muted">
                  该文件格式暂不支持内置预览，请点击右上角「下载此文件」查看。
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showVipModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 backdrop-blur-[2px] px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-label="填写手机号免费激活 1 年 OnlyNail 小程序最高版会员"
          onClick={() => setShowVipModal(false)}
        >
          <div
            className="relative my-auto w-full max-w-[430px] rounded-[24px] border border-line bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowVipModal(false)}
              className="absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition hover:bg-brand-bg hover:text-ink"
              aria-label="关闭弹窗"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="pr-8">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B7EBC8] bg-[#ECFDF3] px-2.5 py-0.5 text-[11px] font-semibold text-[#067A3D]">
                <Gift className="h-3 w-3 text-[#07C160]" aria-hidden="true" />
                <span>购技能包免费附赠 · 无需激活码</span>
              </span>
              <h3 className="mt-2.5 text-lg font-bold tracking-tight text-ink leading-snug">
                激活 1 年 OnlyNail 小程序最高版会员
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                输入你的 11 位常用手机号：已注册「OnlyNail」小程序将立刻开通；尚未注册系统也会自动挂账，之后去微信搜「OnlyNail」用同一手机号登录即自动到账。
              </p>
            </div>

            {vipResultMsg ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-2xl border border-[#B7EBC8] bg-[#ECFDF3] p-4 text-xs leading-relaxed text-[#067A3D]">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#07C160]" aria-hidden="true" />
                    <div>
                      <p className="font-bold text-ink">已处理完成！</p>
                      <p className="mt-1">{vipResultMsg}</p>
                      {vipActivation?.expiredAt && (
                        <p className="mt-1 font-semibold tabular-nums">
                          当前会员有效期至：{vipActivation.expiredAt.slice(0, 10)}
                        </p>
                      )}
                      <p className="mt-2 rounded-lg bg-white/80 px-2.5 py-1.5 text-[11px] text-ink">
                        <strong>怎么打开小程序？</strong>打开微信 → 顶部搜索栏输入「OnlyNail」进入小程序 → 用刚才填的同一个手机号登录即可在个人中心看到会员。
                      </p>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowVipModal(false)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-ink px-5 text-sm font-semibold text-inverse transition hover:bg-action-pressed"
                >
                  我知道了
                </button>
              </div>
            ) : (
              <form onSubmit={handleActivateVip} className="mt-5 space-y-3.5">
                <div>
                  <label
                    htmlFor="deliver-vip-phone"
                    className="block text-xs font-semibold text-ink"
                  >
                    你的 11 位手机号（用于自动匹配小程序） <span className="text-[#D93025]">*</span>
                  </label>
                  <input
                    id="deliver-vip-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    value={vipPhone}
                    onChange={(e) => setVipPhone(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="请输入 11 位手机号"
                    autoComplete="tel"
                    className="mt-1.5 w-full rounded-xl border border-line bg-brand-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-[#07C160] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="deliver-vip-confirm-phone"
                    className="block text-xs font-semibold text-ink"
                  >
                    再次确认手机号 <span className="text-[#D93025]">*</span>
                  </label>
                  <input
                    id="deliver-vip-confirm-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    value={vipConfirmPhone}
                    onChange={(e) => setVipConfirmPhone(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="请再次输入同一手机号核对"
                    autoComplete="tel"
                    className="mt-1.5 w-full rounded-xl border border-line bg-brand-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-[#07C160] focus:outline-none"
                  />
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-900">
                  <p className="font-semibold">怎么激活 &amp; 去哪找小程序（2 步）：</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    <li><strong>未注册也能直接填：</strong>已注册账号立刻到账；还没注册系统会自动挂账，不丢权益。</li>
                    <li><strong>去哪找小程序：</strong>打开微信 → 点击顶部搜索栏输入「OnlyNail」进入小程序 → 用刚才填的同一个手机号一键登录即自动生效。</li>
                    <li>每个小程序账号仅可领取 1 次赠品会员，多单购买不可累加时长。</li>
                  </ul>
                  <button
                    type="button"
                    onClick={() => setShowTryQrModal(true)}
                    className="mt-2 inline-flex items-center gap-1 font-semibold text-ink underline underline-offset-2"
                  >
                    <QrCode size={12} aria-hidden="true" />
                    <span>在电脑上看？点此微信扫码直达 OnlyNail 小程序</span>
                  </button>
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer select-none text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={vipConfirmedRule}
                    onChange={(e) => setVipConfirmedRule(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-line accent-[#07C160]"
                  />
                  <span className="leading-relaxed text-ink-muted">
                    我已核对 11 位手机号无误，知晓同一小程序账号仅可领取 1 次赠品会员
                  </span>
                </label>

                {vipError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 space-y-2">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{vipError}</span>
                    </div>
                    {vipError.includes('未在 OnlyNail 小程序找到') && (
                      <button
                        type="button"
                        onClick={() => setShowTryQrModal(true)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-[11px] font-semibold text-inverse transition hover:bg-action-pressed"
                      >
                        <QrCode size={12} aria-hidden="true" />
                        <span>扫码先登录 OnlyNail 小程序绑定手机号</span>
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={vipSubmitting}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#07C160] px-5 text-sm font-semibold text-white transition hover:bg-[#06AD56] disabled:opacity-60"
                >
                  <span>{vipSubmitting ? '正在匹配账号并激活...' : '确认手机号并立即激活 1 年会员'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
