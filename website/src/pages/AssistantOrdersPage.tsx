import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileSearch,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import { Meta } from '../components/Meta'
import {
  listMyAssistantOrders,
  reissueMyAssistantOrderLink,
  requestMyAssistantOrderRefund,
  sendAssistantOrderSms,
  verifyAssistantOrderSms,
  type BuyerOrderItem,
} from '../services/api'

const SESSION_STORAGE_KEY = 'onlynail_assistant_order_session_v1'

interface StoredSession {
  token: string
  phone: string
  expiresAt: string
}

function loadStoredSession(): StoredSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredSession
    if (!parsed?.token || !parsed?.expiresAt) return null
    if (new Date(parsed.expiresAt).getTime() <= Date.now()) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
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

const ORDER_STATUS_LABEL: Record<string, string> = {
  paid: '已支付',
  refund_pending: '退款审核中',
  refunded: '已原路退款',
}

export default function AssistantOrdersPage() {
  const [session, setSession] = useState<StoredSession | null>(() => loadStoredSession())
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [sendingSms, setSendingSms] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null)
  const [authError, setAuthError] = useState<string | null>(null)
  const [authNotice, setAuthNotice] = useState<string | null>(null)

  const [orders, setOrders] = useState<BuyerOrderItem[]>([])
  const [loadingOrders, setLoadingOrders] = useState(false)
  const [listError, setListError] = useState<string | null>(null)
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [reissuingOrderNo, setReissuingOrderNo] = useState<string | null>(null)

  const [refundingOrderNo, setRefundingOrderNo] = useState<string | null>(null)
  const [refundReason, setRefundReason] = useState('')
  const [submittingRefund, setSubmittingRefund] = useState(false)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [cooldown])

  const fetchOrders = useCallback(async (token: string) => {
    setLoadingOrders(true)
    setListError(null)
    try {
      const res = await listMyAssistantOrders(token)
      setOrders(res.orders || [])
    } catch (err) {
      const msg = err instanceof Error ? err.message : '加载订单列表失败'
      setListError(msg)
      if (msg.includes('过期') || msg.includes('登录') || msg.includes('凭证')) {
        window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
        setSession(null)
      }
    } finally {
      setLoadingOrders(false)
    }
  }, [])

  useEffect(() => {
    if (session?.token) {
      fetchOrders(session.token)
    }
  }, [session?.token, fetchOrders])

  const handleSendSms = async () => {
    setAuthError(null)
    setAuthNotice(null)
    setDevCodeHint(null)
    const trimmed = phone.trim()
    if (!/^1[3-9]\d{9}$/.test(trimmed)) {
      setAuthError('请输入正确的 11 位中国大陆手机号')
      return
    }
    setSendingSms(true)
    try {
      const res = await sendAssistantOrderSms(trimmed)
      setCooldown(60)
      setAuthNotice(`验证码已发送至 ${res.maskedPhone}，5 分钟内有效`)
      if (res.devCode) {
        setDevCodeHint(res.devCode)
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : '发送验证码失败')
    } finally {
      setSendingSms(false)
    }
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    const trimmedPhone = phone.trim()
    const trimmedCode = code.trim()
    if (!/^1[3-9]\d{9}$/.test(trimmedPhone)) {
      setAuthError('请输入正确的 11 位中国大陆手机号')
      return
    }
    if (!/^\d{6}$/.test(trimmedCode)) {
      setAuthError('请输入 6 位数字短信验证码')
      return
    }
    setVerifying(true)
    try {
      const res = await verifyAssistantOrderSms(trimmedPhone, trimmedCode)
      const nextSession: StoredSession = {
        token: res.sessionToken,
        phone: res.phone,
        expiresAt: res.expiresAt,
      }
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSession))
      setSession(nextSession)
      setCode('')
      setDevCodeHint(null)
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : '验证码登录失败')
    } finally {
      setVerifying(false)
    }
  }

  const handleLogout = () => {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
    setSession(null)
    setOrders([])
    setActionNotice(null)
    setListError(null)
  }

  const handleCopy = (key: string, value: string) => {
    copyText(value, () => {
      setCopiedKey(key)
      setTimeout(() => {
        setCopiedKey((cur) => (cur === key ? null : cur))
      }, 2000)
    })
  }

  const handleReissue = async (orderNo: string) => {
    if (!session?.token) return
    setReissuingOrderNo(orderNo)
    setListError(null)
    setActionNotice(null)
    try {
      const res = await reissueMyAssistantOrderLink(session.token, orderNo)
      setActionNotice(
        `订单 ${orderNo} 已重新生成专属交付链接（4 小时内有效、最多打开 3 次，剩余自助补发 ${res.remainingReissues} 次），并同步短信发送。`,
      )
      await fetchOrders(session.token)
    } catch (err) {
      setListError(err instanceof Error ? err.message : '重新获取交付链接失败')
    } finally {
      setReissuingOrderNo(null)
    }
  }

  const handleConfirmRefundRequest = async (orderNo: string) => {
    if (!session?.token) return
    setSubmittingRefund(true)
    setListError(null)
    setActionNotice(null)
    try {
      const res = await requestMyAssistantOrderRefund(
        session.token,
        orderNo,
        refundReason,
      )
      setActionNotice(res.message)
      setRefundingOrderNo(null)
      setRefundReason('')
      await fetchOrders(session.token)
    } catch (err) {
      setListError(err instanceof Error ? err.message : '提交退款申请失败')
    } finally {
      setSubmittingRefund(false)
    }
  }

  return (
    <div className="min-h-screen bg-brand-bg text-ink">
      <Meta
        title="已购订单查询 — OnlyNail 美甲师助手"
        description="使用下单手机号和短信验证码登录，查看已购技能包订单、找回或重新获取专属交付链接，或按规则申请原路退款。"
        noIndex
      />

      <NavBar />

      <main id="main" className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-ink">
              <FileSearch size={13} />
              <span>官网微信支付订单查询</span>
            </span>
            <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              我的技能包订单
            </h1>
            <p className="mt-1.5 text-sm text-ink-muted">
              输入下单时填写的手机号与短信验证码，随时找回交付链接、过期重发或申请原路退款。
            </p>
          </div>

          <Link
            to="/assistant#pricing"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-ink transition hover:bg-active-surface"
          >
            <ArrowLeft size={14} />
            <span>返回技能包列表</span>
          </Link>
        </div>

        {/* 未登录：手机号 + 短信验证码 */}
        {!session ? (
          <section className="rounded-3xl border border-line bg-surface p-6 sm:p-8 max-w-lg">
            <form onSubmit={handleVerify} className="space-y-4">
              <div>
                <label
                  htmlFor="order-lookup-phone"
                  className="block text-xs font-semibold text-ink"
                >
                  下单手机号
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="relative flex-1">
                    <Smartphone
                      size={15}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted"
                    />
                    <input
                      id="order-lookup-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={11}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder="请输入 11 位手机号"
                      autoComplete="tel"
                      className="w-full rounded-xl border border-line bg-brand-bg pl-9 pr-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-ink focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="order-lookup-code"
                  className="block text-xs font-semibold text-ink"
                >
                  短信验证码
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    id="order-lookup-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="请输入 6 位验证码"
                    autoComplete="one-time-code"
                    className="flex-1 rounded-xl border border-line bg-brand-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-ink focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSendSms}
                    disabled={sendingSms || cooldown > 0}
                    className="inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-xl border border-line bg-brand-bg px-4 text-xs font-semibold text-ink transition hover:bg-active-surface disabled:opacity-50"
                  >
                    {sendingSms
                      ? '发送中...'
                      : cooldown > 0
                        ? `${cooldown}s 后重发`
                        : '获取验证码'}
                  </button>
                </div>
              </div>

              {authNotice && (
                <div className="flex items-start gap-2 rounded-xl border border-line bg-brand-bg px-3.5 py-2.5 text-xs text-ink">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
                  <div>
                    <p>{authNotice}</p>
                    {devCodeHint && (
                      <p className="mt-1 font-mono font-semibold">
                        开发模式验证码：{devCodeHint}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {authError && (
                <div className="flex items-start gap-2 rounded-xl border border-line bg-brand-bg px-3.5 py-2.5 text-xs text-ink">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={verifying}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-ink px-5 text-sm font-semibold text-inverse transition hover:bg-action-pressed disabled:opacity-60"
              >
                {verifying ? '正在验证...' : '验证并查询订单'}
              </button>
            </form>
          </section>
        ) : (
          /* 已登录：订单列表 */
          <section className="space-y-5">
            <div className="rounded-2xl border border-line bg-surface px-5 py-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm">
                <ShieldCheck size={17} className="text-ink" />
                <span>
                  当前查单手机号：<strong className="font-bold text-ink">{session.phone}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fetchOrders(session.token)}
                  disabled={loadingOrders}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-line bg-brand-bg px-3.5 text-xs font-semibold text-ink transition hover:bg-active-surface"
                >
                  <RefreshCw size={13} className={loadingOrders ? 'animate-spin' : ''} />
                  <span>刷新</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-xs font-medium text-ink-muted transition hover:bg-brand-bg hover:text-ink"
                >
                  <LogOut size={13} />
                  <span>切换手机号</span>
                </button>
              </div>
            </div>

            {actionNotice && (
              <div className="flex items-start gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-xs leading-relaxed text-ink">
                <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
                <span>{actionNotice}</span>
              </div>
            )}

            {listError && (
              <div className="flex items-start gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-xs leading-relaxed text-ink">
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                <span>{listError}</span>
              </div>
            )}

            {loadingOrders ? (
              <div className="rounded-3xl border border-line bg-surface p-10 text-center text-sm text-ink-muted">
                正在加载订单记录...
              </div>
            ) : orders.length === 0 ? (
              <div className="rounded-3xl border border-line bg-surface p-10 text-center space-y-3">
                <p className="text-base font-bold text-ink">该手机号暂无已支付的官网技能包订单</p>
                <p className="text-xs text-ink-muted">
                  如果您是通过闲鱼渠道购买，请直接在闲鱼聊天窗口查看专属交付链接。
                </p>
                <div className="pt-2">
                  <Link
                    to="/assistant#pricing"
                    className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-ink px-5 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                  >
                    去挑选技能包
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => {
                  const isActiveLink =
                    order.status === 'paid' && order.delivery?.status === 'active'
                  const isRefundingThis = refundingOrderNo === order.orderNo

                  return (
                    <article
                      key={order.orderNo}
                      className="rounded-3xl border border-line bg-surface p-5 sm:p-6 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-bold text-ink">
                              {order.packageName}
                            </h2>
                            <span className="rounded-full border border-line bg-brand-bg px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                              {order.version}
                            </span>
                            <span className="rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-semibold text-inverse">
                              {ORDER_STATUS_LABEL[order.status] || order.status}
                            </span>
                          </div>
                          <p className="text-xs text-ink-muted">
                            订单号：<span className="font-mono">{order.orderNo}</span>
                            {' · '}支付时间：{formatDateTime(order.paidAt || order.createdAt)}
                          </p>
                        </div>

                        <div className="text-right tabular-nums">
                          <p className="text-xl font-bold text-ink">
                            ¥{order.amount.toFixed(2)}
                          </p>
                          <p className="text-[11px] text-ink-muted">微信支付</p>
                        </div>
                      </div>

                      {/* 交付链接区 */}
                      {order.status === 'paid' && order.delivery && (
                        <div className="rounded-2xl border border-line bg-brand-bg p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                              <Clock size={14} />
                              {isActiveLink
                                ? `专属交付链接有效（已打开 ${order.delivery.openCount} / ${order.delivery.maxOpens} 次）`
                                : order.delivery.status === 'expired'
                                  ? '原交付链接已超过 4 小时有效期'
                                  : order.delivery.status === 'exhausted'
                                    ? `原交付链接已达最大打开次数（${order.delivery.maxOpens} 次）`
                                    : '交付链接已作废'}
                            </span>
                            <span className="text-ink-muted">
                              过期时间：{formatDateTime(order.delivery.expiresAt)}
                            </span>
                          </div>

                          {isActiveLink ? (
                            <div className="space-y-2.5">
                              <p className="break-all font-mono text-xs text-ink">
                                {order.delivery.deliveryUrl}
                              </p>
                              <div className="flex flex-wrap items-center gap-2">
                                <a
                                  href={order.delivery.deliveryUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
                                >
                                  <span>打开交付页导入豆包</span>
                                  <ExternalLink size={13} />
                                </a>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopy(
                                      `link-${order.orderNo}`,
                                      order.delivery!.deliveryUrl,
                                    )
                                  }
                                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-ink transition hover:bg-active-surface"
                                >
                                  {copiedKey === `link-${order.orderNo}` ? (
                                    <Check size={13} />
                                  ) : (
                                    <Copy size={13} />
                                  )}
                                  <span>
                                    {copiedKey === `link-${order.orderNo}`
                                      ? '已复制链接'
                                      : '复制交付链接'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          ) : order.canReissue ? (
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <p className="text-xs text-ink-muted">
                                可自助重新获取最新限时链接（本单剩余 {order.remainingReissues} 次补发机会）。
                              </p>
                              <button
                                type="button"
                                onClick={() => handleReissue(order.orderNo)}
                                disabled={reissuingOrderNo === order.orderNo}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-inverse transition hover:bg-action-pressed disabled:opacity-60"
                              >
                                <RotateCcw size={13} />
                                <span>
                                  {reissuingOrderNo === order.orderNo
                                    ? '正在重新生成...'
                                    : '重新获取交付链接'}
                                </span>
                              </button>
                            </div>
                          ) : (
                            <p className="text-xs text-ink-muted">
                              自助重发次数已用完或链接已作废，如需协助请前往{' '}
                              <Link to="/contact" className="font-semibold text-ink underline">
                                联系官方客服
                              </Link>
                              。
                            </p>
                          )}
                        </div>
                      )}

                      {/* 退款规则与申请区 */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5 text-xs">
                        <p className="text-ink-muted">{order.refundEligibilityNote}</p>

                        {order.canRequestRefund && !isRefundingThis && (
                          <button
                            type="button"
                            onClick={() => {
                              setRefundingOrderNo(order.orderNo)
                              setRefundReason(
                                order.isDuplicatePackage
                                  ? '重复购买同款技能包，申请退回一笔'
                                  : '尚未打开交付链接，申请原路退款',
                              )
                            }}
                            className="inline-flex min-h-[34px] items-center rounded-full border border-line bg-brand-bg px-3.5 text-xs font-semibold text-ink transition hover:bg-active-surface"
                          >
                            申请原路退款
                          </button>
                        )}
                      </div>

                      {isRefundingThis && (
                        <div className="rounded-2xl border border-line bg-brand-bg p-4 space-y-3">
                          <p className="text-xs font-semibold text-ink">
                            确认提交退款申请？（提交后当前交付链接将立即作废，后台审核后原路退回微信支付账户）
                          </p>
                          <input
                            type="text"
                            maxLength={200}
                            value={refundReason}
                            onChange={(e) => setRefundReason(e.target.value)}
                            placeholder="填写退款原因（选填）"
                            className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink focus:border-ink focus:outline-none"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleConfirmRefundRequest(order.orderNo)}
                              disabled={submittingRefund}
                              className="inline-flex min-h-[36px] items-center rounded-full bg-ink px-4 text-xs font-semibold text-inverse transition hover:bg-action-pressed disabled:opacity-60"
                            >
                              {submittingRefund ? '提交中...' : '确认提交退款申请'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRefundingOrderNo(null)
                                setRefundReason('')
                              }}
                              className="inline-flex min-h-[36px] items-center rounded-full border border-line bg-surface px-4 text-xs font-medium text-ink-muted hover:text-ink"
                            >
                              取消
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {/* 退款与交付保障说明 */}
        <section className="rounded-3xl border border-line bg-surface p-6 text-xs leading-relaxed text-ink-muted space-y-2">
          <h2 className="text-sm font-bold text-ink">退款与售后规则说明</h2>
          <ul className="list-disc pl-4 space-y-1">
            <li>虚拟技能资料：交付链接一经打开或导入豆包后，不支持无理由退款。</li>
            <li>未打开交付链接的订单，可直接在上方提交退款申请，核实后原路退回微信支付账户。</li>
            <li>如不慎重复购买同一款技能包，可申请退回其中一笔。</li>
            <li>交付链接 4 小时内有效、最多打开 3 次；过期后每笔订单最多支持自助补发 2 次，导入豆包后永久使用并含 1 年内版本更新。</li>
          </ul>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
