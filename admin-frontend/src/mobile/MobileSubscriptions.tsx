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
  subscriptionService,
  type SubscriptionPayment,
  type SubscriptionPaymentResponse,
  type SubscriptionPlan,
  type TechnicianSubscription,
} from '../services/subscription';
import { ensureAntdMobileReact19Compat } from './antdMobileCompat';

ensureAntdMobileReact19Compat();

const PAY_STATUS: Record<string, { label: string; color: 'success' | 'warning' | 'danger' | 'default' }> = {
  paid: { label: '已支付', color: 'success' },
  pending: { label: '待支付', color: 'warning' },
  failed: { label: '支付失败', color: 'danger' },
  cancelled: { label: '已取消', color: 'default' },
  refunded: { label: '已退款', color: 'default' },
};

const MobileSubscriptions: React.FC = () => {
  const [tab, setTab] = useState<'payments' | 'subscribers' | 'plans'>('payments');
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<SubscriptionPaymentResponse['summary'] | null>(null);
  const [payments, setPayments] = useState<SubscriptionPayment[]>([]);
  const [payTotal, setPayTotal] = useState(0);
  const [payPage, setPayPage] = useState(1);
  const [subs, setSubs] = useState<TechnicianSubscription[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [payRes, subRes, planRes] = await Promise.all([
        subscriptionService.getPayments({ page: 1, limit: 20 }),
        subscriptionService.getTechnicianSubscriptions(),
        subscriptionService.getPlans(),
      ]);
      setSummary(payRes.summary);
      setPayments(payRes.data);
      setPayTotal(payRes.meta.total);
      setPayPage(1);
      setSubs(subRes);
      setPlans(planRes);
    } catch {
      Toast.show({ content: '加载订阅数据失败', icon: 'fail' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const loadMorePayments = async () => {
    try {
      const nextPage = payPage + 1;
      const res = await subscriptionService.getPayments({ page: nextPage, limit: 20 });
      setPayments((prev) => [...prev, ...res.data]);
      setPayPage(nextPage);
      setPayTotal(res.meta.total);
    } catch {
      Toast.show({ content: '加载更多失败', icon: 'fail' });
    }
  };

  return (
    <PullToRefresh onRefresh={loadAll}>
      <div className="adm-m-stack">
        {summary && (
          <div className="adm-m-kpi-grid">
            <div className="adm-m-kpi-card">
              <div className="adm-m-kpi-label">累计订阅实收</div>
              <div className="adm-m-kpi-value">¥{Number(summary.totalRevenue || 0).toFixed(0)}</div>
              <div className="adm-m-kpi-foot">共 {summary.paidCount} 笔成交</div>
            </div>
            <div className="adm-m-kpi-card">
              <div className="adm-m-kpi-label">近30天实收</div>
              <div className="adm-m-kpi-value">¥{Number(summary.last30DaysRevenue || 0).toFixed(0)}</div>
              <div className="adm-m-kpi-foot">
                {summary.paidLast30DaysCount} 笔 · 7天到期 {summary.expiringIn7Days}
              </div>
            </div>
          </div>
        )}

        <div className="adm-m-card" style={{ padding: '10px 12px' }}>
          <CapsuleTabs
            activeKey={tab}
            onChange={(key) => setTab(key as 'payments' | 'subscribers' | 'plans')}
          >
            <CapsuleTabs.Tab title={`付费流水 (${payTotal})`} key="payments" />
            <CapsuleTabs.Tab title={`订阅用户 (${subs.length})`} key="subscribers" />
            <CapsuleTabs.Tab title={`套餐版本 (${plans.length})`} key="plans" />
          </CapsuleTabs>
        </div>

        {loading ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--nb-muted)' }}>
            <DotLoading /> 加载中
          </div>
        ) : tab === 'payments' ? (
          payments.length === 0 ? (
            <Empty description="暂无订阅付费流水" style={{ padding: '48px 0' }} />
          ) : (
            <div className="adm-m-stack">
              {payments.map((p) => {
                const st = PAY_STATUS[p.status] || { label: p.status, color: 'default' as const };
                return (
                  <div key={p.id} className="adm-m-card">
                    <div className="adm-m-card-head">
                      <div>
                        <div className="adm-m-card-title">
                          {p.technician?.name || `美甲师 #${p.technicianId ?? '—'}`}
                        </div>
                        <div className="adm-m-card-sub">
                          {p.plan?.name || '订阅套餐'} · {p.paymentNo}
                        </div>
                      </div>
                      <Tag color={st.color}>{st.label}</Tag>
                    </div>
                    <div className="adm-m-meta-row">
                      <span>实付金额</span>
                      <strong style={{ color: 'var(--nb-ink)', fontSize: 15 }}>
                        ¥{Number(p.paidAmount ?? p.payableAmount ?? p.amount).toFixed(2)}
                      </strong>
                    </div>
                    <div className="adm-m-meta-row">
                      <span>时间</span>
                      <span>
                        {new Date(p.paidAt || p.createdAt).toLocaleString('zh-CN')}
                      </span>
                    </div>
                  </div>
                );
              })}
              {payments.length < payTotal && (
                <div className="adm-m-load-more">
                  <Button size="small" fill="outline" onClick={() => void loadMorePayments()}>
                    加载更多（{payments.length}/{payTotal}）
                  </Button>
                </div>
              )}
            </div>
          )
        ) : tab === 'subscribers' ? (
          subs.length === 0 ? (
            <Empty description="暂无订阅记录" style={{ padding: '48px 0' }} />
          ) : (
            <div className="adm-m-stack">
              {subs.map((s) => (
                <div key={s.id} className="adm-m-card">
                  <div className="adm-m-card-head">
                    <div>
                      <div className="adm-m-card-title">{s.technician?.name || `美甲师 #${s.technicianId}`}</div>
                      <div className="adm-m-card-sub">{s.technician?.phone || ''}</div>
                    </div>
                    <Tag color={s.status === 'active' ? 'success' : 'default'}>
                      {s.plan?.name || '套餐'}
                    </Tag>
                  </div>
                  <div className="adm-m-meta-row">
                    <span>状态：{s.status}</span>
                    <span>
                      到期：{s.expiredAt ? new Date(s.expiredAt).toLocaleDateString('zh-CN') : '长期'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : plans.length === 0 ? (
          <Empty description="暂无套餐配置" style={{ padding: '48px 0' }} />
        ) : (
          <div className="adm-m-stack">
            {plans.map((plan) => (
              <div key={plan.id} className="adm-m-card">
                <div className="adm-m-card-head">
                  <div>
                    <div className="adm-m-card-title">{plan.name}</div>
                    <div className="adm-m-card-sub">编码：{plan.code} · 周期：{plan.billingCycle}</div>
                  </div>
                  <strong style={{ fontSize: 16, color: 'var(--nb-ink)' }}>
                    ¥{Number(plan.effectivePrice ?? plan.price).toFixed(0)}
                  </strong>
                </div>
                {plan.description && (
                  <div className="adm-m-card-sub" style={{ marginTop: 6 }}>
                    {plan.description}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </PullToRefresh>
  );
};

export default MobileSubscriptions;
