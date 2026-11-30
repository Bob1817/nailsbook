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
import { adminCommentService, type AdminComment } from '../services/adminComment';
import { ensureAntdMobileReact19Compat } from './antdMobileCompat';

ensureAntdMobileReact19Compat();

const MobileComments: React.FC = () => {
  const [status, setStatus] = useState<'all' | 'normal' | 'hidden'>('all');
  const [keyword, setKeyword] = useState('');
  const [items, setItems] = useState<AdminComment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (targetPage = 1, append = false) => {
      if (!append) setLoading(true);
      try {
        const res = await adminCommentService.getAll({
          page: targetPage,
          pageSize: 20,
          status: status === 'all' ? undefined : status,
          keyword: keyword.trim() || undefined,
        });
        setItems((prev) => (append ? [...prev, ...res.items] : res.items));
        setTotal(res.total);
        setPage(targetPage);
      } catch {
        Toast.show({ content: '加载评论列表失败', icon: 'fail' });
      } finally {
        setLoading(false);
      }
    },
    [keyword, status],
  );

  useEffect(() => {
    void load(1, false);
  }, [load]);

  const handleToggleHide = async (item: AdminComment) => {
    try {
      const res = await adminCommentService.toggleHide(item.id);
      setItems((prev) =>
        prev.map((c) => (c.id === item.id ? { ...c, isHidden: res.isHidden } : c)),
      );
      Toast.show({ content: res.isHidden ? '已隐藏评论' : '已恢复显示', icon: 'success' });
    } catch {
      Toast.show({ content: '操作失败', icon: 'fail' });
    }
  };

  const handleDelete = async (item: AdminComment) => {
    const ok = await Dialog.confirm({
      title: '删除评论',
      content: '删除后不可恢复，确认删除该条评论？',
    });
    if (!ok) return;
    try {
      await adminCommentService.remove(item.id);
      Toast.show({ content: '已删除', icon: 'success' });
      await load(1, false);
    } catch {
      Toast.show({ content: '删除失败', icon: 'fail' });
    }
  };

  return (
    <div>
      <div className="adm-m-sticky-filter">
        <SearchBar
          placeholder="搜索评论内容"
          onSearch={(val) => setKeyword(val)}
          onClear={() => setKeyword('')}
        />
        <div style={{ marginTop: 8 }}>
          <CapsuleTabs
            activeKey={status}
            onChange={(key) => setStatus(key as 'all' | 'normal' | 'hidden')}
          >
            <CapsuleTabs.Tab title={`全部 (${total})`} key="all" />
            <CapsuleTabs.Tab title="正常" key="normal" />
            <CapsuleTabs.Tab title="已隐藏" key="hidden" />
          </CapsuleTabs>
        </div>
      </div>

      <PullToRefresh onRefresh={() => load(1, false)}>
        {loading && items.length === 0 ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--nb-muted)' }}>
            <DotLoading /> 加载中
          </div>
        ) : items.length === 0 ? (
          <Empty description="暂无评论" style={{ padding: '48px 0' }} />
        ) : (
          <div className="adm-m-stack">
            {items.map((item) => (
              <div key={item.id} className="adm-m-card">
                <div className="adm-m-card-head">
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--nb-ink)' }}>
                      {item.authorName}
                    </span>
                    <Tag color={item.authorType === 'technician' ? 'primary' : 'default'}>
                      {item.authorType === 'technician' ? '美甲师' : '客户'}
                    </Tag>
                  </div>
                  <Tag color={item.isHidden ? 'warning' : 'success'}>
                    {item.isHidden ? '已隐藏' : '正常'}
                  </Tag>
                </div>
                <div style={{ marginTop: 8, fontSize: 13, color: 'var(--nb-ink)', lineHeight: 1.55 }}>
                  {item.content}
                </div>
                <div className="adm-m-meta-row">
                  <span>作品：{item.work?.title || `#${item.workId}`}</span>
                  <span>{new Date(item.createdAt).toLocaleDateString('zh-CN')}</span>
                </div>
                <div className="adm-m-actions">
                  <Button size="small" fill="outline" onClick={() => void handleToggleHide(item)}>
                    {item.isHidden ? '恢复显示' : '隐藏评论'}
                  </Button>
                  <Button size="small" color="danger" fill="outline" onClick={() => void handleDelete(item)}>
                    删除
                  </Button>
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
          </div>
        )}
      </PullToRefresh>
    </div>
  );
};

export default MobileComments;
