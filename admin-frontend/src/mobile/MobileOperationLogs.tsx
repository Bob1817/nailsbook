import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  DotLoading,
  Empty,
  Popup,
  PullToRefresh,
  Tag,
  Toast,
} from 'antd-mobile';
import { operationLogService, type OperationLog } from '../services/operationLog';
import { ensureAntdMobileReact19Compat } from './antdMobileCompat';

ensureAntdMobileReact19Compat();

const MobileOperationLogs: React.FC = () => {
  const [items, setItems] = useState<OperationLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<OperationLog | null>(null);

  const load = useCallback(async (targetPage = 1, append = false) => {
    if (!append) setLoading(true);
    try {
      const res = await operationLogService.getAll({ page: targetPage, limit: 20 });
      setItems((prev) => (append ? [...prev, ...res.data] : res.data));
      setTotal(res.meta.total);
      setPage(targetPage);
    } catch {
      Toast.show({ content: '加载操作日志失败', icon: 'fail' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(1, false);
  }, [load]);

  return (
    <PullToRefresh onRefresh={() => load(1, false)}>
      <div className="adm-m-stack">
        {loading && items.length === 0 ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--nb-muted)' }}>
            <DotLoading /> 加载中
          </div>
        ) : items.length === 0 ? (
          <Empty description="暂无操作日志" style={{ padding: '48px 0' }} />
        ) : (
          <>
            {items.map((log) => (
              <div
                key={log.id}
                className="adm-m-card"
                onClick={() => setDetail(log)}
                style={{ cursor: 'pointer' }}
              >
                <div className="adm-m-card-head">
                  <div className="adm-m-card-title">
                    {log.module} · {log.action}
                  </div>
                  <Tag color="default">
                    {log.adminUser?.realName || log.adminUser?.username || `#${log.adminUserId}`}
                  </Tag>
                </div>
                <div className="adm-m-meta-row">
                  <span>
                    {log.targetType ? `${log.targetType} #${log.targetId ?? '—'}` : `IP ${log.ip || '—'}`}
                  </span>
                  <span>{new Date(log.createdAt).toLocaleString('zh-CN')}</span>
                </div>
              </div>
            ))}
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

      <Popup
        visible={Boolean(detail)}
        onMaskClick={() => setDetail(null)}
        onClose={() => setDetail(null)}
        position="bottom"
        bodyStyle={{
          borderTopLeftRadius: 18,
          borderTopRightRadius: 18,
          padding: '18px 16px calc(24px + env(safe-area-inset-bottom))',
          maxHeight: '82dvh',
          overflowY: 'auto',
          background: 'var(--nb-surface)',
        }}
      >
        {detail && (
          <div className="adm-m-stack">
            <div className="adm-m-card-title">
              {detail.module} / {detail.action}
            </div>
            <div className="adm-m-meta-row">
              <span>操作人</span>
              <span style={{ color: 'var(--nb-ink)' }}>
                {detail.adminUser?.realName || detail.adminUser?.username || `#${detail.adminUserId}`}
              </span>
            </div>
            <div className="adm-m-meta-row">
              <span>时间</span>
              <span style={{ color: 'var(--nb-ink)' }}>
                {new Date(detail.createdAt).toLocaleString('zh-CN')}
              </span>
            </div>
            {detail.ip && (
              <div className="adm-m-meta-row">
                <span>IP</span>
                <span style={{ color: 'var(--nb-ink)' }}>{detail.ip}</span>
              </div>
            )}
            {detail.afterData && (
              <pre
                style={{
                  margin: 0,
                  padding: 10,
                  borderRadius: 10,
                  background: 'var(--nb-page)',
                  fontSize: 11,
                  overflowX: 'auto',
                  maxHeight: 220,
                  color: 'var(--nb-secondary)',
                }}
              >
                {detail.afterData}
              </pre>
            )}
            <Button size="small" fill="outline" onClick={() => setDetail(null)}>
              关闭
            </Button>
          </div>
        )}
      </Popup>
    </PullToRefresh>
  );
};

export default MobileOperationLogs;
