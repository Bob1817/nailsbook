import React, { useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ActionSheet, NavBar, SafeArea, TabBar } from 'antd-mobile';
import type { Action } from 'antd-mobile/es/components/action-sheet';
import {
  AddOutline,
  AppOutline,
  BillOutline,
  MoreOutline,
  PictureOutline,
  TeamOutline,
  UserOutline,
} from 'antd-mobile-icons';
import { useAuth } from '../hooks/useAuth';

interface NavItem {
  path: string;
  label: string;
  exact?: boolean;
}

const CREATOR_NAV: NavItem[] = [
  { path: '/', label: '创作首页', exact: true },
  { path: '/works', label: '作品工坊' },
  { path: '/analytics', label: '数据中心' },
  { path: '/hero-recommendations', label: '主推推荐' },
  { path: '/customers', label: '客户档案' },
  { path: '/services', label: '主页与服务' },
  { path: '/subscription', label: '订阅套餐' },
];

const MOBILE_TABS = [
  { key: '/', title: '首页', icon: <AppOutline /> },
  { key: '/works', title: '作品', icon: <PictureOutline /> },
  { key: '/customers', title: '客户', icon: <TeamOutline /> },
  { key: '/subscription', title: '套餐', icon: <BillOutline /> },
  { key: '/me', title: '我的', icon: <UserOutline /> },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'OnlyNail 工作台',
  '/works': '作品工坊',
  '/works/new': '发布新作品',
  '/analytics': '数据中心',
  '/hero-recommendations': '主页主推推荐',
  '/customers': '客户档案',
  '/services': '主页与服务',
  '/subscription': '订阅套餐',
  '/me': '我的工作台',
  '/profile-settings': '个人资料设置',
  '/help-feedback': '帮助与反馈',
};

