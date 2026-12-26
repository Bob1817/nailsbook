import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Input,
  Modal,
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
  CheckOutlined,
  CloseOutlined,
  CopyOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import {
  assistantAdminApi,
  type AssistantExternalClaimItem,
} from '../services/assistantAdmin';

const { Text } = Typography;

const WEBSITE_ORIGIN = ['https:', '', 'lunails.cn'].join('/');

const CLAIM_STATUS_MAP: Record<
  AssistantExternalClaimItem['status'],
  { color: string; label: string }
> = {
  pending: { color: 'orange', label: '待核对' },
  approved: { color: 'green', label: '已通过' },
  rejected: { color: 'red', label: '已驳回' },
};

const PLATFORM_COLOR_MAP: Record<string, string> = {
  xiaohongshu: 'red',
  xianyu: 'gold',
  douyin: 'geekblue',
  other: 'default',
};

function formatDateTime(value?: string | null): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function copyText(text: string, label = '已复制到剪贴板') {
  try {
    await navigator.clipboard.writeText(text);
    message.success(label);
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    message.success(label);
  }
}

interface AssistantExternalClaimsTabProps {
  onPendingCountChange?: (count: number) => void;
  onApproved?: () => void;
}

const AssistantExternalClaimsTab: React.FC<AssistantExternalClaimsTabProps> = ({
  onPendingCountChange,
  onApproved,
}) => {
  const [items, setItems] = useState<AssistantExternalClaimItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [keyword, setKeyword] = useState<string>('');
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AssistantExternalClaimItem | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');
  const [rejecting, setRejecting] = useState(false);

  const loadClaims = async (statusOverride?: string, keywordOverride?: string) => {
    setLoading(true);
    try {
      const st = statusOverride ?? statusFilter;
      const kw = keywordOverride ?? keyword;
      const res = await assistantAdminApi.listExternalClaims({
        status: st === 'all' ? undefined : st,
        keyword: kw.trim() || undefined,
        limit: 100,
      });
      setItems(res.items || []);
      onPendingCountChange?.(res.pendingCount || 0);
    } catch (err: any) {
      message.error(err?.response?.data?.message || '加载外部领取审核列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClaims();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleApprove = async (record: AssistantExternalClaimItem) => {
    setApprovingId(record.id);
    try {
      const res = await assistantAdminApi.approveExternalClaim(record.id);
      const vipHint =
        res.vipStatus === 'activated'
          ? '已同步开通 1 年最高版会员'
          : res.vipStatus === 'already_claimed'
            ? '该手机号此前已领过赠品会员（不叠加）'
            : res.vipStatus === 'not_registered'
              ? '该手机号暂未注册小程序，已自动入待发会员名单（注册后自动开通）'
              : '';
      message.success(
        `已通过「${record.platformLabel} ${record.externalOrderNo}」并解锁交付页${vipHint ? `（${vipHint}）` : ''}`,
      );
      await loadClaims();
      onApproved?.();
    } catch (err: any) {
      message.error(err?.response?.data?.message || '通过审核失败');
    } finally {
      setApprovingId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setRejecting(true);
    try {
      await assistantAdminApi.rejectExternalClaim(rejectTarget.id, rejectReason);
      message.success(`已驳回订单 ${rejectTarget.externalOrderNo}`);
      setRejectTarget(null);
      setRejectReason('');
      await loadClaims();
    } catch (err: any) {
      message.error(err?.response?.data?.message || '驳回失败');
    } finally {
      setRejecting(false);
    }
  };

  const columns: ColumnsType<AssistantExternalClaimItem> = [
    {
      title: '提交时间',
      dataIndex: 'createdAt',
      width: 145,
      render: (val: string) => formatDateTime(val),
    },
    {
      title: '平台 / 外部订单号',
      key: 'order',
      width: 240,
      render: (_: unknown, record) => (
        <Space direction="vertical" size={2}>
          <Space size={6}>
            <Tag color={PLATFORM_COLOR_MAP[record.platform] || 'default'}>
              {record.platformLabel}
            </Tag>
            <Text code copyable style={{ fontSize: 12 }}>
              {record.externalOrderNo}
            </Text>
          </Space>
          {record.buyerNote && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              备注：{record.buyerNote}
            </Text>
          )}
        </Space>
      ),
    },
    {
      title: '购买套餐',
      dataIndex: 'packageName',
      width: 180,
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: '绑定手机号',
      dataIndex: 'phone',
      width: 130,
      render: (val: string) => <Text copyable>{val}</Text>,
    },
    {
      title: '审核状态',
      dataIndex: 'status',
      width: 100,
      render: (status: AssistantExternalClaimItem['status']) => {
        const meta = CLAIM_STATUS_MAP[status] || { color: 'default', label: status };
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: '1 年会员 & 交付状态',
      key: 'vip',
      width: 240,
      render: (_: unknown, record) => {
        if (record.status === 'pending') {
          return <Text type="secondary">通过后自动生成交付页并开通会员</Text>;
        }
        if (record.status === 'rejected') {
          return (
            <Text type="danger" style={{ fontSize: 12 }}>
              {record.rejectReason || '已驳回'}
            </Text>
          );
        }
        const vipTag =
          record.vipStatus === 'activated' ? (
            <Tag color="green">已自动开通 1 年会员</Tag>
          ) : record.vipStatus === 'already_claimed' ? (
            <Tag color="blue">已领过赠品会员</Tag>
          ) : record.vipStatus === 'not_registered' ? (
            <Tag color="orange">已入待发名单（注册后自动开通）</Tag>
          ) : (
            <Tag>{record.vipStatus || '已处理'}</Tag>
          );
        return (
          <Space direction="vertical" size={4}>
            {vipTag}
            {record.deliveryUrl && (
              <Button
                size="small"
                type="link"
                style={{ padding: 0, height: 'auto' }}
                icon={<CopyOutlined />}
                onClick={() => copyText(record.deliveryUrl, '已复制该买家的专属交付链接')}
              >
                复制专属交付链接
              </Button>
            )}
          </Space>
        );
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 190,
      fixed: 'right',
      render: (_: unknown, record) => {
        if (record.status === 'approved') {
          return (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {record.reviewedByAdminName || '超管'} · {formatDateTime(record.reviewedAt)}
            </Text>
          );
        }
        return (
          <Space size="small">
            <Popconfirm
              title={`确认核对无误并通过「${record.platformLabel} ${record.externalOrderNo}」？`}
              description={`通过后将自动为 ${record.phone} 生成专属交付链接（72小时/20次）并免费开通 1 年 OnlyNail 最高版会员。`}
              okText="确认通过并开通"
              cancelText="取消"
              onConfirm={() => handleApprove(record)}
            >
              <Button
                size="small"
                type="primary"
                icon={<CheckOutlined />}
                loading={approvingId === record.id}
              >
                通过并开通
              </Button>
            </Popconfirm>
            {record.status === 'pending' && (
              <Button
                size="small"
                danger
                icon={<CloseOutlined />}
                onClick={() => {
                  setRejectTarget(record);
                  setRejectReason('未核对到有效订单，请核对订单号后重新提交');
                }}
              >
                驳回
              </Button>
            )}
          </Space>
        );
      },
    },
  ];

  const xhsClaimUrl = `${WEBSITE_ORIGIN}/assistant/claim?platform=xiaohongshu`;
  const xianyuClaimUrl = `${WEBSITE_ORIGIN}/assistant/claim?platform=xianyu`;
  const douyinClaimUrl = `${WEBSITE_ORIGIN}/assistant/claim?platform=douyin`;

  return (
    <Space direction="vertical" style={{ width: '100%' }} size={16}>
      <Card size="small" title="外部平台自动发货固定领取入口（直接填入小红书 / 闲鱼 / 抖音自动发货文案）">
        <Space direction="vertical" style={{ width: '100%' }} size={8}>
          <Space wrap>
            <Tag color="red">小红书自动发货</Tag>
            <Text code>{xhsClaimUrl}</Text>
            <Button
              size="small"
              icon={<CopyOutlined />}
              onClick={() => copyText(xhsClaimUrl, '已复制小红书自助领取链接')}
            >
              复制
            </Button>
          </Space>
          <Space wrap>
            <Tag color="gold">闲鱼自动发货</Tag>
            <Text code>{xianyuClaimUrl}</Text>
            <Button
              size="small"
              icon={<CopyOutlined />}
              onClick={() => copyText(xianyuClaimUrl, '已复制闲鱼自助领取链接')}
            >
              复制
            </Button>
          </Space>
          <Space wrap>
            <Tag color="geekblue">抖音自动发货</Tag>
            <Text code>{douyinClaimUrl}</Text>
            <Button
              size="small"
              icon={<CopyOutlined />}
              onClick={() => copyText(douyinClaimUrl, '已复制抖音自助领取链接')}
            >
              复制
            </Button>
          </Space>
        </Space>
      </Card>

      <Alert
        type="info"
        showIcon
        message="买家只需填一次「订单号 + 手机号」，你只需点一下「通过并开通」"
        description="核对平台订单后点击「通过并开通」，系统自动完成：① 生成 72 小时/20 次专属交付页（买家在原领取页点刷新即可进入）；② 按手机号自动开通 1 年 OnlyNail 小程序最高版会员（不可累加）。全程无需复制链接发私信。"
      />

      <Space wrap style={{ justifyContent: 'space-between', width: '100%' }}>
        <Space wrap>
          <Select
            style={{ width: 140 }}
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              loadClaims(val, keyword);
            }}
            options={[
              { value: 'all', label: '全部状态' },
              { value: 'pending', label: '待核对' },
              { value: 'approved', label: '已通过' },
              { value: 'rejected', label: '已驳回' },
            ]}
          />
          <Input.Search
            style={{ width: 280 }}
            allowClear
            placeholder="搜索外部订单号 / 手机号 / 套餐名"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onSearch={(val) => loadClaims(statusFilter, val)}
          />
        </Space>
        <Button icon={<ReloadOutlined />} onClick={() => loadClaims()}>
          刷新审核列表
        </Button>
      </Space>

      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={items}
        pagination={{ pageSize: 20 }}
        scroll={{ x: 1180 }}
      />

      <Modal
        title={
          rejectTarget
            ? `驳回领取申请：${rejectTarget.platformLabel} ${rejectTarget.externalOrderNo}`
            : '驳回领取申请'
        }
        open={Boolean(rejectTarget)}
        onOk={handleConfirmReject}
        onCancel={() => {
          setRejectTarget(null);
          setRejectReason('');
        }}
        confirmLoading={rejecting}
        okText="确认驳回"
        okButtonProps={{ danger: true }}
        cancelText="取消"
        destroyOnHidden
      >
        <Space direction="vertical" style={{ width: '100%' }} size={8}>
          <Text>驳回原因（买家刷新领取页时可见，可据此核对后重新提交）：</Text>
          <Input.TextArea
            rows={3}
            maxLength={200}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="例如：未核对到有效订单，请核对订单号后重新提交"
          />
        </Space>
      </Modal>
    </Space>
  );
};

export default AssistantExternalClaimsTab;
