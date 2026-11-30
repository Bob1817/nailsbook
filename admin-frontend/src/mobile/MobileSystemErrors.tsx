import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  CapsuleTabs,
  Dialog,
  DotLoading,
  Empty,
  Popup,
  PullToRefresh,
  SearchBar,
  Tag,
  Toast,
} from 'antd-mobile';
import {
  systemErrorService,
  type ErrorPriority,
  type SystemErrorGroup,
  type SystemErrorStats,
} from '../services/systemError';
import { ensureAntdMobileReact19Compat } from './antdMobileCompat';

ensureAntdMobileReact19Compat();

const PRIORITY_COLOR: Record<ErrorPriority, 'danger' | 'warning' | 'primary' | 'default'> = {
  P0: 'danger',
  P1: 'warning',
  P2: 'primary',
  P3: 'default',
};

const MobileSystemErrors: React.FC = () => {
  const [resolvedTab, setResolvedTab] = useState<'unresolved' | 'resolved'>('unresolved');
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<SystemErrorStats | null>(null);
  const [groups, setGroups] = useState<SystemErrorGroup[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<SystemErrorGroup | null>(null);

  const load = useCallback(
    async (targetPage = 1, append = false) => {
      if (!append) setLoading(true);
      try {
        const [groupRes, statsRes] = await Promise.all([
          systemErrorService.getGroups({
            page: targetPage,
            pageSize: 20,
            resolved: resolvedTab === 'resolved',
            keyword: keyword.trim() || undefined,
          }),
          targetPage === 1 ? systemErrorService.getStats() : Promise.resolve(null),
        ]);
        setGroups((prev) => (append ? [...prev, ...groupRes.items] : groupRes.items));
        setTotal(groupRes.total);
        setPage(targetPage);
        if (statsRes) setStats(statsRes);
      } catch {
        Toast.show({ content: '加载系统错误失败', icon: 'fail' });
      } finally {
        setLoading(false);
      }
    },
    [keyword, resolvedTab],
  );

  useEffect(() => {
    void load(1, false);
  }, [load]);

  const handleResolveGroup = async (group: SystemErrorGroup) => {
    const ok = await Dialog.confirm({
      title: '标记为已解决',
      content: `将关闭该聚合组内的 ${group.ids.length} 条错误记录，确认已排查？`,
    });
    if (!ok) return;
    try {
      await systemErrorService.batchResolve(group.ids, '移动端确认已解决');
      Toast.show({ content: '已标记解决', icon: 'success' });
      setDetail(null);
      await load(1, false);
    } catch {
      Toast.show({ content: '操作失败', icon: 'fail' });
    }
  };

  return (
    <div>
      <div className="adm-m-sticky-filter">
        <SearchBar
          placeholder="搜索报错信息或接口路径"
          onSearch={(val) => setKeyword(val)}
          onClear={() => setKeyword('')}
        />
        <div style={{ marginTop: 8 }}>
          <CapsuleTabs
            activeKey={resolvedTab}
            onChange={(key) => setResolvedTab(key as 'unresolved' | 'resolved')}
          >
            <CapsuleTabs.Tab
              title={`待处理 (${stats?.unresolvedCount ?? '—'})`}
              key="unresolved"
            />
            <CapsuleTabs.Tab
              title={`已解决 (${stats?.resolvedCount ?? '—'})`}
              key="resolved"
            />
          </CapsuleTabs>
        </div>
      </div>

      <PullToRefresh onRefresh={() => load(1, false)}>
        <div className="adm-m-stack">
          {stats && (
            <div className="adm-m-kpi-grid">
              <div className="adm-m-kpi-card">
                <div className="adm-m-kpi-label">今日报错</div>
                <div className="adm-m-kpi-value">{stats.todayCount}</div>
                <div className="adm-m-kpi-foot">影响用户 {stats.impactedUsersToday} 人</div>
              </div>
              <div className="adm-m-kpi-card">
                <div className="adm-m-kpi-label">累计未解决</div>
                <div className="adm-m-kpi-value">{stats.unresolvedCount}</div>
                <div className="adm-m-kpi-foot">总记录 {stats.totalCount} 条</div>
              </div>
            </div>
          )}

          {loading && groups.length === 0 ? (
            <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--nb-muted)' }}>
              <DotLoading /> 加载中
            </div>
          ) : groups.length === 0 ? (
            <Empty description="当前无系统错误记录" style={{ padding: '48px 0' }} />
          ) : (
            <>
              {groups.map((g) => (
                <div key={g.groupKey} className="adm-m-card">
                  <div className="adm-m-card-head">
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <Tag color={PRIORITY_COLOR[g.priority] || 'default'}>{g.priority}</Tag>
                      <Tag color="default">{g.categoryLabel || g.category}</Tag>
                      <Tag color="default">{g.latestError.source}</Tag>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--nb-muted)' }}>
                      {g.occurrenceCount} 次
                    </span>
                  </div>
                  <div
                    className="adm-m-card-title"
                    style={{ marginTop: 8, wordBreak: 'break-word', fontSize: 14 }}
                  >
                    {g.latestError.message}
                  </div>
                  {g.latestError.route && (
                    <div className="adm-m-card-sub" style={{ fontFamily: 'monospace' }}>
                      {g.latestError.method || ''} {g.latestError.route}
                    </div>
                  )}
                  <div className="adm-m-meta-row">
                    <span>影响 {g.impactedUsersCount} 人</span>
                    <span>{new Date(g.latestOccurredAt).toLocaleString('zh-CN')}</span>
                  </div>
                  <div className="adm-m-actions">
                    <Button size="small" fill="outline" onClick={() => setDetail(g)}>
                      堆栈与建议
                    </Button>
                    {!g.resolved && (
                      <Button size="small" color="primary" onClick={() => void handleResolveGroup(g)}>
                        标记已解决
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              {groups.length < total && (
                <div className="adm-m-load-more">
                  <Button size="small" fill="outline" onClick={() => void load(page + 1, true)}>
                    加载更多（{groups.length}/{total}）
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </PullToRefresh>

      <Popup
        visible={Boolean(detail)}
        onMaskClick={() => setDetail(null)}
        onClose={() => setDetail(null)}
        position="bottom"
        bodyStyle={{
          borderTopLeftRadius: 18,
          borderTopRightRadius: 18,
          padding: '18px 16px calc(24px + env(safe-area-inset-bottom))',
          maxHeight: '85dvh',
          overflowY: 'auto',
          background: 'var(--nb-surface)',
        }}
      >
        {detail && (
          <div className="adm-m-stack">
            <div className="adm-m-card-head">
              <div className="adm-m-card-title">{detail.latestError.errorType}</div>
              <Tag color={PRIORITY_COLOR[detail.priority] || 'default'}>
                {detail.priority} · {detail.priorityLabel}
              </Tag>
            </div>
            <div style={{ fontSize: 13, color: 'var(--nb-ink)', wordBreak: 'break-word' }}>
              {detail.latestError.message}
            </div>
            {detail.fixHint && (
              <div
                style={{
                  padding: 10,
                  borderRadius: 10,
                  background: 'var(--nb-page)',
                  fontSize: 12,
                  color: 'var(--nb-secondary)',
                  lineHeight: 1.55,
                }}
              >
                <strong style={{ color: 'var(--nb-ink)' }}>排查建议：</strong>
                {detail.fixHint}
              </div>
            )}
            {detail.latestError.stack && (
              <pre
                style={{
                  margin: 0,
                  padding: 10,
                  borderRadius: 10,
                  background: 'var(--nb-page)',
                  fontSize: 11,
                  lineHeight: 1.45,
                  overflowX: 'auto',
                  maxHeight: 220,
                  color: 'var(--nb-secondary)',
                }}
              >
                {detail.latestError.stack}
              </pre>
            )}
            <div className="adm-m-actions">
              <Button size="small" fill="outline" onClick={() => setDetail(null)}>
                关闭
              </Button>
              {!detail.resolved && (
                <Button size="small" color="primary" onClick={() => void handleResolveGroup(detail)}>
                  全部标记已解决
                </Button>
              )}
            </div>
          </div>
        )}
      </Popup>
    </div>
  );
};

export default MobileSystemErrors;
