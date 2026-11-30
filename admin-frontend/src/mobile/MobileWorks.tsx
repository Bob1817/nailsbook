import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  CapsuleTabs,
  Dialog,
  DotLoading,
  Empty,
  ImageViewer,
  Popup,
  PullToRefresh,
  SearchBar,
  Switch,
  Tag,
  TextArea,
  Toast,
} from 'antd-mobile';
import { useNavigate } from 'react-router-dom';
import { adminWorkService, type AdminWork } from '../services/adminWork';
import { ensureAntdMobileReact19Compat } from './antdMobileCompat';

ensureAntdMobileReact19Compat();

const STATUS_BADGE: Record<string, { label: string; color: 'default' | 'primary' | 'success' | 'danger' }> = {
  draft: { label: '草稿', color: 'default' },
  pending: { label: '待审核', color: 'primary' },
  approved: { label: '已通过', color: 'success' },
  rejected: { label: '已驳回', color: 'danger' },
};

const MobileWorks: React.FC = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<AdminWork[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pubStatus, setPubStatus] = useState<string>('unreviewed');
  const [keyword, setKeyword] = useState('');
  const [rejectTarget, setRejectTarget] = useState<AdminWork | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const pageSize = 20;

  const load = useCallback(
    async (targetPage = page, append = false) => {
      if (!append) setLoading(true);
      try {
        const res = await adminWorkService.getAll({
          page: targetPage,
          pageSize,
          keyword: keyword.trim() || undefined,
          publicationStatus: pubStatus === 'all' ? undefined : pubStatus,
        });
        setItems((prev) => (append ? [...prev, ...res.items] : res.items));
        setTotal(res.total);
        setPage(targetPage);
      } catch {
        Toast.show({ content: '加载作品失败', icon: 'fail' });
      } finally {
        setLoading(false);
      }
    },
    [keyword, page, pubStatus],
  );

  useEffect(() => {
    void load(1, false);
  }, [pubStatus, keyword]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleApprove = async (work: AdminWork) => {
    const ok = await Dialog.confirm({
      title: work.publicationStatus === 'approved' ? '确认巡检通过' : '审核通过作品',
      content: `确认通过「${work.title || '无标题作品'}」？`,
    });
    if (!ok) return;
    try {
      await adminWorkService.review(work.id, 'approved');
      Toast.show({ content: '已通过', icon: 'success' });
      await load(1, false);
    } catch {
      Toast.show({ content: '操作失败', icon: 'fail' });
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    const note = rejectNote.trim();
    if (!note) {
      Toast.show({ content: '请填写驳回原因' });
      return;
    }
    setSubmitting(true);
    try {
      await adminWorkService.review(rejectTarget.id, 'rejected', note);
      Toast.show({ content: '已驳回', icon: 'success' });
      setRejectTarget(null);
      setRejectNote('');
      await load(1, false);
    } catch {
      Toast.show({ content: '驳回失败', icon: 'fail' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleFeatured = async (work: AdminWork) => {
    try {
      const res = await adminWorkService.toggleHomepageFeatured(work.id);
      setItems((prev) =>
        prev.map((item) =>
          item.id === work.id ? { ...item, isHomepageFeatured: res.isHomepageFeatured } : item,
        ),
      );
      Toast.show({ content: res.isHomepageFeatured ? '已设为官网精选' : '已取消精选' });
    } catch {
      Toast.show({ content: '操作失败', icon: 'fail' });
    }
  };

  const previewImages = (work: AdminWork) => {
    const urls = work.imageUrls?.length ? work.imageUrls : work.coverUrl ? [work.coverUrl] : [];
    if (!urls.length) return;
    ImageViewer.Multi.show({ images: urls, defaultIndex: 0 });
  };

  const hasMore = items.length < total;

  return (
    <div>
      <div className="adm-m-sticky-filter">
        {/* 风控审核子模块快捷切换 */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <Button size="mini" color="primary" style={{ flex: 1 }}>
            作品审核
          </Button>
          <Button size="mini" fill="outline" style={{ flex: 1 }} onClick={() => navigate('/reports')}>
            举报队列
          </Button>
          <Button size="mini" fill="outline" style={{ flex: 1 }} onClick={() => navigate('/feedback')}>
            客服反馈
          </Button>
        </div>

        <SearchBar
          placeholder="搜索作品标题或标签"
          onSearch={(val) => setKeyword(val)}
          onClear={() => setKeyword('')}
        />
        <div style={{ marginTop: 8 }}>
          <CapsuleTabs activeKey={pubStatus} onChange={(key) => setPubStatus(key)}>
            <CapsuleTabs.Tab title="待巡检" key="unreviewed" />
            <CapsuleTabs.Tab title="待审核" key="pending" />
            <CapsuleTabs.Tab title="全部" key="all" />
            <CapsuleTabs.Tab title="已驳回" key="rejected" />
          </CapsuleTabs>
        </div>
      </div>

      <PullToRefresh onRefresh={() => load(1, false)}>
        {loading && items.length === 0 ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--nb-muted)' }}>
            <DotLoading /> 加载中
          </div>
        ) : items.length === 0 ? (
          <Empty description="当前队列暂无作品" style={{ padding: '48px 0' }} />
        ) : (
          <div className="adm-m-stack">
            {items.map((work) => {
              const needsReview =
                work.publicationStatus !== 'draft' &&
                (work.publicationStatus !== 'approved' || !work.reviewedAt);
              const badge =
                work.publicationStatus === 'approved' && !work.reviewedAt
                  ? { label: '待巡检', color: 'primary' as const }
                  : STATUS_BADGE[work.publicationStatus] || { label: work.publicationStatus, color: 'default' as const };

              return (
                <div key={work.id} className="adm-m-card">
                  <div style={{ display: 'flex', gap: 12 }}>
                    {work.coverUrl ? (
                      <img
                        src={work.coverUrl}
                        alt={work.title || '作品封面'}
                        className="adm-m-work-cover"
                        onClick={() => previewImages(work)}
                      />
                    ) : (
                      <div className="adm-m-work-cover" />
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="adm-m-card-head">
                        <div className="adm-m-card-title" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {work.title || '无标题作品'}
                        </div>
                        <Tag color={badge.color}>{badge.label}</Tag>
                      </div>
                      <div className="adm-m-card-sub">
                        美甲师：{work.technician?.name || '—'} · 赞 {work.likeCount} · 评 {work.commentCount}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
                        <span style={{ fontSize: 12, color: 'var(--nb-secondary)' }}>官网精选</span>
                        <Switch
                          checked={work.isHomepageFeatured}
                          onChange={() => void handleToggleFeatured(work)}
                          style={{ '--height': '22px', '--width': '40px' }}
                        />
                      </div>
                    </div>
                  </div>

                  {work.publicationStatus !== 'draft' && (
                    <div className="adm-m-actions">
                      {work.publicationStatus !== 'rejected' && (
                        <Button
                          size="small"
                          color="danger"
                          fill="outline"
                          onClick={() => {
                            setRejectTarget(work);
                            setRejectNote('');
                          }}
                        >
                          {work.publicationStatus === 'approved' ? '驳回下架' : '驳回'}
                        </Button>
                      )}
                      {needsReview && (
                        <Button size="small" color="primary" onClick={() => void handleApprove(work)}>
                          {work.publicationStatus === 'approved' ? '巡检通过' : '审核通过'}
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {hasMore && (
              <div className="adm-m-load-more">
                <Button size="small" fill="outline" onClick={() => void load(page + 1, true)}>
                  加载更多（已显示 {items.length}/{total}）
                </Button>
              </div>
            )}
          </div>
        )}
      </PullToRefresh>

      <Popup
        visible={Boolean(rejectTarget)}
        onMaskClick={() => !submitting && setRejectTarget(null)}
        onClose={() => !submitting && setRejectTarget(null)}
        position="bottom"
        bodyStyle={{
          borderTopLeftRadius: 18,
          borderTopRightRadius: 18,
          padding: '18px 16px calc(24px + env(safe-area-inset-bottom))',
          background: 'var(--nb-surface)',
        }}
      >
        <div className="adm-m-card-title" style={{ marginBottom: 8 }}>
          驳回作品：{rejectTarget?.title || '无标题作品'}
        </div>
        <TextArea
          rows={4}
          maxLength={300}
          showCount
          placeholder="请填写驳回原因，供美甲师修改"
          value={rejectNote}
          onChange={setRejectNote}
          style={{
            border: '1px solid var(--nb-line)',
            borderRadius: 10,
            padding: 10,
            background: 'var(--nb-page)',
          }}
        />
        <div className="adm-m-actions">
          <Button size="small" fill="outline" disabled={submitting} onClick={() => setRejectTarget(null)}>
            取消
          </Button>
          <Button size="small" color="danger" loading={submitting} onClick={() => void handleConfirmReject()}>
            确认驳回
          </Button>
        </div>
      </Popup>
    </div>
  );
};

export default MobileWorks;
