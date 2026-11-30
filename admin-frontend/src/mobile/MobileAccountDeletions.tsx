import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Checkbox,
  Dialog,
  DotLoading,
  Empty,
  NoticeBar,
  Popup,
  PullToRefresh,
  Tag,
  TextArea,
  Toast,
} from 'antd-mobile';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { ensureAntdMobileReact19Compat } from './antdMobileCompat';

ensureAntdMobileReact19Compat();

interface DeletionRequest {
  id: number;
  accountId: number;
  accountType: string;
  status: string;
  reason: string;
  decision?: string;
  requestedAt: string;
  events: string;
}

interface DeletionDetail {
  request: DeletionRequest;
  account: { nickname?: string; name?: string; phone: string; status: string } | null;
  blockers: string[];
}

const LABELS: Record<string, { text: string; color: 'warning' | 'success' | 'danger' | 'default' }> = {
  pending: { text: '待审核', color: 'warning' },
  completed: { text: '已注销', color: 'default' },
  rejected: { text: '已驳回', color: 'danger' },
  cancelled: { text: '已撤回', color: 'default' },
};

const MobileAccountDeletions: React.FC = () => {
  const { hasPermission } = useAuth();
  const [rows, setRows] = useState<DeletionRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<DeletionDetail | null>(null);
  const [note, setNote] = useState('');
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (targetPage = 1, append = false) => {
    if (!append) setLoading(true);
    try {
      const { data } = await api.get('/account-deletions', { params: { page: targetPage } });
      setRows((prev) => (append ? [...prev, ...data.list] : data.list));
      setTotal(data.total);
      setPage(targetPage);
    } catch {
      Toast.show({ content: '加载注销申请失败', icon: 'fail' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(1, false);
  }, [load]);

  const openDetail = async (id: number) => {
    setBusy(true);
    try {
      const { data } = await api.get(`/account-deletions/${id}`);
      setDetail(data);
      setNote('');
      setVerified(false);
    } catch {
      Toast.show({ content: '获取申请详情失败', icon: 'fail' });
    } finally {
      setBusy(false);
    }
  };

  const review = async (action: 'complete' | 'reject') => {
    if (!detail || busy || !note.trim()) return;
    if (action === 'complete') {
      const ok = await Dialog.confirm({
        title: '确认执行注销？',
        content: '此操作不可撤销，账号资料将匿名化且登录失效。',
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      await api.post(`/account-deletions/${detail.request.id}/review`, {
        action,
        note: note.trim(),
        identityVerified: verified,
      });
      Toast.show({
        content: action === 'complete' ? '账号已注销' : '已驳回申请',
        icon: 'success',
      });
      setDetail(null);
      await load(1, false);
    } catch {
      Toast.show({ content: '处理失败，请重试', icon: 'fail' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <PullToRefresh onRefresh={() => load(1, false)}>
      <div className="adm-m-stack">
        <NoticeBar
          color="info"
          content="执行注销前请核验申请人身份并确认无未完成预约或未结资金。"
          style={{ borderRadius: 12 }}
        />

        {loading && rows.length === 0 ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--nb-muted)' }}>
            <DotLoading /> 加载中
          </div>
        ) : rows.length === 0 ? (
          <Empty description="暂无账号注销申请" style={{ padding: '48px 0' }} />
        ) : (
          <>
            {rows.map((row) => {
              const st = LABELS[row.status] || { text: row.status, color: 'default' as const };
              return (
                <div key={row.id} className="adm-m-card">
                  <div className="adm-m-card-head">
                    <div className="adm-m-card-title">
                      申请 #{row.id} · {row.accountType === 'client' ? '客户' : '美甲师'} #{row.accountId}
                    </div>
                    <Tag color={st.color}>{st.text}</Tag>
                  </div>
                  <div className="adm-m-card-sub">
                    提交时间：{new Date(row.requestedAt).toLocaleString('zh-CN')}
                  </div>
                  <div style={{ marginTop: 8, fontSize: 13, color: 'var(--nb-ink)', lineHeight: 1.5 }}>
                    {row.reason}
                  </div>
                  <div className="adm-m-actions">
                    <Button size="small" color="primary" disabled={busy} onClick={() => void openDetail(row.id)}>
                      查看与审核
                    </Button>
                  </div>
                </div>
              );
            })}
            {rows.length < total && (
              <div className="adm-m-load-more">
                <Button size="small" fill="outline" onClick={() => void load(page + 1, true)}>
                  加载更多（{rows.length}/{total}）
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      <Popup
        visible={Boolean(detail)}
        onMaskClick={() => !busy && setDetail(null)}
        onClose={() => !busy && setDetail(null)}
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
            <div className="adm-m-card-title">
              {detail.account?.name || detail.account?.nickname || '无账号资料'} · {detail.account?.phone || '—'}
            </div>
            <div className="adm-m-card-sub">
              申请原因：{detail.request.reason}
            </div>
            {detail.blockers.length > 0 && (
              <NoticeBar
                color="alert"
                content={`暂不可执行注销：${detail.blockers.join('；')}`}
                style={{ borderRadius: 10 }}
              />
            )}
            {detail.request.status === 'pending' && hasPermission('account-deletion:manage') && (
              <>
                <TextArea
                  rows={3}
                  maxLength={500}
                  showCount
                  placeholder="填写核验结果或驳回原因（必填）"
                  value={note}
                  onChange={setNote}
                  style={{
                    border: '1px solid var(--nb-line)',
                    borderRadius: 10,
                    padding: 10,
                    background: 'var(--nb-page)',
                  }}
                />
                <Checkbox checked={verified} onChange={setVerified} disabled={busy}>
                  <span style={{ fontSize: 13 }}>已人工核验申请人身份并告知注销影响</span>
                </Checkbox>
                <div className="adm-m-actions">
                  <Button
                    size="small"
                    fill="outline"
                    disabled={busy || !note.trim()}
                    onClick={() => void review('reject')}
                  >
                    驳回申请
                  </Button>
                  <Button
                    size="small"
                    color="danger"
                    disabled={busy || !note.trim() || !verified || detail.blockers.length > 0}
                    onClick={() => void review('complete')}
                  >
                    执行注销
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Popup>
    </PullToRefresh>
  );
};

export default MobileAccountDeletions;
