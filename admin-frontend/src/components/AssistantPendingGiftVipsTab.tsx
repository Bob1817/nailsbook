import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  PlusOutlined,
  ReloadOutlined,
  StopOutlined,
} from '@ant-design/icons';
import {
  assistantAdminApi,
  type AssistantPendingGiftVipItem,
} from '../services/assistantAdmin';

const { Text } = Typography;

const PENDING_STATUS_MAP: Record<
  AssistantPendingGiftVipItem['status'],
  { color: string; label: string }
> = {
  pending: { color: 'orange', label: '待注册自动发放' },
  fulfilled: { color: 'green', label: '已自动下发' },
  cancelled: { color: 'default', label: '已取消' },
};

const SOURCE_LABEL_MAP: Record<string, { color: string; label: string }> = {
  admin_manual: { color: 'purple', label: '超管手工登记' },
  external_claim: { color: 'red', label: '小红书/闲鱼审核' },
  wechat_order: { color: 'green', label: '官网微信支付' },
  delivery_page: { color: 'blue', label: '交付页激活' },
};

function formatDateTime(value?: string | null): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface AssistantPendingGiftVipsTabProps {
  onPendingCountChange?: (count: number) => void;
  onChanged?: () => void;
}

const AssistantPendingGiftVipsTab: React.FC<AssistantPendingGiftVipsTabProps> = ({
  onPendingCountChange,
  onChanged,
}) => {
  const [items, setItems] = useState<AssistantPendingGiftVipItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [keyword, setKeyword] = useState<string>('');
  const [form] = Form.useForm<{
    phone: string;
    orderNo?: string;
    packageName?: string;
    note?: string;
  }>();

  const loadList = async (statusOverride?: string, keywordOverride?: string) => {
    setLoading(true);
    try {
      const st = statusOverride ?? statusFilter;
      const kw = keywordOverride ?? keyword;
      const res = await assistantAdminApi.listPendingGiftVips({
        status: st === 'all' ? undefined : st,
        keyword: kw.trim() || undefined,
        limit: 100,
      });
      setItems(res.items || []);
      onPendingCountChange?.(res.pendingCount || 0);
    } catch (err: any) {
      message.error(err?.response?.data?.message || '加载待发会员名单失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      const res = await assistantAdminApi.createPendingGiftVip({
        phone: values.phone.trim(),
        orderNo: values.orderNo?.trim() || undefined,
        packageName: values.packageName?.trim() || undefined,
        note: values.note?.trim() || undefined,
      });
      if (res.status === 'activated') {
        message.success(res.message || '该手机号已注册，已立即开通 1 年最高版会员');
      } else if (res.status === 'already_claimed') {
        message.info(res.message || '该手机号已领取过赠品会员（不可累加）');
      } else {
        message.success(res.message || '已登记到待发名单，注册小程序后自动下发 1 年最高版会员');
      }
      form.resetFields();
      await loadList();
      onChanged?.();
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(err?.response?.data?.message || '登记失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (record: AssistantPendingGiftVipItem) => {
    setCancellingId(record.id);
    try {
      await assistantAdminApi.cancelPendingGiftVip(record.id);
      message.success(`已取消 ${record.phone} 的待发会员登记`);
      await loadList();
      onChanged?.();
    } catch (err: any) {
      message.error(err?.response?.data?.message || '取消登记失败');
    } finally {
      setCancellingId(null);
    }
  };

  const columns: ColumnsType<AssistantPendingGiftVipItem> = [
    {
      title: '登记时间',
      dataIndex: 'createdAt',
      width: 145,
      render: (val: string) => formatDateTime(val),
    },
    {
      title: '买家手机号',
      dataIndex: 'phone',
      width: 135,
      render: (val: string) => <Text copyable strong>{val}</Text>,
    },
    {
      title: '来源',
      dataIndex: 'source',
      width: 135,
      render: (source: string) => {
        const meta = SOURCE_LABEL_MAP[source] || { color: 'default', label: source };
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: '关联订单 / 套餐',
      key: 'order',
      width: 230,
      render: (_: unknown, record) => (
        <Space direction="vertical" size={2}>
          {record.packageName ? (
            <Text strong>{record.packageName}</Text>
          ) : (
            <Text type="secondary">未填套餐名</Text>
          )}
          {record.orderNo && (
            <Text code style={{ fontSize: 12 }}>
              {record.orderNo}
            </Text>
          )}
          {record.note && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              备注：{record.note}
            </Text>
          )}
        </Space>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 130,
      render: (status: AssistantPendingGiftVipItem['status']) => {
        const meta = PENDING_STATUS_MAP[status] || { color: 'default', label: status };
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: '自动下发结果',
      key: 'fulfilled',
      width: 230,
      render: (_: unknown, record) => {
        if (record.status === 'pending') {
          return <Text type="secondary">等待该手机号注册/登录 OnlyNail 小程序</Text>;
        }
        if (record.status === 'cancelled') {
          return <Text type="secondary">已人工取消</Text>;
        }
        return (
          <Space direction="vertical" size={2}>
            <Text strong style={{ color: '#389e0d' }}>
              {record.fulfilledPlanName || '1 年最高版会员'}
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              下发时间：{formatDateTime(record.fulfilledAt)}
            </Text>
            {record.fulfilledExpiredAt && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                有效期至：{formatDateTime(record.fulfilledExpiredAt)}
              </Text>
            )}
          </Space>
        );
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 110,
      fixed: 'right',
      render: (_: unknown, record) => {
        if (record.status !== 'pending') {
          return (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {record.createdByAdminName || '-'}
            </Text>
          );
        }
        return (
          <Popconfirm
            title={`确认取消 ${record.phone} 的待发会员登记？`}
            description="取消后，该手机号注册小程序时将不再自动下发 1 年最高版会员。"
            okText="确认取消"
            cancelText="返回"
            onConfirm={() => handleCancel(record)}
          >
            <Button
              size="small"
              danger
              icon={<StopOutlined />}
              loading={cancellingId === record.id}
            >
              取消登记
            </Button>
          </Popconfirm>
        );
      },
    },
  ];

  return (
    <Space direction="vertical" style={{ width: '100%' }} size={16}>
      <Card size="small" title="登记未注册美甲师手机号（已注册将立即开通，未注册则入待发名单）">
        <Form form={form} layout="inline" onFinish={handleCreate} style={{ rowGap: 12 }}>
          <Form.Item
            name="phone"
            label="手机号"
            rules={[
              { required: true, message: '请输入 11 位手机号' },
              { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的 11 位手机号' },
            ]}
          >
            <Input style={{ width: 165 }} placeholder="13800138000" maxLength={11} />
          </Form.Item>
          <Form.Item name="orderNo" label="订单号">
            <Input style={{ width: 185 }} placeholder="选填：小红书/闲鱼/微信单号" maxLength={100} />
          </Form.Item>
          <Form.Item name="packageName" label="套餐名">
            <Input style={{ width: 185 }} placeholder="选填：如 9合1全能管家" maxLength={120} />
          </Form.Item>
          <Form.Item name="note" label="备注">
            <Input style={{ width: 185 }} placeholder="选填：渠道/买家昵称" maxLength={300} />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={submitting}>
              登记 / 立即开通
            </Button>
          </Form.Item>
        </Form>
      </Card>

      <Alert
        type="info"
        showIcon
        message="未注册自动入队 · 注册/登录小程序瞬间自动下发 1 年最高版会员"
        description="无论是官网微信支付、小红书/闲鱼审核通过、交付页输入手机号，还是在此手工登记：若手机号尚未注册 OnlyNail 小程序美甲师账号，都会自动进入下方待发名单；一旦该手机号在小程序完成注册或登录，系统自动为其开通 1 年最高版会员（同一账号不可累加）并将记录标记为「已自动下发」。"
      />

      <Space wrap style={{ justifyContent: 'space-between', width: '100%' }}>
        <Space wrap>
          <Select
            style={{ width: 160 }}
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              loadList(val, keyword);
            }}
            options={[
              { value: 'all', label: '全部状态' },
              { value: 'pending', label: '待注册自动发放' },
              { value: 'fulfilled', label: '已自动下发' },
              { value: 'cancelled', label: '已取消' },
            ]}
          />
          <Input.Search
            style={{ width: 280 }}
            allowClear
            placeholder="搜索手机号 / 订单号 / 套餐名 / 备注"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onSearch={(val) => loadList(statusFilter, val)}
          />
        </Space>
        <Button icon={<ReloadOutlined />} onClick={() => loadList()}>
          刷新名单
        </Button>
      </Space>

      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={items}
        pagination={{ pageSize: 20 }}
        scroll={{ x: 1160 }}
      />
    </Space>
  );
};

export default AssistantPendingGiftVipsTab;
