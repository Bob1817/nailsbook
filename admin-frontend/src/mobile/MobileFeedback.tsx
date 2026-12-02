import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  CapsuleTabs,
  DotLoading,
  Empty,
  ImageViewer,
  Popup,
  PullToRefresh,
  SearchBar,
  Selector,
  Tag,
  TextArea,
  Toast,
} from 'antd-mobile';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { adminFeedbackService, SOURCE_MAP, type AdminFeedback } from '../services/adminFeedback';
import { ensureAntdMobileReact19Compat } from './antdMobileCompat';

ensureAntdMobileReact19Compat();

const resolveAttachmentUrl = (url: string) => {
  if (/^https?:\/\//i.test(url)) return url;
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/admin';
  return `${apiBase.replace(/\/api\/admin\/?$/, '')}${url}`;
};

const MobileFeedback: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [status, setStatus] = useState<'pending' | 'processing' | 'resolved'>('pending');
  const [keyword, setKeyword] = useState('');
  const [items, setItems] = useState<AdminFeedback[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<AdminFeedback | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [replyStatus, setReplyStatus] = useState<AdminFeedback['status']>('resolved');
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    async (targetPage = page, append = false) => {
      if (!append) setLoading(true);
      try {
        const res = await adminFeedbackService.getAll({
          page: targetPage,
          pageSize: 20,
          status,
          keyword: keyword.trim() || undefined,
        });
        setItems((prev) => (append ? [...prev, ...res.list] : res.list));
        setTotal(res.total);
        setPage(targetPage);
      } catch {
        Toast.show({ content: '加载反馈列表失败', icon: 'fail' });
      } finally {
        setLoading(false);
      }
    },
    [keyword, page, status],
  );

  useEffect(() => {
    void load(1, false);
  }, [status, keyword]); // eslint-disable-line react-hooks/exhaustive-deps

  // 支持钉钉通知链接 ?id=xxx 直接弹出对应工单回复框
  useEffect(() => {
    const rawId = Number(searchParams.get('id'));
    if (!Number.isInteger(rawId) || rawId <= 0) return;
    let cancelled = false;
    adminFeedbackService
      .getById(rawId)
      .then((full) => {
        if (cancelled) return;
        setDetail(full);
        setReplyContent(full.replyContent || '');
        setReplyStatus(full.status === 'pending' ? 'resolved' : full.status);
        const next = new URLSearchParams(searchParams);
        next.delete('id');
        setSearchParams(next, { replace: true });
      })
      .catch(() => {
        if (!cancelled) Toast.show({ content: '未找到对应工单', icon: 'fail' });
      });
    return () => {
      cancelled = true;
    };
  }, [searchParams, setSearchParams]);

  const openDetail = async (record: AdminFeedback) => {
    setDetail(record);
    setReplyContent(record.replyContent || '');
    setReplyStatus(record.status === 'pending' ? 'resolved' : record.status);
    try {
      const full = await adminFeedbackService.getById(record.id);
      setDetail(full);
      setReplyContent(full.replyContent || '');
      setReplyStatus(full.status === 'pending' ? 'resolved' : full.status);
    } catch {
      // 保留列表数据继续展示
    }
  };

  const handleSaveReply = async () => {
    if (!detail) return;
    if (replyStatus === 'resolved' && !replyContent.trim()) {
      Toast.show({ content: '标记已回复前请填写回复内容' });
      return;
    }
    setSaving(true);
    try {
      await adminFeedbackService.reply(detail.id, {
        status: replyStatus,
        replyContent: replyContent.trim(),
      });
      Toast.show({ content: '回复已保存', icon: 'success' });
      setDetail(null);
      await load(1, false);
    } catch {
      Toast.show({ content: '保存失败', icon: 'fail' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="adm-m-sticky-filter">
        <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <Button size="mini" fill="outline" style={{ flex: 1 }} onClick={() => navigate('/works')}>
            作品审核
          </Button>
          <Button size="mini" fill="outline" style={{ flex: 1 }} onClick={() => navigate('/reports')}>
            举报队列
          </Button>
          <Button size="mini" color="primary" style={{ flex: 1 }}>
            客服反馈
          </Button>
        </div>

        <SearchBar
          placeholder="搜索姓名、手机号或反馈内容"
          onSearch={(val) => setKeyword(val)}
          onClear={() => setKeyword('')}
        />
        <div style={{ marginTop: 8 }}>
          <CapsuleTabs
            activeKey={status}
            onChange={(key) => setStatus(key as 'pending' | 'processing' | 'resolved')}
          >
            <CapsuleTabs.Tab title="待处理" key="pending" />
            <CapsuleTabs.Tab title="处理中" key="processing" />
            <CapsuleTabs.Tab title="已回复" key="resolved" />
          </CapsuleTabs>
        </div>
      </div>

      <PullToRefresh onRefresh={() => load(1, false)}>
        {loading && items.length === 0 ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--nb-muted)' }}>
            <DotLoading /> 加载中
          </div>
        ) : items.length === 0 ? (
          <Empty description="暂无客服与反馈记录" style={{ padding: '48px 0' }} />
        ) : (
          <div className="adm-m-stack">
            {items.map((record) => (
              <div key={record.id} className="adm-m-card">
                <div className="adm-m-card-head">
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <Tag color={record.sourceType === 'technician' ? 'primary' : 'default'}>
                      {SOURCE_MAP[record.sourceType] ?? record.sourceType}
                    </Tag>
                    <Tag color="default">{record.type}</Tag>
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--nb-muted)' }}>
                    {new Date(record.createdAt).toLocaleDateString('zh-CN')}
                  </span>
                </div>
                <div className="adm-m-card-title" style={{ marginTop: 8 }}>
                  {record.title}
                </div>
                <div
                  style={{
                    marginTop: 4,
                    fontSize: 13,
                    color: 'var(--nb-secondary)',
                    lineHeight: 1.5,
                  }}
                >
                  {record.content}
                </div>
                <div className="adm-m-card-sub">
                  提交人：{record.sourceName || '—'} {record.sourcePhone || ''}
                </div>

                {record.attachmentUrls?.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                    {record.attachmentUrls.slice(0, 4).map((url, idx) => (
                      <img
                        key={`${url}-${idx}`}
                        src={resolveAttachmentUrl(url)}
                        alt="反馈截图"
                        style={{ width: 56, height: 56, borderRadius: 8, objectFit: 'cover' }}
                        onClick={() =>
                          ImageViewer.Multi.show({
                            images: record.attachmentUrls.map(resolveAttachmentUrl),
                            defaultIndex: idx,
                          })
                        }
                      />
                    ))}
                  </div>
                )}

                {record.type !== '账号注销申请' && (
                  <div className="adm-m-actions">
                    <Button
                      size="small"
                      color={record.status === 'resolved' ? 'default' : 'primary'}
                      fill={record.status === 'resolved' ? 'outline' : 'solid'}
                      onClick={() => void openDetail(record)}
                    >
                      {record.status === 'resolved' ? '查看 / 修改回复' : '立即回复处理'}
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

      <Popup
        visible={Boolean(detail)}
        onMaskClick={() => !saving && setDetail(null)}
        onClose={() => !saving && setDetail(null)}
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
            <div className="adm-m-card-title">{detail.title}</div>
            <div className="adm-m-card-sub">
              {detail.sourceName || '—'} {detail.sourcePhone || ''} ·{' '}
              {new Date(detail.createdAt).toLocaleString('zh-CN')}
            </div>
            <div
              style={{
                padding: 12,
                borderRadius: 10,
                background: 'var(--nb-page)',
                fontSize: 13,
                color: 'var(--nb-ink)',
                lineHeight: 1.6,
                whiteSpace: 'pre-wrap',
              }}
            >
              {detail.content}
            </div>

            <div>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>处理状态</div>
              <Selector
                options={[
                  { label: '待处理', value: 'pending' },
                  { label: '处理中', value: 'processing' },
                  { label: '已回复', value: 'resolved' },
                ]}
                value={[replyStatus]}
                onChange={(vals) => {
                  if (vals[0]) setReplyStatus(vals[0] as AdminFeedback['status']);
                }}
              />
            </div>

            <div>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>回复用户</div>
              <TextArea
                rows={4}
                maxLength={1000}
                showCount
                placeholder="填写处理结果，保存后将同步给小程序端用户"
                value={replyContent}
                onChange={setReplyContent}
                style={{
                  border: '1px solid var(--nb-line)',
                  borderRadius: 10,
                  padding: 10,
                  background: 'var(--nb-page)',
                }}
              />
            </div>

            <div className="adm-m-actions">
              <Button size="small" fill="outline" disabled={saving} onClick={() => setDetail(null)}>
                取消
              </Button>
              <Button size="small" color="primary" loading={saving} onClick={() => void handleSaveReply()}>
                保存并回传
              </Button>
            </div>
          </div>
        )}
      </Popup>
    </div>
  );
};

export default MobileFeedback;
