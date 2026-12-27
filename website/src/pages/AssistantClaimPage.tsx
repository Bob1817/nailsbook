import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import NavBar from '../components/NavBar'
import SiteFooter from '../components/SiteFooter'
import { Meta } from '../components/Meta'
import {
  getPublicAssistantConfig,
  queryAssistantExternalClaimStatus,
  submitAssistantExternalClaim,
  type ExternalClaimPlatform,
  type ExternalClaimResponse,
  type PublicAssistantSkillPackage,
} from '../services/api'

const LAST_CLAIM_STORAGE_KEY = 'onlynail_assistant_last_external_claim_v1'

interface SavedClaimLookup {
  platform: ExternalClaimPlatform
  externalOrderNo: string
  phone: string
}

const PLATFORM_OPTIONS: Array<{
  value: ExternalClaimPlatform
  label: string
  badgeBg: string
  badgeText: string
  orderHint: string
}> = [
  {
    value: 'xiaohongshu',
    label: '小红书',
    badgeBg: 'bg-[#FFF1F3] border-[#FFC7D0]',
    badgeText: 'text-[#C8142E]',
    orderHint: '在小红书「我 → 订单」中复制订单编号',
  },
  {
    value: 'xianyu',
    label: '闲鱼',
    badgeBg: 'bg-[#FFFBE6] border-[#F5E16B]',
    badgeText: 'text-[#6B5800]',
    orderHint: '在闲鱼「我的 → 我买到的」订单详情中复制订单号',
  },
  {
    value: 'douyin',
    label: '抖音',
    badgeBg: 'bg-[#F3F4F6] border-[#D1D5DB]',
    badgeText: 'text-[#161823]',
    orderHint: '在抖音「我的订单」详情中复制订单编号',
  },
]

function parseInitialPlatform(raw: string | null): ExternalClaimPlatform {
  if (raw === 'xiaohongshu' || raw === 'xianyu' || raw === 'douyin') return raw
  return 'xiaohongshu'
}

