import { useCallback, useEffect, useState } from 'react'
import { ArrowUpRight, CheckCircle2, Smartphone, Monitor, RefreshCw, QrCode } from 'lucide-react'
import { Link } from 'react-router-dom'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import OpenMiniprogramCard from '../components/OpenMiniprogramCard'
import ScanQrModal from '../components/ScanQrModal'
import { Meta } from '../components/Meta'
import { useLang } from '../i18n/LanguageContext'
import { trackFunnelEvent } from '../utils/funnel'

const CREATOR_BASE_URL = import.meta.env.VITE_CREATOR_URL || 'https://tech.lunails.cn'
const CREATOR_LOGIN_URL = `${CREATOR_BASE_URL}/login`
const CREATOR_SUBSCRIPTION_URL = `${CREATOR_BASE_URL}/subscription`

function extractApiError(data: unknown, fallback: string): string {
  if (data && typeof data === 'object' && 'message' in data) {
    const msg = (data as { message?: unknown }).message
    if (typeof msg === 'string' && msg) return msg
    if (Array.isArray(msg) && typeof msg[0] === 'string') return msg[0]
  }
  return fallback
}

export function ArtistRegisterFormSection() {
  const { isZh } = useLang()

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [inviteKey, setInviteKey] = useState('')
  const [captchaId, setCaptchaId] = useState('')
  const [captchaSvg, setCaptchaSvg] = useState('')
  const [captchaCode, setCaptchaCode] = useState('')
  const [captchaLoading, setCaptchaLoading] = useState(false)
  const [agreed, setAgreed] = useState(false)

  const [submitting, setSubmitting] = useState(false)

  const refreshCaptcha = useCallback(async () => {
    setCaptchaLoading(true)
    try {
      const res = await fetch('/api/public/captcha', { cache: 'no-store' })
      const data = await res.json().catch(() => null)
      if (res.ok && data && typeof data.captchaId === 'string' && typeof data.svgDataUri === 'string') {
        setCaptchaId(data.captchaId)
        setCaptchaSvg(data.svgDataUri)
        setCaptchaCode('')
      }
    } catch {
      // 网络波动时保留点击重试入口
    } finally {
      setCaptchaLoading(false)
    }
  }, [])

  useEffect(() => {
    trackFunnelEvent('register_view', '/register')
    void refreshCaptcha()
  }, [refreshCaptcha])
  const [error, setError] = useState('')
  const [conflictPhone, setConflictPhone] = useState(false)
  const [registered, setRegistered] = useState<{ phone: string; name: string } | null>(null)

  const pwdLenOk = password.length >= 8
  const pwdLetterOk = /[A-Za-z]/.test(password)
  const pwdDigitOk = /\d/.test(password)
  const normalizedInvite = inviteKey.trim().toUpperCase()
  const inviteInvalid = Boolean(normalizedInvite) && !/^[A-Z0-9]{16}$/.test(normalizedInvite)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setConflictPhone(false)

    const trimmedName = name.trim()
    if (trimmedName.length < 2 || trimmedName.length > 20) {
      setError(isZh ? '请输入 2–20 字美甲师称呼或姓名' : 'Please enter an artist name (2–20 chars)')
      return
    }
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      setError(isZh ? '请输入有效的 11 位中国大陆手机号' : 'Please enter a valid 11-digit mobile number')
      return
    }
    if (!pwdLenOk || !pwdLetterOk || !pwdDigitOk) {
      setError(
        isZh
          ? '密码至少 8 位，且需同时包含字母和数字'
          : 'Password must be at least 8 characters with letters and numbers',
      )
      return
    }
    if (password !== confirmPassword) {
      setError(isZh ? '两次输入的密码不一致' : 'Passwords do not match')
      return
    }
    if (inviteInvalid) {
      setError(
        isZh
          ? '推荐码/激活密钥应为 16 位大写字母和数字（选填，可留空直接免费注册）'
          : 'Invite key must be 16 alphanumeric characters (optional)',
      )
      return
    }
    const trimmedCaptcha = captchaCode.trim()
    if (!captchaId || !/^[A-Za-z0-9]{4,6}$/.test(trimmedCaptcha)) {
      setError(isZh ? '请输入图片中的 4 位图形验证码' : 'Please enter the 4-character verification code')
      return
    }
    if (!agreed) {
      setError(isZh ? '请先阅读并同意用户协议与隐私政策' : 'Please agree to the Terms and Privacy Policy')
      return
    }

    trackFunnelEvent('register_submit', '/register')
    setSubmitting(true)
    try {
      const payload: Record<string, string> = {
        name: trimmedName,
        phone,
        password,
        captchaId,
        captchaCode: trimmedCaptcha,
      }
      if (normalizedInvite) {
        payload.inviteKey = normalizedInvite
      }

      const res = await fetch('/api/technician/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        if (res.status === 409) {
          setConflictPhone(true)
        }
        void refreshCaptcha()
        setError(
          extractApiError(
            data,
            isZh ? '注册失败，请检查填写信息后重试' : 'Registration failed, please try again',
          ),
        )
        return
      }
      const accessToken =
        data && typeof data.accessToken === 'string' ? data.accessToken : ''
      if (accessToken) {
        window.location.href = `${CREATOR_BASE_URL}/?welcome=1#auth_token=${encodeURIComponent(accessToken)}`
        return
      }
      setRegistered({ phone, name: trimmedName })
    } catch {
      setError(isZh ? '网络异常，请稍后重试' : 'Network error, please try again')
    } finally {
      setSubmitting(false)
    }
  }

  const inputClass =
    'w-full min-h-[48px] rounded-xl border border-[var(--nb-line)] bg-[var(--nb-surface)] px-4 text-base text-[var(--nb-ink)] placeholder:text-[var(--nb-muted)] focus:outline-none focus:border-[var(--nb-ink)]'

  return (
    <div className="mx-auto max-w-[460px] text-left">
      {!registered ? (
        <div className="rounded-2xl border border-[var(--nb-line)] bg-[var(--nb-surface)] p-5 sm:p-7">
              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl border border-[var(--nb-ink)] bg-[var(--nb-page)] px-4 py-3 text-sm text-[var(--nb-ink)]"
                >
                  <p>{error}</p>
                  {conflictPhone && (
                    <a
                      href={CREATOR_LOGIN_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold underline"
                    >
                      {isZh ? '前往美甲师后台直接登录' : 'Sign in to Artist Console'}
                      <ArrowUpRight size={14} />
                    </a>
                  )}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="reg-name" className="mb-1.5 block text-xs font-semibold text-[var(--nb-secondary)]">
                    {isZh ? '美甲师称呼 / 姓名' : 'Artist name'}
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    maxLength={20}
                    placeholder={isZh ? '请输入 2–20 字称呼或姓名' : 'Your display name (2–20 chars)'}
                    value={name}
                    onChange={(e) => setName(e.target.value.slice(0, 20))}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="reg-phone" className="mb-1.5 block text-xs font-semibold text-[var(--nb-secondary)]">
                    {isZh ? '手机号' : 'Mobile number'}
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    placeholder={isZh ? '请输入 11 位手机号码' : '11-digit mobile number'}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="reg-password" className="mb-1.5 block text-xs font-semibold text-[var(--nb-secondary)]">
                    {isZh ? '登录密码' : 'Password'}
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    placeholder={isZh ? '至少 8 位，需包含字母和数字' : 'At least 8 chars, letters & numbers'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={inputClass}
                  />
                  <div className="mt-2 flex flex-wrap gap-3 text-xs">
                    <span className={pwdLenOk ? 'font-semibold text-[var(--nb-ink)]' : 'text-[var(--nb-muted)]'}>
                      {pwdLenOk ? '✓' : '·'} {isZh ? '至少8位' : '8+ chars'}
                    </span>
                    <span className={pwdLetterOk ? 'font-semibold text-[var(--nb-ink)]' : 'text-[var(--nb-muted)]'}>
                      {pwdLetterOk ? '✓' : '·'} {isZh ? '含字母' : 'Letters'}
                    </span>
                    <span className={pwdDigitOk ? 'font-semibold text-[var(--nb-ink)]' : 'text-[var(--nb-muted)]'}>
                      {pwdDigitOk ? '✓' : '·'} {isZh ? '含数字' : 'Numbers'}
                    </span>
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-confirm" className="mb-1.5 block text-xs font-semibold text-[var(--nb-secondary)]">
                    {isZh ? '确认密码' : 'Confirm password'}
                  </label>
                  <input
                    id="reg-confirm"
                    type="password"
                    placeholder={isZh ? '请再次输入登录密码' : 'Re-enter password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label htmlFor="reg-invite" className="font-semibold text-[var(--nb-secondary)]">
                      {isZh ? '推荐码 / 激活密钥' : 'Invite / Activation Key'}
                    </label>
                    <span className="text-[var(--nb-muted)]">{isZh ? '选填 · 可跳过' : 'Optional'}</span>
                  </div>
                  <input
                    id="reg-invite"
                    type="text"
                    maxLength={16}
                    placeholder={isZh ? '如有 16 位推荐码或激活密钥可填写' : 'Optional 16-character key'}
                    value={inviteKey}
                    onChange={(e) =>
                      setInviteKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16))
                    }
                    className={`${inputClass} border-dashed tracking-widest placeholder:tracking-normal`}
                  />
                  {inviteInvalid && (
                    <p className="mt-1.5 text-xs text-[var(--nb-secondary)]">
                      {isZh
                        ? '推荐码/激活密钥应为 16 位字母数字（可留空直接免费注册）'
                        : 'Must be 16 alphanumeric characters, or leave blank'}
                    </p>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label htmlFor="reg-captcha" className="font-semibold text-[var(--nb-secondary)]">
                      {isZh ? '图形验证码' : 'Verification code'}
                    </label>
                    <span className="text-[var(--nb-muted)]">{isZh ? '点击图片可刷新' : 'Click image to refresh'}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <input
                      id="reg-captcha"
                      type="text"
                      maxLength={6}
                      autoComplete="off"
                      placeholder={isZh ? '输入右侧 4 位字符' : 'Enter 4 characters'}
                      value={captchaCode}
                      onChange={(e) => setCaptchaCode(e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 6))}
                      className={`${inputClass} flex-1 uppercase tracking-widest placeholder:normal-case placeholder:tracking-normal`}
                    />
                    <button
                      type="button"
                      onClick={() => void refreshCaptcha()}
                      disabled={captchaLoading}
                      title={isZh ? '点击刷新验证码' : 'Refresh verification code'}
                      className="flex h-[48px] w-[132px] shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--nb-line)] bg-[var(--nb-page)] transition hover:border-[var(--nb-ink)]"
                    >
                      {captchaSvg ? (
                        <img src={captchaSvg} alt={isZh ? '图形验证码' : 'Captcha'} className="h-[44px] w-[132px] object-contain" />
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-[var(--nb-muted)]">
                          <RefreshCw size={13} className={captchaLoading ? 'animate-spin' : ''} />
                          {isZh ? '获取验证码' : 'Load'}
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-xs leading-relaxed text-[var(--nb-secondary)]">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--nb-action)]"
                  />
                  <span>
                    {isZh
                      ? '我已阅读并同意 OnlyNail《用户协议》和《隐私政策》'
                      : 'I agree to the OnlyNail Terms of Service and Privacy Policy'}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="site-button w-full"
                  style={{ minHeight: '50px' }}
                >
                  {submitting
                    ? isZh
                      ? '正在创建账号...'
                      : 'Creating account...'
                    : isZh
                      ? '免费注册美甲师账号'
                      : 'Register Free Artist Account'}
                </button>
              </form>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--nb-line)] pt-4 text-xs text-[var(--nb-secondary)]">
                <span>{isZh ? '已有账号？' : 'Already have an account?'}</span>
                <a
                  href={CREATOR_LOGIN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--nb-ink)] hover:underline"
                >
                  {isZh ? '直接登录美甲师后台' : 'Sign in to Console'}
                  <ArrowUpRight size={14} />
                </a>
              </div>
            </div>
        ) : (
          <div className="mx-auto max-w-[760px]">
            <div className="rounded-2xl border border-[var(--nb-line)] bg-[var(--nb-surface)] p-6 sm:p-8">
              <div className="flex items-start gap-3">
                <CheckCircle2 size={28} className="shrink-0 text-[var(--nb-ink)] mt-0.5" />
                <div>
                  <p className="eyebrow">
                    {isZh ? '注册成功 · 核心工具永久免费 + 30 天大容量云相册体验' : 'ACCOUNT READY · FREE CORE TOOLS + 30-DAY CLOUD ALBUM TRIAL'}
                  </p>
                  <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-[var(--nb-ink)]">
                    {isZh
                      ? `欢迎加入，${registered.name}`
                      : `Welcome to OnlyNail, ${registered.name}`}
                  </h1>
                  <p className="mt-2 text-sm text-[var(--nb-secondary)]">
                    {isZh
                      ? `账号 ${registered.phone} 已开通。按下面两步即可开始用小程序接单、用网页管理套餐。`
                      : `Account ${registered.phone} is ready. Follow the two steps below to start taking bookings.`}
                  </p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[var(--nb-line)] bg-[var(--nb-page)] p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-[var(--nb-ink)]">
                      <Smartphone size={18} />
                      <span>{isZh ? '第一步：打开小程序日常接单' : 'Step 1: Open the WeChat Mini Program'}</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--nb-secondary)]">
                      {isZh
                        ? '打开 OnlyNail 小程序，用刚刚注册的手机号和密码登录，即可开始发报价单、管档期、记老客。'
                        : 'Open OnlyNail Mini Program and sign in with the phone number and password you just created.'}
                    </p>
                  </div>
                  <OpenMiniprogramCard target="login" phone={registered.phone} />
                </div>

                <div className="rounded-2xl border border-[var(--nb-line)] bg-[var(--nb-page)] p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-[var(--nb-ink)]">
                      <Monitor size={18} />
                      <span>{isZh ? '第二步：网页后台管理与订阅续费' : 'Step 2: Web Console & Subscription'}</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--nb-secondary)]">
                      {isZh
                        ? '平时在小程序接单，需要批量上传作品或后续升级续费时，用同一手机号登录网页后台即可，所有数据实时同步。'
                        : 'Use the web console anytime with the same phone number for batch edits and plan upgrades.'}
                    </p>
                    <ol className="mt-4 space-y-2 text-xs text-[var(--nb-ink)]">
                      <li>1. {isZh ? '填好常用服务价格，传几张代表作品图' : 'Add your core services and portfolio photos'}</li>
                      <li>2. {isZh ? '设好每天接单时间与到店 / 上门方式' : 'Configure daily booking hours and studio/home rules'}</li>
                      <li>3. {isZh ? '把个人主页或 10 秒报价单发给微信客人' : 'Share your artist page or 10-second quote card in WeChat'}</li>
                    </ol>
                  </div>

                  <div className="mt-5 flex flex-col gap-2.5">
                    <a
                      href={CREATOR_LOGIN_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="site-button small w-full"
                    >
                      {isZh ? '登录美甲师网页后台' : 'Open Artist Web Console'}
                      <ArrowUpRight size={15} />
                    </a>
                    <a
                      href={CREATOR_SUBSCRIPTION_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="site-button secondary small w-full"
                    >
                      {isZh ? '查看版本权益与续费' : 'View Plans & Subscription'}
                      <ArrowUpRight size={15} />
                    </a>
                    <Link to="/" className="mt-1 text-center text-xs text-[var(--nb-muted)] hover:underline">
                      {isZh ? '返回官网首页' : 'Back to Home'}
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
    </div>
  )
}

