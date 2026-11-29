import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/feedback/ToastProvider';
import { ordersService } from '../services/orders';
import { customersService } from '../services/customers';
import { messageService } from '../services/message';
import { ActionConfirmDialog } from '../components/ActionConfirmDialog';
import {
  orderStatusClasses,
  orderStatusLabels,
  formatClock,
  formatDateLabel,
  formatMoney,
  formatTimeRange,
  type OrderStatus,
  type TechnicianOrder,
  type TechnicianCustomerSummary,
} from '../services/technicianData';
import { ListItemSkeleton } from '../components/Skeleton';
import { CreateBookingSheet } from '../components/CreateBookingSheet';

const orderTabs: Array<{ label: string; value: 'all' | OrderStatus }> = [
  { label: '全部', value: 'all' },
  { label: '待报价', value: 'pending_quote' },
  { label: '待用户确认', value: 'pending_agree' },
  { label: '待我确认', value: 'pending_confirm' },
  { label: '待上门', value: 'pending_home' },
  { label: '待到店', value: 'pending_shop' },
  { label: '进行中', value: 'in_progress' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'cancelled' },
  { label: '已过期', value: 'expired' },
];


export const OrdersPage: React.FC = () => {
  const navigate = useNavigate();
  const { technician } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState<TechnicianOrder[]>([]);
  const [customers, setCustomers] = useState<TechnicianCustomerSummary[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | OrderStatus>('all');
  const [selectedOrder, setSelectedOrder] = useState<TechnicianOrder | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateSheet, setShowCreateSheet] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [showDetailSheet, setShowDetailSheet] = useState(false);
  const [showReviewSheet, setShowReviewSheet] = useState(false);
  const [showMoreActions, setShowMoreActions] = useState(false);
  const [customerNameFilter, setCustomerNameFilter] = useState('');
  const [reviewDate, setReviewDate] = useState('');
  const [reviewStartClock, setReviewStartClock] = useState('14:00');
  const [reviewDurationMinutes, setReviewDurationMinutes] = useState('90');
  const [reviewPrice, setReviewPrice] = useState('');
  const [reviewDepositAmount, setReviewDepositAmount] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [isReviewing, setIsReviewing] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const toast = useToast();

  async function reloadPageData(preferredOrderId?: number) {
    const [nextOrders, nextCustomers] = await Promise.all([
      ordersService.list({ technicianId: technician?.id }),
      customersService.list({ technicianId: technician?.id }),
    ]);

    setOrders(nextOrders);
    setCustomers(nextCustomers);
    if (preferredOrderId) {
      const matched = nextOrders.find((order) => order.id === preferredOrderId) ?? null;
      setSelectedOrder(matched);
      if (matched) setShowDetailSheet(true);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadPageData() {
      setIsLoading(true);
      const [nextOrders, nextCustomers] = await Promise.all([
        ordersService.list({ technicianId: technician?.id }),
        customersService.list({ technicianId: technician?.id }),
      ]);

      if (!cancelled) {
        setOrders(nextOrders);
        setCustomers(nextCustomers);
        setSelectedOrder((current) =>
          current ? nextOrders.find((order) => order.id === current.id) ?? current : null
        );
        setIsLoading(false);
      }
    }

    void loadPageData();
    return () => {
      cancelled = true;
    };
  }, [technician?.id]);

  useEffect(() => {
    const orderId = searchParams.get('orderId');
    const customerId = searchParams.get('customerId');
    const status = searchParams.get('status');
    const cName = searchParams.get('customerName');
    const activeOnly = searchParams.get('activeStatus');
    if (customerId) {
      setSelectedCustomerId(customerId);
      setShowCreateSheet(true);
    }
    if (orderId) {
      const matchedOrder = orders.find((order) => String(order.id) === orderId);
      if (matchedOrder) {
        setSelectedOrder(matchedOrder);
        setShowDetailSheet(true);
      }
    }
    if (status && orderTabs.some((t) => t.value === status)) {
      setActiveTab(status as 'all' | OrderStatus);
    }
    if (cName) {
      setCustomerNameFilter(decodeURIComponent(cName));
    }
    if (activeOnly === '1' && !status) {
      // 默认选中"待报价"标签，覆盖已完成/已取消
      setActiveTab('all');
    }
  }, [orders, searchParams]);


  const visibleOrders = orders.filter((order) => {
    const matchesTab = activeTab === 'all' || order.status === activeTab;
    const matchesName = !customerNameFilter || order.customerName === customerNameFilter;
    const isActive = searchParams.get('activeStatus') !== '1' || (order.status !== 'completed' && order.status !== 'cancelled');
    return matchesTab && matchesName && isActive;
  });


  // 待确认的状态变更（弹窗后再执行）
  const [pendingStatusChange, setPendingStatusChange] = useState<OrderStatus | null>(null);

  function requestStatusChange(nextStatus: OrderStatus) {
    setPendingStatusChange(nextStatus);
  }

  async function handleStatusChange(nextStatus: OrderStatus) {
    if (!selectedOrder) {
      return;
    }

    setIsUpdatingStatus(true);
    try {
      if (nextStatus === 'cancelled') {
        await ordersService.cancel(selectedOrder.id);
      } else if (nextStatus === 'pending_confirm') {
        await ordersService.agree(selectedOrder.id);
      } else if (nextStatus === 'pending_home' || nextStatus === 'pending_shop') {
        await ordersService.confirm(selectedOrder.id, {
          depositConfirmed: selectedOrder.depositAmount > 0 ? selectedOrder.depositPaid : true,
        });
      } else if (nextStatus === 'completed') {
        await ordersService.complete(selectedOrder.id);
      }
      await reloadPageData(selectedOrder.id);
      if (nextStatus === 'completed' || nextStatus === 'cancelled') {
        setShowDetailSheet(false);
      }
      toast.success(
        nextStatus === 'pending_confirm'
          ? '已同意报价，等待客户确认。'
          : nextStatus === 'pending_home' || nextStatus === 'pending_shop'
            ? '预约已确认，行程和消息提醒已更新。'
            : nextStatus === 'completed'
              ? '服务已完成，预约状态已更新。'
              : '预约已取消，相关提醒已同步更新。'
      );

      // 确认预约后跳转到行程页，并定位到该预约当天
      if (nextStatus === 'pending_home' || nextStatus === 'pending_shop') {
        setShowDetailSheet(false);
        const orderDate = new Date(selectedOrder.startTime);
        const y = orderDate.getFullYear();
        const m = String(orderDate.getMonth() + 1).padStart(2, '0');
        const d = String(orderDate.getDate()).padStart(2, '0');
        navigate(`/schedule?date=${y}-${m}-${d}`);
      }
    } catch {
      toast.error('状态更新失败，请稍后重试。');
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  function openReviewSheet() {
    if (!selectedOrder) {
      return;
    }

    const start = new Date(selectedOrder.startTime);
    const duration = Math.max(30, Math.round((new Date(selectedOrder.endTime).getTime() - start.getTime()) / 60000) || 90);
    setReviewDate(start.toISOString().slice(0, 10));
    setReviewStartClock(`${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`);
    setReviewDurationMinutes(String(duration));
    setReviewPrice(String(Math.round(selectedOrder.price || 0)));
    setReviewDepositAmount(String(Math.round(selectedOrder.depositAmount || 0)));
    setReviewError('');
    setShowReviewSheet(true);
  }

  // 是否在显示报价二次确认弹窗
  const [showReviewConfirm, setShowReviewConfirm] = useState(false);

  function requestReviewSubmit() {
    if (!selectedOrder) return;
    const duration = Number(reviewDurationMinutes);
    const nextPrice = Number(reviewPrice);
    if (!reviewDate || !reviewStartClock || Number.isNaN(duration) || duration <= 0 || Number.isNaN(nextPrice) || nextPrice < 0) {
      setReviewError('请填写有效的预约日期、时间、预估时长和费用');
      return;
    }
    setReviewError('');
    setShowReviewConfirm(true);
  }

  async function handleReviewOrder() {
    if (!selectedOrder) {
      return;
    }

    const duration = Number(reviewDurationMinutes);
    const nextPrice = Number(reviewPrice);

    setIsReviewing(true);
    setReviewError('');
    try {
      const reviewed = await ordersService.review(selectedOrder.id, {
        serviceDate: reviewDate,
        startTime: reviewStartClock,
        durationMinutes: duration,
        price: nextPrice,
        depositAmount: Number(reviewDepositAmount) || undefined,
      });
      await reloadPageData(reviewed.id);
      setShowReviewConfirm(false);
      setShowReviewSheet(false);
      toast.success('报价已发送，等待客户确认。');
    } catch (error: unknown) {
      setReviewError((error as { response?: { data?: { message?: string } } })?.response?.data?.message || '核实预约失败，请稍后重试');
    } finally {
      setIsReviewing(false);
    }
  }

  const allowedActions = selectedOrder ? ordersService.getAllowedActions(selectedOrder.status) : [];

  return (
    <div className="flex h-[100dvh] flex-col bg-[var(--nb-page)]">
      {/* Fixed header + tabs */}
      <div className="shrink-0">
        <div className="flex items-center justify-between bg-[var(--nb-surface)]/95 px-5 py-3.5 backdrop-blur border-b border-[var(--nb-line)]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => { setCustomerNameFilter(''); navigate('/', { replace: true }); }}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--nb-page)] transition-colors active:bg-[var(--nb-page)]"
            >
              <svg className="h-5 w-5 text-[var(--nb-ink)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div>
              <h1 className="text-[17px] font-semibold text-[var(--nb-ink)]">预约</h1>
              {customerNameFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomerNameFilter('');
                    setSearchParams({}, { replace: true });
                  }}
                  className="inline-flex items-center gap-1 text-[12px] text-[var(--nb-ink)] font-medium active:opacity-70"
                >
                  筛选：{customerNameFilter}
                  <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateSheet(true)}
            className="shrink-0 whitespace-nowrap rounded-full bg-[var(--nb-action)] px-4 py-2 text-[13px] font-semibold text-[var(--nb-inverse)] min-h-[36px] active:scale-[0.97]"
          >
            新建预约
          </button>
        </div>

        <div className="bg-[var(--nb-surface)] px-5 py-3 border-b border-[var(--nb-line)]">
          <div className="flex gap-2 overflow-x-auto scrollbar-hide">
            {orderTabs.map((tab) => (
              <button
                key={tab.value}
                onClick={() => setActiveTab(tab.value)}
                className={`flex-shrink-0 rounded-full px-4 py-2 text-sm font-medium min-h-[44px] ${
                  activeTab === tab.value ? 'bg-[var(--nb-action)] text-[var(--nb-inverse)]' : 'bg-[var(--nb-page)] text-[var(--nb-secondary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Scrollable order list */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 pb-28">
        {isLoading ? (
          <div className="space-y-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <ListItemSkeleton key={i} />
            ))}
          </div>
        ) : visibleOrders.length > 0 ? (
          visibleOrders.map((order) => (
            <button
              key={order.id}
              onClick={() => { setSelectedOrder(order); setShowDetailSheet(true); }}
              className="w-full rounded-2xl bg-[var(--nb-surface)] p-4 text-left shadow-sm transition min-h-[44px]"
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-[var(--nb-ink)]">{order.customerName}</p>
                    {order.isLocalDraft ? (
                      <span className="rounded-full bg-[var(--nb-page)] px-2 py-0.5 text-[10px] text-[var(--nb-secondary)]">本地草稿</span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-[var(--nb-muted)]">{order.orderNo}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${orderStatusClasses[order.status]}`}>
                  {orderStatusLabels[order.status]}
                </span>
              </div>
              <div className="space-y-1.5 text-sm text-[var(--nb-secondary)]">
                <p>{order.serviceName}</p>
                <p>{formatDateLabel(order.startTime)} · {formatClock(order.startTime)} - {formatClock(order.endTime)}</p>
                <p className="truncate">{order.address}</p>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-xs text-[var(--nb-muted)]">{order.depositPaid ? '已确认定金' : '待确认定金'}</span>
                <span className="text-base font-bold text-[var(--nb-secondary)]">{formatMoney(order.price)}</span>
              </div>
            </button>
          ))
        ) : (
          <div className="rounded-2xl bg-[var(--nb-surface)] p-6 text-center text-sm text-[var(--nb-muted)] shadow-sm">当前筛选下暂无预约</div>
        )}
      </div>

      {showDetailSheet && selectedOrder ? (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 backdrop-blur-sm"
          onClick={() => setShowDetailSheet(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-[28px] bg-[var(--nb-surface)] shadow-[0_-12px_40px_rgba(0,0,0,0.12)] max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 pt-5 pb-4 flex items-center justify-between">
              <h3 className="text-[17px] font-semibold text-[var(--nb-ink)]">预约详情</h3>
              <button
                type="button"
                onClick={() => setShowDetailSheet(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--nb-page)] active:bg-[var(--nb-page)]"
              >
                <svg className="h-4 w-4 text-[var(--nb-secondary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-[16px] font-bold text-[var(--nb-ink)]">{selectedOrder.customerName}</p>
                  {selectedOrder.isLocalDraft ? (
                    <span className="rounded-full bg-[var(--nb-page)] px-2 py-0.5 text-[10px] text-[var(--nb-secondary)]">待同步</span>
                  ) : null}
                </div>
                <p className="mt-1 text-[13px] text-[var(--nb-secondary)]">{selectedOrder.customerPhone || '未填写联系电话'}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-[12px] font-medium ${orderStatusClasses[selectedOrder.status]}`}>
                {orderStatusLabels[selectedOrder.status]}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm mb-4">
              <div className="rounded-2xl bg-[var(--nb-page)] p-3">
                <p className="text-[12px] text-[var(--nb-secondary)]">预约时间</p>
                <p className="mt-1 text-[14px] font-medium text-[var(--nb-ink)]">{formatTimeRange(selectedOrder.startTime, selectedOrder.endTime)}</p>
              </div>
              <div className="rounded-2xl bg-[var(--nb-page)] p-3">
                <p className="text-[12px] text-[var(--nb-secondary)]">预约金额</p>
                <p className="mt-1 text-[14px] font-medium text-[var(--nb-secondary)]">{formatMoney(selectedOrder.price)}</p>
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--nb-page)] p-4 text-sm text-[var(--nb-ink)] mb-4">
              <p className="font-medium text-[var(--nb-ink)]">服务信息</p>
              <p className="mt-2">{selectedOrder.serviceName}</p>
              <p className="mt-2">{selectedOrder.address}</p>
              {selectedOrder.note ? <p className="mt-2 text-[var(--nb-secondary)]">备注：{selectedOrder.note}</p> : null}
            </div>
            </div>

            {/* 操作按钮 */}
            <div className="shrink-0 px-5 pb-5 pt-3 border-t border-[var(--nb-line)]">
            {!selectedOrder.isLocalDraft ? (() => {
              const statusBtns: React.ReactNode[] = [];
              if (allowedActions.includes('pending_agree')) {
                statusBtns.push(
                  <button key="pa" type="button" onClick={openReviewSheet} disabled={isUpdatingStatus || isReviewing}
                    className="flex-1 min-w-0 h-12 rounded-[18px] bg-[var(--nb-action)] text-[15px] font-medium text-[var(--nb-inverse)] shadow-none disabled:opacity-50 active:opacity-80">
                    提交报价
                  </button>
                );
              }
              if (selectedOrder.status === 'pending_agree') {
                statusBtns.push(
                  <button key="wait" type="button" disabled
                    className="flex-1 min-w-0 h-12 rounded-[18px] bg-[var(--nb-page)] text-[15px] font-medium text-[var(--nb-muted)] cursor-not-allowed">
                    待用户确认
                  </button>
                );
              }
              if (selectedOrder.status === 'pending_home' || selectedOrder.status === 'pending_shop') {
                statusBtns.push(
                  <button key="wait" type="button" disabled
                    className="flex-1 min-w-0 h-12 rounded-[18px] bg-[var(--nb-page)] text-[15px] font-medium text-[var(--nb-muted)] cursor-not-allowed">
                    {selectedOrder.status === 'pending_home' ? '待上门' : '待到店'}
                  </button>
                );
              }
              if (allowedActions.includes('pending_confirm')) {
                statusBtns.push(
                  <button key="pc" type="button" onClick={() => requestStatusChange('pending_confirm')} disabled={isUpdatingStatus}
                    className="flex-1 min-w-0 h-12 rounded-[18px] bg-[var(--nb-action)] text-[15px] font-medium text-[var(--nb-inverse)] shadow-none disabled:opacity-50 active:opacity-80">
                    {isUpdatingStatus ? '处理中...' : '确认预约'}
                  </button>
                );
              }
              if (allowedActions.includes('pending_home') || allowedActions.includes('pending_shop')) {
                const needsDeposit = selectedOrder.depositAmount > 0 && !selectedOrder.depositPaid;
                statusBtns.push(
                  <button key="conf" type="button"
                    onClick={() => { const ns: OrderStatus = selectedOrder.serviceType === 'home' ? 'pending_home' : 'pending_shop'; requestStatusChange(ns); }}
                    disabled={isUpdatingStatus || needsDeposit}
                    title={needsDeposit ? '客户尚未确认支付定金' : undefined}
                    className="flex-1 min-w-0 h-12 rounded-[18px] bg-[var(--nb-action)] text-[15px] font-medium text-[var(--nb-inverse)] shadow-none disabled:opacity-50 active:opacity-80">
                    {isUpdatingStatus ? '处理中...' : needsDeposit ? '等待客户付定金' : '确认预约'}
                  </button>
                );
              }
              if (allowedActions.includes('completed')) {
                statusBtns.push(
                  <button key="comp" type="button" onClick={() => requestStatusChange('completed')} disabled={isUpdatingStatus}
                    className="flex-1 min-w-0 h-12 rounded-[18px] bg-[var(--nb-action)] text-[15px] font-medium text-[var(--nb-inverse)] shadow-none disabled:opacity-50 active:opacity-80">
                    {isUpdatingStatus ? '处理中...' : '确认完成'}
                  </button>
                );
              }
              if (allowedActions.includes('cancelled')) {
                statusBtns.push(
                  <button key="cancel" type="button" onClick={() => requestStatusChange('cancelled')} disabled={isUpdatingStatus}
                    className="flex-1 min-w-0 h-12 rounded-[18px] border border-[var(--nb-line)] bg-[var(--nb-surface)] text-[15px] font-medium text-[var(--nb-secondary)] disabled:opacity-50 active:opacity-80">
                    {isUpdatingStatus ? '处理中...' : '取消预约'}
                  </button>
                );
              }
              const sendBtn = (
                <button key="send" type="button"
                  onClick={async () => {
                    try {
                      const result = await messageService.sendOrderCard(selectedOrder.id);
                      toast.success('已发送给客户');
                      if (result.conversationId) { setShowDetailSheet(false); navigate(`/chat?conversation_id=${result.conversationId}`); }
                    } catch (err: unknown) { toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || '发送失败，请重试'); }
                  }}
                  className="flex-1 min-w-0 h-12 rounded-[18px] bg-[var(--nb-action)] text-[15px] font-semibold text-[var(--nb-inverse)] shadow-none active:opacity-80">
                  发给 {selectedOrder.customerName}
                </button>
              );
              const allBtns = [...statusBtns, sendBtn];
              if (allBtns.length <= 3) {
                return <div className="flex gap-2">{allBtns}</div>;
              }
              return (
                <div>
                  <div className="flex gap-2">
                    {allBtns[0]}{allBtns[1]}
                    <button type="button" onClick={() => setShowMoreActions(!showMoreActions)}
                      className="flex-1 min-w-0 h-12 rounded-[18px] border border-[var(--nb-line)] bg-[var(--nb-surface)] text-[15px] font-medium text-[var(--nb-secondary)] active:opacity-80">
                      {showMoreActions ? '收起操作 ↑' : '更多操作 ↓'}
                    </button>
                  </div>
                  {showMoreActions && <div className="flex gap-2 mt-2">{allBtns.slice(2)}</div>}
                </div>
              );
            })() : null}
            </div>
          </div>
        </div>
      ) : null}

      {showReviewSheet && selectedOrder ? (
        <div className="fixed inset-0 z-[110] bg-black/30">
          <div className="absolute bottom-0 left-0 right-0 rounded-t-3xl bg-[var(--nb-surface)] px-5 pb-8 pt-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[var(--nb-ink)]">核实预约</h2>
                <p className="text-xs text-[var(--nb-muted)]">修改预约时间、费用和预估用时后，客户会收到确认提醒</p>
              </div>
              <button
                onClick={() => setShowReviewSheet(false)}
                className="rounded-full bg-[var(--nb-page)] px-3 py-2 text-sm text-[var(--nb-secondary)] min-h-[44px]"
              >
                关闭
              </button>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  value={reviewDate}
                  onChange={(event) => setReviewDate(event.target.value)}
                  className="h-12 w-full rounded-xl bg-[var(--nb-page)] px-4 text-sm text-[var(--nb-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--nb-control)]"
                />
                <input
                  type="time"
                  value={reviewStartClock}
                  onChange={(event) => setReviewStartClock(event.target.value)}
                  className="h-12 w-full rounded-xl bg-[var(--nb-page)] px-4 text-sm text-[var(--nb-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--nb-control)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={reviewDurationMinutes}
                  onChange={(event) => setReviewDurationMinutes(event.target.value.replace(/\D/g, ''))}
                  placeholder="预估用时(分钟)"
                  className="h-12 w-full rounded-xl bg-[var(--nb-page)] px-4 text-sm text-[var(--nb-ink)] placeholder-[var(--nb-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--nb-control)]"
                />
                <input
                  value={reviewPrice}
                  onChange={(event) => setReviewPrice(event.target.value.replace(/[^\d.]/g, ''))}
                  placeholder="美甲费用"
                  className="h-12 w-full rounded-xl bg-[var(--nb-page)] px-4 text-sm text-[var(--nb-ink)] placeholder-[var(--nb-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--nb-control)]"
                />
                <input
                  value={reviewDepositAmount}
                  onChange={(event) => setReviewDepositAmount(event.target.value.replace(/[^\d.]/g, ''))}
                  placeholder="定金金额（选填，线下收取）"
                  className="h-12 w-full rounded-xl bg-[var(--nb-page)] px-4 text-sm text-[var(--nb-ink)] placeholder-[var(--nb-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--nb-control)]"
                />
              </div>
              {reviewError ? <p className="text-sm text-[var(--nb-secondary)]">{reviewError}</p> : null}
              <button
                onClick={requestReviewSubmit}
                disabled={isReviewing}
                className="w-full rounded-xl bg-[var(--nb-action)] py-3 text-sm font-medium text-[var(--nb-inverse)] min-h-[48px] disabled:opacity-60"
              >
                {isReviewing ? '提交中...' : '提交核实结果'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <CreateBookingSheet
        open={showCreateSheet}
        customers={customers}
        presetCustomerId={selectedCustomerId || undefined}
        onClose={() => {
          setShowCreateSheet(false);
          if (searchParams.has('customerId')) {
            setSearchParams({}, { replace: true });
          }
        }}
        onCreated={(order) => {
          setShowCreateSheet(false);
          void reloadPageData(order.id);
        }}
      />

      {/* 操作确认弹窗 */}
      <ActionConfirmDialog
        open={!!pendingStatusChange && !!selectedOrder}
        title={
          pendingStatusChange === 'pending_confirm'
            ? '同意客户报价？'
            : pendingStatusChange === 'pending_home' || pendingStatusChange === 'pending_shop'
              ? '确认该预约？'
              : pendingStatusChange === 'completed'
                ? '确认服务已完成？'
                : pendingStatusChange === 'cancelled'
                  ? '取消该预约？'
                  : '确认操作？'
        }
        description={
          pendingStatusChange === 'pending_confirm'
            ? '同意后客户将收到通知，请在客户确认前不要修改报价。'
            : pendingStatusChange === 'pending_home' || pendingStatusChange === 'pending_shop'
              ? '确认后预约将进入行程列表，开始时间前 1 小时与前一天 20:00 会自动提醒。'
              : pendingStatusChange === 'completed'
                ? '完成后将自动生成收入流水，无法撤销。'
                : pendingStatusChange === 'cancelled'
                  ? '取消后将通知客户，预约状态变更为已取消且无法恢复。'
                  : undefined
        }
        price={
          (pendingStatusChange === 'pending_home' ||
            pendingStatusChange === 'pending_shop' ||
            pendingStatusChange === 'pending_confirm') &&
          selectedOrder?.price
            ? selectedOrder.price
            : null
        }
        details={
          selectedOrder
            ? [
                { label: '客户', value: selectedOrder.customerName },
                {
                  label: '时间',
                  value: `${formatDateLabel(selectedOrder.startTime)} ${formatTimeRange(selectedOrder.startTime, selectedOrder.endTime)}`,
                },
                {
                  label: '类型',
                  value: selectedOrder.serviceType === 'home' ? '上门美甲' : '到店美甲',
                },
              ]
            : []
        }
        variant={pendingStatusChange === 'cancelled' ? 'danger' : 'primary'}
        confirmText={
          pendingStatusChange === 'cancelled' ? '取消预约' : '确认'
        }
        loading={isUpdatingStatus}
        onConfirm={async () => {
          if (!pendingStatusChange) return;
          await handleStatusChange(pendingStatusChange);
          setPendingStatusChange(null);
        }}
        onCancel={() => setPendingStatusChange(null)}
      />

      {/* 报价提交二次确认（核心：突出价格）*/}
      <ActionConfirmDialog
        open={showReviewConfirm}
        title="确认提交报价？"
        description="客户将收到该报价金额并自行决定是否同意。提交后无法直接修改，如需调整请取消预约后重建。"
        price={reviewPrice ? Number(reviewPrice) : null}
        details={selectedOrder ? [
          { label: '客户', value: selectedOrder.customerName },
          { label: '日期', value: reviewDate },
          { label: '开始时间', value: reviewStartClock },
          { label: '时长', value: `${reviewDurationMinutes} 分钟` },
        ] : []}
        confirmText="确认报价并发送"
        loading={isReviewing}
        onConfirm={() => void handleReviewOrder()}
        onCancel={() => setShowReviewConfirm(false)}
      />
    </div>
  );
};
