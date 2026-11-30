import React, { useCallback, useEffect, useState } from 'react';
import {
  ActionSheet,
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
import { technicianService, type Technician } from '../services/technician';
import { ensureAntdMobileReact19Compat } from './antdMobileCompat';

ensureAntdMobileReact19Compat();

const STATUS_LABEL: Record<string, { text: string; color: 'success' | 'warning' | 'danger' | 'default' }> = {
  active: { text: '正常', color: 'success' },
  pending: { text: '待审核', color: 'warning' },
  disabled: { text: '已停用', color: 'danger' },
  suspended: { text: '已停用', color: 'danger' },
};

const MobileTechnicians: React.FC = () => {
  const [items, setItems] = useState<Technician[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<Technician | null>(null);
  const [actionTarget, setActionTarget] = useState<Technician | null>(null);

  const pageSize = 20;

  const load = useCallback(
    async (targetPage = page, append = false) => {
      if (!append) setLoading(true);
      try {
        const res = await technicianService.getAll({
          page: targetPage,
          limit: pageSize,
          status: status === 'all' ? undefined : status,
          search: search.trim() || undefined,
        });
        setItems((prev) => (append ? [...prev, ...res.data] : res.data));
        setTotal(res.meta.total);
        setPage(targetPage);
      } catch {
        Toast.show({ content: '加载美甲师列表失败', icon: 'fail' });
      } finally {
        setLoading(false);
      }
    },
    [page, search, status],
  );

  useEffect(() => {
    void load(1, false);
  }, [status, search]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleToggleStatus = async (tech: Technician) => {
    const isDisabled = tech.status === 'disabled' || tech.status === 'suspended';
    const nextStatus = isDisabled ? 'active' : 'disabled';
    const confirmed = await Dialog.confirm({
      title: isDisabled ? '启用美甲师账号' : '停用美甲师账号',
      content: isDisabled
        ? `确认恢复「${tech.name}」的正常接单与登录权限？`
        : `停用后「${tech.name}」将无法登录接单，是否继续？`,
    });
    if (!confirmed) return;
    try {
      if (nextStatus === 'disabled') {
        await technicianService.disableTechnician(tech.id);
      } else {
        await technicianService.updateStatus(tech.id, 'active');
      }
      Toast.show({ content: isDisabled ? '已启用' : '已停用', icon: 'success' });
      setDetail(null);
      await load(1, false);
    } catch {
      Toast.show({ content: '操作失败', icon: 'fail' });
    }
  };

  const handleResetPassword = async (tech: Technician) => {
    const confirmed = await Dialog.confirm({
      title: '重置登录密码',
      content: `将为「${tech.name}」生成临时登录密码，是否继续？`,
    });
    if (!confirmed) return;
    try {
      const res = await technicianService.resetPassword(tech.id);
      await Dialog.alert({
        title: '临时密码已生成',
        content: `请妥善转告美甲师：${res.tempPassword}`,
        confirmText: '我知道了',
      });
    } catch {
      Toast.show({ content: '重置密码失败', icon: 'fail' });
    }
  };

  const hasMore = items.length < total;

  return (
    <div>
      <div className="adm-m-sticky-filter">
        <SearchBar
          placeholder="搜索美甲师姓名或手机号"
          onSearch={(val) => setSearch(val)}
          onClear={() => setSearch('')}
        />
        <div style={{ marginTop: 8 }}>
          <CapsuleTabs activeKey={status} onChange={(key) => setStatus(key)}>
            <CapsuleTabs.Tab title={`全部 (${total})`} key="all" />
            <CapsuleTabs.Tab title="正常" key="active" />
            <CapsuleTabs.Tab title="待审核" key="pending" />
            <CapsuleTabs.Tab title="已停用" key="disabled" />
          </CapsuleTabs>
        </div>
      </div>

      <PullToRefresh onRefresh={() => load(1, false)}>
        {loading && items.length === 0 ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--nb-muted)' }}>
            <DotLoading /> 加载中
          </div>
        ) : items.length === 0 ? (
          <Empty description="暂无匹配的美甲师" style={{ padding: '48px 0' }} />
        ) : (
          <div className="adm-m-stack">
            {items.map((tech) => {
              const st = STATUS_LABEL[tech.status] || { text: tech.status, color: 'default' as const };
              const planName = tech.subscription?.plan?.name || '免费版';
              return (
                <div key={tech.id} className="adm-m-card">
                  <div className="adm-m-card-head">
                    <div style={{ minWidth: 0 }}>
                      <div className="adm-m-card-title">{tech.name}</div>
                      <div className="adm-m-card-sub">
                        {tech.phone}
                        {tech.city ? ` · ${tech.city}` : ''}
                      </div>
                    </div>
                    <Tag color={st.color}>{st.text}</Tag>
                  </div>

                  <div className="adm-m-meta-row">
                    <span>套餐：{planName}</span>
                    <span>
                      客户 {tech._count?.customers ?? 0} · 预约 {tech._count?.orders ?? 0} · 作品{' '}
                      {tech._count?.nailWorks ?? 0}
                    </span>
                  </div>

                  <div className="adm-m-actions">
                    <Button size="small" fill="outline" onClick={() => setDetail(tech)}>
                      查看详情
                    </Button>
                    <Button size="small" color="primary" onClick={() => setActionTarget(tech)}>
                      快捷管理
                    </Button>
                  </div>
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
        visible={Boolean(detail)}
        onMaskClick={() => setDetail(null)}
        onClose={() => setDetail(null)}
        position="bottom"
        bodyStyle={{
          borderTopLeftRadius: 18,
          borderTopRightRadius: 18,
          padding: '18px 16px calc(24px + env(safe-area-inset-bottom))',
          maxHeight: '80dvh',
          overflowY: 'auto',
          background: 'var(--nb-surface)',
        }}
      >
        {detail && (
          <div className="adm-m-stack">
            <div className="adm-m-card-head">
              <div>
                <div className="adm-m-card-title" style={{ fontSize: 17 }}>
                  {detail.name}
                </div>
                <div className="adm-m-card-sub">{detail.phone}</div>
              </div>
              <Tag color={(STATUS_LABEL[detail.status] || { color: 'default' }).color}>
                {(STATUS_LABEL[detail.status] || { text: detail.status }).text}
              </Tag>
            </div>

            <div className="adm-m-meta-row">
              <span>常驻城市</span>
              <span style={{ color: 'var(--nb-ink)' }}>{detail.city || detail.serviceArea || '未填写'}</span>
            </div>
            <div className="adm-m-meta-row">
              <span>当前套餐</span>
              <span style={{ color: 'var(--nb-ink)' }}>{detail.subscription?.plan?.name || '免费版'}</span>
            </div>
            <div className="adm-m-meta-row">
              <span>套餐到期</span>
              <span style={{ color: 'var(--nb-ink)' }}>
                {detail.subscription?.expiredAt
                  ? new Date(detail.subscription.expiredAt).toLocaleDateString('zh-CN')
                  : '长期 / 未设置'}
              </span>
            </div>
            <div className="adm-m-meta-row">
              <span>注册时间</span>
              <span style={{ color: 'var(--nb-ink)' }}>
                {new Date(detail.createdAt).toLocaleDateString('zh-CN')}
              </span>
            </div>
            <div className="adm-m-meta-row">
              <span>最近登录</span>
              <span style={{ color: 'var(--nb-ink)' }}>
                {detail.lastLoginAt ? new Date(detail.lastLoginAt).toLocaleString('zh-CN') : '暂无记录'}
              </span>
            </div>

            <div className="adm-m-actions">
              <Button size="small" fill="outline" onClick={() => void handleResetPassword(detail)}>
                重置密码
              </Button>
              <Button
                size="small"
                color={detail.status === 'disabled' || detail.status === 'suspended' ? 'primary' : 'danger'}
                onClick={() => void handleToggleStatus(detail)}
              >
                {detail.status === 'disabled' || detail.status === 'suspended' ? '恢复启用' : '停用账号'}
              </Button>
            </div>
          </div>
        )}
      </Popup>

      <ActionSheet
        visible={Boolean(actionTarget)}
        onClose={() => setActionTarget(null)}
        extra={actionTarget ? `管理美甲师：${actionTarget.name}` : undefined}
        cancelText="取消"
        actions={
          actionTarget
            ? [
                {
                  key: 'detail',
                  text: '查看档案详情',
                  onClick: () => {
                    const t = actionTarget;
                    setActionTarget(null);
                    setDetail(t);
                  },
                },
                {
                  key: 'reset',
                  text: '重置登录密码',
                  onClick: () => {
                    const t = actionTarget;
                    setActionTarget(null);
                    void handleResetPassword(t);
                  },
                },
                {
                  key: 'toggle',
                  text:
                    actionTarget.status === 'disabled' || actionTarget.status === 'suspended'
                      ? '恢复启用账号'
                      : '停用该美甲师账号',
                  danger: actionTarget.status !== 'disabled' && actionTarget.status !== 'suspended',
                  onClick: () => {
                    const t = actionTarget;
                    setActionTarget(null);
                    void handleToggleStatus(t);
                  },
                },
              ]
            : []
        }
      />
    </div>
  );
};

export default MobileTechnicians;
