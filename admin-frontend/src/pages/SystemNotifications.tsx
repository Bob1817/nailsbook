import React, { useEffect, useState } from 'react';
import {
  Button,
  Card,
  Divider,
  Form,
  Image,
  Input,
  Modal,
  Popconfirm,
  Radio,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  Upload,
  message,
} from 'antd';
import {
  CopyOutlined,
  PlusOutlined,
  SendOutlined,
  UploadOutlined,
  WechatOutlined,
} from '@ant-design/icons';
import type { UploadProps } from 'antd';
import {
  systemNotificationsApi,
  type SaveSystemAnnouncementPayload,
  type SystemAnnouncementItem,
} from '../services/systemNotifications';

const { Text, Paragraph } = Typography;

const AUDIENCE_LABEL: Record<string, string> = {
  all: '全部用户',
  client: '仅客户',
  technician: '仅美甲师',
};

const STATUS_TAG: Record<string, { color: string; label: string }> = {
  draft: { color: 'default', label: '草稿' },
  published: { color: 'success', label: '已发布' },
  revoked: { color: 'warning', label: '已撤回' },
};

const SystemNotifications: React.FC = () => {
  const [list, setList] = useState<SystemAnnouncementItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [editing, setEditing] = useState<SystemAnnouncementItem | null>(null);
  const [form] = Form.useForm();
  const showOfficialContact = Form.useWatch('showOfficialContact', form);
  const developerQrCodeUrl = Form.useWatch('developerQrCodeUrl', form);
  const groupQrCodeUrl = Form.useWatch('groupQrCodeUrl', form);

  const loadList = async () => {
    setLoading(true);
    try {
      const data = await systemNotificationsApi.list();
      setList(data);
    } catch (err: any) {
      message.error(err?.response?.data?.message || '加载系统通知失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
  }, []);

  const openCreateModal = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      audience: 'all',
      deliveryMode: 'message',
      showOfficialContact: false,
    });
    setModalOpen(true);
  };

  const openEditModal = (record: SystemAnnouncementItem) => {
    setEditing(record);
    form.setFieldsValue({
      title: record.title,
      summary: record.summary || '',
      content: record.content,
      audience: record.audience || 'all',
      deliveryMode: record.deliveryMode || 'message',
      showOfficialContact: Boolean(record.showOfficialContact),
      developerWechat: record.developerWechat || '',
      developerQrCodeUrl: record.developerQrCodeUrl || '',
      groupName: record.groupName || '',
      groupDesc: record.groupDesc || '',
      groupQrCodeUrl: record.groupQrCodeUrl || '',
    });
    setModalOpen(true);
  };

  const handleFillFromGlobalContact = async () => {
    try {
      const cfg = await systemNotificationsApi.getOfficialContact();
      form.setFieldsValue({
        showOfficialContact: true,
        developerWechat: cfg.developerWechat || '',
        developerQrCodeUrl: cfg.developerQrUrl || '',
        groupName: cfg.groupName || '',
        groupDesc: cfg.groupDesc || '',
        groupQrCodeUrl: cfg.groupQrUrl || '',
      });
      message.success('已一键填充全局官方联系配置');
    } catch (err: any) {
      message.error(err?.response?.data?.message || '读取全局官方联系配置失败');
    }
  };

  const createUploadProps = (fieldName: 'developerQrCodeUrl' | 'groupQrCodeUrl'): UploadProps => ({
    accept: 'image/*',
    showUploadList: false,
    customRequest: async ({ file, onSuccess, onError }) => {
      setUploadingField(fieldName);
      try {
        const res = await systemNotificationsApi.uploadImage(file as File);
        if (res?.url) {
          form.setFieldValue(fieldName, res.url);
          message.success('二维码上传成功');
          onSuccess?.(res);
        } else {
          throw new Error('未返回图片地址');
        }
      } catch (err: any) {
        message.error(err?.response?.data?.message || err?.message || '图片上传失败');
        onError?.(err);
      } finally {
        setUploadingField(null);
      }
    },
  });

  const handleSave = async (publishNow: boolean) => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      const payload: SaveSystemAnnouncementPayload = {
        ...values,
        publishNow,
      };
      if (editing) {
        await systemNotificationsApi.update(editing.id, payload);
        message.success(publishNow ? '系统通知已更新并发布' : '系统通知已更新');
      } else {
        await systemNotificationsApi.create(payload);
        message.success(publishNow ? '系统通知已创建并发布' : '草稿已保存');
      }
      setModalOpen(false);
      loadList();
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(err?.response?.data?.message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (id: number) => {
    try {
      const res = await systemNotificationsApi.publish(id);
      message.success(`已发布并触达 ${res.dispatchedCount} 位用户`);
      loadList();
    } catch (err: any) {
      message.error(err?.response?.data?.message || '发布失败');
    }
  };

  const handleRevoke = async (id: number) => {
    try {
      await systemNotificationsApi.revoke(id);
      message.success('已撤回通知，未读弹窗已停止展示');
      loadList();
    } catch (err: any) {
      message.error(err?.response?.data?.message || '撤回失败');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await systemNotificationsApi.remove(id);
      message.success('通知已删除');
      loadList();
    } catch (err: any) {
      message.error(err?.response?.data?.message || '删除失败');
    }
  };

  return (
    <Card
      title="系统通知管理"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
          新建系统通知
        </Button>
      }
    >
      <Paragraph type="secondary" style={{ marginBottom: 16 }}>
        支持配置「弹窗提醒 + 系统消息」或「仅发送系统消息（不强制弹窗）」，并可在通知内附带开发者微信号、开发者微信二维码及官方微信群二维码。
      </Paragraph>

      <Table
        rowKey="id"
        loading={loading}
        dataSource={list}
        pagination={{ pageSize: 15 }}
        columns={[
          {
            title: '通知内容',
            key: 'title',
            render: (_, record) => (
              <div>
                <div style={{ fontWeight: 600 }}>{record.title}</div>
                <Text type="secondary" ellipsis style={{ maxWidth: 320 }}>
                  {record.summary || record.content}
                </Text>
              </div>
            ),
          },
          {
            title: '触达方式',
            dataIndex: 'deliveryMode',
            width: 150,
            render: (mode: string) =>
              mode === 'popup' ? (
                <Tag color="blue">弹窗 + 系统消息</Tag>
              ) : (
                <Tag color="default">仅系统消息</Tag>
              ),
          },
          {
            title: '目标人群',
            dataIndex: 'audience',
            width: 100,
            render: (v: string) => AUDIENCE_LABEL[v] || v,
          },
          {
            title: '官方联系',
            key: 'contact',
            width: 150,
            render: (_, record) =>
              record.showOfficialContact ? (
                <Tag icon={<WechatOutlined />} color="green">
                  含微信/官方群
                </Tag>
              ) : (
                <Text type="secondary">未开启</Text>
              ),
          },
          {
            title: '状态与触达',
            key: 'status',
            width: 140,
            render: (_, record) => {
              const meta = STATUS_TAG[record.status] || { color: 'default', label: record.status };
              return (
                <Space direction="vertical" size={2}>
                  <Tag color={meta.color}>{meta.label}</Tag>
                  {record.dispatchedCount > 0 && (
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      已触达 {record.dispatchedCount} 人
                    </Text>
                  )}
                </Space>
              );
            },
          },
          {
            title: '发布时间',
            dataIndex: 'publishedAt',
            width: 170,
            render: (v?: string | null) => (v ? new Date(v).toLocaleString() : '未发布'),
          },
          {
            title: '操作',
            key: 'actions',
            width: 220,
            render: (_, record) => (
              <Space size="small">
                <a onClick={() => openEditModal(record)}>编辑</a>
                {record.status !== 'published' ? (
                  <Popconfirm
                    title="确认立即发布并推送给目标用户？"
                    onConfirm={() => handlePublish(record.id)}
                  >
                    <a>发布</a>
                  </Popconfirm>
                ) : (
                  <Popconfirm
                    title="撤回后将停止未读用户的弹窗展示，确认撤回？"
                    onConfirm={() => handleRevoke(record.id)}
                  >
                    <a style={{ color: '#d48806' }}>撤回</a>
                  </Popconfirm>
                )}
                <Popconfirm title="确认永久删除该条系统通知？" onConfirm={() => handleDelete(record.id)}>
                  <a style={{ color: '#cf1322' }}>删除</a>
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />

      <Modal
        title={editing ? '编辑系统通知' : '新建系统通知'}
        open={modalOpen}
        width={680}
        onCancel={() => setModalOpen(false)}
        footer={
          <Space>
            <Button onClick={() => setModalOpen(false)}>取消</Button>
            <Button loading={saving} onClick={() => handleSave(false)}>
              {editing?.status === 'published' ? '保存修改' : '保存草稿'}
            </Button>
            <Button
              type="primary"
              icon={<SendOutlined />}
              loading={saving}
              onClick={() => handleSave(true)}
            >
              保存并立即发布
            </Button>
          </Space>
        }
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="title"
            label="通知标题"
            rules={[{ required: true, message: '请输入通知标题' }]}
          >
            <Input placeholder="例如：OnlyNail 新功能上线通知" maxLength={120} showCount />
          </Form.Item>

          <Form.Item name="summary" label="列表摘要（选填）">
            <Input placeholder="不填则自动截取正文前 90 字作为消息列表预览" maxLength={240} />
          </Form.Item>

          <Form.Item
            name="content"
            label="通知正文"
            rules={[{ required: true, message: '请输入通知正文内容' }]}
          >
            <Input.TextArea rows={5} placeholder="支持换行排版，输入详细通知内容..." maxLength={4000} showCount />
          </Form.Item>

          <Space size="large" style={{ width: '100%' }} wrap>
            <Form.Item name="audience" label="目标人群" style={{ minWidth: 200 }}>
              <Select
                options={[
                  { value: 'all', label: '全部用户（客户 + 美甲师）' },
                  { value: 'client', label: '仅客户' },
                  { value: 'technician', label: '仅美甲师' },
                ]}
              />
            </Form.Item>

            <Form.Item name="deliveryMode" label="触达方式">
              <Radio.Group optionType="button" buttonStyle="solid">
                <Radio.Button value="message">仅发送系统消息（不弹窗）</Radio.Button>
                <Radio.Button value="popup">弹窗提醒 + 系统消息</Radio.Button>
              </Radio.Group>
            </Form.Item>
          </Space>

          <Divider titlePlacement="start">附带官方联系与微信群</Divider>

          <Space align="center" style={{ marginBottom: 16 }}>
            <Form.Item
              name="showOfficialContact"
              label="在通知内展示官方联系模块"
              valuePropName="checked"
              style={{ marginBottom: 0 }}
            >
              <Switch checkedChildren="开启" unCheckedChildren="关闭" />
            </Form.Item>
            <Button
              size="small"
              icon={<CopyOutlined />}
              onClick={handleFillFromGlobalContact}
            >
              一键引用全局官方联系配置
            </Button>
          </Space>

          {showOfficialContact && (
            <div style={{ background: 'rgba(0,0,0,0.02)', padding: 16, borderRadius: 8 }}>
              <Form.Item name="developerWechat" label="开发者微信号">
                <Input placeholder="输入微信号，小程序端支持一键复制" maxLength={120} />
              </Form.Item>

              <Form.Item label="开发者微信二维码">
                <Space align="start" style={{ width: '100%' }}>
                  <Form.Item name="developerQrCodeUrl" noStyle>
                    <Input placeholder="上传二维码图片或粘贴图片 URL" style={{ width: 420 }} />
                  </Form.Item>
                  <Upload {...createUploadProps('developerQrCodeUrl')}>
                    <Button
                      icon={<UploadOutlined />}
                      loading={uploadingField === 'developerQrCodeUrl'}
                    >
                      上传图片
                    </Button>
                  </Upload>
                </Space>
                {developerQrCodeUrl && (
                  <div style={{ marginTop: 8 }}>
                    <Image src={developerQrCodeUrl} width={108} height={108} style={{ objectFit: 'cover', borderRadius: 8 }} />
                  </div>
                )}
              </Form.Item>

              <Divider style={{ margin: '12px 0' }} />

              <Form.Item name="groupName" label="官方微信群名称">
                <Input placeholder="例如：OnlyNail 官方客户交流群" maxLength={120} />
              </Form.Item>

              <Form.Item name="groupDesc" label="微信群说明（选填）">
                <Input placeholder="例如：长按识别二维码入群，获取更新通知与专属答疑" maxLength={300} />
              </Form.Item>

              <Form.Item label="官方微信群二维码">
                <Space align="start" style={{ width: '100%' }}>
                  <Form.Item name="groupQrCodeUrl" noStyle>
                    <Input placeholder="上传群二维码图片或粘贴图片 URL" style={{ width: 420 }} />
                  </Form.Item>
                  <Upload {...createUploadProps('groupQrCodeUrl')}>
                    <Button
                      icon={<UploadOutlined />}
                      loading={uploadingField === 'groupQrCodeUrl'}
                    >
                      上传图片
                    </Button>
                  </Upload>
                </Space>
                {groupQrCodeUrl && (
                  <div style={{ marginTop: 8 }}>
                    <Image src={groupQrCodeUrl} width={108} height={108} style={{ objectFit: 'cover', borderRadius: 8 }} />
                  </div>
                )}
              </Form.Item>
            </div>
          )}
        </Form>
      </Modal>
    </Card>
  );
};

export default SystemNotifications;
