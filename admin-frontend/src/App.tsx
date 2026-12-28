import React, { Suspense, lazy, useEffect, useState } from 'react';
import { colors } from './colors.generated';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider, Spin, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import MainLayout from './layouts/MainLayout';
import { useViewportMode } from './hooks/useViewportMode';
import Login from './pages/Login';
import Forbidden from './pages/Forbidden';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Technicians = lazy(() => import('./pages/Technicians'));
const Customers = lazy(() => import('./pages/Customers'));
const Revenues = lazy(() => import('./pages/Revenues'));
const Subscriptions = lazy(() => import('./pages/Subscriptions'));
const OperationLogs = lazy(() => import('./pages/OperationLogs'));
const FeatureFlags = lazy(() => import('./pages/FeatureFlags'));
const AdminUsers = lazy(() => import('./pages/AdminUsers'));
const Roles = lazy(() => import('./pages/Roles'));
const InviteKeys = lazy(() => import('./pages/InviteKeys'));
const Works = lazy(() => import('./pages/Works'));
const Comments = lazy(() => import('./pages/Comments'));
const Reports = lazy(() => import('./pages/Reports'));
const Feedback = lazy(() => import('./pages/Feedback'));
const AccountDeletions = lazy(() => import('./pages/AccountDeletions'));
const ArtistApplications = lazy(() => import('./pages/ArtistApplications'));
const WechatConfig = lazy(() => import('./pages/WechatConfig'));
const WechatOfficial = lazy(() => import('./pages/WechatOfficial'));
const WechatMessages = lazy(() => import('./pages/WechatMessages'));
const LaunchConfig = lazy(() => import('./pages/LaunchConfig'));
const Orders = lazy(() => import('./pages/Orders'));
const BookingNotifications = lazy(() => import('./pages/BookingNotifications'));
const Releases = lazy(() => import('./pages/Releases'));
const Campaigns = lazy(() => import('./pages/Campaigns'));
const SystemErrors = lazy(() => import('./pages/SystemErrors'));
const SystemNotifications = lazy(() => import('./pages/SystemNotifications'));
const OfficialContactConfig = lazy(() => import('./pages/OfficialContactConfig'));
const AssistantAdmin = lazy(() => import('./pages/AssistantAdmin'));

const MobileDashboard = lazy(() => import('./mobile/MobileDashboard'));
const MobileTechnicians = lazy(() => import('./mobile/MobileTechnicians'));
const MobileWorks = lazy(() => import('./mobile/MobileWorks'));
const MobileReports = lazy(() => import('./mobile/MobileReports'));
const MobileFeedback = lazy(() => import('./mobile/MobileFeedback'));
const MobileSubscriptions = lazy(() => import('./mobile/MobileSubscriptions'));
const MobileCustomers = lazy(() => import('./mobile/MobileCustomers'));
const MobileSystemErrors = lazy(() => import('./mobile/MobileSystemErrors'));
const MobileCampaigns = lazy(() => import('./mobile/MobileCampaigns'));
const MobileAccountDeletions = lazy(() => import('./mobile/MobileAccountDeletions'));
const MobileBookingNotifications = lazy(() => import('./mobile/MobileBookingNotifications'));
const MobileFeatureFlags = lazy(() => import('./mobile/MobileFeatureFlags'));
const MobileOperationLogs = lazy(() => import('./mobile/MobileOperationLogs'));
const MobileComments = lazy(() => import('./mobile/MobileComments'));

/**
 * 桌面/平板端直接渲染原有 antd 页面（零改动、零 antd-mobile 开销）；
 * 手机端（< 768px）按需懒加载 Ant Design Mobile 专属视图。
 */
const ResponsivePage: React.FC<{
  desktop: React.ReactElement;
  mobile: React.LazyExoticComponent<React.FC>;
}> = ({ desktop, mobile: MobileComponent }) => {
  const { isMobile } = useViewportMode();
  if (!isMobile) return desktop;
  return (
    <Suspense
      fallback={
        <div className="admin-loading">
          <Spin size="large" />
        </div>
      }
    >
      <MobileComponent />
    </Suspense>
  );
};

