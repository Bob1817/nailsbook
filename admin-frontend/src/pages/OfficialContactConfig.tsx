import React, { useEffect, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Divider,
  Form,
  Image,
  Input,
  Row,
  Space,
  Spin,
  Tag,
  Typography,
  Upload,
  message,
} from 'antd';
import { SaveOutlined, UploadOutlined, WechatOutlined } from '@ant-design/icons';
import type { UploadProps } from 'antd';
import {
  systemNotificationsApi,
  type OfficialContactConfigData,
} from '../services/systemNotifications';

const { Title, Text, Paragraph } = Typography;

const OfficialContactConfig: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [form] = Form.useForm<OfficialContactConfigData>();
  const watched = Form.useWatch([], form);

  const loadConfig = async () => {
    setLoading(true);
    try {
      const data = await systemNotificationsApi.getOfficialContact();
      form.setFieldsValue(data);
    } catch (err: any) {
      message.error(err?.response?.data?.message || '加载官方联系配置失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const createUploadProps = (
    fieldName: 'officialAccountQrUrl' | 'developerQrUrl' | 'groupQrUrl',
  ): UploadProps => ({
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

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      await systemNotificationsApi.updateOfficialContact(values);
      message.success('官方联系页面配置已保存，小程序端实时生效');
      loadConfig();
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(err?.response?.data?.message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Spin spinning={loading}>
      <Row gutter={24}>
        <Col xs={24} lg={15}>
          <Card
            title="官方联系页面配置"
            extra={
              <Button
                type="primary"
                icon={<SaveOutlined />}
                loading={saving}
                onClick={handleSave}
              >
                保存配置
              </Button>
            }
          >
            <Paragraph type="secondary" style={{ marginBottom: 20 }}>
              编辑小程序「我的 → 官方联系」页面展示内容，同时支持在发布系统通知时一键引用这里的开发者微信与官方微信群配置。
            </Paragraph>

            <Form form={form} layout="vertical">
              <Divider titlePlacement="start">基础信息</Divider>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="title" label="页面标题">
                    <Input placeholder="官方联系" maxLength={60} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="serviceHours" label="服务时间">
                    <Input placeholder="每日 10:00 - 22:00" maxLength={120} />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item name="subtitle" label="页面副标题说明">
                <Input placeholder="关注公众号、添加开发者微信或加入官方交流群" maxLength={200} />
              </Form.Item>

              <Divider titlePlacement="start">官方微信公众号</Divider>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="officialAccountName" label="公众号名称">
                    <Input placeholder="例如：OnlyNail 唯甲" maxLength={100} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="officialAccountId" label="公众号微信号 / ID">
                    <Input placeholder="支持用户在小程序内一键复制搜索" maxLength={100} />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item name="officialAccountDesc" label="公众号介绍">
                <Input.TextArea rows={2} placeholder="例如：获取产品更新动态、美甲师经营指南与官方活动通知" maxLength={300} />
              </Form.Item>
              <Form.Item label="公众号二维码">
                <Space align="start" style={{ width: '100%' }}>
                  <Form.Item name="officialAccountQrUrl" noStyle>
                    <Input placeholder="上传公众号二维码或粘贴图片 URL" style={{ width: 380 }} />
                  </Form.Item>
                  <Upload {...createUploadProps('officialAccountQrUrl')}>
                    <Button
                      icon={<UploadOutlined />}
                      loading={uploadingField === 'officialAccountQrUrl'}
                    >
                      上传图片
                    </Button>
                  </Upload>
                </Space>
                {watched?.officialAccountQrUrl && (
                  <div style={{ marginTop: 8 }}>
                    <Image src={watched.officialAccountQrUrl} width={112} height={112} style={{ objectFit: 'cover', borderRadius: 8 }} />
                  </div>
                )}
              </Form.Item>

              <Divider titlePlacement="start">官方开发者微信</Divider>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="developerLabel" label="展示标题">
                    <Input placeholder="例如：官方开发者微信" maxLength={100} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="developerWechat" label="开发者微信号">
                    <Input placeholder="输入微信号，支持小程序一键复制" maxLength={100} />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item name="developerDesc" label="联系说明">
                <Input.TextArea rows={2} placeholder="例如：使用问题、功能建议或商务合作，可直接添加开发者微信沟通" maxLength={300} />
              </Form.Item>
              <Form.Item label="开发者微信二维码">
                <Space align="start" style={{ width: '100%' }}>
                  <Form.Item name="developerQrUrl" noStyle>
                    <Input placeholder="上传开发者微信二维码或粘贴图片 URL" style={{ width: 380 }} />
                  </Form.Item>
                  <Upload {...createUploadProps('developerQrUrl')}>
                    <Button
                      icon={<UploadOutlined />}
                      loading={uploadingField === 'developerQrUrl'}
                    >
                      上传图片
                    </Button>
                  </Upload>
                </Space>
                {watched?.developerQrUrl && (
                  <div style={{ marginTop: 8 }}>
                    <Image src={watched.developerQrUrl} width={112} height={112} style={{ objectFit: 'cover', borderRadius: 8 }} />
                  </div>
                )}
              </Form.Item>

              <Divider titlePlacement="start">官方微信群</Divider>
              <Form.Item name="groupName" label="微信群名称">
                <Input placeholder="例如：OnlyNail 官方客户交流群" maxLength={100} />
              </Form.Item>
              <Form.Item name="groupDesc" label="入群说明">
                <Input.TextArea rows={2} placeholder="例如：长按二维码识别入群；如群码过期，请添加上方开发者微信拉你入群" maxLength={300} />
              </Form.Item>
              <Form.Item label="官方微信群二维码">
                <Space align="start" style={{ width: '100%' }}>
                  <Form.Item name="groupQrUrl" noStyle>
                    <Input placeholder="上传官方群二维码或粘贴图片 URL" style={{ width: 380 }} />
                  </Form.Item>
                  <Upload {...createUploadProps('groupQrUrl')}>
                    <Button
                      icon={<UploadOutlined />}
                      loading={uploadingField === 'groupQrUrl'}
                    >
                      上传图片
                    </Button>
                  </Upload>
                </Space>
                {watched?.groupQrUrl && (
                  <div style={{ marginTop: 8 }}>
                    <Image src={watched.groupQrUrl} width={112} height={112} style={{ objectFit: 'cover', borderRadius: 8 }} />
                  </div>
                )}
              </Form.Item>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={9}>
          <Card title="小程序端实时预览">
            <div
              style={{
                border: '1px solid #e5e5e5',
                borderRadius: 16,
                padding: 16,
                background: '#f7f7f8',
              }}
            >
              <div style={{ marginBottom: 14 }}>
                <Title level={5} style={{ margin: 0 }}>
                  {watched?.title || '官方联系'}
                </Title>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {watched?.subtitle || '关注公众号、添加开发者微信或加入官方交流群'}
                </Text>
                {watched?.serviceHours && (
                  <div style={{ marginTop: 6 }}>
                    <Tag>{watched.serviceHours}</Tag>
                  </div>
                )}
              </div>

              {(watched?.officialAccountName || watched?.officialAccountId || watched?.officialAccountQrUrl) && (
                <Card size="small" style={{ marginBottom: 12, borderRadius: 12 }}>
                  <Space direction="vertical" size={6} style={{ width: '100%' }}>
                    <Space>
                      <WechatOutlined style={{ color: '#07c160' }} />
                      <Text strong>{watched.officialAccountName || '官方微信公众号'}</Text>
                    </Space>
                    {watched.officialAccountId && (
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        微信号：{watched.officialAccountId}（支持一键复制）
                      </Text>
                    )}
                    {watched.officialAccountDesc && (
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {watched.officialAccountDesc}
                      </Text>
                    )}
                    {watched.officialAccountQrUrl && (
                      <Image src={watched.officialAccountQrUrl} width={120} height={120} style={{ borderRadius: 8 }} />
                    )}
                  </Space>
                </Card>
              )}

              {(watched?.developerWechat || watched?.developerQrUrl) && (
                <Card size="small" style={{ marginBottom: 12, borderRadius: 12 }}>
                  <Space direction="vertical" size={6} style={{ width: '100%' }}>
                    <Text strong>{watched.developerLabel || '官方开发者微信'}</Text>
                    {watched.developerWechat && (
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        微信号：{watched.developerWechat}（支持一键复制）
                      </Text>
                    )}
                    {watched.developerDesc && (
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {watched.developerDesc}
                      </Text>
                    )}
                    {watched.developerQrUrl && (
                      <Image src={watched.developerQrUrl} width={120} height={120} style={{ borderRadius: 8 }} />
                    )}
                  </Space>
                </Card>
              )}

              {(watched?.groupName || watched?.groupQrUrl) && (
                <Card size="small" style={{ borderRadius: 12 }}>
                  <Space direction="vertical" size={6} style={{ width: '100%' }}>
                    <Text strong>{watched.groupName || '官方微信群'}</Text>
                    {watched.groupDesc && (
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {watched.groupDesc}
                      </Text>
                    )}
                    {watched.groupQrUrl && (
                      <Image src={watched.groupQrUrl} width={120} height={120} style={{ borderRadius: 8 }} />
                    )}
                  </Space>
                </Card>
              )}

              {!watched?.officialAccountName &&
                !watched?.officialAccountQrUrl &&
                !watched?.developerWechat &&
                !watched?.developerQrUrl &&
                !watched?.groupName &&
                !watched?.groupQrUrl && (
                  <Text type="secondary">在左侧填写微信公众号、开发者微信或官方群信息后即可预览</Text>
                )}
            </div>
          </Card>
        </Col>
      </Row>
    </Spin>
  );
};

export default OfficialContactConfig;
