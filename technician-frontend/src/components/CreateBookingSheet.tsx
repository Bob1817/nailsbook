import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/feedback/ToastProvider';
import { ordersService } from '../services/orders';
import { normalizeSchedule, activeScheme, hasEffectiveWorkTime, FULL_DAY_SLOTS } from '../utils/workSchedule';
import { detectOrderConflict, type TechnicianCustomerSummary, type TechnicianOrder } from '../services/technicianData';

interface CreateBookingSheetProps {
  open: boolean;
  customers: TechnicianCustomerSummary[];
  presetCustomerId?: number | string;
  onClose: () => void;
  onCreated: (order: { id: number; isLocalDraft?: boolean }) => void;
}

// Utility function copied from OrdersPage
function buildEndTime(date: string, startTime: string, durationMinutes: number) {
  const [hours, minutes] = startTime.split(':').map(Number);
  const start = new Date(`${date}T${startTime}:00`);
  if (Number.isNaN(hours) || Number.isNaN(minutes) || Number.isNaN(start.getTime())) {
    return '';
  }

  const end = new Date(start.getTime() + durationMinutes * 60000);
  return end.toISOString();
}

// Generate time slots from start to end time (30-minute intervals)
function generateTimeSlots(startTime: string, endTime: string): string[] {
  const slots: string[] = [];
  const [startHours, startMinutes] = startTime.split(':').map(Number);
  const [endHours, endMinutes] = endTime.split(':').map(Number);

  let currentMinutes = startHours * 60 + startMinutes;
  const endTotalMinutes = endHours * 60 + endMinutes;

  while (currentMinutes < endTotalMinutes) {
    const hours = Math.floor(currentMinutes / 60);
    const minutes = currentMinutes % 60;
    slots.push(`${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`);
    currentMinutes += 30;
  }

  return slots;
}