export default function RegisterPage() {
  const { isZh } = useLang()
  const [scanOpen, setScanOpen] = useState(false)

  return (
    <div className="recruitment-site">
      <Meta
        title={isZh ? '免费注册美甲师账号 — OnlyNail' : 'Register Free — OnlyNail'}
        description={
          isZh
            ? '30 秒免费注册 OnlyNail 独立美甲师账号，核心接单工具永久免费，新账号另赠 30 天大容量云相册体验，网页与微信小程序数据互通。'
            : 'Register your free OnlyNail independent nail artist account in 30 seconds. Core tools stay free forever, plus a 30-day large cloud album trial.'
        }
      />
      <NavBar />

      <main id="main" className="site-container" style={{ paddingTop: '2.5rem', paddingBottom: '4.5rem' }}>
        <div className="mx-auto max-w-[460px] mb-5">
          <p className="eyebrow">
            {isZh ? '核心工具永久免费 · 赠 30 天大容量云相册体验' : 'FREE CORE TOOLS · 30-DAY CLOUD ALBUM TRIAL'}
          </p>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--nb-ink)]">
            {isZh ? '免费创建美甲师账号' : 'Create your OnlyNail account'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--nb-secondary)]">
            {isZh
              ? '本页面面向独立美甲师开通网页后台账号，数据与微信小程序实时互通。预约排班、10 秒报价单、老客档案等核心接单工具永久免费。'
              : 'For independent nail artists. Automatically signs into the web console after registration.'}
          </p>

          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[var(--nb-line)] bg-[var(--nb-surface)] px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--nb-ink)]">
                {isZh ? '不想填表？直接微信扫码进小程序' : 'Prefer WeChat? Scan to start instantly'}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--nb-muted)]">
                {isZh ? '微信一键授权即可体验预约、报价单与专属主页' : 'One-tap WeChat Mini Program onboarding'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setScanOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-xs font-semibold text-inverse transition hover:bg-action-pressed"
            >
              <QrCode size={14} />
              {isZh ? '扫码免填表' : 'Scan QR'}
            </button>
          </div>
        </div>
        <ArtistRegisterFormSection />
      </main>

      <SiteFooter />
      {scanOpen && <ScanQrModal type="try" onClose={() => setScanOpen(false)} />}
    </div>
  )
}
