import { useEffect, useState } from 'react';
import { Table, Card, Switch, Tag, Button, Modal, Form, Input, Space, message } from 'antd';
import { featureFlagService } from '../services/featureFlag';
import type { DemoStatus, FeatureFlag } from '../services/featureFlag';
import AdminPageHeader from '../components/AdminPageHeader';

export default function FeatureFlags() {
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [demoStatus, setDemoStatus] = useState<DemoStatus | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editModal, setEditModal] = useState<{ open: boolean; flag: FeatureFlag | null }>({ open: false, flag: null });
  const [form] = Form.useForm();

  const fetchFlags = async () => {
    setLoading(true);
    try {
      const [data, demo] = await Promise.all([
        featureFlagService.getAll(),
        featureFlagService.getDemoStatus().catch(() => null),
      ]);
      setFlags(data);
      if (demo) setDemoStatus(demo);
    } catch {
      message.error('加载失败');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleDemo = async (enabled: boolean) => {
    setDemoBusy(true);
    try {
      await featureFlagService.toggleDemo(enabled);
      message.success(enabled ? '演示环境已开启' : '演示环境已停用（一键熔断）');
      fetchFlags();
    } catch {
      message.error('切换演示开关失败');
    } finally {
      setDemoBusy(false);
    }
  };

  const handleResetDemo = async (includeShowcase: boolean) => {
    setDemoBusy(true);
    try {
      await featureFlagService.resetDemo(includeShowcase);
      message.success(includeShowcase ? '已重置 Demo 工作台与只读样板间' : '已重置共享 Demo 工作台');
      fetchFlags();
    } catch {
      message.error('重置 Demo 数据失败');
    } finally {
      setDemoBusy(false);
    }
  };

  useEffect(() => { fetchFlags(); }, []);

  const handleToggle = async (record: FeatureFlag) => {
    try {
      await featureFlagService.toggle(record.id);
      message.success(`${record.featureName} 已${record.enabled ? '关闭' : '开启'}`);
      fetchFlags();
    } catch {
      message.error('操作失败');
    }
  };

  const handleEdit = (record: FeatureFlag) => {
    setEditModal({ open: true, flag: record });
    form.setFieldsValue({
      enabledPlans: record.enabledPlans ? JSON.parse(record.enabledPlans).join(', ') : '',
      description: record.description || '',
    });
  };

  const handleSave = async () => {
    if (!editModal.flag) return;
    try {
      const values = await form.validateFields();
      const enabledPlans = values.enabledPlans
        ? JSON.stringify(values.enabledPlans.split(',').map((s: string) => s.trim()).filter(Boolean))
        : null;
      await featureFlagService.update(editModal.flag.id, {
        enabledPlans,
        description: values.description || null,
      });
      message.success('更新成功');
      setEditModal({ open: false, flag: null });
      fetchFlags();
    } catch {
      message.error('更新失败');
    }
  };

  const columns = [
    { title: '功能编码', dataIndex: 'featureCode', key: 'featureCode', width: 200 },
    { title: '功能名称', dataIndex: 'featureName', key: 'featureName', width: 180 },
    {
      title: '状态', key: 'enabled', width: 100, align: 'center' as const,
      render: (_: unknown, record: FeatureFlag) => (
        <Switch checked={record.enabled} onChange={() => handleToggle(record)} size="small" />
      ),
    },
    {
      title: '可用套餐', key: 'enabledPlans', width: 200,
      render: (_: unknown, record: FeatureFlag) => {
        if (!record.enabledPlans) return <Tag>全部</Tag>;
        try {
          const plans: string[] = JSON.parse(record.enabledPlans);
          return plans.map((p) => <Tag key={p}>{p}</Tag>);
        } catch { return '-'; }
      },
    },
    { title: '说明', dataIndex: 'description', key: 'description', ellipsis: true },
    {
      title: '操作', key: 'action', width: 100,
      render: (_: unknown, record: FeatureFlag) => (
        <Button type="link" size="small" onClick={() => handleEdit(record)}>编辑</Button>
      ),
    },
  ];

  return (
    <div>
      <AdminPageHeader
        title="功能开关"
        description="基于订阅套餐或全局控制平台特性的灰度放量与功能可用性。"
      />
      {demoStatus && (
        <Card
          title="演示与样板间控制台（Demo）"
          className="admin-list-card"
          style={{ marginBottom: 16 }}
          extra={
            <Space>
              <Button loading={demoBusy} onClick={() => handleResetDemo(false)}>
                立即重置 Demo 工作台
              </Button>
              <Button loading={demoBusy} onClick={() => handleResetDemo(true)}>
                同步重置只读样板间
              </Button>
            </Space>
          }
        >
          <Space wrap size="large">
            <span>
              总开关（一键停用）：
              <Switch
                checked={demoStatus.enabled}
                loading={demoBusy}
                onChange={handleToggleDemo}
                style={{ marginLeft: 8 }}
              />
            </span>
            <span>种子版本：<Tag>{demoStatus.seedVersion}</Tag></span>
            <span>定时重置：<code>{demoStatus.scheduleCron}</code></span>
            {demoStatus.recentLogs[0] && (
              <span>
                最近重置：<Tag color={demoStatus.recentLogs[0].status === 'success' ? 'green' : 'red'}>
                  {demoStatus.recentLogs[0].trigger} · {demoStatus.recentLogs[0].status}
                </Tag>
              </span>
            )}
          </Space>
        </Card>
      )}
      <Card className="admin-list-card">
        <Table
          columns={columns}
          dataSource={flags}
          scroll={{ x: 820 }}
          rowKey="id"
          loading={loading}
          pagination={false}
          size="middle"
        />
      </Card>

      <Modal
        title="编辑功能开关"
        open={editModal.open}
        onOk={handleSave}
        onCancel={() => setEditModal({ open: false, flag: null })}
      >
        <Form form={form} layout="vertical">
          <Form.Item label="可用套餐（逗号分隔，留空表示全部）" name="enabledPlans">
            <Input placeholder="pro, enterprise" />
          </Form.Item>
          <Form.Item label="说明" name="description">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
