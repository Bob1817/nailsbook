import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import QRCode from 'qrcode'
import {
  X,
  ShieldCheck,
  Smartphone,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  QrCode,
  Wallet,
} from 'lucide-react'
import {
  confirmMockPublicSubscriptionOrder,
  createPublicSubscriptionOrder,
  getPublicSubscriptionOrderStatus,
  type CreatePublicSubscriptionOrderResponse,
  type PublicSubscriptionOrderStatusResponse,
} from '../services/api'

export interface SubscriptionWechatPayModalProps {
  plan: {
    code: string
    name: string
    unitPrice: number
    originalPrice?: number
    billingCycle: string
    storageHighlight?: string
  }
  isMobile: boolean
  onClose: () => void
  onOpenMiniProgramQr?: () => void
}

const DURATION_OPTIONS: Array<{ months: 1 | 3 | 6 | 12; label: string; tag?: string }> = [
  { months: 1, label: '1 个月' },
  { months: 3, label: '3 个月' },
  { months: 6, label: '6 个月' },
  { months: 12, label: '12 个月', tag: '省心年付' },
]

function formatYuan(value: number): string {
  const n = Math.max(0, Number(value) || 0)
  return `¥${Number.isInteger(n) ? n : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}`
}

function formatDateCn(iso?: string | null): string {
  if (!iso) return '永久有效'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`
}

export default function SubscriptionWechatPayModal({
  plan,
  isMobile,
  onClose,
  onOpenMiniProgramQr,
}: SubscriptionWechatPayModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const isMonthly = String(plan.billingCycle || '').toLowerCase() === 'monthly'

  const [step, setStep] = useState<'form' | 'paying' | 'paid'>('form')
  const [durationMonths, setDurationMonths] = useState<1 | 3 | 6 | 12>(1)
  const [phone, setPhone] = useState('')
  const [confirmPhone, setConfirmPhone] = useState('')
  const [confirmedPhoneMatch, setConfirmedPhoneMatch] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isUnregisteredError, setIsUnregisteredError] = useState(false)

  const [orderInfo, setOrderInfo] = useState<CreatePublicSubscriptionOrderResponse | null>(null)
  const [payQrDataUrl, setPayQrDataUrl] = useState<string | null>(null)
  const [checkingStatus, setCheckingStatus] = useState(false)
  const [mockConfirming, setMockConfirming] = useState(false)
  const [paidResult, setPaidResult] = useState<PublicSubscriptionOrderStatusResponse | null>(null)

  const previewAmount = isMonthly ? plan.unitPrice * durationMonths : plan.unitPrice
  const phoneMismatch =
    confirmPhone.length > 0 && phone.trim() !== confirmPhone.trim()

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

  useEffect(() => {
    if (step !== 'paying' || !orderInfo?.paymentNo || !phone.trim()) return
    let cancelled = false

    const poll = async () => {
      try {
        const res = await getPublicSubscriptionOrderStatus(orderInfo.paymentNo, phone)
        if (cancelled) return
        if (res.paid) {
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
  }, [step, orderInfo?.paymentNo, phone])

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setIsUnregisteredError(false)

    const p1 = phone.trim()
    const p2 = confirmPhone.trim()
    if (!/^1[3-9]\d{9}$/.test(p1)) {
      setErrorMsg('请输入正确的 11 位中国大陆手机号')
      return
    }
    if (p1 !== p2) {
      setErrorMsg('两次输入的手机号不一致，请核对后重新输入')
      return
    }
    if (!confirmedPhoneMatch) {
      setErrorMsg('请勾选确认手机号无误，知晓套餐将根据该手机号匹配小程序账号生效')
      return
    }

    setSubmitting(true)
    try {
      const res = await createPublicSubscriptionOrder({
        planCode: plan.code,
        phone: p1,
        confirmPhone: p2,
        durationMonths: isMonthly ? durationMonths : undefined,
        tradeType: isMobile ? 'h5' : 'native',
      })
      setOrderInfo(res)

      if (res.paid && res.zeroPayUpgraded) {
        setPaidResult({
          paymentNo: res.paymentNo,
          status: 'paid',
          paid: true,
          amountCents: 0,
          amount: 0,
          paidAt: new Date().toISOString(),
          maskedPhone: res.maskedPhone,
          subscription: {
            planCode: res.planCode,
            planName: res.planName,
            status: 'active',
            expiredAt: res.expiredAt ?? null,
          },
        })
        setStep('paid')
        return
      }

      setStep('paying')
      if (res.tradeType === 'h5' && res.h5Url) {
        window.location.href = res.h5Url
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : '创建微信支付订单失败，请稍后重试'
      setErrorMsg(message)
      if (/未找到该手机号|绑定此手机号/.test(message)) {
        setIsUnregisteredError(true)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleManualCheck = async () => {
    if (!orderInfo?.paymentNo) return
    setCheckingStatus(true)
    setErrorMsg(null)
    try {
      const res = await getPublicSubscriptionOrderStatus(orderInfo.paymentNo, phone)
      if (res.paid) {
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
    if (!orderInfo?.paymentNo) return
    setMockConfirming(true)
    setErrorMsg(null)
    try {
      const res = await confirmMockPublicSubscriptionOrder(orderInfo.paymentNo, phone)
      if (res.paid) {
        setPaidResult(res)
        setStep('paid')
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '模拟支付确认失败')
    } finally {
      setMockConfirming(false)
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 backdrop-blur-[2px] px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-label={`微信支付开通 ${plan.name}`}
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

        {/* 顶部套餐与微信支付标识 */}
        <div className="pr-8">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#B7EBC8] bg-[#ECFDF3] px-2.5 py-0.5 text-[11px] font-semibold text-[#067A3D]">
            <Wallet className="h-3 w-3 text-[#07C160]" aria-hidden="true" />
            <span>微信支付 · OnlyNail 小程序会员</span>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-lg font-bold tracking-tight text-ink leading-snug">
                {plan.name}
              </h3>
              {plan.storageHighlight && (
                <p className="mt-0.5 text-xs text-ink-muted">{plan.storageHighlight}</p>
              )}
            </div>
            <div className="shrink-0 flex items-baseline gap-1 tabular-nums">
              <span className="text-xl font-bold text-[#07C160]">
                {formatYuan(previewAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Step 1: 选时长 + 填手机号 + 确认手机号 */}
        {step === 'form' && (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {isMonthly && (
              <div>
                <p className="text-xs font-semibold text-ink">选择开通时长</p>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {DURATION_OPTIONS.map((opt) => {
                    const active = durationMonths === opt.months
                    return (
                      <button
                        key={opt.months}
                        type="button"
                        onClick={() => setDurationMonths(opt.months)}
                        className={`relative rounded-xl border px-2 py-2 text-center transition ${
                          active
                            ? 'border-[#07C160] bg-[#ECFDF3] text-[#067A3D]'
                            : 'border-line bg-brand-bg text-ink-muted hover:text-ink'
                        }`}
                      >
                        <span className="block text-xs font-bold">{opt.label}</span>
                        <span className="mt-0.5 block text-[11px] tabular-nums">
                          {formatYuan(plan.unitPrice * opt.months)}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-[#B7EBC8] bg-[#ECFDF3]/70 p-3.5 text-xs leading-relaxed text-[#065F30]">
              <p className="font-semibold flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#07C160]" aria-hidden="true" />
                <span>套餐将根据手机号自动匹配小程序账号生效</span>
              </p>
              <p className="mt-1 text-[#065F30]/90">
                请务必填写您在「OnlyNail」微信小程序内注册/绑定的美甲师手机号。支付成功后系统会立即自动开通或续期该账号套餐，无需手动兑换。
              </p>
            </div>

            <div>
              <label
                htmlFor="sub-buy-phone"
                className="block text-xs font-semibold text-ink"
              >
                小程序绑定手机号 <span className="text-[#07C160]">*</span>
              </label>
              <input
                id="sub-buy-phone"
                type="tel"
                inputMode="numeric"
                maxLength={11}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="请输入 11 位小程序绑定手机号"
                autoComplete="tel"
                className="mt-1.5 w-full rounded-xl border border-line bg-brand-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-[#07C160] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="sub-buy-phone-confirm"
                className="block text-xs font-semibold text-ink"
              >
                再次输入确认手机号 <span className="text-[#07C160]">*</span>
              </label>
              <input
                id="sub-buy-phone-confirm"
                type="tel"
                inputMode="numeric"
                maxLength={11}
                value={confirmPhone}
                onChange={(e) => setConfirmPhone(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="请再次输入同一手机号以防填错"
                autoComplete="off"
                className={`mt-1.5 w-full rounded-xl border bg-brand-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none ${
                  phoneMismatch
                    ? 'border-[#D93025] focus:border-[#D93025]'
                    : 'border-line focus:border-[#07C160]'
                }`}
              />
              {phoneMismatch && (
                <p className="mt-1 text-[11px] font-medium text-[#D93025]">
                  两次输入的手机号不一致，请检查核对
                </p>
              )}
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer select-none text-xs text-ink">
              <input
                type="checkbox"
                checked={confirmedPhoneMatch}
                onChange={(e) => setConfirmedPhoneMatch(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-line accent-[#07C160]"
              />
              <span className="leading-relaxed text-ink-muted">
                我已核对并确认手机号无误，知晓套餐将<strong className="font-semibold text-ink">按该手机号匹配 OnlyNail 小程序账号并自动生效</strong>
              </span>
            </label>

            {errorMsg && (
              <div className="rounded-xl border border-[#F5C2C0] bg-[#FFF5F5] px-3.5 py-3 text-xs text-[#9E1C16] space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="leading-relaxed">{errorMsg}</span>
                </div>
                {isUnregisteredError && onOpenMiniProgramQr && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose()
                      onOpenMiniProgramQr()
                    }}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-ink px-3.5 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                  >
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>微信扫码先登录小程序绑定手机号</span>
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#07C160] px-5 text-sm font-semibold text-white transition hover:bg-[#06AD56] disabled:opacity-60"
            >
              <Wallet className="h-4 w-4" aria-hidden="true" />
              <span>
                {submitting
                  ? '正在核验账号并创建微信支付...'
                  : `微信支付 ${formatYuan(previewAmount)}`}
              </span>
            </button>
          </form>
        )}

        {/* Step 2: 等待微信支付 */}
        {step === 'paying' && orderInfo && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-[#B7EBC8] bg-[#ECFDF3]/70 px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
              <span className="text-[#065F30] truncate">
                生效账号：{orderInfo.maskedPhone}
              </span>
              <span className="shrink-0 font-bold text-[#07C160] tabular-nums">
                ¥{orderInfo.amount.toFixed(2)}
              </span>
            </div>

            {orderInfo.deductionAmount && orderInfo.deductionAmount > 0 ? (
              <p className="text-[11px] text-ink-muted text-center">
                已自动抵扣原套餐剩余价值 ¥{orderInfo.deductionAmount.toFixed(2)}
              </p>
            ) : null}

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
                  支付成功后系统将自动为手机号 {orderInfo.maskedPhone} 对应的 OnlyNail 小程序账号更新套餐。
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
                  支付成功后将自动更新 {orderInfo.maskedPhone} 的小程序套餐并刷新本页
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
                onClick={handleManualCheck}
                disabled={checkingStatus}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full border border-[#B7EBC8] bg-[#ECFDF3] px-4 text-xs font-semibold text-[#067A3D] transition hover:bg-[#DCFCE7] disabled:opacity-60"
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
                  className="inline-flex min-h-[38px] w-full items-center justify-center rounded-full bg-[#07C160] px-4 text-xs font-semibold text-white transition hover:bg-[#06AD56]"
                >
                  {mockConfirming ? '模拟确认中...' : '开发环境：模拟支付成功'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Step 3: 支付成功，已自动更新小程序套餐 */}
        {step === 'paid' && paidResult && (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-[#B7EBC8] bg-[#ECFDF3] p-4 flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#07C160]" aria-hidden="true" />
              <div className="text-xs leading-relaxed">
                <p className="text-sm font-bold text-[#065F30]">
                  支付成功，小程序套餐已自动生效！
                </p>
                <p className="mt-1 text-[#065F30]/90">
                  已为手机号 <strong className="font-semibold">{paidResult.maskedPhone}</strong> 对应的 OnlyNail 美甲师账号更新套餐权益。
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-brand-bg p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">当前生效套餐</span>
                <span className="font-bold text-ink">
                  {paidResult.subscription?.planName || plan.name}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">套餐有效期至</span>
                <span className="font-semibold text-ink tabular-nums">
                  {formatDateCn(paidResult.subscription?.expiredAt)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">支付单号</span>
                <span className="font-mono text-[11px] text-ink-muted">
                  {paidResult.paymentNo}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {onOpenMiniProgramQr && (
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onOpenMiniProgramQr()
                  }}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#07C160] px-5 text-sm font-semibold text-white transition hover:bg-[#06AD56]"
                >
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                  <span>打开 OnlyNail 小程序查看权益</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[40px] w-full items-center justify-center rounded-full border border-line bg-surface px-5 text-xs font-semibold text-ink transition hover:bg-brand-bg"
              >
                完成并关闭
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
