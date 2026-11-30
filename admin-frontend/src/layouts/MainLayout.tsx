import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Avatar, Breadcrumb, Button, Dropdown, Layout, Menu, Space, Spin, Tag } from 'antd';
import type { MenuProps } from 'antd';
import {
  DownOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useViewportMode } from '../hooks/useViewportMode';
import { filterNavigationGroups, navigationGroups } from './navigationConfig';

const { Header, Sider, Content } = Layout;

const MobileShell = lazy(() => import('../mobile/MobileShell'));

const MainLayout: React.FC = () => {
  const { isMobile, isTablet } = useViewportMode();
  const [collapsed, setCollapsed] = useState(false);
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const activeGroup = navigationGroups.find((group) =>
    group.children.some((item) => item.key === location.pathname),
  )?.key;
  const [openGroups, setOpenGroups] = useState<string[]>([activeGroup || 'operation']);

  useEffect(() => {
    setCollapsed(isTablet);
  }, [isTablet]);

  useEffect(() => {
    if (activeGroup) setOpenGroups([activeGroup]);
  }, [activeGroup, location.pathname]);

  const currentRoute = useMemo(() => {
    for (const group of navigationGroups) {
      const item = group.children.find((child) => child.key === location.pathname);
      if (item) return { group, item };
    }
    return null;
  }, [location.pathname]);

  const menuItems = useMemo<MenuProps['items']>(
    () =>
      filterNavigationGroups(user?.roleCode, hasPermission).map((group) => ({
        key: group.key,
        icon: group.icon,
        label: group.label,
        children: group.children.map(({ key, icon, label }) => ({ key, icon, label })),
      })),
    [hasPermission, user?.roleCode],
  );

  // 手机端（< 768px）按需懒加载 Ant Design Mobile 壳子，宽屏桌面端零加载开销
  if (isMobile) {
    return (
      <Suspense
        fallback={
          <div className="admin-loading">
            <Spin size="large" />
          </div>
        }
      >
        <MobileShell />
      </Suspense>
    );
  }

  const brand = (
    <div
      className={`admin-brand ${collapsed ? 'is-collapsed' : ''}`}
      onClick={() => navigate('/')}
      role="button"
      tabIndex={0}
    >
      <div className="admin-brand-badge">ON</div>
      {!collapsed && (
        <div className="admin-brand-info">
          <span className="admin-brand-title">OnlyNail</span>
          <span className="admin-brand-tag">SaaS 管理后台</span>
        </div>
      )}
    </div>
  );

  const navigation = (
    <Menu
      theme="dark"
      mode="inline"
      selectedKeys={[location.pathname]}
      openKeys={openGroups}
      onOpenChange={(keys) => setOpenGroups(keys.slice(-1))}
      items={menuItems}
      onClick={({ key }) => navigate(key)}
    />
  );

  const userMenuItems = {
    items: [
      { key: 'profile', label: user?.realName || user?.username },
      { key: 'role', label: `角色：${user?.roleName || '-'}`, disabled: true },
      { type: 'divider' as const },
      { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', onClick: logout },
    ],
  };

  return (
    <Layout className="admin-shell">
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        width={224}
        collapsedWidth={80}
        className="admin-sidebar"
      >
        {brand}
        <div className="admin-sidebar-nav">{navigation}</div>
        <div className="admin-sidebar-footer">
          {!collapsed ? <span className="admin-sidebar-ver">v2.4 Pro</span> : null}
        </div>
      </Sider>
      <Layout className="admin-main" style={{ marginLeft: collapsed ? 80 : 224 }}>
        <Header className="admin-topbar">
          <div className="admin-topbar-left">
            <Button
              type="text"
              aria-label={collapsed ? '展开导航' : '收起导航'}
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed((current) => !current)}
              className="admin-collapse-btn"
            />
            {currentRoute && (
              <Breadcrumb
                className="admin-breadcrumb"
                items={[
                  { title: currentRoute.group.label },
                  { title: currentRoute.item.label },
                ]}
              />
            )}
          </div>
          <div className="admin-topbar-right">
            {user?.roleName && (
              <Tag color="default" className="admin-role-badge">
                {user.roleName}
              </Tag>
            )}
            <Dropdown menu={userMenuItems} placement="bottomRight" arrow>
              <button type="button" className="admin-user-menu">
                <Avatar style={{ backgroundColor: 'var(--nb-action)' }} icon={<UserOutlined />} />
                <Space size={4} className="admin-user-name">
                  <span>{user?.realName || user?.username}</span>
                  <DownOutlined style={{ fontSize: 10, color: 'var(--nb-control)' }} />
                </Space>
              </button>
            </Dropdown>
          </div>
        </Header>
        <Content className="admin-content">
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};

export default MainLayout;
