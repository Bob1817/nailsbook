import React, { useMemo, useState } from 'react';
import { ActionSheet, Button, NavBar, Popup, TabBar } from 'antd-mobile';
import {
  AppstoreOutlined,
  DashboardOutlined,
  LogoutOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { filterNavigationGroups } from '../layouts/navigationConfig';
import { ensureAntdMobileReact19Compat } from './antdMobileCompat';
import './mobile.css';

ensureAntdMobileReact19Compat();

const MODERATION_PATHS = new Set(['/works', '/reports', '/comments', '/feedback', '/account-deletions']);

const MobileShell: React.FC = () => {
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [userSheetOpen, setUserSheetOpen] = useState(false);

  const visibleGroups = useMemo(
    () => filterNavigationGroups(user?.roleCode, hasPermission),
    [hasPermission, user?.roleCode],
  );

  const currentItem = useMemo(() => {
    for (const group of visibleGroups) {
      const hit = group.children.find((item) => item.key === location.pathname);
      if (hit) return hit;
    }
    return null;
  }, [location.pathname, visibleGroups]);

  const primaryTabs = useMemo(() => {
    const canSee = (path: string) =>
      visibleGroups.some((group) => group.children.some((item) => item.key === path));

    const tabs: Array<{ key: string; title: string; icon: React.ReactNode }> = [];
    if (canSee('/')) {
      tabs.push({ key: '/', title: '总览', icon: <DashboardOutlined /> });
    }
    if (canSee('/technicians')) {
      tabs.push({ key: '/technicians', title: '美甲师', icon: <TeamOutlined /> });
    }
    const moderationTarget = canSee('/works')
      ? '/works'
      : canSee('/reports')
        ? '/reports'
        : canSee('/feedback')
          ? '/feedback'
          : null;
    if (moderationTarget) {
      tabs.push({
        key: '__moderation__',
        title: '审核',
        icon: <SafetyCertificateOutlined />,
      });
    }
    tabs.push({ key: '__more__', title: '更多', icon: <AppstoreOutlined /> });
    return { tabs, moderationTarget: moderationTarget || '/works' };
  }, [visibleGroups]);

  const activeTabKey = useMemo(() => {
    if (moreOpen) return '__more__';
    if (location.pathname === '/') return '/';
    if (location.pathname === '/technicians') return '/technicians';
    if (MODERATION_PATHS.has(location.pathname)) return '__moderation__';
    return '__more__';
  }, [location.pathname, moreOpen]);

  const handleTabChange = (key: string) => {
    if (key === '__more__') {
      setMoreOpen(true);
      return;
    }
    setMoreOpen(false);
    if (key === '__moderation__') {
      if (!MODERATION_PATHS.has(location.pathname)) {
        navigate(primaryTabs.moderationTarget);
      }
      return;
    }
    navigate(key);
  };

  const isTopLevelTab =
    location.pathname === '/' ||
    location.pathname === '/technicians' ||
    location.pathname === '/works';

  return (
    <div className="adm-admin-shell">
      <div className="adm-admin-navbar">
        <NavBar
          back={isTopLevelTab ? null : ''}
          onBack={() => navigate(-1)}
          right={
            <button
              type="button"
              aria-label="账号与退出"
              onClick={() => setUserSheetOpen(true)}
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                border: '1px solid var(--nb-line)',
                background: 'var(--nb-page)',
                color: 'var(--nb-ink)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <UserOutlined />
            </button>
          }
        >
          <span className="adm-admin-navbar-title">
            {isTopLevelTab && <span className="adm-admin-navbar-badge">ON</span>}
            <span>{currentItem?.label || '管理后台'}</span>
          </span>
        </NavBar>
      </div>

      <main className="adm-admin-body">
        <Outlet />
      </main>

      <div className="adm-admin-tabbar-wrap">
        <TabBar activeKey={activeTabKey} onChange={handleTabChange}>
          {primaryTabs.tabs.map((item) => (
            <TabBar.Item key={item.key} icon={item.icon} title={item.title} />
          ))}
        </TabBar>
      </div>

      <Popup
        visible={moreOpen}
        onMaskClick={() => setMoreOpen(false)}
        onClose={() => setMoreOpen(false)}
        position="bottom"
        bodyStyle={{
          borderTopLeftRadius: '18px',
          borderTopRightRadius: '18px',
          maxHeight: '82dvh',
          overflowY: 'auto',
          padding: '16px 14px calc(24px + env(safe-area-inset-bottom))',
          background: 'var(--nb-page)',
        }}
      >
        <div className="adm-m-card-head" style={{ marginBottom: 10 }}>
          <div>
            <div className="adm-m-card-title">全部功能导航</div>
            <div className="adm-m-card-sub">
              {user?.realName || user?.username} · {user?.roleName || '管理员'}
            </div>
          </div>
          <Button size="small" fill="outline" onClick={() => setMoreOpen(false)}>
            关闭
          </Button>
        </div>

        {visibleGroups.map((group) => (
          <div key={group.key}>
            <div className="adm-m-section-title">{group.label}</div>
            <div className="adm-m-more-grid">
              {group.children.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`adm-m-more-tile ${location.pathname === item.key ? 'is-active' : ''}`}
                  onClick={() => {
                    setMoreOpen(false);
                    navigate(item.key);
                  }}
                >
                  <span className="adm-m-more-tile-icon">{item.icon}</span>
                  <span>{item.shortLabel || item.label}</span>
                </button>
              ))}
            </div>
          </div>
        ))}

        <div style={{ marginTop: 18 }}>
          <Button
            block
            color="danger"
            fill="outline"
            onClick={() => {
              setMoreOpen(false);
              logout();
            }}
          >
            <LogoutOutlined style={{ marginRight: 6 }} />
            退出登录
          </Button>
        </div>
      </Popup>

      <ActionSheet
        visible={userSheetOpen}
        onClose={() => setUserSheetOpen(false)}
        extra={`${user?.realName || user?.username || '管理员'}（${user?.roleName || '超管'}）`}
        cancelText="取消"
        actions={[
          {
            key: 'more',
            text: '打开全部导航',
            onClick: () => {
              setUserSheetOpen(false);
              setMoreOpen(true);
            },
          },
          {
            key: 'logout',
            text: '退出登录',
            danger: true,
            onClick: () => {
              setUserSheetOpen(false);
              logout();
            },
          },
        ]}
      />
    </div>
  );
};

export default MobileShell;
