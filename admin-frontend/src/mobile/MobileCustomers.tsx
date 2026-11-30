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
  customerService,
  type Customer,
  type RegisteredClientAccount,
} from '../services/customer';
import { ensureAntdMobileReact19Compat } from './antdMobileCompat';

ensureAntdMobileReact19Compat();

const MobileCustomers: React.FC = () => {
  const [tab, setTab] = useState<'profiles' | 'accounts'>('profiles');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<Customer[]>([]);
  const [profileTotal, setProfileTotal] = useState(0);
  const [profilePage, setProfilePage] = useState(1);
  const [accounts, setAccounts] = useState<RegisteredClientAccount[]>([]);
  const [accountTotal, setAccountTotal] = useState(0);
  const [accountPage, setAccountPage] = useState(1);
  const [detail, setDetail] = useState<Customer | null>(null);

  const loadProfiles = useCallback(
    async (page = 1, append = false) => {
      if (!append) setLoading(true);
      try {
        const res = await customerService.getAll({
          page,
          limit: 20,
          search: search.trim() || undefined,
        });
        setProfiles((prev) => (append ? [...prev, ...res.data] : res.data));
        setProfileTotal(res.meta.total);
        setProfilePage(page);
      } catch {
        Toast.show({ content: '加载客户档案失败', icon: 'fail' });
      } finally {
        setLoading(false);
      }
    },
    [search],
  );

  const loadAccounts = useCallback(
    async (page = 1, append = false) => {
      if (!append) setLoading(true);
      try {
        const res = await customerService.getAccounts({
          page,
          limit: 20,
          search: search.trim() || undefined,
        });
        setAccounts((prev) => (append ? [...prev, ...res.data] : res.data));
        setAccountTotal(res.meta.total);
        setAccountPage(page);
      } catch {
        Toast.show({ content: '加载注册账号失败', icon: 'fail' });
      } finally {
        setLoading(false);
      }
    },
    [search],
  );

  useEffect(() => {
    if (tab === 'profiles') void loadProfiles(1, false);
    else void loadAccounts(1, false);
  }, [tab, search, loadProfiles, loadAccounts]);

  const handleResetPassword = async (customer: Customer) => {
    const ok = await Dialog.confirm({
      title: '重置客户登录密码',
      content: `将为客户「${customer.name}」生成临时登录密码，是否继续？`,
    });
    if (!ok) return;
    try {
      const res = await customerService.resetPassword(customer.id);
      await Dialog.alert({
        title: '临时密码已生成',
        content: `临时密码：${res.tempPassword}`,
        confirmText: '我知道了',
      });
    } catch {
      Toast.show({ content: '重置密码失败', icon: 'fail' });
    }
  };

  return (
    <div>
      <div className="adm-m-sticky-filter">
        <SearchBar
          placeholder="搜索客户姓名、昵称或手机号"
          onSearch={(val) => setSearch(val)}
          onClear={() => setSearch('')}
        />
        <div style={{ marginTop: 8 }}>
          <CapsuleTabs
            activeKey={tab}
            onChange={(key) => setTab(key as 'profiles' | 'accounts')}
          >
            <CapsuleTabs.Tab title={`私域档案 (${profileTotal})`} key="profiles" />
            <CapsuleTabs.Tab title={`注册账号 (${accountTotal})`} key="accounts" />
          </CapsuleTabs>
        </div>
      </div>

      <PullToRefresh
        onRefresh={() =>
          tab === 'profiles' ? loadProfiles(1, false) : loadAccounts(1, false)
        }
      >
        {loading && (tab === 'profiles' ? profiles.length === 0 : accounts.length === 0) ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--nb-muted)' }}>
            <DotLoading /> 加载中
          </div>
        ) : tab === 'profiles' ? (
          profiles.length === 0 ? (
            <Empty description="暂无客户档案" style={{ padding: '48px 0' }} />
          ) : (
            <div className="adm-m-stack">
              {profiles.map((c) => (
                <div key={c.id} className="adm-m-card">
                  <div className="adm-m-card-head">
                    <div>
                      <div className="adm-m-card-title">{c.name}</div>
                      <div className="adm-m-card-sub">{c.phone || '未留手机号'}</div>
                    </div>
                    <Tag color={c.account?.linked ? 'success' : 'default'}>
                      {c.account?.linked ? '已关联账号' : '仅档案'}
                    </Tag>
                  </div>
                  <div className="adm-m-meta-row">
                    <span>归属美甲师：{c.technician?.name || '—'}</span>
                    <span>{new Date(c.createdAt).toLocaleDateString('zh-CN')}</span>
                  </div>
                  <div className="adm-m-actions">
                    <Button size="small" fill="outline" onClick={() => setDetail(c)}>
                      查看详情
                    </Button>
                    {c.account?.linked && (
                      <Button size="small" color="primary" onClick={() => void handleResetPassword(c)}>
                        重置密码
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              {profiles.length < profileTotal && (
                <div className="adm-m-load-more">
                  <Button
                    size="small"
                    fill="outline"
                    onClick={() => void loadProfiles(profilePage + 1, true)}
                  >
                    加载更多（{profiles.length}/{profileTotal}）
                  </Button>
                </div>
              )}
            </div>
          )
        ) : accounts.length === 0 ? (
          <Empty description="暂无注册客户账号" style={{ padding: '48px 0' }} />
        ) : (
          <div className="adm-m-stack">
            {accounts.map((acc) => (
              <div key={acc.id} className="adm-m-card">
                <div className="adm-m-card-head">
                  <div>
                    <div className="adm-m-card-title">{acc.nickname || '未设昵称'}</div>
                    <div className="adm-m-card-sub">
                      {acc.phone}
                      {acc.wechat ? ` · 微信：${acc.wechat}` : ''}
                    </div>
                  </div>
                  <Tag color={acc.status === 'active' ? 'success' : 'default'}>{acc.status}</Tag>
                </div>
                <div className="adm-m-meta-row">
                  <span>
                    绑定美甲师：
                    {acc.bindings?.length
                      ? acc.bindings.map((b) => b.technician.name).join('、')
                      : '暂无'}
                  </span>
                </div>
                <div className="adm-m-meta-row">
                  <span>注册时间</span>
                  <span>{new Date(acc.createdAt).toLocaleDateString('zh-CN')}</span>
                </div>
              </div>
            ))}
            {accounts.length < accountTotal && (
              <div className="adm-m-load-more">
                <Button
                  size="small"
                  fill="outline"
                  onClick={() => void loadAccounts(accountPage + 1, true)}
                >
                  加载更多（{accounts.length}/{accountTotal}）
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
            <div className="adm-m-card-title" style={{ fontSize: 17 }}>
              {detail.name}
            </div>
            <div className="adm-m-meta-row">
              <span>手机号</span>
              <span style={{ color: 'var(--nb-ink)' }}>{detail.phone || '—'}</span>
            </div>
            <div className="adm-m-meta-row">
              <span>归属美甲师</span>
              <span style={{ color: 'var(--nb-ink)' }}>
                {detail.technician ? `${detail.technician.name} (${detail.technician.phone})` : '—'}
              </span>
            </div>
            {detail.address && (
              <div className="adm-m-meta-row">
                <span>地址</span>
                <span style={{ color: 'var(--nb-ink)', textAlign: 'right' }}>{detail.address}</span>
              </div>
            )}
            {detail.notes && (
              <div
                style={{
                  padding: 10,
                  borderRadius: 10,
                  background: 'var(--nb-page)',
                  fontSize: 13,
                  color: 'var(--nb-secondary)',
                }}
              >
                备注：{detail.notes}
              </div>
            )}
            <div className="adm-m-actions">
              <Button size="small" fill="outline" onClick={() => setDetail(null)}>
                关闭
              </Button>
              {detail.account?.linked && (
                <Button size="small" color="primary" onClick={() => void handleResetPassword(detail)}>
                  重置登录密码
                </Button>
              )}
            </div>
          </div>
        )}
      </Popup>
    </div>
  );
};

export default MobileCustomers;
