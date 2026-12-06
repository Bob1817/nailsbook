import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Popup, SafeArea, Toast } from 'antd-mobile';
import { QRCodeCanvas } from 'qrcode.react';
import { useAuth } from '../hooks/useAuth';
import { Card } from '../components/base/Card';
import {
  detectMobileEnv,
  fetchMiniprogramLaunchLinks,
  pickLaunchUrl,
} from '../utils/openMiniprogram';
import {
  computeDurationOptions,
  formatFen,
  getCurrentPlan,
  getSubscriptionStatusLabel,
  subscriptionService,
  type CurrentSubscriptionDetail,
  type DurationOption,
  type PlanDefinition,
  type SubscriptionPaymentOrder,
} from '../services/subscription';

function formatPlanPrice(plan: PlanDefinition) {
  if (plan.effectivePrice <= 0) return '免费';
  return `¥${formatFen(Math.round(plan.effectivePrice * 100))}`;
}

function getCycleUnit(billingCycle: string) {
  const lower = String(billingCycle || '').toLowerCase();
  if (lower === 'monthly') return '/月';
  if (lower === 'yearly') return '/年';
  if (lower === 'lifetime') return '永久';
  return '';
}

function PlanCard({
  plan,
  isCurrent,
  onSelect,
}: {
  plan: PlanDefinition;
  isCurrent: boolean;
  onSelect: () => void;
}) {
  const isPopular = Boolean(plan.isRecommended ?? plan.code === 'starter');
  const canPay = plan.effectivePrice > 0;
  const deductionCents =
    !isCurrent && plan.upgradePreview
      ? Math.max(
          0,
          Math.round(
            plan.upgradePreview.deductionCents ??
              (plan.upgradePreview.deductionAmount ? plan.upgradePreview.deductionAmount * 100 : 0),
          ),
        )
      : 0;

  return (
    <div
      className={`relative rounded-[24px] p-5 transition-all ${
        isCurrent
          ? 'bg-[var(--nb-page)] ring-2 ring-[var(--nb-control)]'
          : 'bg-[var(--nb-surface)] ring-1 ring-[var(--nb-line)]'
      } shadow-[0_12px_28px_rgba(0,0,0,0.06)]`}
    >
      {isPopular && !isCurrent && (
        <span className="absolute -top-2.5 right-5 rounded-full bg-[var(--nb-action)] px-3 py-1 text-[11px] font-semibold text-[var(--nb-inverse)] shadow-[0_4px_12px_rgba(0,0,0,0.2)]">
          {plan.badgeText || '常用推荐'}
        </span>
      )}
      {isCurrent && (
        <span className="absolute -top-2.5 left-5 rounded-full bg-[var(--nb-action)] px-3 py-1 text-[11px] font-semibold text-[var(--nb-inverse)]">
          当前使用中
        </span>
      )}

      <div className="mt-2 mb-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[18px] font-bold text-[var(--nb-ink)]">{plan.name}</h3>
          {plan.hasDiscount && (
            <span className="rounded-full bg-[var(--nb-page)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--nb-ink)] ring-1 ring-[var(--nb-line)]">
              限时优惠
            </span>
          )}
        </div>
        {plan.targetStage && (
          <p className="mt-1 text-[12px] text-[var(--nb-secondary)]">适合：{plan.targetStage}</p>
        )}
        <div className="mt-2 flex items-end gap-1.5">
          <span className="text-[2.1rem] font-bold tracking-[-0.04em] text-[var(--nb-ink)]">
            {formatPlanPrice(plan)}
          </span>
          {canPay && (
            <span className="pb-1.5 text-[14px] text-[var(--nb-secondary)]">
              {getCycleUnit(plan.billingCycle)}
            </span>
          )}
          {plan.hasDiscount && (
            <span className="pb-1.5 text-[13px] text-[var(--nb-muted)] line-through">
              ¥{formatFen(Math.round(plan.originalPrice * 100))}
            </span>
          )}
        </div>
        {plan.description && (
          <p className="mt-1.5 text-[12px] text-[var(--nb-secondary)] leading-relaxed">
            {plan.description}
          </p>
        )}
      </div>

      <div className="space-y-2 mb-5">
        {plan.highlights.map((highlight) => (
          <div key={highlight} className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--nb-page)]">
              <svg className="h-3 w-3 text-[var(--nb-ink)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            </span>
            <span className="text-[13px] text-[var(--nb-ink)]">{highlight}</span>
          </div>
        ))}
      </div>

      {deductionCents > 0 && (
        <div className="mb-4 rounded-[14px] bg-[var(--nb-page)] px-3.5 py-2.5 text-[12px] text-[var(--nb-secondary)] ring-1 ring-[var(--nb-line)]">
          当前余期可自动折抵 <strong className="text-[var(--nb-ink)]">¥{formatFen(deductionCents)}</strong>
        </div>
      )}

      {canPay ? (
        <button
          type="button"
          onClick={onSelect}
          className={`w-full min-h-[48px] rounded-[16px] text-[14px] font-semibold transition-all active:scale-[0.98] ${
            isCurrent || isPopular
              ? 'bg-[var(--nb-action)] text-[var(--nb-inverse)] shadow-[0_8px_20px_rgba(0,0,0,0.2)]'
              : 'bg-[var(--nb-page)] text-[var(--nb-ink)] ring-1 ring-[var(--nb-line)]'
          }`}
        >
          {isCurrent ? '立即续费（多月享折扣）' : '立即开通 / 升级'}
        </button>
      ) : (
        <div className="w-full min-h-[48px] rounded-[16px] bg-[var(--nb-page)] text-center text-[14px] font-semibold text-[var(--nb-secondary)] flex items-center justify-center">
          {isCurrent ? '当前使用中' : '默认基础版本'}
        </div>
      )}
    </div>
  );
}