function loadSavedLookup(): SavedClaimLookup | null {
  try {
    const raw = localStorage.getItem(LAST_CLAIM_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<SavedClaimLookup>
    if (
      parsed &&
      (parsed.platform === 'xiaohongshu' ||
        parsed.platform === 'xianyu' ||
        parsed.platform === 'douyin' ||
        parsed.platform === 'other') &&
      typeof parsed.externalOrderNo === 'string' &&
      parsed.externalOrderNo.trim() &&
      typeof parsed.phone === 'string' &&
      /^1[3-9]\d{9}$/.test(parsed.phone.trim())
    ) {
      return {
        platform: parsed.platform,
        externalOrderNo: parsed.externalOrderNo.trim(),
        phone: parsed.phone.trim(),
      }
    }
  } catch {
    // 忽略本地存储异常
  }
  return null
}

function saveLookup(lookup: SavedClaimLookup) {
  try {
    localStorage.setItem(LAST_CLAIM_STORAGE_KEY, JSON.stringify(lookup))
  } catch {
    // 忽略本地存储异常
  }
}

export default function AssistantClaimPage() {

  const [searchParams] = useSearchParams()
  const initialPlatform = parseInitialPlatform(searchParams.get('platform'))
  const queryPkgCode = (searchParams.get('pkg') || '').trim()
  const queryPkgId = parseInt(searchParams.get('pkgId') || '', 10)

  const [packages, setPackages] = useState<PublicAssistantSkillPackage[]>([])
  const [loadingPackages, setLoadingPackages] = useState(true)
  const [mode, setMode] = useState<'submit' | 'query'>('submit')

  const [platform, setPlatform] = useState<ExternalClaimPlatform>(initialPlatform)
  const [packageId, setPackageId] = useState<number | undefined>(
    Number.isFinite(queryPkgId) ? queryPkgId : undefined,
  )
  const [externalOrderNo, setExternalOrderNo] = useState('')
  const [phone, setPhone] = useState('')
  const [confirmPhone, setConfirmPhone] = useState('')
  const [buyerNote, setBuyerNote] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [claimResult, setClaimResult] = useState<ExternalClaimResponse | null>(null)
  const [lastLookup, setLastLookup] = useState<SavedClaimLookup | null>(null)

  useEffect(() => {
    let active = true
    setLoadingPackages(true)
    getPublicAssistantConfig()
      .then((cfg) => {
        if (!active) return
        const list = (cfg.packages || []).filter((p) => p && p.id)
        setPackages(list)
        if (list.length > 0) {
          let matched: PublicAssistantSkillPackage | undefined
          if (Number.isFinite(queryPkgId)) {
            matched = list.find((p) => p.id === queryPkgId)
          }
          if (!matched && queryPkgCode) {
            matched = list.find(
              (p) =>
                p.skillCode?.toLowerCase() === queryPkgCode.toLowerCase() ||
                p.name.includes(queryPkgCode),
            )
          }
          setPackageId((prev) => prev || matched?.id || list[0].id)
        }
      })
      .catch(() => {
        if (active) setPackages([])
      })
      .finally(() => {
        if (active) setLoadingPackages(false)
      })
    return () => {
      active = false
    }
  }, [queryPkgCode, queryPkgId])

  useEffect(() => {
    const saved = loadSavedLookup()
    if (!saved) return
    setLastLookup(saved)
    setPlatform(saved.platform)
    setExternalOrderNo(saved.externalOrderNo)
    setPhone(saved.phone)
    setConfirmPhone(saved.phone)
    queryAssistantExternalClaimStatus(saved)
      .then((res) => {
        setClaimResult(res)
      })
      .catch(() => {
        // 本地缓存可能已过期或无记录，保持表单态
      })
  }, [])

  const activePlatformMeta = useMemo(
    () => PLATFORM_OPTIONS.find((item) => item.value === platform) || PLATFORM_OPTIONS[0],
    [platform],
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    if (!packageId) {
      setErrorMsg('请选择你购买的技能包')
      return
    }
    if (!externalOrderNo.trim() || externalOrderNo.trim().length < 4) {
      setErrorMsg('请输入完整的平台订单号')
      return
    }
    if (!/^1[3-9]\d{9}$/.test(phone.trim())) {
      setErrorMsg('请输入正确的 11 位中国大陆手机号')
      return
    }
    if (phone.trim() !== confirmPhone.trim()) {
      setErrorMsg('两次输入的手机号不一致，请核对后再提交')
      return
    }

    setSubmitting(true)
    try {
      const res = await submitAssistantExternalClaim({
        platform,
        externalOrderNo,
        packageId,
        phone,
        confirmPhone,
        buyerNote,
      })
      const lookup: SavedClaimLookup = {
        platform,
        externalOrderNo: externalOrderNo.trim(),
        phone: phone.trim(),
      }
      saveLookup(lookup)
      setLastLookup(lookup)
      setClaimResult(res)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '提交失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  const handleQuery = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    if (!externalOrderNo.trim()) {
      setErrorMsg('请输入平台订单号')
      return
    }
    if (!/^1[3-9]\d{9}$/.test(phone.trim())) {
      setErrorMsg('请输入提交时填写的 11 位手机号')
      return
    }
    setSubmitting(true)
    try {
      const lookup: SavedClaimLookup = {
        platform,
        externalOrderNo: externalOrderNo.trim(),
        phone: phone.trim(),
      }
      const res = await queryAssistantExternalClaimStatus(lookup)
      saveLookup(lookup)
      setLastLookup(lookup)
      setClaimResult(res)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '未查到匹配的领取记录')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRefreshStatus = async () => {
    if (!lastLookup) return
    setRefreshing(true)
    setErrorMsg('')
    try {
      const res = await queryAssistantExternalClaimStatus(lastLookup)
      setClaimResult(res)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '刷新失败，请稍后重试')
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-ink">
      <Meta
        title="自助领取权益 · OnlyNail 美甲师 AI 技能包"
        description="小红书、闲鱼、抖音已购买家自助领取通道：填写平台订单号与手机号，一次性领取 AI 技能安装包、配套资料包及 1 年 OnlyNail 小程序最高版会员。"
        noIndex
      />
      <NavBar />

      <main className="flex-1 pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-xl mx-auto">
          <div className="text-center mb-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-medium text-stone-600 mb-3">
              小红书 · 闲鱼 · 抖音 已购买家专属通道
            </span>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
              自助领取三项完整权益
            </h1>
            <p className="mt-2 text-sm text-stone-600 leading-relaxed">
              填写一次平台订单号与手机号，核对通过后即可获取专属交付页并自动开通 1 年最高版小程序会员。
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 mb-6 shadow-xs">
            <div className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-3">
              审核通过后一次性解锁以下 3 项完整内容（一源双轨）
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-[#FAF9F6] border border-stone-200/80 p-3">
                <div className="text-xs font-semibold text-ink">① AI 美甲全能助理</div>
                <div className="mt-1 text-xs text-stone-500 leading-relaxed">
                  一键导入豆包，聊天/发图直接出报价、同城文案与话术
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF9F6] border border-stone-200/80 p-3">
                <div className="text-xs font-semibold text-ink">② 3 本 PDF 手册 + 资料包</div>
                <div className="mt-1 text-xs text-stone-500 leading-relaxed">
                  按入行/提升/经营三阶段整理，不用 AI 也能像看书一样直接用
                </div>
              </div>
              <div className="rounded-xl bg-[#ECFDF3] border border-[#B7EBC8] p-3">
                <div className="text-xs font-semibold text-[#065F30]">③ 1 年 OnlyNail 小程序会员</div>
                <div className="mt-1 text-xs text-[#067A3D] leading-relaxed">
                  按手机号自动开通（未注册也会自动保留，登录即到账，无需兑换码）
                </div>
              </div>
            </div>
          </div>

          {claimResult ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        claimResult.status === 'approved'
                          ? 'border-[#B7EBC8] bg-[#ECFDF3] text-[#067A3D]'
                          : claimResult.status === 'rejected'
                            ? 'border-red-200 bg-red-50 text-red-700'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {claimResult.status === 'approved'
                        ? '审核已通过'
                        : claimResult.status === 'rejected'
                          ? '未通过核验'
                          : '已提交，等待核对订单'}
                    </span>
                    <span className="text-xs text-stone-500">
                      {claimResult.platformLabel} · 订单号 {claimResult.externalOrderNo}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg font-semibold text-ink">
                    {claimResult.packageName}
                  </h2>
                  <p className="mt-1 text-xs text-stone-500">
                    绑定手机号：{claimResult.maskedPhone}
                  </p>
                </div>
              </div>

              {claimResult.status === 'pending' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900 space-y-2">
                  <p className="font-medium">你的领取申请已收到，正在人工核对平台订单号。</p>
                  <p className="text-xs text-amber-800 leading-relaxed">
                    工作时间（9:00–22:00）通常 10 分钟内核对通过。你可以收藏本页面，稍后点击下方按钮刷新进度；核对通过后本页会直接展示专属交付页入口，并自动为你的手机号开通 1 年最高版小程序会员。
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleRefreshStatus}
                      disabled={refreshing}
                      className="inline-flex items-center justify-center rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-60 transition cursor-pointer"
                    >
                      {refreshing ? '正在刷新...' : '刷新审核状态'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setClaimResult(null)
                        setMode('submit')
                      }}
                      className="inline-flex items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-50 transition cursor-pointer"
                    >
                      提交其他订单
                    </button>
                  </div>
                </div>
              )}

              {claimResult.status === 'approved' && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-[#B7EBC8] bg-[#ECFDF3] p-4 space-y-3">
                    <div className="text-sm font-semibold text-[#065F30]">
                      三项权益已为你准备就绪
                    </div>
                    {claimResult.deliveryUrl ? (
                      <a
                        href={claimResult.deliveryUrl}
                        className="w-full inline-flex items-center justify-center rounded-xl bg-[#07C160] hover:bg-[#06AD56] px-4 py-3 text-sm font-semibold text-white transition"
                      >
                        立即进入专属交付页（领取技能包 + 资料包）
                      </a>
                    ) : (
                      <div className="text-xs text-stone-600">
                        交付链接正在同步中，请点击刷新重试。
                      </div>
                    )}
                    <p className="text-xs text-[#067A3D]">
                      提示：专属交付页 72 小时内有效（最多可打开 20 次），请尽快保存资料。
                    </p>
                  </div>

                  {claimResult.vipMessage && (
                    <div
                      className={`rounded-xl border p-4 text-xs leading-relaxed ${
                        claimResult.vipStatus === 'activated' ||
                        claimResult.vipStatus === 'already_claimed'
                          ? 'border-[#B7EBC8] bg-white text-[#065F30]'
                          : 'border-amber-200 bg-amber-50 text-amber-900'
                      }`}
                    >
                      <div className="font-semibold mb-1">
                        OnlyNail 小程序 1 年 Pro 会员状态
                      </div>
                      <div>{claimResult.vipMessage}</div>
                      <div className="mt-1.5 text-stone-700">
                        <strong>去哪里用小程序：</strong>打开微信 → 顶部搜索栏输入 <strong>「OnlyNail」</strong> 进入小程序 → 用刚才提交的同一个手机号一键登录即可自动生效。
                      </div>
                    </div>
                  )}

                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setClaimResult(null)
                        setMode('submit')
                      }}
                      className="text-xs text-stone-500 hover:text-ink underline cursor-pointer"
                    >
                      切换或提交另一笔订单
                    </button>
                  </div>
                </div>
              )}

              {claimResult.status === 'rejected' && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 space-y-2.5">
                  <div className="font-medium">核对未通过</div>
                  <div className="text-xs leading-relaxed">
                    原因：{claimResult.rejectReason || '未核对到有效订单，请核对订单号后重新提交'}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setClaimResult(null)
                      setMode('submit')
                    }}
                    className="inline-flex items-center justify-center rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white hover:bg-stone-800 transition cursor-pointer"
                  >
                    核对信息并重新提交
                  </button>
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xs">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-stone-100 mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setMode('submit')
                    setErrorMsg('')
                  }}
                  className={`py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                    mode === 'submit'
                      ? 'bg-white text-ink shadow-xs'
                      : 'text-stone-600 hover:text-ink'
                  }`}
                >
                  提交订单领取
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('query')
                    setErrorMsg('')
                  }}
                  className={`py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                    mode === 'query'
                      ? 'bg-white text-ink shadow-xs'
                      : 'text-stone-600 hover:text-ink'
                  }`}
                >
                  查询审核进度
                </button>
              </div>

              <form onSubmit={mode === 'submit' ? handleSubmit : handleQuery} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-ink mb-2">购买平台</label>
                  <div className="grid grid-cols-3 gap-2">
                    {PLATFORM_OPTIONS.map((item) => {
                      const active = platform === item.value
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => setPlatform(item.value)}
                          className={`py-2.5 px-3 rounded-xl border text-sm font-medium transition cursor-pointer ${
                            active
                              ? `${item.badgeBg} ${item.badgeText} ring-1 ring-ink/10`
                              : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
                          }`}
                        >
                          {item.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {mode === 'submit' && (
                  <div>
                    <label className="block text-sm font-medium text-ink mb-1.5">
                      购买的技能包
                    </label>
                    <select
                      value={packageId ?? ''}
                      onChange={(e) => setPackageId(Number(e.target.value) || undefined)}
                      disabled={loadingPackages}
                      className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-ink"
                    >
                      {loadingPackages ? (
                        <option value="">正在加载技能包列表...</option>
                      ) : packages.length === 0 ? (
                        <option value="">暂无已上架技能包</option>
                      ) : (
                        packages.map((pkg) => (
                          <option key={pkg.id} value={pkg.id}>
                            {pkg.name}（{pkg.price}）
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-ink mb-1.5">
                    {activePlatformMeta.label}订单号
                  </label>
                  <input
                    type="text"
                    value={externalOrderNo}
                    onChange={(e) => setExternalOrderNo(e.target.value)}
                    placeholder="粘贴你的平台订单编号"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-400 focus:outline-none focus:border-ink"
                    required
                  />
                  <p className="mt-1 text-xs text-stone-500">{activePlatformMeta.orderHint}</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-ink mb-1.5">
                    你的 11 位手机号（用于开通 1 年 OnlyNail 小程序会员）
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))}
                    placeholder="请输入 11 位手机号（未注册小程序也可先填）"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-400 focus:outline-none focus:border-ink"
                    required
                  />
                  <p className="mt-1 text-xs text-stone-500 leading-relaxed">
                    还没注册小程序也没关系：系统会自动登记保留你的 1 年会员。打开微信顶部搜索 <strong>「OnlyNail」</strong> 进入小程序，用这个手机号一键登录即自动到账，无需兑换码。
                  </p>
                </div>

                {mode === 'submit' && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-ink mb-1.5">
                        再次确认手机号
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={11}
                        value={confirmPhone}
                        onChange={(e) =>
                          setConfirmPhone(e.target.value.replace(/\D/g, '').slice(0, 11))
                        }
                        placeholder="请再次输入同一手机号，避免填错"
                        className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-400 focus:outline-none focus:border-ink"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-ink mb-1.5">
                        平台昵称 / 备注（选填）
                      </label>
                      <input
                        type="text"
                        value={buyerNote}
                        onChange={(e) => setBuyerNote(e.target.value)}
                        placeholder={`方便更快核对（如你的${activePlatformMeta.label}昵称）`}
                        className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-400 focus:outline-none focus:border-ink"
                      />
                    </div>
                  </>
                )}

                {errorMsg && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-ink hover:bg-stone-800 px-4 py-3 text-sm font-semibold text-white transition disabled:opacity-60 cursor-pointer"
                >
                  {submitting
                    ? '正在提交...'
                    : mode === 'submit'
                      ? '提交领取申请（核对后自动开通会员）'
                      : '查询审核状态与交付链接'}
                </button>
              </form>
            </div>
          )}

          <div className="mt-6 text-center text-xs text-stone-500 space-x-4">
            <Link to="/assistant" className="hover:text-ink underline">
              返回美甲师 AI 技能包主页
            </Link>
            <Link to="/assistant/orders" className="hover:text-ink underline">
              官网微信支付查单入口
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