export const MainLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { technician, logout } = useAuth();
  const [actionSheetVisible, setActionSheetVisible] = useState(false);

  const pageTitle =
    ROUTE_TITLES[location.pathname] ||
    (location.pathname.startsWith('/works')
      ? '作品工坊'
      : location.pathname.startsWith('/customers')
        ? '客户档案'
        : 'OnlyNail 美甲师工作台');

  const activeMobileTab = useMemo(() => {
    if (location.pathname === '/') return '/';
    if (location.pathname.startsWith('/works')) return '/works';
    if (location.pathname.startsWith('/customers')) return '/customers';
    if (location.pathname.startsWith('/subscription')) return '/subscription';
    if (
      location.pathname.startsWith('/me') ||
      location.pathname.startsWith('/profile') ||
      location.pathname.startsWith('/account') ||
      location.pathname.startsWith('/help')
    ) {
      return '/me';
    }
    return '';
  }, [location.pathname]);

  const isTopLevelTab = MOBILE_TABS.some((t) => t.key === location.pathname);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const mobileMoreActions: Action[] = [
    {
      key: 'new-work',
      text: '发布新作品',
      onClick: () => {
        setActionSheetVisible(false);
        navigate('/works/new');
      },
    },
    {
      key: 'analytics',
      text: '数据中心',
      onClick: () => {
        setActionSheetVisible(false);
        navigate('/analytics');
      },
    },
    {
      key: 'hero',
      text: '主推推荐',
      onClick: () => {
        setActionSheetVisible(false);
        navigate('/hero-recommendations');
      },
    },
    {
      key: 'services',
      text: '主页与服务规则',
      onClick: () => {
        setActionSheetVisible(false);
        navigate('/services');
      },
    },
    {
      key: 'logout',
      text: '退出登录',
      danger: true,
      onClick: () => {
        setActionSheetVisible(false);
        handleLogout();
      },
    },
  ];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between px-4 py-5">
      <div>
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--nb-action)] text-xs font-semibold text-[var(--nb-inverse)]">
            ON
          </div>
          <div>
            <div className="text-sm font-semibold text-[var(--nb-ink)]">OnlyNail</div>
            <div className="text-[11px] text-[var(--nb-muted)]">美甲师管理后台</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/works/new')}
          className="mb-5 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[var(--nb-action)] px-4 text-sm font-medium text-[var(--nb-inverse)] transition active:bg-[var(--nb-action-pressed)]"
        >
          + 发布新作品
        </button>

        <nav className="space-y-1" aria-label="创作者中心导航">
          {CREATOR_NAV.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.exact}
              className={({ isActive }) =>
                `flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-[var(--nb-active-surface)] text-[var(--nb-ink)]'
                    : 'text-[var(--nb-secondary)] hover:bg-[var(--nb-page)] hover:text-[var(--nb-ink)]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="rounded-xl border border-[var(--nb-line)] bg-[var(--nb-page)] p-3 text-xs leading-relaxed text-[var(--nb-muted)]">
        接单确认、快捷报价与日程提醒，请使用微信小程序随身处理。
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[100dvh] bg-[var(--nb-page)] text-[var(--nb-ink)]">
      {/* Desktop / tablet sidebar */}
      <aside className="hidden w-52 shrink-0 border-r border-[var(--nb-line)] bg-[var(--nb-surface)] md:block lg:w-60">
        <div className="sticky top-0 h-[100dvh]">{renderSidebarContent()}</div>
      </aside>

      {/* Main workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile native-like NavBar (Ant Design Mobile) */}
        <div className="sticky top-0 z-30 border-b border-[var(--nb-line)] bg-[var(--nb-surface)] md:hidden">
          <SafeArea position="top" />
          <NavBar
            backIcon={!isTopLevelTab}
            onBack={() => navigate(-1)}
            right={
              <div className="flex items-center justify-end gap-1">
                <button
                  type="button"
                  onClick={() => navigate('/works/new')}
                  aria-label="发布新作品"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--nb-ink)] active:bg-[var(--nb-page)]"
                >
                  <AddOutline fontSize={20} />
                </button>
                <button
                  type="button"
                  onClick={() => setActionSheetVisible(true)}
                  aria-label="更多功能"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--nb-ink)] active:bg-[var(--nb-page)]"
                >
                  <MoreOutline fontSize={20} />
                </button>
              </div>
            }
          >
            <span className="text-[16px] font-semibold text-[var(--nb-ink)]">{pageTitle}</span>
          </NavBar>
        </div>

        {/* Desktop header */}
        <header className="sticky top-0 z-30 hidden h-14 shrink-0 items-center justify-between border-b border-[var(--nb-line)] bg-[var(--nb-surface)] px-4 md:flex lg:px-6">
          <h1 className="text-base font-semibold text-[var(--nb-ink)]">{pageTitle}</h1>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              {technician?.avatar ? (
                <img
                  src={technician.avatar}
                  alt={technician.name}
                  className="h-7 w-7 rounded-full border border-[var(--nb-line)] object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--nb-pressed)] text-xs font-medium text-[var(--nb-ink)]">
                  {technician?.name?.slice(0, 1) || '美'}
                </div>
              )}
              <span className="text-sm font-medium text-[var(--nb-ink)]">
                {technician?.name || '美甲师'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[36px] rounded-lg border border-[var(--nb-line)] px-3 text-xs font-medium text-[var(--nb-secondary)] transition hover:bg-[var(--nb-page)]"
            >
              退出
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1360px] flex-1 p-3.5 pb-24 md:p-6 md:pb-8">
          <Outlet />
        </main>

        {/* Mobile bottom TabBar (Ant Design Mobile) */}
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--nb-line)] bg-[var(--nb-surface)]/95 backdrop-blur-md md:hidden">
          <TabBar
            activeKey={activeMobileTab}
            onChange={(key) => {
              if (key && key !== location.pathname) {
                navigate(key);
              }
            }}
          >
            {MOBILE_TABS.map((item) => (
              <TabBar.Item key={item.key} icon={item.icon} title={item.title} />
            ))}
          </TabBar>
          <SafeArea position="bottom" />
        </div>

        <ActionSheet
          visible={actionSheetVisible}
          actions={mobileMoreActions}
          cancelText="取消"
          onClose={() => setActionSheetVisible(false)}
        />
      </div>
    </div>
  );
};