function useSystemDarkMode() {
  const [isDark, setIsDark] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = (matches: boolean) => {
      setIsDark(matches);
      document.documentElement.dataset.theme = matches ? 'dark' : 'light';
      document.documentElement.style.colorScheme = matches ? 'dark' : 'light';
    };
    update(media.matches);
    const listener = (e: MediaQueryListEvent) => update(e.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, []);

  return isDark;
}

const App: React.FC = () => {
  const isDark = useSystemDarkMode();

  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: isDark ? '#F2F2F2' : colors.action,
          colorInfo: '#245EA8',
          colorSuccess: '#287A4B',
          colorWarning: '#D4A017',
          colorError: '#B42332',
          colorText: isDark ? '#F2F2F2' : colors.ink,
          colorTextSecondary: isDark ? '#B3B3B3' : colors.secondary,
          colorBgLayout: isDark ? '#141414' : colors.page,
          colorBgContainer: isDark ? '#1F1F1F' : colors.surface,
          colorBorder: isDark ? '#303030' : colors.line,
          colorBorderSecondary: isDark ? '#262626' : '#ECECEF',
          borderRadius: 8,
          borderRadiusLG: 12,
          borderRadiusSM: 6,
          controlHeight: 36,
          controlHeightLG: 42,
          controlHeightSM: 28,
          fontSize: 14,
          fontFamily: `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif`,
        },
        components: {
          Layout: {
            siderBg: isDark ? '#181818' : colors.action,
            headerBg: isDark ? '#1F1F1F' : colors.surface,
            bodyBg: isDark ? '#141414' : colors.page,
          },
          Menu: {
            darkItemBg: 'transparent',
            darkSubMenuItemBg: 'transparent',
            darkItemSelectedBg: 'rgba(255, 255, 255, 0.12)',
            darkItemHoverBg: 'rgba(255, 255, 255, 0.06)',
            darkItemSelectedColor: '#FFFFFF',
            itemBorderRadius: 8,
            itemMarginInline: 10,
            itemHeight: 40,
          },
          Card: {
            borderRadiusLG: 12,
            headerHeight: 52,
          },
          Table: {
            headerBg: isDark ? '#262626' : colors.page,
            headerColor: isDark ? '#F2F2F2' : colors.ink,
            headerSplitColor: 'transparent',
            rowHoverBg: isDark ? '#2A2A2A' : colors.pressed,
            borderRadius: 8,
          },
          Button: {
            borderRadius: 8,
            fontWeight: 500,
            primaryColor: isDark ? '#141414' : '#FFFFFF',
          },
          Input: {
            borderRadius: 8,
          },
          Select: {
            borderRadius: 8,
          },
          Tag: {
            borderRadiusSM: 4,
          },
        },
      }}
    >
      <BrowserRouter>
        <AuthProvider>
          <Suspense
            fallback={
              <div className="admin-loading">
                <Spin size="large" />
              </div>
            }
          >
            <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/403" element={<Forbidden />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <MainLayout />
                </ProtectedRoute>
              }
            >
              <Route
                index
                element={
                  <ProtectedRoute permission="dashboard:view">
                    <ResponsivePage desktop={<Dashboard />} mobile={MobileDashboard} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="campaigns"
                element={
                  <ProtectedRoute permission="dashboard:view">
                    <ResponsivePage desktop={<Campaigns />} mobile={MobileCampaigns} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="technicians"
                element={
                  <ProtectedRoute permission="technician:view">
                    <ResponsivePage desktop={<Technicians />} mobile={MobileTechnicians} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="customers"
                element={
                  <ProtectedRoute permission="customer:view">
                    <ResponsivePage desktop={<Customers />} mobile={MobileCustomers} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="booking-notifications"
                element={
                  <ProtectedRoute permission="booking:view">
                    <ResponsivePage desktop={<BookingNotifications />} mobile={MobileBookingNotifications} />
                  </ProtectedRoute>
                }
              />
              <Route path="orders" element={<ProtectedRoute permission="booking:view"><Orders /></ProtectedRoute>} />
              <Route
                path="works"
                element={
                  <ProtectedRoute permission="work:view">
                    <ResponsivePage desktop={<Works />} mobile={MobileWorks} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="comments"
                element={
                  <ProtectedRoute permission="comment:view">
                    <ResponsivePage desktop={<Comments />} mobile={MobileComments} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="reports"
                element={
                  <ProtectedRoute permission="report:view">
                    <ResponsivePage desktop={<Reports />} mobile={MobileReports} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="account-deletions"
                element={
                  <ProtectedRoute permission="account-deletion:view">
                    <ResponsivePage desktop={<AccountDeletions />} mobile={MobileAccountDeletions} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="feedback"
                element={
                  <ProtectedRoute permission="feedback:view">
                    <ResponsivePage desktop={<Feedback />} mobile={MobileFeedback} />
                  </ProtectedRoute>
                }
              />
              <Route path="applications" element={<ProtectedRoute permission="application:view"><ArtistApplications /></ProtectedRoute>} />
              <Route path="artist-applications" element={<Navigate to="/applications" replace />} />
              <Route path="revenues" element={<ProtectedRoute permission="revenue:view"><Revenues /></ProtectedRoute>} />
              <Route
                path="subscriptions"
                element={
                  <ProtectedRoute permission="subscription:view">
                    <ResponsivePage desktop={<Subscriptions />} mobile={MobileSubscriptions} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="logs"
                element={
                  <ProtectedRoute permission="log:view">
                    <ResponsivePage desktop={<OperationLogs />} mobile={MobileOperationLogs} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="system-errors"
                element={
                  <ProtectedRoute permission="log:view">
                    <ResponsivePage desktop={<SystemErrors />} mobile={MobileSystemErrors} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="feature-flags"
                element={
                  <ProtectedRoute permission="feature_flag:view">
                    <ResponsivePage desktop={<FeatureFlags />} mobile={MobileFeatureFlags} />
                  </ProtectedRoute>
                }
              />
              <Route path="wechat-config" element={<ProtectedRoute permission="feature_flag:view"><WechatConfig /></ProtectedRoute>} />
              <Route path="wechat-official" element={<ProtectedRoute permission="feature_flag:view"><WechatOfficial /></ProtectedRoute>} />
              <Route path="wechat-messages" element={<ProtectedRoute permission="feature_flag:view"><WechatMessages /></ProtectedRoute>} />
              <Route path="launch-config" element={<ProtectedRoute permission="feature_flag:view"><LaunchConfig /></ProtectedRoute>} />
              <Route path="system-notifications" element={<ProtectedRoute superAdmin><SystemNotifications /></ProtectedRoute>} />
              <Route path="official-contact" element={<ProtectedRoute superAdmin><OfficialContactConfig /></ProtectedRoute>} />
              <Route path="admin/assistant" element={<Navigate to="/admin/assistant/packages" replace />} />
              <Route path="admin/assistant/packages" element={<ProtectedRoute superAdmin><AssistantAdmin section="packages" /></ProtectedRoute>} />
              <Route path="admin/assistant/materials" element={<ProtectedRoute superAdmin><AssistantAdmin section="materials" /></ProtectedRoute>} />
              <Route path="admin/assistant/orders" element={<ProtectedRoute superAdmin><AssistantAdmin section="orders" /></ProtectedRoute>} />
              <Route path="admin/assistant/claims" element={<ProtectedRoute superAdmin><AssistantAdmin section="claims" /></ProtectedRoute>} />
              <Route path="admin/assistant/pending-vips" element={<ProtectedRoute superAdmin><AssistantAdmin section="pending-vips" /></ProtectedRoute>} />
              <Route path="admin/assistant/delivery" element={<ProtectedRoute superAdmin><AssistantAdmin section="delivery" /></ProtectedRoute>} />
              <Route path="admin/assistant/settings" element={<ProtectedRoute superAdmin><AssistantAdmin section="settings" /></ProtectedRoute>} />
              <Route path="assistant" element={<Navigate to="/admin/assistant/packages" replace />} />
              <Route path="releases" element={<ProtectedRoute superAdmin><Releases /></ProtectedRoute>} />
              <Route path="admin-users" element={<ProtectedRoute superAdmin><AdminUsers /></ProtectedRoute>} />
              <Route path="roles" element={<ProtectedRoute superAdmin><Roles /></ProtectedRoute>} />
              <Route path="invite-keys" element={<ProtectedRoute permission="technician:create"><InviteKeys /></ProtectedRoute>} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </ConfigProvider>
  );
};

export default App;
