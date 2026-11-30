import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Dialog,
  DotLoading,
  Empty,
  PullToRefresh,
  Switch,
  Tag,
  Toast,
} from 'antd-mobile';
import {
  featureFlagService,
  type DemoStatus,
  type FeatureFlag,
} from '../services/featureFlag';
import { ensureAntdMobileReact19Compat } from './antdMobileCompat';

ensureAntdMobileReact19Compat();

const MobileFeatureFlags: React.FC = () => {
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [demo, setDemo] = useState<DemoStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [flagList, demoStatus] = await Promise.all([
        featureFlagService.getAll(),
        featureFlagService.getDemoStatus().catch(() => null),
      ]);
      setFlags(flagList);
      setDemo(demoStatus);
    } catch {
      Toast.show({ content: '加载功能开关失败', icon: 'fail' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggleFlag = async (flag: FeatureFlag) => {
    const ok = await Dialog.confirm({
      title: flag.enabled ? '关闭功能开关' : '开启功能开关',
      content: `确认${flag.enabled ? '关闭' : '开启'}「${flag.featureName}」？`,
    });
    if (!ok) return;
    setBusyId(flag.id);
    try {
      const updated = await featureFlagService.toggle(flag.id);
      setFlags((prev) => prev.map((f) => (f.id === flag.id ? updated : f)));
      Toast.show({ content: updated.enabled ? '已开启' : '已关闭', icon: 'success' });
    } catch {
      Toast.show({ content: '切换失败', icon: 'fail' });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleDemo = async (next: boolean) => {
    setDemoBusy(true);
    try {
      const res = await featureFlagService.toggleDemo(next);
      setDemo((prev) => (prev ? { ...prev, enabled: res.enabled } : prev));
      Toast.show({ content: res.enabled ? '演示环境已开启' : '演示环境已关闭', icon: 'success' });
    } catch {
      Toast.show({ content: '操作失败', icon: 'fail' });
    } finally {
      setDemoBusy(false);
    }
  };

  return (
    <PullToRefresh onRefresh={load}>
      <div className="adm-m-stack">
        {demo && (
          <div className="adm-m-card">
            <div className="adm-m-card-head">
              <div>
                <div className="adm-m-card-title">体验演示环境（Demo）</div>
                <div className="adm-m-card-sub">
                  种子版本：{demo.seedVersion} · 定时重置：{demo.scheduleCron}
                </div>
              </div>
              <Switch
                checked={demo.enabled}
                loading={demoBusy}
                onChange={(val) => void handleToggleDemo(val)}
              />
            </div>
            <div className="adm-m-actions">
              <Button
                size="small"
                fill="outline"
                loading={demoBusy}
                onClick={async () => {
                  const ok = await Dialog.confirm({
                    title: '重置演示数据',
                    content: '确认立即重置 Demo 账号数据？',
                  });
                  if (!ok) return;
                  setDemoBusy(true);
                  try {
                    await featureFlagService.resetDemo(false);
                    Toast.show({ content: '已触发重置', icon: 'success' });
                    await load();
                  } catch {
                    Toast.show({ content: '重置失败', icon: 'fail' });
                  } finally {
                    setDemoBusy(false);
                  }
                }}
              >
                立即重置演示数据
              </Button>
            </div>
          </div>
        )}

        {loading && flags.length === 0 ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--nb-muted)' }}>
            <DotLoading /> 加载中
          </div>
        ) : flags.length === 0 ? (
          <Empty description="暂无功能开关" style={{ padding: '48px 0' }} />
        ) : (
          flags.map((flag) => (
            <div key={flag.id} className="adm-m-card">
              <div className="adm-m-card-head">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="adm-m-card-title">{flag.featureName}</div>
                  <div className="adm-m-card-sub" style={{ fontFamily: 'monospace' }}>
                    {flag.featureCode}
                  </div>
                </div>
                <Switch
                  checked={flag.enabled}
                  loading={busyId === flag.id}
                  onChange={() => void handleToggleFlag(flag)}
                />
              </div>
              {flag.description && (
                <div className="adm-m-card-sub" style={{ marginTop: 6 }}>
                  {flag.description}
                </div>
              )}
              {flag.enabledPlans && (
                <div style={{ marginTop: 6 }}>
                  <Tag color="default">适用版本：{flag.enabledPlans}</Tag>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </PullToRefresh>
  );
};

export default MobileFeatureFlags;
