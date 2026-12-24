import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Divider,
  Form,
  Image,
  Input,
  Popconfirm,
  Row,
  Select,
  Space,
  Spin,
  Table,
  Tabs,
  Tag,
  Typography,
  Upload,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { UploadProps } from 'antd';
import {
  CopyOutlined,
  DeleteOutlined,
  HistoryOutlined,
  LinkOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  SettingOutlined,
  StopOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import {
  assistantAdminApi,
  type AssistantAdminConfigData,
  type AssistantChangeLogItem,
  type AssistantChangelogEntry,
  type AssistantDeliveryLinkItem,
  type AssistantFaqEntry,
  type DeliveryLinkStatus,
} from '../services/assistantAdmin';

const { Paragraph, Text } = Typography;

const DEFAULT_CHANGELOG: AssistantChangelogEntry[] = [
  {
    version: 'v2.0.0',
    date: '2026-12-24',
    tag: '当前版本',
    changes: [
      '强制评估问卷：首次对话先通过约 1 分钟基础问答完成接单评估，再进入对应场景协助。',
      '图片报价拆解：发款式图自动拆解工艺难度、耗时与加项明细，给出透明报价区间和客户回复话术。',
      '排期与材料提醒：支持整理预约档期、核对款式所需材料/饰品，并生成到店前温和提醒。',
      '扩展工具：补齐起名定价、内容生成、老客唤醒、经营复盘等独立美甲师高频经营工具。',
      '体验版付费告知：明确体验版免费边界与基础版/进阶版升级说明，透明告知无隐藏消费。',
    ],
  },
];

const DEFAULT_FAQS: AssistantFaqEntry[] = [
  {
    q: '装不上怎么办？',
    a: '无需下载任何文件，直接用手机扫码或点击分享链接导入「OnlyNail AI助手」即可。如遇打不开或找不到入口，可先将豆包 App 更新到最新版重试，或联系官方客服 1 对 1 协助。',
  },
  {
    q: '后续版本更新怎么办？',
    a: '本页「更新日志」会持续公布新版本号和具体改动。基础版与进阶版均买断含一年内版本更新，更新直接走同一分享链接，重新打开确认同步即可生效。',
  },
  {
    q: '买了之后能不能退款？',
    a: '提供免费「体验版」先试再买。数字产品与专属导入链接一经发货解锁不支持无理由退款；如因链接异常或确实无法在官方支持环境下导入使用，经核实可全额退款。',
  },
];

const WEBSITE_ORIGIN = ['https:', '', 'lunails.cn'].join('/');

function formatDateTime(value?: string | null): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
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

interface ConfigFormValues {
  basicPrice: string;
  basicOriginalPrice: string;
  basicPromoNote: string;
  proPrice: string;
  proOriginalPrice: string;
  proPromoNote: string;
  promoBannerNote: string;
  xianyuUrl: string;
  cozeUrl: string;
  xianyuAccount: string;
  officialWechatQrUrl: string;
  trialShareQrUrl: string;
  trialShareUrl: string;
  basicShareQrUrl: string;
  basicShareUrl: string;
  proShareQrUrl: string;
  proShareUrl: string;
  changelog: Array<{
    version: string;
    date: string;
    tag?: string;
    changesText: string;
  }>;
  faqs: AssistantFaqEntry[];
}

const STATUS_TAG_MAP: Record<DeliveryLinkStatus, { color: string; label: string }> = {
  active: { color: 'green', label: '有效' },
  expired: { color: 'default', label: '已过期' },
  exhausted: { color: 'orange', label: '次数已满' },
  revoked: { color: 'red', label: '已作废' },
};

const AssistantAdmin: React.FC = () => {
  const [activeTab, setActiveTab] = useState('config');
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [form] = Form.useForm<ConfigFormValues>();
  const watched = Form.useWatch([], form);

  const [deliveryLinks, setDeliveryLinks] = useState<AssistantDeliveryLinkItem[]>([]);
  const [loadingLinks, setLoadingLinks] = useState(false);
  const [creatingLink, setCreatingLink] = useState(false);
  const [lastCreatedLink, setLastCreatedLink] = useState<string | null>(null);
  const [deliveryForm] = Form.useForm<{ tier: 'basic' | 'pro'; orderNote?: string }>();

  const [changeLogs, setChangeLogs] = useState<AssistantChangeLogItem[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const loadConfig = async () => {
    setLoadingConfig(true);
    try {
      const data = await assistantAdminApi.getConfig();
      const changelogList =
        data.changelog && data.changelog.length > 0 ? data.changelog : DEFAULT_CHANGELOG;
      const faqsList = data.faqs && data.faqs.length > 0 ? data.faqs : DEFAULT_FAQS;

      form.setFieldsValue({
        basicPrice: data.basicPrice || '',
        basicOriginalPrice: data.basicOriginalPrice || '',
        basicPromoNote: data.basicPromoNote || '',
        proPrice: data.proPrice || '',
        proOriginalPrice: data.proOriginalPrice || '',
        proPromoNote: data.proPromoNote || '',
        promoBannerNote: data.promoBannerNote || '',
        xianyuUrl: data.xianyuUrl || '',
        cozeUrl: data.cozeUrl || '',
        xianyuAccount: data.xianyuAccount || '',
        officialWechatQrUrl: data.officialWechatQrUrl || '',
        trialShareQrUrl: data.trialShareQrUrl || '',
        trialShareUrl: data.trialShareUrl || '',
        basicShareQrUrl: data.basicShareQrUrl || '',
        basicShareUrl: data.basicShareUrl || '',
        proShareQrUrl: data.proShareQrUrl || '',
        proShareUrl: data.proShareUrl || '',
        changelog: changelogList.map((entry) => ({
          version: entry.version,
          date: entry.date,
          tag: entry.tag || '',
          changesText: (entry.changes || []).join('\n'),
        })),
        faqs: faqsList,
      });
    } catch (err: any) {
      message.error(err?.response?.data?.message || '加载美甲师助手配置失败');
    } finally {
      setLoadingConfig(false);
    }
  };

  const loadDeliveryLinks = async () => {
    setLoadingLinks(true);
    try {
      const list = await assistantAdminApi.listDeliveryLinks(100);
      setDeliveryLinks(list);
    } catch (err: any) {
      message.error(err?.response?.data?.message || '加载交付链接列表失败');
    } finally {
      setLoadingLinks(false);
    }
  };

  const loadChangeLogs = async () => {
    setLoadingLogs(true);
    try {
      const list = await assistantAdminApi.listChangeLogs(100);
      setChangeLogs(list);
    } catch (err: any) {
      message.error(err?.response?.data?.message || '加载修改记录失败');
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    loadConfig();
    loadDeliveryLinks();
    loadChangeLogs();
  }, []);

  const createQrUploadProps = (
    fieldName:
      | 'officialWechatQrUrl'
      | 'trialShareQrUrl'
      | 'basicShareQrUrl'
      | 'proShareQrUrl',
  ): UploadProps => ({
    accept: 'image/*',
    showUploadList: false,
    customRequest: async ({ file, onSuccess, onError }) => {
      setUploadingField(fieldName);
      try {
        const res = await assistantAdminApi.uploadImage(file as File);
        if (res?.url) {
          form.setFieldValue(fieldName, res.url);
          message.success('图片上传成功');
          onSuccess?.(res);
        } else {
          throw new Error('未返回图片地址');
        }
      } catch (err: any) {
        message.error(err?.response?.data?.message || err?.message || '上传失败');
        onError?.(err);
      } finally {
        setUploadingField(null);
      }
    },
  });

  const handleSaveConfig = async () => {
    try {
      const values = await form.validateFields();
      setSavingConfig(true);
      const payload: Partial<AssistantAdminConfigData> = {
        basicPrice: values.basicPrice?.trim() || '',
        basicOriginalPrice: values.basicOriginalPrice?.trim() || '',
        basicPromoNote: values.basicPromoNote?.trim() || '',
        proPrice: values.proPrice?.trim() || '',
        proOriginalPrice: values.proOriginalPrice?.trim() || '',
        proPromoNote: values.proPromoNote?.trim() || '',
        promoBannerNote: values.promoBannerNote?.trim() || '',
        xianyuUrl: values.xianyuUrl?.trim() || '',
        cozeUrl: values.cozeUrl?.trim() || '',
        xianyuAccount: values.xianyuAccount?.trim() || '',
        officialWechatQrUrl: values.officialWechatQrUrl?.trim() || '',
        trialShareQrUrl: values.trialShareQrUrl?.trim() || '',
        trialShareUrl: values.trialShareUrl?.trim() || '',
        basicShareQrUrl: values.basicShareQrUrl?.trim() || '',
        basicShareUrl: values.basicShareUrl?.trim() || '',
        proShareQrUrl: values.proShareQrUrl?.trim() || '',
        proShareUrl: values.proShareUrl?.trim() || '',
        changelog: (values.changelog || [])
          .map((item) => ({
            version: (item?.version || '').trim(),
            date: (item?.date || '').trim(),
            tag: (item?.tag || '').trim() || undefined,
            changes: String(item?.changesText || '')
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean),
          }))
          .filter((item) => item.version && item.date && item.changes.length > 0),
        faqs: (values.faqs || [])
          .map((item) => ({
            q: (item?.q || '').trim(),
            a: (item?.a || '').trim(),
          }))
          .filter((item) => item.q && item.a),
      };

      const res = await assistantAdminApi.updateConfig(payload);
      message.success(
        res.changedFieldsCount > 0
          ? `配置已保存并即时生效（记录 ${res.changedFieldsCount} 项变更）`
          : '配置已保存（内容无变化）',
      );
      await Promise.all([loadConfig(), loadChangeLogs()]);
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(err?.response?.data?.message || '保存失败');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleCreateDeliveryLink = async () => {
    try {
      const values = await deliveryForm.validateFields();
      setCreatingLink(true);
      const created = await assistantAdminApi.createDeliveryLink({
        tier: values.tier,
        orderNote: values.orderNote?.trim() || undefined,
        expiresInHours: 4,
        maxOpens: 3,
      });
      const fullUrl = `${WEBSITE_ORIGIN}${created.path}`;
      setLastCreatedLink(fullUrl);
      deliveryForm.resetFields(['orderNote']);
      message.success('专属交付链接已生成（4 小时有效，最多打开 3 次）');
      await loadDeliveryLinks();
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(err?.response?.data?.message || '生成交付链接失败');
    } finally {
      setCreatingLink(false);
    }
  };

  const handleRevokeLink = async (id: number) => {
    try {
      await assistantAdminApi.revokeDeliveryLink(id);
      message.success('交付链接已作废');
      await loadDeliveryLinks();
    } catch (err: any) {
      message.error(err?.response?.data?.message || '作废失败');
    }
  };

  const deliveryColumns: ColumnsType<AssistantDeliveryLinkItem> = [
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 170,
      render: (val: string) => formatDateTime(val),
    },
    {
      title: '版本',
      dataIndex: 'tier',
      width: 96,
      render: (tier: 'basic' | 'pro') => (
        <Tag color={tier === 'pro' ? 'purple' : 'blue'}>
          {tier === 'pro' ? '进阶版' : '基础版'}
        </Tag>
      ),
    },
    {
      title: '订单备注',
      dataIndex: 'orderNote',
      ellipsis: true,
      render: (val?: string | null) => val || <Text type="secondary">-</Text>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (status: DeliveryLinkStatus) => {
        const meta = STATUS_TAG_MAP[status] || { color: 'default', label: status };
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: '打开次数',
      key: 'opens',
      width: 100,
      render: (_: unknown, record) => (
        <Text>
          {record.openCount} / {record.maxOpens}
        </Text>
      ),
    },
    {
      title: '过期时间',
      dataIndex: 'expiresAt',
      width: 170,
      render: (val: string) => formatDateTime(val),
    },
    {
      title: '操作',
      key: 'actions',
      width: 170,
      render: (_: unknown, record) => {
        const fullUrl = `${WEBSITE_ORIGIN}${record.path}`;
        return (
          <Space size="small">
            <Button
              size="small"
              icon={<CopyOutlined />}
              onClick={() => copyText(fullUrl, '已复制专属交付链接')}
            >
              复制
            </Button>
            {record.status === 'active' && (
              <Popconfirm
                title="确认立即作废此交付链接？"
                description="作废后买家再打开将直接看到失效提示。"
                okText="确认作废"
                cancelText="取消"
                onConfirm={() => handleRevokeLink(record.id)}
              >
                <Button size="small" danger icon={<StopOutlined />}>
                  作废
                </Button>
              </Popconfirm>
            )}
          </Space>
        );
      },
    },
  ];

  const changeLogColumns: ColumnsType<AssistantChangeLogItem> = [
    {
      title: '修改时间',
      dataIndex: 'createdAt',
      width: 175,
      render: (val: string) => formatDateTime(val),
    },
    {
      title: '操作人',
      dataIndex: 'adminName',
      width: 110,
      render: (val?: string | null) => val || '超管',
    },
    {
      title: '修改字段',
      dataIndex: 'fieldLabel',
      width: 150,
      render: (val: string) => <Tag>{val}</Tag>,
    },
    {
      title: '旧值',
      dataIndex: 'oldValue',
      render: (val?: string | null) => (
        <Text type="secondary" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
          {val || '(空 / 默认)'}
        </Text>
      ),
    },
    {
      title: '新值',
      dataIndex: 'newValue',
      render: (val?: string | null) => (
        <Text style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
          {val || '(空 / 回退默认)'}
        </Text>
      ),
    },
  ];

  const renderQrField = (
    name: 'officialWechatQrUrl' | 'trialShareQrUrl' | 'basicShareQrUrl' | 'proShareQrUrl',
    label: string,
    extra?: string,
  ) => (
    <Form.Item label={label} extra={extra}>
      <Space align="start" wrap>
        <Form.Item name={name} noStyle>
          <Input placeholder="上传二维码图片或粘贴图片 URL" style={{ width: 380 }} />
        </Form.Item>
        <Upload {...createQrUploadProps(name)}>
          <Button icon={<UploadOutlined />} loading={uploadingField === name}>
            上传图片
          </Button>
        </Upload>
      </Space>
      {watched?.[name] && (
        <div style={{ marginTop: 8 }}>
          <Image
            src={watched[name]}
            width={108}
            height={108}
            style={{ objectFit: 'cover', borderRadius: 8, border: '1px solid var(--nb-line)' }}
          />
        </div>
      )}
    </Form.Item>
  );

  return (
    <Card
      title="美甲师助手官网配置与专属交付"
      extra={
        activeTab === 'config' ? (
          <Space>
            <Button icon={<ReloadOutlined />} onClick={loadConfig}>
              刷新
            </Button>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={savingConfig}
              onClick={handleSaveConfig}
            >
              保存并即时生效
            </Button>
          </Space>
        ) : activeTab === 'delivery' ? (
          <Button icon={<ReloadOutlined />} onClick={loadDeliveryLinks}>
            刷新列表
          </Button>
        ) : (
          <Button icon={<ReloadOutlined />} onClick={loadChangeLogs}>
            刷新记录
          </Button>
        )
      }
    >
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'config',
            label: (
              <span>
                <SettingOutlined /> 页面与定价配置
              </span>
            ),
            children: (
              <Spin spinning={loadingConfig}>
                <Alert
                  type="info"
                  showIcon
                  style={{ marginBottom: 20 }}
                  message="即时生效 & 权限隔离"
                  description="留空字段自动回退到官网 assistant.ts 默认值。官网公开页 /assistant 仅展示体验版导入入口；基础版和进阶版的交付二维码/链接仅在有效的专属交付页 /assistant/deliver/{token} 中展示，绝不会下发到公开接口。"
                />

                <Form form={form} layout="vertical">
                  <Divider titlePlacement="start">版本价格与活动说明</Divider>
                  <Row gutter={16}>
                    <Col xs={24} md={8}>
                      <Form.Item name="basicPrice" label="基础版现价">
                        <Input placeholder="例如：¥19.9" maxLength={40} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item name="basicOriginalPrice" label="基础版原价">
                        <Input placeholder="例如：¥99" maxLength={40} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item name="basicPromoNote" label="基础版活动说明">
                        <Input placeholder="例如：新品首发活动价 · 买断含一年更新" maxLength={200} />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Row gutter={16}>
                    <Col xs={24} md={8}>
                      <Form.Item name="proPrice" label="进阶版现价">
                        <Input placeholder="例如：¥49.9" maxLength={40} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item name="proOriginalPrice" label="进阶版原价">
                        <Input placeholder="例如：¥199" maxLength={40} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item name="proPromoNote" label="进阶版活动说明">
                        <Input placeholder="例如：新品首发活动价 · 买断含一年更新" maxLength={200} />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Form.Item name="promoBannerNote" label="全局活动说明（展示在版本与价格顶部）">
                    <Input placeholder="例如：新品首发限时优惠，买断均含一年内版本更新" maxLength={300} />
                  </Form.Item>

                  <Divider titlePlacement="start">购买入口与官方联系方式</Divider>
                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item name="xianyuUrl" label="闲鱼购买链接">
                        <Input placeholder="留空时官网自动降级为微信二维码引导" maxLength={1000} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item name="cozeUrl" label="扣子购买链接">
                        <Input placeholder="留空时官网自动降级为微信二维码引导" maxLength={1000} />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item name="xianyuAccount" label="闲鱼号">
                        <Input placeholder="填写闲鱼号，便于客户搜索或联系" maxLength={120} />
                      </Form.Item>
                    </Col>
                  </Row>
                  {renderQrField(
                    'officialWechatQrUrl',
                    '官方微信二维码',
                    '用于官网公开页购买降级兜底及专属交付页售后支持展示',
                  )}

                  <Divider titlePlacement="start">体验版公开入口（官网 /assistant 公开展示）</Divider>
                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item name="trialShareUrl" label="体验版导入链接">
                        <Input placeholder="粘贴豆包体验版分享链接（公开展示）" maxLength={1000} />
                      </Form.Item>
                    </Col>
                  </Row>
                  {renderQrField(
                    'trialShareQrUrl',
                    '体验版分享二维码图片',
                    '展示在官网公开页 /assistant，方便用户扫码导入免费体验版',
                  )}

                  <Divider titlePlacement="start">
                    付费版交付内容（仅有效专属交付页展示，绝不公开）
                  </Divider>
                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item name="basicShareUrl" label="基础版技能导入链接">
                        <Input placeholder="仅通过基础版专属交付链接展示" maxLength={1000} />
                      </Form.Item>
                      {renderQrField('basicShareQrUrl', '基础版分享二维码图片')}
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item name="proShareUrl" label="进阶版技能导入链接">
                        <Input placeholder="仅通过进阶版专属交付链接展示" maxLength={1000} />
                      </Form.Item>
                      {renderQrField('proShareQrUrl', '进阶版分享二维码图片')}
                    </Col>
                  </Row>

                  <Divider titlePlacement="start">更新日志（新增 / 编辑 / 删除）</Divider>
                  <Form.List name="changelog">
                    {(fields, { add, remove }) => (
                      <Space direction="vertical" style={{ width: '100%' }} size={12}>
                        {fields.map(({ key, name, ...restField }) => (
                          <Card
                            key={key}
                            size="small"
                            title={`版本条目 #${name + 1}`}
                            extra={
                              <Button
                                type="text"
                                danger
                                size="small"
                                icon={<DeleteOutlined />}
                                onClick={() => remove(name)}
                              >
                                删除
                              </Button>
                            }
                          >
                            <Row gutter={12}>
                              <Col xs={24} md={8}>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'version']}
                                  label="版本号"
                                  rules={[{ required: true, message: '请填写版本号' }]}
                                >
                                  <Input placeholder="v2.0.0" />
                                </Form.Item>
                              </Col>
                              <Col xs={24} md={8}>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'date']}
                                  label="日期"
                                  rules={[{ required: true, message: '请填写日期' }]}
                                >
                                  <Input placeholder="2026-12-24" />
                                </Form.Item>
                              </Col>
                              <Col xs={24} md={8}>
                                <Form.Item {...restField} name={[name, 'tag']} label="标签（选填）">
                                  <Input placeholder="当前版本" />
                                </Form.Item>
                              </Col>
                            </Row>
                            <Form.Item
                              {...restField}
                              name={[name, 'changesText']}
                              label="变更明细（每行一条）"
                              rules={[{ required: true, message: '请填写至少一条变更明细' }]}
                            >
                              <Input.TextArea rows={4} placeholder="每行填写一条更新内容" />
                            </Form.Item>
                          </Card>
                        ))}
                        <Button
                          type="dashed"
                          icon={<PlusOutlined />}
                          onClick={() =>
                            add(
                              {
                                version: '',
                                date: new Date().toISOString().slice(0, 10),
                                tag: '',
                                changesText: '',
                              },
                              0,
                            )
                          }
                        >
                          新增版本条目（插入顶部）
                        </Button>
                      </Space>
                    )}
                  </Form.List>

                  <Divider titlePlacement="start">常见问题 FAQ（新增 / 编辑 / 删除）</Divider>
                  <Form.List name="faqs">
                    {(fields, { add, remove }) => (
                      <Space direction="vertical" style={{ width: '100%' }} size={12}>
                        {fields.map(({ key, name, ...restField }) => (
                          <Card
                            key={key}
                            size="small"
                            title={`FAQ #${name + 1}`}
                            extra={
                              <Button
                                type="text"
                                danger
                                size="small"
                                icon={<DeleteOutlined />}
                                onClick={() => remove(name)}
                              >
                                删除
                              </Button>
                            }
                          >
                            <Form.Item
                              {...restField}
                              name={[name, 'q']}
                              label="问题"
                              rules={[{ required: true, message: '请填写问题' }]}
                            >
                              <Input placeholder="例如：装不上怎么办？" />
                            </Form.Item>
                            <Form.Item
                              {...restField}
                              name={[name, 'a']}
                              label="回答"
                              rules={[{ required: true, message: '请填写回答' }]}
                            >
                              <Input.TextArea rows={3} placeholder="填写详细说明" />
                            </Form.Item>
                          </Card>
                        ))}
                        <Button
                          type="dashed"
                          icon={<PlusOutlined />}
                          onClick={() => add({ q: '', a: '' })}
                        >
                          新增 FAQ 条目
                        </Button>
                      </Space>
                    )}
                  </Form.List>

                  <div style={{ marginTop: 24 }}>
                    <Button
                      type="primary"
                      size="large"
                      icon={<SaveOutlined />}
                      loading={savingConfig}
                      onClick={handleSaveConfig}
                    >
                      保存配置并即时生效
                    </Button>
                  </div>
                </Form>
              </Spin>
            ),
          },
          {
            key: 'delivery',
            label: (
              <span>
                <LinkOutlined /> 专属交付链接
              </span>
            ),
            children: (
              <Space direction="vertical" style={{ width: '100%' }} size={16}>
                <Card size="small" title="生成买家专属交付链接（4 小时有效 · 最多打开 3 次）">
                  <Form
                    form={deliveryForm}
                    layout="inline"
                    initialValues={{ tier: 'basic' }}
                    onFinish={handleCreateDeliveryLink}
                  >
                    <Form.Item
                      name="tier"
                      label="交付版本"
                      rules={[{ required: true, message: '请选择版本' }]}
                    >
                      <Select
                        style={{ width: 140 }}
                        options={[
                          { value: 'basic', label: '基础版' },
                          { value: 'pro', label: '进阶版' },
                        ]}
                      />
                    </Form.Item>
                    <Form.Item name="orderNote" label="订单备注">
                      <Input
                        style={{ width: 280 }}
                        placeholder="例如：闲鱼订单号 / 买家昵称"
                        maxLength={200}
                      />
                    </Form.Item>
                    <Form.Item>
                      <Button
                        type="primary"
                        htmlType="submit"
                        icon={<PlusOutlined />}
                        loading={creatingLink}
                      >
                        生成交付链接
                      </Button>
                    </Form.Item>
                  </Form>

                  {lastCreatedLink && (
                    <Alert
                      style={{ marginTop: 14 }}
                      type="success"
                      showIcon
                      message="已生成新交付链接，请复制发送给买家"
                      description={
                        <Space wrap>
                          <Text code copyable={false}>
                            {lastCreatedLink}
                          </Text>
                          <Button
                            size="small"
                            type="primary"
                            icon={<CopyOutlined />}
                            onClick={() => copyText(lastCreatedLink, '已复制专属交付链接')}
                          >
                            一键复制链接
                          </Button>
                        </Space>
                      }
                    />
                  )}
                </Card>

                <Table
                  rowKey="id"
                  loading={loadingLinks}
                  columns={deliveryColumns}
                  dataSource={deliveryLinks}
                  pagination={{ pageSize: 20 }}
                  scroll={{ x: 860 }}
                />
              </Space>
            ),
          },
          {
            key: 'logs',
            label: (
              <span>
                <HistoryOutlined /> 修改记录
              </span>
            ),
            children: (
              <Space direction="vertical" style={{ width: '100%' }} size={12}>
                <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                  自动记录每次超管修改美甲师助手配置的时间、字段、旧值与新值。
                </Paragraph>
                <Table
                  rowKey="id"
                  loading={loadingLogs}
                  columns={changeLogColumns}
                  dataSource={changeLogs}
                  pagination={{ pageSize: 20 }}
                  scroll={{ x: 860 }}
                />
              </Space>
            ),
          },
        ]}
      />
    </Card>
  );
};

export default AssistantAdmin;
