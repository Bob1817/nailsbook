import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import QRCode from 'qrcode'
import {
  X,
  Check,
  Copy,
  ExternalLink,
  ShieldCheck,
  Smartphone,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Clock,
  FileSearch,
  ShoppingBag,
} from 'lucide-react'
import {
  confirmMockAssistantOrder,
  createAssistantOrder,
  getAssistantOrderStatus,
  type AssistantOrderStatusResponse,
  type CreateAssistantOrderResponse,
} from '../services/api'

export interface WechatPayBuyModalProps {
  pkg: {
    id: number
    name: string
    version?: string
    stage?: string
    price: string
    originalPrice?: string
  }
  isMobile: boolean
  onClose: () => void
  onSwitchToXianyu?: () => void
}

function formatPriceDisplay(raw: string): string {
  const trimmed = (raw || '').trim()
  if (!trimmed) return ''
  if (trimmed === '免费' || trimmed.startsWith('¥') || trimmed.startsWith('￥')) {
    return trimmed
  }
  return `¥${trimmed}`
}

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

const DEFAULT_DOUBAO_STEPS = [
  '请用豆包 App 扫一扫或手机系统浏览器打开（微信内直接点「去豆包添加技能」可能无响应）',
  '点「安装」后若未弹成功提示属正常，打开豆包新建对话 → 点输入框下方「更多技能」确认已出现',
  '选中技能后发一句话开始使用；若已有【OnlyNail 美甲师档案卡】一起贴进来可跳过基础题',
]

const DEFAULT_WORKBUDDY_STEPS = [
  '点上方「打开交付页 / 下载技能包」，点击「下载技能包」保存 SKILL.md 文件（仅几 KB）',
  '打开 WorkBuddy，在技能管理 / 本地技能中导入该 SKILL.md 文件（或直接上传文件说「按这个技能帮我执行」）',
  '新建对话选中技能即可使用；后续如需更新，前往官网「订单查询」获取新版链接',
]