export const SubscriptionPage: React.FC = () => {
  const navigate = useNavigate();
  const { technician } = useAuth();
  const [plans, setPlans] = useState<PlanDefinition[]>([]);
  const [currentSub, setCurrentSub] = useState<CurrentSubscriptionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Duration selection modal state
  const [checkoutPlan, setCheckoutPlan] = useState<PlanDefinition | null>(null);
  const [selectedMonths, setSelectedMonths] = useState<number>(1);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Native QR payment modal state
  const [activeOrder, setActiveOrder] = useState<SubscriptionPaymentOrder | null>(null);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [confirmingMock, setConfirmingMock] = useState(false);
  const pollTimerRef = useRef<number | null>(null);
  const [mobileMpUrl, setMobileMpUrl] = useState<string | null>(null);

  useEffect(() => {
    const env = detectMobileEnv();
    if (!env.isMobile) return;
    let cancelled = false;
    fetchMiniprogramLaunchLinks({ target: 'home', phone: technician?.phone }).then((links) => {
      if (!cancelled) setMobileMpUrl(pickLaunchUrl(links, env));
    });
    return () => {
      cancelled = true;
    };
  }, [technician?.phone]);

  const loadSubscriptionData = useCallback(async () => {
    setLoading(true);
    try {
      const [currentData, planList] = await Promise.all([
        subscriptionService.getCurrent().catch(() => null),
        subscriptionService.getPlans().catch(() => []),
      ]);
      setCurrentSub(currentData);
      setPlans(planList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSubscriptionData();
  }, [loadSubscriptionData]);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => stopPolling(), [stopPolling]);

  const handlePaymentConfirmed = useCallback(async () => {
    stopPolling();
    setActiveOrder(null);
    setCheckoutPlan(null);
    setCheckoutError(null);
    await loadSubscriptionData();
    Toast.show({ icon: 'success', content: '支付成功，套餐权益已生效' });
    setNotice({
      type: 'success',
      text: '支付成功！套餐权益已实时生效，微信小程序端已自动同步。',
    });
  }, [loadSubscriptionData, stopPolling]);

  const checkPaymentOnce = useCallback(
    async (paymentNo: string, manual = false) => {
      if (manual) setCheckingPayment(true);
      try {
        const res = await subscriptionService.getPaymentStatus(paymentNo);
        if (res.paid || res.payment?.status === 'paid') {
          await handlePaymentConfirmed();
          return;
        }
        if (res.payment?.status === 'failed' || res.payment?.status === 'cancelled') {
          stopPolling();
          setActiveOrder(null);
          const text = res.payment.unavailableReason || '订单已关闭或支付失败，请重新发起支付';
          Toast.show({ content: text, duration: 3000 });
          setNotice({ type: 'error', text });
        } else if (manual) {
          const text = '暂未查询到支付完成记录，如刚付款请稍候 2 秒再试';
          Toast.show({ content: text, duration: 2500 });
          setNotice({ type: 'error', text });
        }
      } catch {
        if (manual) {
          const text = '查询支付状态失败，请稍后重试';
          Toast.show({ content: text, duration: 2500 });
          setNotice({ type: 'error', text });
        }
      } finally {
        if (manual) setCheckingPayment(false);
      }
    },
    [handlePaymentConfirmed, stopPolling],
  );

  // Start polling when activeOrder has a pending QR code
  useEffect(() => {
    if (!activeOrder || activeOrder.status === 'paid') {
      stopPolling();
      return;
    }
    stopPolling();
    pollTimerRef.current = window.setInterval(() => {
      checkPaymentOnce(activeOrder.paymentNo, false);
    }, 2000);
    return () => stopPolling();
  }, [activeOrder, checkPaymentOnce, stopPolling]);

  const fallbackPlan = getCurrentPlan(technician?.subscription);
  const displayPlanCode = currentSub?.planCode || fallbackPlan.code;
  const displayPlanName = currentSub?.planName || fallbackPlan.name;
  const statusLabel = currentSub
    ? currentSub.status === 'active'
      ? currentSub.planName
      : '已过期'
    : getSubscriptionStatusLabel(technician?.subscription);

  const durationOptions: DurationOption[] = useMemo(() => {
    if (!checkoutPlan) return [];
    return computeDurationOptions(checkoutPlan, currentSub);
  }, [checkoutPlan, currentSub]);

  const activeDuration = useMemo(() => {
    if (!durationOptions.length) return null;
    return durationOptions.find((item) => item.months === selectedMonths) || durationOptions[0];
  }, [durationOptions, selectedMonths]);

  function openPlanCheckout(plan: PlanDefinition) {
    setNotice(null);
    setCheckoutError(null);
    setCheckoutPlan(plan);
    setSelectedMonths(1);
  }

  async function handleStartNativePay() {
    if (!checkoutPlan || !activeDuration || creatingOrder) return;
    setCreatingOrder(true);
    setNotice(null);
    setCheckoutError(null);
    try {
      const order = await subscriptionService.createNativePayment({
        planCode: checkoutPlan.code,
        durationMonths: activeDuration.months,
      });
      if (order.zeroPayUpgraded || order.paid) {
        await handlePaymentConfirmed();
        return;
      }
      const codeUrl = order.codeUrl || order.providerPayload?.codeUrl || '';
      if (!codeUrl) {
        throw new Error('未获取到微信扫码链接，请确认商户号已开通微信 Native 支付');
      }
      setActiveOrder({ ...order, codeUrl });
    } catch (err: any) {
      const rawMsg =
        err?.response?.data?.message ||
        err?.message ||
        '创建微信扫码订单失败，请稍后重试';
      const errorText = Array.isArray(rawMsg) ? rawMsg.join('；') : String(rawMsg);
      setCheckoutError(errorText);
      setNotice({ type: 'error', text: errorText });
      Toast.show({ content: errorText, duration: 3500 });
    } finally {
      setCreatingOrder(false);
    }
  }

  async function handleConfirmMockPay() {
    if (!activeOrder || confirmingMock) return;
    setConfirmingMock(true);
    try {
      await subscriptionService.confirmMockPayment(activeOrder.paymentNo);
      await handlePaymentConfirmed();
    } catch (err: any) {
      const rawMsg = err?.response?.data?.message || err?.message || '模拟支付确认失败';
      Toast.show({ content: Array.isArray(rawMsg) ? rawMsg.join('；') : String(rawMsg), duration: 3000 });
    } finally {
      setConfirmingMock(false);
    }
  }

  async function handleCloseQrModal() {
    stopPolling();
    const pendingNo = activeOrder?.paymentNo;
    setActiveOrder(null);
    if (pendingNo) {
      subscriptionService.cancelPayment(pendingNo).catch(() => {});
    }
  }

  const qrCodeUrl = activeOrder?.codeUrl || activeOrder?.providerPayload?.codeUrl || '';
  const isMockOrder = Boolean(activeOrder?.providerPayload?.mock);

  return (
    <div className="min-h-full bg-[var(--nb-page)] pb-10">
      <div className="sticky top-0 z-30 flex items-center gap-3 bg-[var(--nb-surface)]/95 px-5 py-3.5 backdrop-blur border-b border-[var(--nb-line)] md:hidden">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--nb-page)] transition-colors"
        >
          <svg className="h-5 w-5 text-[var(--nb-ink)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-[17px] font-semibold text-[var(--nb-ink)]">订阅套餐</h1>
      </div>

      <div className="mx-auto max-w-2xl px-5 pt-5 space-y-4">
        {notice && (
          <div
            className={`rounded-[16px] px-4 py-3 text-[13px] font-medium ${
              notice.type === 'success'
                ? 'bg-[var(--nb-surface)] text-[var(--nb-ink)] ring-1 ring-[var(--nb-control)]'
                : 'bg-[var(--nb-page)] text-[var(--nb-ink)] ring-1 ring-[var(--nb-ink)]'
            }`}
          >
            <p>{notice.text}</p>
            {notice.type === 'success' && mobileMpUrl && (
              <a
                href={mobileMpUrl}
                className="mt-2.5 inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[var(--nb-action)] px-4 text-xs font-semibold text-[var(--nb-inverse)]"
              >
                一键打开 OnlyNail 小程序继续使用
              </a>
            )}
          </div>
        )}

        {mobileMpUrl && !notice && (
          <a
            href={mobileMpUrl}
            className="flex min-h-[46px] w-full items-center justify-between rounded-[16px] border border-[var(--nb-line)] bg-[var(--nb-surface)] px-4 py-2.5 text-[13px] font-semibold text-[var(--nb-ink)]"
          >
            <span>手机端日常接单请使用微信小程序</span>
            <span className="shrink-0 rounded-full bg-[var(--nb-action)] px-3 py-1 text-[12px] text-[var(--nb-inverse)]">
              一键打开
            </span>
          </a>
        )}

        {/* Current subscription status & live usage */}
        <Card className="p-0 overflow-hidden shadow-[0_14px_32px_rgba(0,0,0,0.08)]">
          <div className="bg-[var(--nb-action)] px-5 py-5 text-[var(--nb-inverse)]">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[12px] opacity-75">当前生效版本（网页与小程序权益互通）</p>
                <p className="mt-1 text-[22px] font-bold">{displayPlanName}</p>
              </div>
              <span className="rounded-full bg-[var(--nb-inverse)]/15 px-3 py-1 text-[12px] font-semibold text-[var(--nb-inverse)]">
                {currentSub?.remainingDays !== null && currentSub?.remainingDays !== undefined && displayPlanCode !== 'free'
                  ? `剩余 ${currentSub.remainingDays} 天`
                  : statusLabel}
              </span>
            </div>
            {currentSub?.expiredAt && displayPlanCode !== 'free' && (
              <p className="mt-2.5 text-[12px] opacity-80">
                有效期至 {new Date(currentSub.expiredAt).toLocaleDateString('zh-CN')} · 续费将自动顺延有效期
              </p>
            )}
          </div>

          {currentSub && currentSub.usageItems.length > 0 && (
            <div className="grid grid-cols-2 gap-3 bg-[var(--nb-surface)] p-4">
              {currentSub.usageItems.map((item) => (
                <div key={item.key} className="rounded-[14px] bg-[var(--nb-page)] p-3">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-[var(--nb-secondary)]">{item.label}</span>
                    <span className="font-semibold text-[var(--nb-ink)]">
                      {item.usedText} / {item.limitText}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--nb-line)]">
                    <div
                      className="h-full rounded-full bg-[var(--nb-action)] transition-all"
                      style={{ width: `${item.limit == null ? 18 : item.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Plan cards */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-[var(--nb-ink)]">选择套餐</h2>
            <span className="text-[12px] text-[var(--nb-secondary)]">支持微信扫码支付 · 3/6/12 个月享折上折</span>
          </div>

          {loading ? (
            <Card className="p-8 text-center text-[13px] text-[var(--nb-secondary)]">
              正在加载套餐信息...
            </Card>
          ) : (
            <div className="space-y-4">
              {plans.map((plan) => (
                <PlanCard
                  key={plan.code}
                  plan={plan}
                  isCurrent={displayPlanCode === plan.code}
                  onSelect={() => openPlanCheckout(plan)}
                />
              ))}
            </div>
          )}
        </div>

        {/* FAQ */}
        <Card className="p-5 shadow-[0_12px_28px_rgba(0,0,0,0.05)]">
          <h3 className="text-[15px] font-semibold text-[var(--nb-ink)] mb-3">订阅说明</h3>
          <div className="space-y-2.5 text-[12px] text-[var(--nb-secondary)] leading-relaxed">
            <p>1. 网页端使用微信扫码完成支付后，套餐权益立即生效，微信小程序端自动同步。</p>
            <p>2. 升级更高版本时，当前付费套餐剩余天数将自动按比例折抵，仅需补差价。</p>
            <p>3. 同版本续费将从当前到期日自动顺延，不会损失任何剩余时长；到期后已有客户与预约数据均会完整保留。</p>
          </div>
        </Card>
      </div>

      {/* Duration selection bottom sheet (Ant Design Mobile Popup) */}
      <Popup
        visible={Boolean(checkoutPlan && !activeOrder)}
        onMaskClick={() => !creatingOrder && setCheckoutPlan(null)}
        onClose={() => !creatingOrder && setCheckoutPlan(null)}
        position="bottom"
        bodyStyle={{
          borderTopLeftRadius: '24px',
          borderTopRightRadius: '24px',
          backgroundColor: 'var(--nb-surface)',
          maxWidth: '520px',
          margin: '0 auto',
        }}
      >
        {checkoutPlan && (
          <div className="px-5 pb-6 pt-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-[17px] font-semibold text-[var(--nb-ink)]">
                  {displayPlanCode === checkoutPlan.code ? '续费' : '开通'} {checkoutPlan.name}
                </h3>
                {activeDuration && (
                  <p className="mt-0.5 text-[12px] text-[var(--nb-secondary)]">
                    预计有效至 {activeDuration.estimatedExpiryText}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={creatingOrder}
                onClick={() => setCheckoutPlan(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--nb-page)] text-[var(--nb-secondary)]"
              >
                ×
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              {durationOptions.map((opt) => {
                const selected = activeDuration?.months === opt.months;
                return (
                  <button
                    key={opt.months}
                    type="button"
                    onClick={() => {
                      setSelectedMonths(opt.months);
                      setCheckoutError(null);
                    }}
                    className={`rounded-[18px] p-3.5 text-left transition-all ${
                      selected
                        ? 'bg-[var(--nb-page)] ring-2 ring-[var(--nb-action)]'
                        : 'bg-[var(--nb-surface)] ring-1 ring-[var(--nb-line)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[14px] font-semibold text-[var(--nb-ink)]">{opt.label}</span>
                      {opt.discountLabel && (
                        <span className="rounded-full bg-[var(--nb-action)] px-2 py-0.5 text-[10px] font-semibold text-[var(--nb-inverse)]">
                          {opt.discountLabel}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 flex items-baseline gap-1.5">
                      <span className="text-[20px] font-bold text-[var(--nb-ink)]">¥{opt.totalText}</span>
                      {opt.savingsCents > 0 && (
                        <span className="text-[12px] text-[var(--nb-muted)] line-through">
                          ¥{opt.originalTotalText}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--nb-secondary)]">
                      {opt.savingsCents > 0
                        ? `约 ¥${opt.monthlyAvgText}/月 · 立省 ¥${opt.savingsText}`
                        : '按月灵活开通'}
                    </p>
                  </button>
                );
              })}
            </div>

            {activeDuration && activeDuration.deductionCents > 0 && (
              <div className="mb-4 rounded-[14px] bg-[var(--nb-page)] px-4 py-2.5 text-[12px] text-[var(--nb-secondary)] ring-1 ring-[var(--nb-line)]">
                当前余期已自动折抵 ¥{formatFen(activeDuration.deductionCents)}，本次实付{' '}
                <strong className="text-[var(--nb-ink)]">¥{activeDuration.payableText}</strong>
              </div>
            )}

            {checkoutError && (
              <div className="mb-4 rounded-[14px] bg-[var(--nb-page)] px-4 py-3 text-[12px] leading-relaxed text-[var(--nb-ink)] ring-1 ring-[var(--nb-ink)]">
                {checkoutError}
              </div>
            )}

            <button
              type="button"
              disabled={creatingOrder || !activeDuration}
              onClick={handleStartNativePay}
              className="w-full min-h-[50px] rounded-[16px] bg-[var(--nb-action)] text-[15px] font-semibold text-[var(--nb-inverse)] shadow-[0_8px_20px_rgba(0,0,0,0.22)] disabled:opacity-60"
            >
              {creatingOrder
                ? '正在生成微信付款码...'
                : activeDuration && activeDuration.payableCents === 0
                  ? '余期全额抵扣 · 立即免费升级'
                  : `微信扫码支付 ¥${activeDuration?.payableText || '0'}`}
            </button>
            <SafeArea position="bottom" />
          </div>
        )}
      </Popup>

      {/* WeChat Native QR code bottom sheet (Ant Design Mobile Popup) */}
      <Popup
        visible={Boolean(activeOrder)}
        onMaskClick={handleCloseQrModal}
        onClose={handleCloseQrModal}
        position="bottom"
        bodyStyle={{
          borderTopLeftRadius: '24px',
          borderTopRightRadius: '24px',
          backgroundColor: 'var(--nb-surface)',
          maxWidth: '480px',
          margin: '0 auto',
        }}
      >
        {activeOrder && (
          <div className="px-6 pb-6 pt-5 text-center">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[var(--nb-ink)]">
                {isMockOrder ? '模拟微信扫码支付（开发环境）' : '微信扫码支付'}
              </h3>
              <button
                type="button"
                onClick={handleCloseQrModal}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--nb-page)] text-[var(--nb-secondary)]"
              >
                ×
              </button>
            </div>

            <p className="text-[13px] text-[var(--nb-secondary)]">
              {checkoutPlan?.name}
              {activeOrder.durationMonths ? ` · ${activeOrder.durationMonths}个月` : ''}
            </p>
            <p className="mt-1 text-[28px] font-bold tracking-tight text-[var(--nb-ink)]">
              ¥{formatFen(activeOrder.amountCents)}
            </p>

            <div className="my-4 inline-flex flex-col items-center rounded-[20px] bg-white p-4 ring-1 ring-[var(--nb-line)]">
              {qrCodeUrl ? (
                <QRCodeCanvas value={qrCodeUrl} size={208} includeMargin />
              ) : (
                <div className="flex h-[208px] w-[208px] items-center justify-center text-[12px] text-[var(--nb-secondary)]">
                  二维码生成中...
                </div>
              )}
            </div>

            <p className="text-[12px] text-[var(--nb-secondary)] leading-relaxed">
              {isMockOrder
                ? '当前后端处于本地模拟支付模式（PAYMENT_PROVIDER=mock），可点击下方按钮直接模拟付款成功。'
                : '请使用微信「扫一扫」完成支付；手机浏览可截屏后在微信中识别二维码。支付成功后页面将自动刷新。'}
            </p>
            <p className="mt-1.5 text-[11px] font-mono text-[var(--nb-muted)]">
              订单号：{activeOrder.paymentNo}
            </p>

            {isMockOrder && (
              <button
                type="button"
                disabled={confirmingMock}
                onClick={handleConfirmMockPay}
                className="mt-4 w-full min-h-[46px] rounded-[14px] bg-[var(--nb-action)] text-[14px] font-semibold text-[var(--nb-inverse)] disabled:opacity-60"
              >
                {confirmingMock ? '正在模拟确认...' : '模拟确认支付（仅本地开发环境）'}
              </button>
            )}

            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={handleCloseQrModal}
                className="flex-1 min-h-[44px] rounded-[14px] bg-[var(--nb-page)] text-[13px] font-semibold text-[var(--nb-secondary)]"
              >
                取消支付
              </button>
              <button
                type="button"
                disabled={checkingPayment}
                onClick={() => checkPaymentOnce(activeOrder.paymentNo, true)}
                className={`flex-1 min-h-[44px] rounded-[14px] text-[13px] font-semibold disabled:opacity-60 ${
                  isMockOrder
                    ? 'bg-[var(--nb-page)] text-[var(--nb-ink)] ring-1 ring-[var(--nb-line)]'
                    : 'bg-[var(--nb-action)] text-[var(--nb-inverse)]'
                }`}
              >
                {checkingPayment ? '查询中...' : '我已完成支付'}
              </button>
            </div>
            <SafeArea position="bottom" />
          </div>
        )}
      </Popup>
    </div>
  );
};
