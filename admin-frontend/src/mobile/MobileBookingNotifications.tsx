import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  CapsuleTabs,
  DotLoading,
  Empty,
  PullToRefresh,
  Tag,
  Toast,
} from 'antd-mobile';
import {
  bookingNotifications,
  type BookingNotification,
  type NotificationHealth,
} from '../services/bookingNotifications';
import { ensureAntdMobileReact19Compat } from './antdMobileCompat';

ensureAntdMobileReact19Compat();

const STATUS_COLOR: Record<string, 'success' | 'warning' | 'danger' | 'default'> = {
  sent: 'success',
  delivered: 'success',
  pending: 'warning',
  failed: 'danger',
  exhausted: 'danger',
};

const MobileBookingNotifications: React.FC = () => {
  const [status, setStatus] = useState<string>('all');
  const [items, setItems] = useState<BookingNotification[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [health, setHealth] = useState<NotificationHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState<number | null>(null);

  const load = useCallback(
    async (targetPage = 1, append = false) => {
      if (!append) setLoading(true);
      try {
        const [listRes, healthRes] = await Promise.all([
          bookingNotifications.list({
            page: targetPage,
            status: status === 'all' ? undefined : status,
          }),
          targetPage === 1 ? bookingNotifications.health().catch(() => null) : Promise.resolve(null),
        ]);
        setItems((prev) => (append ? [...prev, ...listRes.data] : listRes.data));
        setTotal(listRes.total);
        setPage(targetPage);
        if (healthRes) setHealth(healthRes);
      } catch {
        Toast.show({ content: '加载消息推送日志失败', icon: 'fail' });
      } finally {
        setLoading(false);
      }
    },
    [status],
  );

  useEffect(() => {
    void load(1, false);
  }, [load]);

  const handleRetry = async (id: number) => {
    setRetryingId(id);
    try {
      await bookingNotifications.retry(id);
      Toast.show({ content: '已触发重发', icon: 'success' });
      await load(1, false);
    } catch {
      Toast.show({ content: '重发失败', icon: 'fail' });
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <PullToRefresh onRefresh={() => load(1, false)}>
      <div className="adm-m-stack">
        {health && (
          <div className="adm-m-kpi-grid">
            <div className="adm-m-kpi-card">
              <div className="adm-m-kpi-label">待发积压</div>
              <div className="adm-m-kpi-value">{health.backlog}</div>
              <div className="adm-m-kpi-foot">未授权 {health.noAuthorization}</div>
            </div>
            <div className="adm-m-kpi-card">
              <div className="adm-m-kpi-label">重试耗尽 / 异常</div>
              <div className="adm-m-kpi-value">{health.exhausted + health.misconfigured}</div>
              <div className="adm-m-kpi-foot">配置缺失 {health.misconfigured}</div>
            </div>
          </div>
        )}

        <div className="adm-m-card" style={{ padding: '10px 12px' }}>
          <CapsuleTabs activeKey={status} onChange={(key) => setStatus(key)}>
            <CapsuleTabs.Tab title="全部" key="all" />
            <CapsuleTabs.Tab title="待发送" key="pending" />
            <CapsuleTabs.Tab title="失败" key="failed" />
            <CapsuleTabs.Tab title="已送达" key="sent" />
          </CapsuleTabs>
        </div>

        {loading && items.length === 0 ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--nb-muted)' }}>
            <DotLoading /> 加载中
          </div>
        ) : items.length === 0 ? (
          <Empty description="暂无通知推送记录" style={{ padding: '48px 0' }} />
        ) : (
          <>
            {items.map((item) => {
              const latest = item.deliveries?.[0];
              const canRetry = Boolean(latest?.canRetry || item.status === 'failed');
              return (
                <div key={item.id} className="adm-m-card">
                  <div className="adm-m-card-head">
                    <div>
                      <div className="adm-m-card-title">{item.eventType}</div>
                      <div className="adm-m-card-sub">
                        订单 #{item.orderId} · 接收方 {item.recipientRole} #{item.recipientId}
                      </div>
                    </div>
                    <Tag color={STATUS_COLOR[item.status] || 'default'}>{item.status}</Tag>
                  </div>
                  {latest?.providerMessage && (
                    <div className="adm-m-card-sub" style={{ marginTop: 6 }}>
                      回执：{latest.providerCode || ''} {latest.providerMessage}
                    </div>
                  )}
                  <div className="adm-m-meta-row">
                    <span>尝试 {latest?.attemptCount ?? 0} 次</span>
                    <span>{new Date(item.createdAt).toLocaleString('zh-CN')}</span>
                  </div>
                  {canRetry && (
                    <div className="adm-m-actions">
                      <Button
                        size="small"
                        color="primary"
                        loading={retryingId === item.id}
                        onClick={() => void handleRetry(item.id)}
                      >
                        重新推送
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
            {items.length < total && (
              <div className="adm-m-load-more">
                <Button size="small" fill="outline" onClick={() => void load(page + 1, true)}>
                  加载更多（{items.length}/{total}）
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </PullToRefresh>
  );
};

export default MobileBookingNotifications;
