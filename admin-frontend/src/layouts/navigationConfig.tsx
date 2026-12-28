import React from 'react';
import {
  AppstoreOutlined,
  AuditOutlined,
  BugOutlined,
  CrownOutlined,
  DashboardOutlined,
  DollarOutlined,
  FlagOutlined,
  FolderOpenOutlined,
  GiftOutlined,
  HistoryOutlined,
  LinkOutlined,
  MessageOutlined,
  NotificationOutlined,
  PictureOutlined,
  RocketOutlined,
  SafetyOutlined,
  SettingOutlined,
  ShoppingCartOutlined,
  TeamOutlined,
  UserOutlined,
  WarningOutlined,
  WechatOutlined,
} from '@ant-design/icons';

export interface NavigationItem {
  key: string;
  icon: React.ReactNode;
  label: string;
  shortLabel?: string;
  permission?: string;
  superAdmin?: boolean;
}

export interface NavigationGroup {
  key: string;
  icon: React.ReactNode;
  label: string;
  children: NavigationItem[];
}

export const navigationGroups: NavigationGroup[] = [
  {
    key: 'operation', icon: <DashboardOutlined />, label: '经营总览', children: [
      { key: '/', icon: <DashboardOutlined />, label: '数据看板', shortLabel: '总览', permission: 'dashboard:view' },
      { key: '/campaigns', icon: <GiftOutlined />, label: '活动中心', shortLabel: '活动', permission: 'dashboard:view' },
    ],
  },
  {
    key: 'saas', icon: <CrownOutlined />, label: '用户与订阅', children: [
      { key: '/technicians', icon: <TeamOutlined />, label: '美甲师管理', shortLabel: '美甲师', permission: 'technician:view' },
      { key: '/customers', icon: <UserOutlined />, label: '客户管理', shortLabel: '客户', permission: 'customer:view' },
      { key: '/subscriptions', icon: <DollarOutlined />, label: '订阅与收入', shortLabel: '订阅', permission: 'subscription:view' },
    ],
  },
  {
    key: 'assistant', icon: <RocketOutlined />, label: '美甲师助手', children: [
      { key: '/admin/assistant/packages', icon: <AppstoreOutlined />, label: '技能包管理', shortLabel: '技能包', superAdmin: true },
      { key: '/admin/assistant/materials', icon: <FolderOpenOutlined />, label: '物料与资料库', shortLabel: '物料库', superAdmin: true },
      { key: '/admin/assistant/orders', icon: <ShoppingCartOutlined />, label: '订单与退款', shortLabel: '助手订单', superAdmin: true },
      { key: '/admin/assistant/claims', icon: <AuditOutlined />, label: '外部订单审核', shortLabel: '外部领取', superAdmin: true },
      { key: '/admin/assistant/pending-vips', icon: <CrownOutlined />, label: '待发会员登记', shortLabel: '待发会员', superAdmin: true },
      { key: '/admin/assistant/delivery', icon: <LinkOutlined />, label: '专属交付链接', shortLabel: '交付链接', superAdmin: true },
      { key: '/admin/assistant/settings', icon: <SettingOutlined />, label: '话术与全局配置', shortLabel: '助手配置', superAdmin: true },
    ],
  },
  {
    key: 'content', icon: <AppstoreOutlined />, label: '内容与风控', children: [
      { key: '/works', icon: <PictureOutlined />, label: '作品管理', shortLabel: '作品', permission: 'work:view' },
      { key: '/comments', icon: <MessageOutlined />, label: '评论管理', shortLabel: '评论', permission: 'comment:view' },
      { key: '/reports', icon: <WarningOutlined />, label: '举报队列', shortLabel: '举报', permission: 'report:view' },
      { key: '/feedback', icon: <NotificationOutlined />, label: '客服与反馈', shortLabel: '反馈', permission: 'feedback:view' },
      { key: '/account-deletions', icon: <SafetyOutlined />, label: '账号注销', shortLabel: '注销', permission: 'account-deletion:view' },
    ],
  },
  {
    key: 'platform', icon: <WechatOutlined />, label: '消息与配置', children: [
      { key: '/system-notifications', icon: <NotificationOutlined />, label: '系统通知管理', shortLabel: '系统通知', superAdmin: true },
      { key: '/official-contact', icon: <WechatOutlined />, label: '官方联系配置', shortLabel: '官方联系', superAdmin: true },
      { key: '/booking-notifications', icon: <NotificationOutlined />, label: '消息推送与通知', shortLabel: '推送', permission: 'booking:view' },
      { key: '/wechat-messages', icon: <MessageOutlined />, label: '公众号消息', shortLabel: '公号消息', permission: 'feature_flag:view' },
      { key: '/wechat-config', icon: <SettingOutlined />, label: '微信能力配置', shortLabel: '微信配置', permission: 'feature_flag:view' },
      { key: '/wechat-official', icon: <WechatOutlined />, label: '公众号配置', shortLabel: '公众号', permission: 'feature_flag:view' },
      { key: '/launch-config', icon: <RocketOutlined />, label: '首期上线配置', shortLabel: '上线配置', permission: 'feature_flag:view' },
      { key: '/feature-flags', icon: <FlagOutlined />, label: '功能开关', shortLabel: '开关', permission: 'feature_flag:view' },
    ],
  },
  {
    key: 'system', icon: <SafetyOutlined />, label: '系统与审计', children: [
      { key: '/releases', icon: <RocketOutlined />, label: '版本与更新通知', shortLabel: '版本', superAdmin: true },
      { key: '/admin-users', icon: <UserOutlined />, label: '管理员账号', shortLabel: '管理员', superAdmin: true },
      { key: '/roles', icon: <SafetyOutlined />, label: '角色权限', shortLabel: '权限', superAdmin: true },
      { key: '/logs', icon: <HistoryOutlined />, label: '操作日志', shortLabel: '日志', permission: 'log:view' },
      { key: '/system-errors', icon: <BugOutlined />, label: '系统错误监控', shortLabel: '错误监控', permission: 'log:view' },
    ],
  },
];

export function filterNavigationGroups(
  roleCode: string | undefined,
  hasPermission: (permission: string) => boolean,
): NavigationGroup[] {
  return navigationGroups
    .map((group) => ({
      ...group,
      children: group.children.filter((item) => {
        if (item.superAdmin && roleCode !== 'super_admin') return false;
        return !item.permission || hasPermission(item.permission);
      }),
    }))
    .filter((group) => group.children.length > 0);
}
