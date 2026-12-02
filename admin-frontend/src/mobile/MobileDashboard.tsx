import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Badge,
  CapsuleTabs,
  DotLoading,
  Empty,
  NoticeBar,
  PullToRefresh,
  Tag,
  Toast,
} from 'antd-mobile';
import {
  AlertOutlined,
  CommentOutlined,
  PictureOutlined,
  RightOutlined,
  UserDeleteOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import * as echarts from 'echarts/core';
import { LineChart, PieChart } from 'echarts/charts';
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { dashboardService } from '../services/dashboard';
import type { BusinessStats, ConversionFunnelData, DashboardOverview } from '../services/dashboard';
import { ensureAntdMobileReact19Compat } from './antdMobileCompat';

ensureAntdMobileReact19Compat();
echarts.use([LineChart, PieChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer]);

function readCssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

const MobileDashboard: React.FC = () => {
  const navigate = useNavigate();
  const trendChartRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [businessStats, setBusinessStats] = useState<BusinessStats | null>(null);
  const [funnel, setFunnel] = useState<ConversionFunnelData | null>(null);
  const [trendMode, setTrendMode] = useState<'subscription' | 'technician'>('subscription');

  const loadData = useCallback(async () => {
    const [overviewResult, businessResult, funnelResult] = await Promise.allSettled([
      dashboardService.getOverview(),
      dashboardService.getBusinessStats(),
      dashboardService.getConversionFunnel(),
    ]);
    if (overviewResult.status === 'fulfilled') setOverview(overviewResult.value);
    else Toast.show({ content: '获取经营总览失败', icon: 'fail' });
    if (businessResult.status === 'fulfilled') setBusinessStats(businessResult.value);
    if (funnelResult.status === 'fulfilled') setFunnel(funnelResult.value);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const subRevenueSeries = useMemo(
    () =>
      (businessStats?.dailySubscriptionRevenue || []).filter(
        (item) => item && item.date && String(item.date).toLowerCase() !== 'null',
      ),
    [businessStats],
  );

  const techGrowthSeries = useMemo(
    () =>
      (businessStats?.dailyTechnicians || []).filter(
        (item) => item && item.date && String(item.date).toLowerCase() !== 'null',
      ),
    [businessStats],
  );

  const activeSeriesLength =
    trendMode === 'subscription' ? subRevenueSeries.length : techGrowthSeries.length;

  useEffect(() => {
    if (!trendChartRef.current || activeSeriesLength === 0) return;
    const ink = readCssVar('--nb-ink', '#1D1D1F');
    const muted = readCssVar('--nb-muted', '#6E6E73');
    const line = readCssVar('--nb-line', '#E5E5EA');
    const link = readCssVar('--nb-link', '#526477');

    const chart = echarts.init(trendChartRef.current);
    const isTech = trendMode === 'technician';
    chart.setOption({
      color: [isTech ? ink : link],
      grid: { left: isTech ? 34 : 46, right: 12, top: 18, bottom: 28 },
      tooltip: {
        trigger: 'axis',
        valueFormatter: (v: number) => (isTech ? `${Number(v)} 位` : `¥${Number(v).toFixed(2)}`),
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: (isTech ? techGrowthSeries : subRevenueSeries).map((i) => String(i.date).slice(5)),
        axisLine: { lineStyle: { color: line } },
        axisLabel: { color: muted, fontSize: 10 },
      },
      yAxis: {
        type: 'value',
        minInterval: isTech ? 1 : undefined,
        axisLine: { show: false },
        splitLine: { lineStyle: { color: line } },
        axisLabel: { color: muted, fontSize: 10 },
      },
      series: [
        {
          name: isTech ? '新增美甲师' : '订阅实收',
          type: 'line',
          smooth: true,
          symbolSize: 5,
          lineStyle: { width: 2.5 },
          data: isTech
            ? techGrowthSeries.map((i) => Number(i.count))
            : subRevenueSeries.map((i) => Number(i.totalAmount)),
        },
      ],
    });

    const onResize = () => chart.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      chart.dispose();
    };
  }, [activeSeriesLength, subRevenueSeries, techGrowthSeries, trendMode]);

  if (loading && !overview) {
    return (
      <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--nb-muted)' }}>
        <DotLoading /> 正在加载经营总览
      </div>
    );
  }

  if (!overview) {
    return <Empty description="暂无经营数据" />;
  }

  const subRev = overview.subscriptionRevenueStats || {
    total: 0,
    last30Days: 0,
    paidOrdersCount: 0,
    paidOrdersLast30Days: 0,
  };
  const paidActive = overview.subscriptionStats.paidActive ?? 0;
  const paidRate = overview.subscriptionStats.paidConversionRate ?? 0;
  const expiringIn7Days = overview.subscriptionStats.expiringIn7Days ?? 0;
  const mrr = overview.subscriptionStats.mrr ?? 0;
  const approvalStats = overview.approvalStats;
  const pendingApplications = approvalStats?.pendingApplications ?? 0;

  const governanceItems = [
    {
      key: 'works',
      title: '作品审核',
      count: approvalStats?.pendingWorks ?? 0,
      icon: <PictureOutlined />,
      path: '/works',
    },
    {
      key: 'reports',
      title: '举报队列',
      count: approvalStats?.pendingReports ?? 0,
      icon: <AlertOutlined />,
      path: '/reports',
    },
    {
      key: 'feedback',
      title: '客服反馈',
      count: approvalStats?.pendingFeedbacks ?? 0,
      icon: <CommentOutlined />,
      path: '/feedback',
    },
    {
      key: 'deletions',
      title: '账号注销',
      count: approvalStats?.pendingDeletions ?? 0,
      icon: <UserDeleteOutlined />,
      path: '/account-deletions',
    },
  ];

  return (
    <PullToRefresh onRefresh={loadData}>
      <div className="adm-m-stack">
        {pendingApplications > 0 && (
          <NoticeBar
            color="alert"
            content={`有 ${pendingApplications} 条美甲师试用/指导申请待处理`}
            extra={<span onClick={() => navigate('/campaigns?tab=guidance')}>去处理 ›</span>}
            style={{ borderRadius: 12 }}
          />
        )}

        {/* 2x2 核心 SaaS KPI */}
        <div className="adm-m-kpi-grid">
          <button type="button" className="adm-m-kpi-card" onClick={() => navigate('/technicians')}>
            <div className="adm-m-kpi-label">平台美甲师</div>
            <div className="adm-m-kpi-value">{overview.technicianStats.total}</div>
            <div className="adm-m-kpi-foot">
              活跃 {overview.technicianStats.active} · 近30天 +{overview.technicianStats.newLast30Days}
            </div>
          </button>

          <button type="button" className="adm-m-kpi-card" onClick={() => navigate('/subscriptions')}>
            <div className="adm-m-kpi-label">有效付费订阅</div>
            <div className="adm-m-kpi-value">{paidActive}</div>
            <div className="adm-m-kpi-foot">转化率 {paidRate}% · 7天到期 {expiringIn7Days}</div>
          </button>

          <button type="button" className="adm-m-kpi-card" onClick={() => navigate('/subscriptions')}>
            <div className="adm-m-kpi-label">累计订阅实收</div>
            <div className="adm-m-kpi-value">¥{Number(subRev.total).toFixed(0)}</div>
            <div className="adm-m-kpi-foot">
              近30天 ¥{Number(subRev.last30Days).toFixed(0)} · MRR ¥{mrr.toFixed(0)}
            </div>
          </button>

          <button type="button" className="adm-m-kpi-card" onClick={() => navigate('/customers')}>
            <div className="adm-m-kpi-label">私域客户档案</div>
            <div className="adm-m-kpi-value">{overview.customerStats.total}</div>
            <div className="adm-m-kpi-foot">
              累计预约 {overview.orderStats.total} 单
            </div>
          </button>
        </div>

        {/* 平台治理待办 */}
        <div className="adm-m-card">
          <div className="adm-m-card-head" style={{ marginBottom: 10 }}>
            <div className="adm-m-card-title">待处理与审核</div>
            <span className="adm-m-card-sub">下拉可刷新</span>
          </div>
          <div className="adm-m-kpi-grid">
            {governanceItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => navigate(item.path)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px',
                  borderRadius: 12,
                  border: '1px solid var(--nb-line)',
                  background: 'var(--nb-page)',
                  color: 'var(--nb-ink)',
                  cursor: 'pointer',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
                  {item.icon}
                  {item.title}
                </span>
                {item.count > 0 ? (
                  <Badge content={item.count} />
                ) : (
                  <span style={{ fontSize: 12, color: 'var(--nb-muted)' }}>0</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* 全链路转化漏斗（近30天） */}
        {funnel && (
          <div className="adm-m-card">
            <div className="adm-m-card-head" style={{ marginBottom: 8 }}>
              <div className="adm-m-card-title">近30天全链路转化漏斗</div>
              {funnel.biggestDropoff && funnel.biggestDropoff.dropoffRate > 0 && (
                <Tag color="danger" fill="outline">
                  最大流失 {funnel.biggestDropoff.fromCode}→{funnel.biggestDropoff.toCode}
                </Tag>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {funnel.stages.map((stage) => {
                const maxCnt = Math.max(1, ...funnel.stages.map((s) => s.count));
                const widthPct = stage.count > 0 ? Math.max(8, Math.round((stage.count / maxCnt) * 100)) : 4;
                return (
                  <div
                    key={stage.key}
                    onClick={() => {
                      if (stage.drilldownBlocker) {
                        navigate(`/technicians?onboardingBlocker=${stage.drilldownBlocker}`);
                      }
                    }}
                    style={{ cursor: stage.drilldownBlocker ? 'pointer' : 'default' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                      <span style={{ color: 'var(--nb-ink)', fontWeight: 600 }}>
                        {stage.code} {stage.label}
                      </span>
                      <span style={{ color: 'var(--nb-secondary)' }}>
                        <strong style={{ color: 'var(--nb-ink)' }}>{stage.count}</strong>
                        {stage.stepRate != null ? ` · 较上步 ${stage.stepRate}%` : ''}
                      </span>
                    </div>
                    <div
                      style={{
                        height: 8,
                        borderRadius: 99,
                        background: 'var(--nb-page)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${widthPct}%`,
                          height: '100%',
                          borderRadius: 99,
                          background: stage.source === 'event' ? 'var(--nb-link)' : 'var(--nb-ink)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 30天趋势图 */}
        <div className="adm-m-card">
          <div className="adm-m-card-head" style={{ marginBottom: 10 }}>
            <div className="adm-m-card-title">近30天趋势</div>
          </div>
          <CapsuleTabs
            activeKey={trendMode}
            onChange={(key) => setTrendMode(key as 'subscription' | 'technician')}
          >
            <CapsuleTabs.Tab title="订阅实收" key="subscription" />
            <CapsuleTabs.Tab title="新增美甲师" key="technician" />
          </CapsuleTabs>
          {activeSeriesLength > 0 ? (
            <div ref={trendChartRef} style={{ width: '100%', height: 210, marginTop: 8 }} />
          ) : (
            <Empty description="近30天暂无趋势数据" style={{ padding: '24px 0' }} />
          )}
        </div>

        {/* 版本分布 */}
        {(overview.subscriptionStats.byPlan || []).length > 0 && (
          <div className="adm-m-card">
            <div className="adm-m-card-head" style={{ marginBottom: 8 }}>
              <div className="adm-m-card-title">订阅版本分布</div>
              <button
                type="button"
                onClick={() => navigate('/subscriptions')}
                style={{
                  border: 0,
                  background: 'transparent',
                  color: 'var(--nb-link)',
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                管理套餐 <RightOutlined style={{ fontSize: 10 }} />
              </button>
            </div>
            <div className="adm-m-stack" style={{ gap: 6 }}>
              {overview.subscriptionStats.byPlan.map((plan) => (
                <div key={plan.planName} className="adm-m-meta-row" style={{ marginTop: 0, padding: '6px 0', borderBottom: '1px solid var(--nb-line)' }}>
                  <span style={{ color: 'var(--nb-ink)', fontWeight: 500 }}>{plan.planName}</span>
                  <Tag color="default">{plan.count} 位</Tag>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 活跃美甲师 Top 5 */}
        {(businessStats?.topTechnicians || []).length > 0 && (
          <div className="adm-m-card">
            <div className="adm-m-card-head" style={{ marginBottom: 8 }}>
              <div className="adm-m-card-title">活跃美甲师 Top 5</div>
              <button
                type="button"
                onClick={() => navigate('/technicians')}
                style={{
                  border: 0,
                  background: 'transparent',
                  color: 'var(--nb-link)',
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                全部 <RightOutlined style={{ fontSize: 10 }} />
              </button>
            </div>
            {(businessStats?.topTechnicians || []).slice(0, 5).map((item, idx) => (
              <div
                key={item.technicianId}
                onClick={() => navigate(`/technicians?openId=${item.technicianId}`)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 0',
                  borderBottom: idx < 4 ? '1px solid var(--nb-line)' : 'none',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--nb-ink)' }}>
                  {idx + 1}. {item.technicianName}
                </span>
                <span style={{ fontSize: 13, color: 'var(--nb-secondary)' }}>
                  ¥{Number(item.totalRevenue).toFixed(0)} · {item.orderCount} 单
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </PullToRefresh>
  );
};

export default MobileDashboard;
