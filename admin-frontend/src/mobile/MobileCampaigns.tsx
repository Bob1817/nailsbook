import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  CapsuleTabs,
  Dialog,
  DotLoading,
  Empty,
  PullToRefresh,
  SearchBar,
  Tag,
  Toast,
} from 'antd-mobile';
import { campaignService, type PlatformCampaign } from '../services/campaign';
import { ensureAntdMobileReact19Compat } from './antdMobileCompat';

ensureAntdMobileReact19Compat();

const STATUS_MAP: Record<string, { label: string; color: 'success' | 'primary' | 'default' | 'warning' }> = {
  active: { label: '进行中', color: 'success' },
  scheduled: { label: '未开始', color: 'primary' },
  draft: { label: '草稿', color: 'default' },
  offline: { label: '已下线', color: 'warning' },
  ended: { label: '已结束', color: 'default' },
};

const AUDIENCE_MAP: Record<string, string> = {
  all: '全部用户',
  technician: '美甲师端',
  client: '客户端',
  guest: '未登录访客',
};

const MobileCampaigns: React.FC = () => {
  const [status, setStatus] = useState<string>('all');
  const [keyword, setKeyword] = useState('');
  const [items, setItems] = useState<PlatformCampaign[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (targetPage = 1, append = false) => {
      if (!append) setLoading(true);
      try {
        const res = await campaignService.list({
          page: targetPage,
          pageSize: 20,
          status: status === 'all' ? undefined : status,
          keyword: keyword.trim() || undefined,
        });
        setItems((prev) => (append ? [...prev, ...res.items] : res.items));
        setTotal(res.total);
        setPage(targetPage);
      } catch {
        Toast.show({ content: '加载活动列表失败', icon: 'fail' });
      } finally {
        setLoading(false);
      }
    },
    [keyword, status],
  );

  useEffect(() => {
    void load(1, false);
  }, [load]);

  const handleToggleStatus = async (item: PlatformCampaign) => {
    const nextStatus = item.status === 'active' ? 'offline' : 'active';
    const ok = await Dialog.confirm({
      title: nextStatus === 'active' ? '上线活动' : '下线活动',
      content: `确认将活动「${item.title}」设为${nextStatus === 'active' ? '上线展示' : '已下线'}？`,
    });
    if (!ok) return;
    try {
      await campaignService.setStatus(item.id, nextStatus);
      Toast.show({ content: nextStatus === 'active' ? '活动已上线' : '活动已下线', icon: 'success' });
      await load(1, false);
    } catch {
      Toast.show({ content: '状态更新失败', icon: 'fail' });
    }
  };

  return (
    <div>
      <div className="adm-m-sticky-filter">
        <SearchBar
          placeholder="搜索活动标题"
          onSearch={(val) => setKeyword(val)}
          onClear={() => setKeyword('')}
        />
        <div style={{ marginTop: 8 }}>
          <CapsuleTabs activeKey={status} onChange={(key) => setStatus(key)}>
            <CapsuleTabs.Tab title="全部" key="all" />
            <CapsuleTabs.Tab title="进行中" key="active" />
            <CapsuleTabs.Tab title="草稿" key="draft" />
            <CapsuleTabs.Tab title="已下线" key="offline" />
          </CapsuleTabs>
        </div>
      </div>

      <PullToRefresh onRefresh={() => load(1, false)}>
        {loading && items.length === 0 ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--nb-muted)' }}>
            <DotLoading /> 加载中
          </div>
        ) : items.length === 0 ? (
          <Empty description="暂无平台活动" style={{ padding: '48px 0' }} />
        ) : (
          <div className="adm-m-stack">
            {items.map((item) => {
              const st = STATUS_MAP[item.effectiveStatus || item.status] || {
                label: item.status,
                color: 'default' as const,
              };
              return (
                <div key={item.id} className="adm-m-card">
                  <div className="adm-m-card-head">
                    <div style={{ minWidth: 0 }}>
                      <div className="adm-m-card-title">{item.title}</div>
                      {item.summary && <div className="adm-m-card-sub">{item.summary}</div>}
                    </div>
                    <Tag color={st.color}>{st.label}</Tag>
                  </div>
                  <div className="adm-m-meta-row">
                    <span>受众：{AUDIENCE_MAP[item.targetAudience] || item.targetAudience}</span>
                    <span>曝光 {item.viewCount} · 点击 {item.clickCount}</span>
                  </div>
                  <div className="adm-m-actions">
                    <Button
                      size="small"
                      color={item.status === 'active' ? 'danger' : 'primary'}
                      fill={item.status === 'active' ? 'outline' : 'solid'}
                      onClick={() => void handleToggleStatus(item)}
                    >
                      {item.status === 'active' ? '立即下线' : '立即上线'}
                    </Button>
                  </div>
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
          </div>
        )}
      </PullToRefresh>
    </div>
  );
};

export default MobileCampaigns;
