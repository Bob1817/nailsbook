import React from 'react';

export interface ActionConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  /** 突出显示价格（如报价、客户接受报价时） */
  price?: number | null;
  /** 二级信息条目（如预约时间、客户、地址） */
  details?: Array<{ label: string; value: React.ReactNode }>;
  confirmText?: string;
  cancelText?: string;
  variant?: 'primary' | 'danger';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ActionConfirmDialog: React.FC<ActionConfirmDialogProps> = ({
  open,
  title,
  description,
  price,
  details,
  confirmText = '确认',
  cancelText = '取消',
  variant = 'primary',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  const confirmBg =
    variant === 'danger'
      ? 'bg-[var(--nb-action)] active:bg-[var(--nb-action-pressed)]'
      : 'bg-[var(--nb-action)] active:bg-[var(--nb-action-pressed)]';

  return (
    <div
      className="fixed inset-0 z-[200] flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-t-3xl bg-[var(--nb-surface)] p-6 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
        style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
      >
        <h2 className="text-[18px] font-semibold text-[var(--nb-ink)]">{title}</h2>
        {description && (
          <p className="mt-2 text-sm leading-6 text-[var(--nb-secondary)]">{description}</p>
        )}

        {price != null && (
          <div className="mt-4 rounded-2xl bg-[var(--nb-action)] px-5 py-5 text-[var(--nb-inverse)] shadow-md">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--nb-inverse)] opacity-75">
              {variant === 'danger' ? '预约金额' : '报价金额'}
            </p>
            <p className="mt-1 text-[2rem] font-bold leading-none">¥{price}</p>
          </div>
        )}

        {details && details.length > 0 && (
          <div className="mt-4 space-y-2 rounded-2xl bg-[var(--nb-page)] p-4">
            {details.map((d, i) => (
              <div key={i} className="flex items-start justify-between gap-3 text-sm">
                <span className="text-[var(--nb-secondary)]">{d.label}</span>
                <span className="text-right font-medium text-[var(--nb-ink)]">{d.value}</span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="flex-1 rounded-full bg-[var(--nb-page)] px-4 py-3 text-sm font-medium text-[var(--nb-ink)] active:scale-[0.98] disabled:opacity-60"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`flex-1 rounded-full px-4 py-3 text-sm font-semibold text-[var(--nb-inverse)] shadow-md active:scale-[0.98] disabled:opacity-60 ${confirmBg}`}
          >
            {loading ? '处理中...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};