export default function WechatPayBuyModal({
  pkg,
  isMobile,
  onClose,
  onSwitchToXianyu,
}: WechatPayBuyModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState<'form' | 'paying' | 'paid'>('form')
  const [phone, setPhone] = useState('')
  const [agreedRefundPolicy, setAgreedRefundPolicy] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [orderInfo, setOrderInfo] = useState<CreateAssistantOrderResponse | null>(null)
  const [payQrDataUrl, setPayQrDataUrl] = useState<string | null>(null)
  const [checkingStatus, setCheckingStatus] = useState(false)
  const [mockConfirming, setMockConfirming] = useState(false)

  const [paidResult, setPaidResult] = useState<AssistantOrderStatusResponse | null>(null)
  const [importQrDataUrl, setImportQrDataUrl] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [installTab, setInstallTab] = useState<'doubao' | 'workbuddy'>('doubao')

  const doubaoSteps = useMemo(() => {
    const raw = (paidResult?.delivery?.installGuide || '').trim()
    if (!raw) return DEFAULT_DOUBAO_STEPS
    const lines = raw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    return lines.length > 0 ? lines : DEFAULT_DOUBAO_STEPS
  }, [paidResult?.delivery?.installGuide])

  const activeInstallSteps =
    installTab === 'workbuddy' ? DEFAULT_WORKBUDDY_STEPS : doubaoSteps

  // 生成微信支付 Native 二维码
  useEffect(() => {
    let cancelled = false
    const codeUrl = (orderInfo?.codeUrl || '').trim()
    if (!codeUrl) {
      setPayQrDataUrl(null)
      return
    }
    QRCode.toDataURL(codeUrl, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) setPayQrDataUrl(url)
      })
      .catch(() => {
        if (!cancelled) setPayQrDataUrl(null)
      })
    return () => {
      cancelled = true
    }
  }, [orderInfo?.codeUrl])

  // 支付成功后由源链接生成豆包导入二维码
  useEffect(() => {
    let cancelled = false
    const shareUrl = (paidResult?.delivery?.shareUrl || '').trim()
    const customQr = (paidResult?.delivery?.shareQrUrl || '').trim()
    if (customQr) {
      setImportQrDataUrl(customQr)
      return
    }
    if (!shareUrl) {
      setImportQrDataUrl(null)
      return
    }
    QRCode.toDataURL(shareUrl, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) setImportQrDataUrl(url)
      })
      .catch(() => {
        if (!cancelled) setImportQrDataUrl(null)
      })
    return () => {
      cancelled = true
    }
  }, [paidResult?.delivery?.shareUrl, paidResult?.delivery?.shareQrUrl])

  // 自动轮询支付结果（每 2.5 秒一次）
  useEffect(() => {
    if (step !== 'paying' || !orderInfo?.orderNo || !phone.trim()) return
    let cancelled = false

    const poll = async () => {
      try {
        const res = await getAssistantOrderStatus(orderInfo.orderNo, phone)
        if (cancelled) return
        if (res.paid && res.delivery) {
          setPaidResult(res)
          setStep('paid')
        }
      } catch {
        // 静默重试
      }
    }

    const timer = window.setInterval(poll, 2500)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [step, orderInfo?.orderNo, phone])

  // 弹窗可访问性与背景锁定
  useEffect(() => {
    if (typeof document === 'undefined') return
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    const root = document.getElementById('root')
    const wasInert = root?.inert ?? false
    if (root) root.inert = true

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      if (root) root.inert = wasInert
      previousFocus?.focus()
    }
  }, [onClose])

  if (typeof document === 'undefined') return null

  const handleCopy = (key: string, value: string) => {
    copyText(value, () => {
      setCopiedKey(key)
      setTimeout(() => {
        setCopiedKey((cur) => (cur === key ? null : cur))
      }, 2000)
    })
  }

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    const trimmedPhone = phone.trim()
    if (!/^1[3-9]\d{9}$/.test(trimmedPhone)) {
      setErrorMsg('请输入正确的 11 位中国大陆手机号（用于接收交付链接和后续查单）')
      return
    }
    if (!agreedRefundPolicy) {
      setErrorMsg('请先阅读并勾选同意虚拟技能包退款规则')
      return
    }

    setSubmitting(true)
    try {
      const res = await createAssistantOrder({
        packageId: pkg.id,
        phone: trimmedPhone,
        agreedRefundPolicy: true,
        tradeType: isMobile ? 'h5' : 'native',
      })
      setOrderInfo(res)
      setStep('paying')

      if (res.tradeType === 'h5' && res.h5Url) {
        window.location.href = res.h5Url
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '发起微信支付失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  const handleManualCheckStatus = async () => {
    if (!orderInfo?.orderNo) return
    setCheckingStatus(true)
    setErrorMsg(null)
    try {
      const res = await getAssistantOrderStatus(orderInfo.orderNo, phone)
      if (res.paid && res.delivery) {
        setPaidResult(res)
        setStep('paid')
      } else {
        setErrorMsg('暂未收到微信支付成功通知，若刚完成付款请等待 2 秒后再点击刷新')
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '查询支付状态失败')
    } finally {
      setCheckingStatus(false)
    }
  }

  const handleMockConfirm = async () => {
    if (!orderInfo?.orderNo) return
    setMockConfirming(true)
    setErrorMsg(null)
    try {
      const res = await confirmMockAssistantOrder(orderInfo.orderNo, phone)
      if (res.paid && res.delivery) {
        setPaidResult(res)
        setStep('paid')
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '模拟确认失败')
    } finally {
      setMockConfirming(false)
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 backdrop-blur-[2px] px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-label={`微信支付购买 ${pkg.name}`}
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="relative my-auto max-h-[90dvh] w-full max-w-[440px] overflow-y-auto rounded-[24px] border border-line bg-surface p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition hover:bg-brand-bg hover:text-ink"
          aria-label="关闭弹窗"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* 顶部商品信息 */}
        <div className="pr-8">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#B7EBC8] bg-[#ECFDF3] px-2.5 py-0.5 text-[11px] font-semibold text-[#067A3D]">
            <ShieldCheck className="h-3 w-3 text-[#07C160]" aria-hidden="true" />
            <span>
              {pkg.stage ? `${pkg.stage} · 微信官方直购` : '官网微信支付直购'}
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-lg font-bold tracking-tight text-ink leading-snug">
                {pkg.name}
              </h3>
              {pkg.version && (
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  当前版本 {pkg.version} · 安装后永久使用，含 1 年更新
                </p>
              )}
            </div>
            <div className="shrink-0 flex items-baseline gap-1.5 tabular-nums">
              <span className="text-xl font-bold text-ink">
                {formatPriceDisplay(pkg.price)}
              </span>
              {pkg.originalPrice && (
                <span className="text-xs text-ink-muted line-through">
                  {formatPriceDisplay(pkg.originalPrice)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Step 1: 填写手机号 + 同意退款规则 */}
        {step === 'form' && (
          <form onSubmit={handleCreateOrder} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="assistant-buy-phone"
                className="block text-xs font-semibold text-ink"
              >
                联系手机号 <span className="text-ink-muted">（必填，自动匹配激活 1 年小程序最高版会员）</span>
              </label>
              <input
                id="assistant-buy-phone"
                type="tel"
                inputMode="numeric"
                maxLength={11}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="请输入 OnlyNail 小程序绑定的 11 位手机号"
                autoComplete="tel"
                className="mt-1.5 w-full rounded-xl border border-line bg-brand-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-ink focus:outline-none"
              />
              <p className="mt-2 rounded-xl border border-[#B7EBC8] bg-[#ECFDF3] px-3 py-2 text-[11px] leading-relaxed text-[#067A3D]">
                购买任意付费技能包均赠 <strong className="font-semibold">1 年 OnlyNail 小程序最高版会员</strong>（同一账号不可累加，无需激活码）。付款后将自动按此手机号开通；如暂未注册小程序，稍后也可在交付页随时填号激活。
              </p>
            </div>

            {/* 明确展示退款规则 */}
            <div className="rounded-2xl border border-line bg-brand-bg p-3.5 space-y-2 text-xs leading-relaxed text-ink-muted">
              <p className="font-semibold text-ink">购买与退款规则说明</p>
              <ul className="space-y-1 list-disc pl-4">
                <li>支付成功后立即生成专属限时交付链接（4 小时内有效、最多打开 5 次），可在支付完成页直接打开或凭微信支付订单号查单找回。</li>
                <li>虚拟技能资料：交付链接一经打开/导入豆包，不支持无理由退款；未打开交付链接可随时申请原路全额退款。</li>
                <li>若不慎重复购买同一技能包，可凭订单记录申请原路退回其中一笔。</li>
                <li>交付链接导入后在豆包内永久使用，含 1 年内版本更新。</li>
              </ul>
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer select-none text-xs text-ink">
              <input
                type="checkbox"
                checked={agreedRefundPolicy}
                onChange={(e) => setAgreedRefundPolicy(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-line accent-[#07C160]"
              />
              <span className="leading-relaxed text-ink-muted">
                我已知晓并同意上述<strong className="font-semibold text-ink">虚拟技能包交付与退款规则</strong>
              </span>
            </label>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-line bg-brand-bg px-3 py-2.5 text-xs text-ink">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#07C160] px-5 text-sm font-semibold text-white transition hover:bg-[#06AD56] disabled:opacity-60"
            >
              <span>
                {submitting
                  ? '正在创建微信支付订单...'
                  : `立即微信支付 ${formatPriceDisplay(pkg.price)}`}
              </span>
            </button>

            <div className="flex items-center justify-between pt-1 text-xs text-ink-muted">
              <Link
                to="/assistant/orders"
                onClick={onClose}
                className="inline-flex items-center gap-1 hover:text-ink hover:underline"
              >
                <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
                <span>已购订单查询 / 补发链接</span>
              </Link>
              {onSwitchToXianyu && (
                <button
                  type="button"
                  onClick={onSwitchToXianyu}
                  className="inline-flex items-center gap-1 font-medium text-ink hover:underline"
                >
                  <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>改用闲鱼购买</span>
                </button>
              )}
            </div>
          </form>
        )}

        {/* Step 2: 等待微信支付 */}
        {step === 'paying' && orderInfo && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-line bg-brand-bg px-3.5 py-2.5 text-xs text-ink-muted flex items-center justify-between gap-2">
              <span className="truncate">订单号：{orderInfo.orderNo}</span>
              <span className="shrink-0 font-semibold text-ink">
                ¥{orderInfo.amount.toFixed(2)}
              </span>
            </div>

            {orderInfo.fallbackNotice && (
              <div className="rounded-xl border border-line bg-brand-bg px-3 py-2 text-[11px] leading-relaxed text-ink-muted">
                {orderInfo.fallbackNotice}
              </div>
            )}

            {orderInfo.tradeType === 'h5' && orderInfo.h5Url ? (
              <div className="rounded-2xl border border-line bg-brand-bg p-5 text-center space-y-3">
                <Smartphone className="mx-auto h-8 w-8 text-[#07C160]" aria-hidden="true" />
                <p className="text-sm font-semibold text-ink">请在微信中完成支付</p>
                <p className="text-xs leading-relaxed text-ink-muted">
                  若未自动跳转微信，请点击下方按钮重新拉起；支付完成后返回本页即可自动展示交付链接与导入二维码。
                </p>
                <a
                  href={orderInfo.h5Url}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full bg-[#07C160] px-4 text-xs font-semibold text-white transition hover:bg-[#06AD56]"
                >
                  <span>打开微信支付</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="rounded-2xl border-2 border-[#07C160]/30 bg-white p-3.5 shadow-sm">
                  {payQrDataUrl ? (
                    <img
                      src={payQrDataUrl}
                      alt="微信支付二维码"
                      width={208}
                      height={208}
                      className="h-[208px] w-[208px] rounded-lg object-contain"
                    />
                  ) : (
                    <div className="flex h-[208px] w-[208px] items-center justify-center rounded-lg bg-brand-bg text-xs text-ink-muted">
                      正在生成微信支付二维码...
                    </div>
                  )}
                </div>
                <div className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <Smartphone className="h-4 w-4 shrink-0 text-[#07C160]" aria-hidden="true" />
                  <span>打开微信扫一扫完成支付</span>
                </div>
                <p className="mt-1 text-center text-xs text-ink-muted">
                  支付成功后本页自动刷新并展示专属导入二维码与短信通知
                </p>
              </div>
            )}

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-line bg-brand-bg px-3 py-2 text-xs text-ink">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleManualCheckStatus}
                disabled={checkingStatus}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full border border-line bg-brand-bg px-4 text-xs font-semibold text-ink transition hover:bg-active-surface disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${checkingStatus ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{checkingStatus ? '正在核验支付状态...' : '我已完成支付，刷新状态'}</span>
              </button>

              {orderInfo.mock && (
                <button
                  type="button"
                  onClick={handleMockConfirm}
                  disabled={mockConfirming}
                  className="inline-flex min-h-[38px] w-full items-center justify-center rounded-full bg-ink px-4 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                >
                  {mockConfirming ? '模拟确认中...' : '开发环境：模拟支付成功'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Step 3: 支付成功，直接展示专属交付链接 + 导入二维码 + 安装说明 */}
        {step === 'paid' && paidResult?.delivery && (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-[#B7EBC8] bg-[#ECFDF3] p-3.5 flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#07C160]" aria-hidden="true" />
              <div className="text-xs leading-relaxed">
                <p className="font-bold text-ink">支付成功！已为您生成专属交付链接</p>
                <p className="mt-0.5 text-ink-muted">
                  {paidResult.smsSent
                    ? `交付链接已同步短信发送至 ${phone.slice(0, 3)}****${phone.slice(7)}。`
                    : '如未收到短信，请直接保存下方交付链接，或随时在「订单查询」用手机号找回。'}
                </p>
              </div>
            </div>

            {paidResult.vipActivation && (
              <div
                className={`rounded-2xl border p-3.5 text-xs leading-relaxed ${
                  paidResult.vipActivation.status === 'activated'
                    ? 'border-[#B7EBC8] bg-[#ECFDF3] text-[#067A3D]'
                    : 'border-amber-200 bg-amber-50/90 text-amber-900'
                }`}
              >
                <p className="font-bold">
                  {paidResult.vipActivation.status === 'activated'
                    ? '赠品会员已自动开通'
                    : paidResult.vipActivation.status === 'already_claimed'
                      ? '赠品会员领取提示（同一账号不可累加）'
                      : '赠品 1 年最高版会员待激活'}
                </p>
                <p className="mt-1">{paidResult.vipActivation.message}</p>
                {paidResult.vipActivation.expiredAt && (
                  <p className="mt-1 font-medium tabular-nums">
                    当前会员有效期至：{paidResult.vipActivation.expiredAt.slice(0, 10)}
                  </p>
                )}
              </div>
            )}

            {/* 导入二维码 */}
            {importQrDataUrl && (
              <div className="flex flex-col items-center">
                <div className="rounded-2xl border border-line bg-white p-3 shadow-sm">
                  <img
                    src={importQrDataUrl}
                    alt={`${paidResult.packageName} 豆包导入二维码`}
                    width={184}
                    height={184}
                    className="h-[184px] w-[184px] rounded-lg object-contain"
                  />
                </div>
                <p className="mt-2 text-xs font-medium text-ink">
                  手机扫码或点击下方按钮一键导入豆包
                </p>
                <p className="mt-1 text-center text-[11px] leading-relaxed text-ink-muted">
                  请用豆包 App 扫一扫或系统浏览器打开；微信内点击可能无响应，未弹提示请直接进「更多技能」查看
                </p>
              </div>
            )}

            {/* 主操作按钮 */}
            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {paidResult.delivery.shareUrl && (
                  <a
                    href={paidResult.delivery.shareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                  >
                    <span>一键导入豆包</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
                {paidResult.delivery.deliveryUrl && (
                  <a
                    href={paidResult.delivery.deliveryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-line bg-brand-bg px-4 text-xs font-semibold text-ink transition hover:bg-active-surface"
                  >
                    <span>打开交付页 / 下载技能包</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
              {paidResult.delivery.deliveryUrl && (
                <button
                  type="button"
                  onClick={() =>
                    handleCopy('deliver-url', paidResult.delivery!.deliveryUrl!)
                  }
                  className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-ink-muted transition hover:bg-brand-bg hover:text-ink"
                >
                  {copiedKey === 'deliver-url' ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {copiedKey === 'deliver-url' ? '已复制交付链接' : '复制专属交付链接'}
                  </span>
                </button>
              )}
            </div>

            {/* 专属交付页链接地址 */}
            {paidResult.delivery.deliveryUrl && (
              <div className="rounded-xl border border-line bg-brand-bg p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-ink-muted">
                  <span className="inline-flex items-center gap-1 font-medium text-ink">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    专属交付页（4 小时有效 · 最多打开 {paidResult.delivery.maxOpens} 次）
                  </span>
                </div>
                <a
                  href={paidResult.delivery.deliveryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block break-all font-mono text-[11px] text-ink underline underline-offset-2"
                >
                  {paidResult.delivery.deliveryUrl}
                </a>
              </div>
            )}

            {/* 安装说明（豆包 / WorkBuddy 双标签切换） */}
            <div className="rounded-2xl border border-line bg-brand-bg p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink">安装说明</p>
                <div className="inline-flex rounded-full border border-line bg-surface p-0.5">
                  <button
                    type="button"
                    onClick={() => setInstallTab('doubao')}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                      installTab === 'doubao'
                        ? 'bg-ink text-inverse'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    豆包
                  </button>
                  <button
                    type="button"
                    onClick={() => setInstallTab('workbuddy')}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                      installTab === 'workbuddy'
                        ? 'bg-ink text-inverse'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    WorkBuddy
                  </button>
                </div>
              </div>
              <ol className="space-y-1.5 text-xs text-ink-muted list-decimal pl-4">
                {activeInstallSteps.map((line, i) => (
                  <li key={`${installTab}-${i}`} className="leading-relaxed">
                    {line}
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex items-center justify-between pt-1 text-xs text-ink-muted">
              <span>关闭页面后可凭微信支付订单号查单找回</span>
              <Link
                to="/assistant/orders"
                onClick={onClose}
                className="font-semibold text-ink hover:underline"
              >
                前往订单查询 →
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
