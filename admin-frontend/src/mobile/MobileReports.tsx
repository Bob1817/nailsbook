import React, { useCallback, useEffect, useState } from 'react';
import {
  Badge,
  Button,
  CapsuleTabs,
  Dialog,
  DotLoading,
  Empty,
  PullToRefresh,
  Tag,
  Toast,
} from 'antd-mobile';
import { useNavigate } from 'react-router-dom';
import { adminReportService, REASON_MAP, type AdminReport } from '../services/adminReport';
import { ensureAntdMobileReact19Compat } from './antdMobileCompat';

ensureAntdMobileReact19Compat();

const MobileReports: React.FC = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState<'pending' | 'dismissed'>('pending');
  const [items, setItems] = useState<AdminReport[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (targetPage = page, append = false) => {
      if (!append) setLoading(true);
      try {
        const res = await adminReportService.getAll({ page: targetPage, pageSize: 20, status });
        setItems((prev) => (append ? [...prev, ...res.items] : res.items));
        setTotal(res.total);
        setPendingCount(res.pendingCount);
        setPage(targetPage);
      } catch {
        Toast.show({ content: '加载举报列表失败', icon: 'fail' });
      } finally {
        setLoading(false);
      }
    },
    [page, status],
  );

  useEffect(() => {
    void load(1, false);
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleResolve = async (report: AdminReport) => {
    const ok = await Dialog.confirm({
      title: '删除被举报评论',
      content: '确认删除该违规评论并关闭此条举报？',
    });
    if (!ok) return;
    try {
      await adminReportService.resolve(report.id);
      Toast.show({ content: '已删除评论', icon: 'success' });
      await load(1, false);
    } catch {
      Toast.show({ content: '操作失败', icon: 'fail' });
    }
  };

  const handleDismiss = async (report: AdminReport) => {
    try {
      await adminReportService.dismiss(report.id);
      Toast.show({ content: '已驳回举报', icon: 'success' });
      await load(1, false);
    } catch {
      Toast.show({ content: '操作失败', icon: 'fail' });
    }
  };

  return (
    <div>
      <div className="adm-m-sticky-filter">
        <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <Button size="mini" fill="outline" style={{ flex: 1 }} onClick={() => navigate('/works')}>
            作品审核
          </Button>
          <Button size="mini" color="primary" style={{ flex: 1 }}>
            举报队列
          </Button>
          <Button size="mini" fill="outline" style={{ flex: 1 }} onClick={() => navigate('/feedback')}>
            客服反馈
          </Button>
        </div>

        <CapsuleTabs
          activeKey={status}
          onChange={(key) => setStatus(key as 'pending' | 'dismissed')}
        >
          <CapsuleTabs.Tab
            title={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                待处理 {pendingCount > 0 ? <Badge content={pendingCount} /> : null}
              </span>
            }
            key="pending"
          />
          <CapsuleTabs.Tab title="已驳回" key="dismissed" />
        </CapsuleTabs>
      </div>

      <PullToRefresh onRefresh={() => load(1, false)}>
        {loading && items.length === 0 ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--nb-muted)' }}>
            <DotLoading /> 加载中
          </div>
        ) : items.length === 0 ? (
          <Empty description="暂无举报记录" style={{ padding: '48px 0' }} />
        ) : (
          <div className="adm-m-stack">
            {items.map((report) => (
              <div key={report.id} className="adm-m-card">
                <div className="adm-m-card-head">
                  <Tag color="warning">{REASON_MAP[report.reason] ?? report.reason}</Tag>
                  <span style={{ fontSize: 12, color: 'var(--nb-muted)' }}>
                    {new Date(report.createdAt).toLocaleDateString('zh-CN')}
                  </span>
                </div>
                <div style={{ marginTop: 8, fontSize: 14, color: 'var(--nb-ink)', lineHeight: 1.55 }}>
                  {report.comment?.content || '（评论已删除）'}
                </div>
                <div className="adm-m-card-sub">
                  所属作品：{report.comment?.work?.title || '—'}
                </div>

                {report.status === 'pending' && (
                  <div className="adm-m-actions">
                    <Button size="small" fill="outline" onClick={() => void handleDismiss(report)}>
                      驳回举报
                    </Button>
                    <Button size="small" color="danger" onClick={() => void handleResolve(report)}>
                      删除违规评论
                    </Button>
                  </div>
                )}
              </div>
            ))}

            {items.length < total && (
              <div className="adm-m-load-more">
                <Button size="small" fill="outline" onClick={() => void load(page + 1, true)}>
                  加载更多（{items.length}/{total}）
                </Button>
              </div>
            )}
          </div>
        )}
      </PullToRefresh>
    </div>
  );
};

export default MobileReports;