// Format date as YYYY-MM-DD
function formatDateStr(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Map JS weekday to dayKey (constant outside component)
const DAY_KEY_MAP = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export const CreateBookingSheet: React.FC<CreateBookingSheetProps> = ({
  open,
  customers,
  presetCustomerId,
  onClose,
  onCreated,
}) => {
  const { technician } = useAuth();
  const toast = useToast();

  // Form state
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [serviceName, setServiceName] = useState('');
  const [serviceDate, setServiceDate] = useState('');
  const [startClock, setStartClock] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('90');
  const [address, setAddress] = useState('');
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Calendar state
  const [viewMonth, setViewMonth] = useState(new Date());

  // Orders for conflict detection
  const [orders, setOrders] = useState<TechnicianOrder[]>([]);

  // Initialize/reset form when sheet opens
  useEffect(() => {
    if (open) {
      setSelectedCustomerId(presetCustomerId ? String(presetCustomerId) : '');
      setServiceName('');
      setServiceDate('');
      setStartClock('');
      setDurationMinutes('90');
      setAddress('');
      setPrice('');
      setNote('');
      setFormError('');
      setIsSubmitting(false);

      // Load technician's orders for conflict detection
      if (technician?.id) {
        ordersService.list({ technicianId: technician.id }).then(setOrders).catch(() => setOrders([]));
      }
    }
  }, [open, presetCustomerId, technician?.id]);

  // Prefill address when customer changes
  const selectedCustomer = useMemo(() =>
    customers.find(c => String(c.id) === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  useEffect(() => {
    if (selectedCustomer) {
      setAddress(current =>
        current || (selectedCustomer.address && selectedCustomer.address !== '未填写地址' ? selectedCustomer.address : '')
      );
    }
  }, [selectedCustomer]);

  // Work schedule computation
  const schedule = useMemo(() =>
    normalizeSchedule(technician?.serviceSchedule),
    [technician?.serviceSchedule]
  );
  const active = useMemo(() => activeScheme(schedule), [schedule]);
  const restDays = useMemo(() => schedule.restDays ?? [], [schedule.restDays]);
  const effective = useMemo(
    () => hasEffectiveWorkTime(technician?.serviceSchedule),
    [technician?.serviceSchedule],
  );

  // Calendar helpers
  const today = new Date();
  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startDayOfWeek = firstDay.getDay();

  const prevMonth = () => setViewMonth(new Date(year, month - 1, 1));
  const nextMonth = () => setViewMonth(new Date(year, month + 1, 1));

  const isDateDisabled = (day: number): boolean => {
    const date = new Date(year, month, day);
    const dateStr = formatDateStr(date);
    const weekdayKey = DAY_KEY_MAP[date.getDay()];

    if (!effective) {
      return date < today && formatDateStr(date) !== formatDateStr(today);
    }

    // Disable if before today
    if (date < today && formatDateStr(date) !== formatDateStr(today)) {
      return true;
    }

    // Disable if rest day
    if (restDays.includes(dateStr)) {
      return true;
    }

    // Disable if weekday not in active scheme
    if (!active || !active.days.includes(weekdayKey)) {
      return true;
    }

    return false;
  };

  const selectDate = (day: number) => {
    if (isDateDisabled(day)) return; // 休息日/非工作日/过去：置灰不可选
    const date = new Date(year, month, day);
    setServiceDate(formatDateStr(date));
    setStartClock(''); // Clear selected time slot
  };

  // Generate available time slots for selected date
  const availableTimeSlots = useMemo(() => {
    if (!serviceDate) return [];
    if (!effective) return FULL_DAY_SLOTS;
    if (!active) return [];
    const date = new Date(`${serviceDate}T00:00:00`);
    const weekdayKey = DAY_KEY_MAP[date.getDay()];
    if (!active.days.includes(weekdayKey) || restDays.includes(serviceDate)) return [];
    return generateTimeSlots(active.startTime, active.endTime);
  }, [serviceDate, active, restDays, effective]);

  // 占用区间：每笔已有预约 [开始, max(结束, 开始+5h)]（默认 5 小时，已确认结束时间则以其为准）
  const occupiedRanges = useMemo(
    () =>
      orders
        .filter((o) => o.startTime)
        .map((o) => {
          const start = new Date(o.startTime).getTime();
          const end = o.endTime ? new Date(o.endTime).getTime() : 0;
          return { start, end: Math.max(end, start + 5 * 60 * 60 * 1000) };
        }),
    [orders],
  );

  // 工作时段内每个档的占用状态（占用的显示为"已预约"）
  const slotStatuses = useMemo(() => {
    const nowMs = Date.now();
    const todayStr = formatDateStr(new Date());
    return availableTimeSlots.map((slot) => {
      const slotMs = new Date(`${serviceDate}T${slot}:00`).getTime();
      return {
        slot,
        occupied:
          (serviceDate === todayStr && slotMs <= nowMs) ||
          occupiedRanges.some((r) => slotMs >= r.start && slotMs < r.end),
      };
    });
  }, [availableTimeSlots, serviceDate, occupiedRanges]);

  // Submit handler
  const handleSubmit = async () => {
    setFormError('');

    if (!selectedCustomer || !serviceName || !serviceDate || !startClock || !address || !price) {
      setFormError('请填写客户、服务内容、时间、地址和价格');
      return;
    }

    const nextDurationMinutes = Number(durationMinutes);
    const nextPrice = Number(price);
    const startTime = new Date(`${serviceDate}T${startClock}:00`).toISOString();
    const endTime = buildEndTime(serviceDate, startClock, nextDurationMinutes);

    if (!endTime || Number.isNaN(nextDurationMinutes) || nextDurationMinutes <= 0 || Number.isNaN(nextPrice)) {
      setFormError('请检查服务时长和价格');
      return;
    }

    if (detectOrderConflict(startTime, endTime, orders)) {
      setFormError('该时间段已有预约，请调整开始时间或服务时长');
      return;
    }

    setIsSubmitting(true);
    try {
      const createdOrder = await ordersService.createDraft({
        customerId: selectedCustomer.id,
        customerName: selectedCustomer.name,
        customerPhone: selectedCustomer.phone,
        serviceName,
        address,
        startTime,
        endTime,
        price: nextPrice,
        note,
      });

      if (createdOrder.isLocalDraft) {
        toast.warning('后端暂不可用，已先保存为本地草稿，稍后可继续同步。');
      } else {
        toast.success('预约创建成功，已同步到预约、行程和客户记录。');
      }

      onCreated(createdOrder);
    } catch (err) {
      const e = err as { response?: { data?: { message?: string | string[] } } };
      const m = e.response?.data?.message;
      const text = Array.isArray(m) ? m[0] : m;
      if (typeof text === 'string' && text.includes('该时间段已经被其他用户预约')) {
        toast.error('该时间段已经被其他用户预约，请重新选择预约时间');
        if (technician?.id) {
          ordersService.list({ technicianId: technician.id }).then(setOrders).catch(() => {});
        }
        setStartClock('');
      } else {
        setFormError('创建预约失败，请稍后重试');
        toast.error('创建预约失败，请检查网络或稍后再试。');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!open) return null;

  // Calendar grid generation
  const calendar = [];

  // Empty cells before first day
  for (let i = 0; i < startDayOfWeek; i++) {
    calendar.push(<div key={`empty-${i}`} className="h-11"></div>);
  }

  // Days of the month
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = formatDateStr(new Date(year, month, day));
    const isSelected = serviceDate === dateStr;
    const isDisabled = isDateDisabled(day);

    calendar.push(
      <button
        key={day}
        type="button"
        disabled={isDisabled}
        onClick={() => selectDate(day)}
        className={`h-11 w-11 rounded-lg text-sm font-medium transition-colors ${
          isDisabled
            ? 'text-[var(--nb-muted)] cursor-not-allowed'
            : isSelected
            ? 'bg-[var(--nb-action)] text-[var(--nb-inverse)]'
            : 'text-[var(--nb-ink)] hover:bg-[var(--nb-page)] active:bg-[var(--nb-pressed)]'
        }`}
      >
        {day}
      </button>
    );
  }

  const monthName = `${year}年${month + 1}月`;
  const weekDays = ['日', '一', '二', '三', '四', '五', '六'];

  return (
    <div className="fixed inset-0 z-[100] bg-black/30">
      <div className="absolute bottom-0 left-0 right-0 flex max-h-[90vh] flex-col rounded-t-3xl bg-[var(--nb-surface)]">
        {/* 固定标题栏（不随内容滚动） */}
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--nb-line)] px-5 pb-3 pt-5">
          <div>
            <h2 className="text-lg font-bold text-[var(--nb-ink)]">新建预约</h2>
            <p className="text-xs text-[var(--nb-muted)]">创建后会直接写入系统并同步到行程、首页和客户记录</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full bg-[var(--nb-page)] px-3 py-2 text-sm text-[var(--nb-secondary)] min-h-[44px]"
          >
            关闭
          </button>
        </div>

        {/* 滚动内容区 */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {/* Customer Selection */}
          <select
            value={selectedCustomerId}
            onChange={(e) => setSelectedCustomerId(e.target.value)}
            disabled={!!presetCustomerId}
            className="h-12 w-full rounded-xl bg-[var(--nb-page)] px-4 text-sm text-[var(--nb-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--nb-control)] disabled:opacity-60"
          >
            <option value="">选择客户</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>

          {/* Service Name */}
          <input
            value={serviceName}
            onChange={(e) => setServiceName(e.target.value)}
            placeholder="服务内容"
            className="h-12 w-full rounded-xl bg-[var(--nb-page)] px-4 text-sm text-[var(--nb-ink)] placeholder-[var(--nb-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--nb-control)]"
          />

          {/* Calendar Section */}
          <div className="bg-[var(--nb-page)] rounded-xl p-4">
            <h3 className="text-sm font-medium text-[var(--nb-ink)] mb-3">选择日期</h3>

            {/* Calendar Header */}
            <div className="flex items-center justify-between mb-3">
              <button
                onClick={prevMonth}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--nb-pressed)] active:bg-[var(--nb-pressed)]"
              >
                <svg className="h-4 w-4 text-[var(--nb-secondary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <h4 className="text-sm font-medium text-[var(--nb-ink)]">{monthName}</h4>
              <button
                onClick={nextMonth}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--nb-pressed)] active:bg-[var(--nb-pressed)]"
              >
                <svg className="h-4 w-4 text-[var(--nb-secondary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>

            {/* Week Headers */}
            <div className="grid grid-cols-7 gap-1 mb-2">
              {weekDays.map((day) => (
                <div key={day} className="h-6 flex items-center justify-center text-xs font-medium text-[var(--nb-secondary)]">
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 gap-1 mb-3">
              {calendar}
            </div>

            {/* Date Hint */}
            {/* 图例 */}
            <p className="mb-2 text-xs text-[var(--nb-muted)]">灰色日期为休息日，不可预约</p>

            {/* Time Slots */}
            {serviceDate && (
              <div>
                <h4 className="text-sm font-medium text-[var(--nb-ink)] mb-2">选择时间</h4>
                {slotStatuses.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2">
                    {slotStatuses.map(({ slot, occupied }) => (
                      <button
                        key={slot}
                        type="button"
                        disabled={occupied}
                        onClick={() => !occupied && setStartClock(slot)}
                        className={`flex h-10 flex-col items-center justify-center rounded-lg text-sm font-medium transition-colors ${
                          occupied
                            ? 'cursor-not-allowed bg-[var(--nb-page)] text-[var(--nb-muted)]'
                            : startClock === slot
                            ? 'bg-[var(--nb-action)] text-[var(--nb-inverse)]'
                            : 'bg-[var(--nb-surface)] border border-[var(--nb-line)] text-[var(--nb-ink)] hover:bg-[var(--nb-page)] active:bg-[var(--nb-page)]'
                        }`}
                      >
                        <span className={occupied ? 'text-xs leading-none line-through' : ''}>{slot}</span>
                        {occupied && <span className="mt-0.5 text-[10px] leading-none">已预约</span>}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[var(--nb-secondary)] py-2">该美甲师休息中</p>
                )}
              </div>
            )}
          </div>

          {/* Duration and Price */}
          <div className="grid grid-cols-2 gap-3">
            <input
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value.replace(/\D/g, ''))}
              placeholder="服务时长(分钟)"
              className="h-12 w-full rounded-xl bg-[var(--nb-page)] px-4 text-sm text-[var(--nb-ink)] placeholder-[var(--nb-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--nb-control)]"
            />
            <input
              value={price}
              onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))}
              placeholder="价格"
              className="h-12 w-full rounded-xl bg-[var(--nb-page)] px-4 text-sm text-[var(--nb-ink)] placeholder-[var(--nb-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--nb-control)]"
            />
          </div>

          {/* Address */}
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="服务地址"
            className="h-12 w-full rounded-xl bg-[var(--nb-page)] px-4 text-sm text-[var(--nb-ink)] placeholder-[var(--nb-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--nb-control)]"
          />

          {/* Note */}
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="备注（可选）"
            className="min-h-[96px] w-full rounded-xl bg-[var(--nb-page)] px-4 py-3 text-sm text-[var(--nb-ink)] placeholder-[var(--nb-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--nb-control)]"
          />

        </div>

        {/* 固定底部：创建按钮（不随内容滚动） */}
        <div className="shrink-0 border-t border-[var(--nb-line)] px-5 pb-8 pt-3">
          {formError && <p className="mb-2 text-sm text-[var(--nb-secondary)]">{formError}</p>}
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="w-full rounded-xl bg-[var(--nb-action)] py-3 text-sm font-medium text-[var(--nb-inverse)] min-h-[48px] disabled:opacity-60"
          >
            {isSubmitting ? '创建中...' : '创建预约'}
          </button>
        </div>
      </div>
    </div>
  );
};