import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  AutoComplete,
  Button,
  Card,
  Col,
  Divider,
  Form,
  Image,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Spin,
  Switch,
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
  AppstoreOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  HistoryOutlined,
  LinkOutlined,
  MessageOutlined,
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
  type AssistantAutoReplyTemplateItem,
  type AssistantAutoReplyTemplatePayload,
  type AssistantChangeLogItem,
  type AssistantChangelogEntry,
  type AssistantDeliveryLinkItem,
  type AssistantFaqEntry,
  type AssistantSkillPackageItem,
  type AssistantSkillPackagePayload,
  type DeliveryLinkStatus,
} from '../services/assistantAdmin';

const { Paragraph, Text } = Typography;

const STAGE_SUGGESTIONS = [
  { value: '阶段一：入门体验' },
  { value: '阶段二：起步接单' },
  { value: '阶段三：进阶增长' },
  { value: '阶段四：高阶复购' },
];

const REPLY_SCENE_SUGGESTIONS = [
  { value: '闲鱼拍下自动发货' },
  { value: '闲鱼售前咨询' },
  { value: '小红书私信引流' },
  { value: '微信客服接待' },
  { value: '售后与链接失效处理' },
];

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
  const [activeTab, setActiveTab] = useState('packages');

  // 技能包状态
  const [packages, setPackages] = useState<AssistantSkillPackageItem[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState<AssistantSkillPackageItem | null>(null);
  const [savingPkg, setSavingPkg] = useState(false);
  const [uploadingPkgField, setUploadingPkgField] = useState<string | null>(null);
  const [pkgForm] = Form.useForm<AssistantSkillPackagePayload>();
  const watchedPkg = Form.useWatch([], pkgForm);

  // 自动回复模板状态
  const [templates, setTemplates] = useState<AssistantAutoReplyTemplateItem[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<AssistantAutoReplyTemplateItem | null>(null);
  const [savingTpl, setSavingTpl] = useState(false);
  const [tplForm] = Form.useForm<AssistantAutoReplyTemplatePayload>();

  // 全局配置状态
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [form] = Form.useForm<ConfigFormValues>();
  const watched = Form.useWatch([], form);

  // 专属交付链接状态
  const [deliveryLinks, setDeliveryLinks] = useState<AssistantDeliveryLinkItem[]>([]);
  const [loadingLinks, setLoadingLinks] = useState(false);
  const [creatingLink, setCreatingLink] = useState(false);
  const [lastCreatedLink, setLastCreatedLink] = useState<{
    url: string;
    packageName: string;
  } | null>(null);
  const [deliveryForm] = Form.useForm<{
    targetKey: string;
    orderNote?: string;
  }>();

  // 修改记录状态
  const [changeLogs, setChangeLogs] = useState<AssistantChangeLogItem[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const packageNameMap = useMemo(() => {
    const m = new Map<number, AssistantSkillPackageItem>();
    packages.forEach((p) => m.set(p.id, p));
    return m;
  }, [packages]);

  const loadPackages = async () => {
    setLoadingPackages(true);
    try {
      const list = await assistantAdminApi.listPackages();
      setPackages(list);
    } catch (err: any) {
      message.error(err?.response?.data?.message || '加载技能包列表失败');
    } finally {
      setLoadingPackages(false);
    }
  };

  const loadTemplates = async () => {
    setLoadingTemplates(true);
    try {
      const list = await assistantAdminApi.listReplyTemplates();
      setTemplates(list);
    } catch (err: any) {
      message.error(err?.response?.data?.message || '加载自动回复模板失败');
    } finally {
      setLoadingTemplates(false);
    }
  };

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
    loadPackages();
    loadTemplates();
    loadConfig();
    loadDeliveryLinks();
    loadChangeLogs();
  }, []);

  // ==================== 技能包 CRUD ====================

  const openCreatePkgModal = () => {
    setEditingPkg(null);
    pkgForm.resetFields();
    pkgForm.setFieldsValue({
      isListed: true,
      sortOrder: packages.length * 10,
    });
    setPkgModalOpen(true);
  };

  const openEditPkgModal = (record: AssistantSkillPackageItem) => {
    setEditingPkg(record);
    pkgForm.setFieldsValue({
      name: record.name,
      stage: record.stage,
      targetAudience: record.targetAudience,
      price: record.price,
      originalPrice: record.originalPrice || '',
      description: record.description,
      coverImageUrl: record.coverImageUrl || '',
      deliveryQrUrl: record.deliveryQrUrl || '',
      deliveryUrl: record.deliveryUrl || '',
      installGuide: record.installGuide || '',
      xianyuUrl: record.xianyuUrl || '',
      isListed: record.isListed,
      sortOrder: record.sortOrder,
    });
    setPkgModalOpen(true);
  };

  const handleSavePkg = async () => {
    try {
      const values = await pkgForm.validateFields();
      setSavingPkg(true);
      const payload: AssistantSkillPackagePayload = {
        name: values.name.trim(),
        stage: values.stage.trim(),
        targetAudience: values.targetAudience.trim(),
        price: values.price.trim(),
        originalPrice: values.originalPrice?.trim() || '',
        description: values.description.trim(),
        coverImageUrl: values.coverImageUrl?.trim() || '',
        deliveryQrUrl: values.deliveryQrUrl?.trim() || '',
        deliveryUrl: values.deliveryUrl?.trim() || '',
        installGuide: values.installGuide?.trim() || '',
        xianyuUrl: values.xianyuUrl?.trim() || '',
        isListed: values.isListed ?? true,
        sortOrder: Number.isFinite(values.sortOrder) ? values.sortOrder : 0,
      };
      if (editingPkg) {
        await assistantAdminApi.updatePackage(editingPkg.id, payload);
        message.success('技能包已更新并即时生效');
      } else {
        await assistantAdminApi.createPackage(payload);
        message.success('技能包已创建并即时生效');
      }
      setPkgModalOpen(false);
      await Promise.all([loadPackages(), loadChangeLogs()]);
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(err?.response?.data?.message || '保存技能包失败');
    } finally {
      setSavingPkg(false);
    }
  };

  const handleTogglePkgListing = async (record: AssistantSkillPackageItem, next: boolean) => {
    try {
      await assistantAdminApi.togglePackageListing(record.id, next);
      message.success(next ? `「${record.name}」已上架` : `「${record.name}」已下架`);
      await Promise.all([loadPackages(), loadChangeLogs()]);
    } catch (err: any) {
      message.error(err?.response?.data?.message || '切换上下架状态失败');
    }
  };

  const handleDeletePkg = async (id: number) => {
    try {
      await assistantAdminApi.deletePackage(id);
      message.success('技能包已删除');
      await Promise.all([loadPackages(), loadChangeLogs()]);
    } catch (err: any) {
      message.error(err?.response?.data?.message || '删除技能包失败');
    }
  };

  const createPkgUploadProps = (fieldName: 'coverImageUrl' | 'deliveryQrUrl'): UploadProps => ({
    accept: 'image/*',
    showUploadList: false,
    customRequest: async ({ file, onSuccess, onError }) => {
      setUploadingPkgField(fieldName);
      try {
        const res = await assistantAdminApi.uploadImage(file as File);
        if (res?.url) {
          pkgForm.setFieldValue(fieldName, res.url);
          message.success('图片上传成功');
          onSuccess?.(res);
        } else {
          throw new Error('未返回图片地址');
        }
      } catch (err: any) {
        message.error(err?.response?.data?.message || err?.message || '上传失败');
        onError?.(err);
      } finally {
        setUploadingPkgField(null);
      }
    },
  });

  const handleQuickJumpDeliver = (pkg: AssistantSkillPackageItem) => {
    setActiveTab('delivery');
    deliveryForm.setFieldsValue({ targetKey: `pkg:${pkg.id}` });
  };

  // ==================== 自动回复模板 CRUD ====================

  const openCreateTplModal = () => {
    setEditingTpl(null);
    tplForm.resetFields();
    tplForm.setFieldsValue({
      isActive: true,
      sortOrder: templates.length * 10,
    });
    setTplModalOpen(true);
  };

  const openEditTplModal = (record: AssistantAutoReplyTemplateItem) => {
    setEditingTpl(record);
    tplForm.setFieldsValue({
      title: record.title,
      scene: record.scene,
      triggerKeywords: record.triggerKeywords || '',
      content: record.content,
      packageId: record.packageId ?? undefined,
      isActive: record.isActive,
      sortOrder: record.sortOrder,
    });
    setTplModalOpen(true);
  };

  const handleSaveTpl = async () => {
    try {
      const values = await tplForm.validateFields();
      setSavingTpl(true);
      const payload: AssistantAutoReplyTemplatePayload = {
        title: values.title.trim(),
        scene: values.scene.trim(),
        triggerKeywords: values.triggerKeywords?.trim() || '',
        content: values.content.trim(),
        packageId: values.packageId ?? null,
        isActive: values.isActive ?? true,
        sortOrder: Number.isFinite(values.sortOrder) ? values.sortOrder : 0,
      };
      if (editingTpl) {
        await assistantAdminApi.updateReplyTemplate(editingTpl.id, payload);
        message.success('自动回复模板已更新');
      } else {
        await assistantAdminApi.createReplyTemplate(payload);
        message.success('自动回复模板已创建');
      }
      setTplModalOpen(false);
      await Promise.all([loadTemplates(), loadChangeLogs()]);
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(err?.response?.data?.message || '保存模板失败');
    } finally {
      setSavingTpl(false);
    }
  };

  const handleDeleteTpl = async (id: number) => {
    try {
      await assistantAdminApi.deleteReplyTemplate(id);
      message.success('模板已删除');
      await Promise.all([loadTemplates(), loadChangeLogs()]);
    } catch (err: any) {
      message.error(err?.response?.data?.message || '删除模板失败');
    }
  };

  const renderFilledTemplate = (tpl: AssistantAutoReplyTemplateItem) => {
    const linkedPkg = tpl.packageId ? packageNameMap.get(tpl.packageId) : undefined;
    const pkgLabel = linkedPkg?.name || lastCreatedLink?.packageName || 'OnlyNail 技能包';
    const deliverUrl = lastCreatedLink?.url || `${WEBSITE_ORIGIN}/assistant`;
    return tpl.content
      .replace(/\{\{技能包名称\}\}/g, pkgLabel)
      .replace(/\{\{交付链接\}\}/g, deliverUrl)
      .replace(/\{\{有效期\}\}/g, '4 小时内有效（最多打开 3 次）');
  };

  // ==================== 全局配置 ====================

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

  // ==================== 专属交付链接 ====================

  const deliveryTargetOptions = useMemo(() => {
    const pkgOpts = packages.map((pkg) => ({
      value: `pkg:${pkg.id}`,
      label: `[${pkg.stage}] ${pkg.name}（${pkg.price}）${pkg.isListed ? '' : ' [已下架]'}`,
    }));
    return [
      ...pkgOpts,
      { value: 'legacy:basic', label: '兼容旧版：基础版（全局配置）' },
      { value: 'legacy:pro', label: '兼容旧版：进阶版（全局配置）' },
    ];
  }, [packages]);

  const handleCreateDeliveryLink = async () => {
    try {
      const values = await deliveryForm.validateFields();
      setCreatingLink(true);
      const targetKey = values.targetKey || '';
      const payload = targetKey.startsWith('pkg:')
        ? {
            packageId: Number(targetKey.replace('pkg:', '')),
            orderNote: values.orderNote?.trim() || undefined,
            expiresInHours: 4,
            maxOpens: 3,
          }
        : {
            tier: (targetKey === 'legacy:pro' ? 'pro' : 'basic') as 'basic' | 'pro',
            orderNote: values.orderNote?.trim() || undefined,
            expiresInHours: 4,
            maxOpens: 3,
          };

      const created = await assistantAdminApi.createDeliveryLink(payload);
      const fullUrl = `${WEBSITE_ORIGIN}${created.path}`;
      const pkgLabel =
        created.skillPackage?.name ||
        created.packageName ||
        (created.tier === 'pro' ? '进阶版' : '基础版');

      setLastCreatedLink({ url: fullUrl, packageName: pkgLabel });
      deliveryForm.resetFields(['orderNote']);
      message.success(`已为「${pkgLabel}」生成专属交付链接（4 小时有效，最多打开 3 次）`);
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

  // ==================== 表格列定义 ====================

  const packageColumns: ColumnsType<AssistantSkillPackageItem> = [
    {
      title: '首图',
      dataIndex: 'coverImageUrl',
      width: 84,
      render: (url?: string | null) =>
        url ? (
          <Image
            src={url}
            width={56}
            height={40}
            style={{ objectFit: 'cover', borderRadius: 6, border: '1px solid var(--nb-line)' }}
          />
        ) : (
          <Text type="secondary">无</Text>
        ),
    },
    {
      title: '技能包名称',
      dataIndex: 'name',
      width: 180,
      render: (name: string, record) => (
        <Space direction="vertical" size={2}>
          <Text strong>{name}</Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            对象：{record.targetAudience}
          </Text>
        </Space>
      ),
    },
    {
      title: '所属阶段',
      dataIndex: 'stage',
      width: 130,
      render: (stage: string) => <Tag color="geekblue">{stage}</Tag>,
    },
    {
      title: '价格',
      dataIndex: 'price',
      width: 110,
      render: (price: string, record) => (
        <Space direction="vertical" size={0}>
          <Text strong>{price}</Text>
          {record.originalPrice && (
            <Text type="secondary" delete style={{ fontSize: 12 }}>
              {record.originalPrice}
            </Text>
          )}
        </Space>
      ),
    },
    {
      title: '交付资产 & 说明',
      key: 'deliveryAssets',
      width: 190,
      render: (_: unknown, record) => (
        <Space size={4} wrap>
          <Tag color={record.deliveryQrUrl ? 'green' : 'default'}>
            {record.deliveryQrUrl ? '已配二维码' : '无二维码'}
          </Tag>
          <Tag color={record.deliveryUrl ? 'green' : 'default'}>
            {record.deliveryUrl ? '已配交付链接' : '无交付链接'}
          </Tag>
          <Tag color={record.installGuide ? 'blue' : 'default'}>
            {record.installGuide ? '已配安装说明' : '默认说明'}
          </Tag>
          <Tag color={record.xianyuUrl ? 'cyan' : 'default'}>
            {record.xianyuUrl ? '已配闲鱼' : '无闲鱼'}
          </Tag>
        </Space>
      ),
    },
    {
      title: '排序',
      dataIndex: 'sortOrder',
      width: 70,
    },
    {
      title: '上下架',
      dataIndex: 'isListed',
      width: 95,
      render: (isListed: boolean, record) => (
        <Switch
          checked={isListed}
          checkedChildren="上架"
          unCheckedChildren="下架"
          onChange={(checked) => handleTogglePkgListing(record, checked)}
        />
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 230,
      render: (_: unknown, record) => (
        <Space size="small" wrap>
          <Button
            size="small"
            icon={<LinkOutlined />}
            onClick={() => handleQuickJumpDeliver(record)}
          >
            发交付链接
          </Button>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => openEditPkgModal(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title={`确认删除技能包「${record.name}」？`}
            description="已发出的历史交付链接不会删除，但将无法读取该包配置。"
            okText="确认删除"
            cancelText="取消"
            onConfirm={() => handleDeletePkg(record.id)}
          >
            <Button size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const deliveryColumns: ColumnsType<AssistantDeliveryLinkItem> = [
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 165,
      render: (val: string) => formatDateTime(val),
    },
    {
      title: '交付技能包 / 版本',
      key: 'packageInfo',
      width: 210,
      render: (_: unknown, record) => {
        if (record.skillPackage) {
          return (
            <Space direction="vertical" size={2}>
              <Text strong>{record.skillPackage.name}</Text>
              <Tag color="geekblue">{record.skillPackage.stage}</Tag>
            </Space>
          );
        }
        if (record.packageName) {
          return <Tag color="blue">{record.packageName}</Tag>;
        }
        return (
          <Tag color={record.tier === 'pro' ? 'purple' : 'blue'}>
            {record.tier === 'pro' ? '进阶版' : '基础版'}
          </Tag>
        );
      },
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
      width: 96,
      render: (status: DeliveryLinkStatus) => {
        const meta = STATUS_TAG_MAP[status] || { color: 'default', label: status };
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: '打开次数',
      key: 'opens',
      width: 96,
      render: (_: unknown, record) => (
        <Text>
          {record.openCount} / {record.maxOpens}
        </Text>
      ),
    },
    {
      title: '过期时间',
      dataIndex: 'expiresAt',
      width: 165,
      render: (val: string) => formatDateTime(val),
    },
    {
      title: '操作',
      key: 'actions',
      width: 160,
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

  const templateColumns: ColumnsType<AssistantAutoReplyTemplateItem> = [
    {
      title: '适用场景',
      dataIndex: 'scene',
      width: 150,
      render: (scene: string) => <Tag color="blue">{scene}</Tag>,
    },
    {
      title: '模板标题',
      dataIndex: 'title',
      width: 180,
      render: (title: string, record) => (
        <Space direction="vertical" size={2}>
          <Text strong>{title}</Text>
          {record.triggerKeywords && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              关键词：{record.triggerKeywords}
            </Text>
          )}
        </Space>
      ),
    },
    {
      title: '关联技能包',
      dataIndex: 'packageId',
      width: 150,
      render: (pkgId?: number | null) => {
        if (!pkgId) return <Text type="secondary">通用</Text>;
        const pkg = packageNameMap.get(pkgId);
        return pkg ? <Tag color="geekblue">{pkg.name}</Tag> : <Text type="secondary">#{pkgId}</Text>;
      },
    },
    {
      title: '回复正文',
      dataIndex: 'content',
      render: (text: string) => (
        <Paragraph
          ellipsis={{ rows: 2, expandable: true, symbol: '展开' }}
          style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}
        >
          {text}
        </Paragraph>
      ),
    },
    {
      title: '状态',
      dataIndex: 'isActive',
      width: 80,
      render: (isActive: boolean) => (
        <Tag color={isActive ? 'green' : 'default'}>{isActive ? '启用' : '停用'}</Tag>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 240,
      render: (_: unknown, record) => (
        <Space size="small" wrap>
          <Button
            size="small"
            icon={<CopyOutlined />}
            onClick={() => copyText(record.content, '已复制模板原文')}
          >
            复制
          </Button>
          {lastCreatedLink && (
            <Button
              size="small"
              type="primary"
              ghost
              icon={<CopyOutlined />}
              onClick={() =>
                copyText(renderFilledTemplate(record), '已填入最新交付链接并复制')
              }
            >
              带链接复制
            </Button>
          )}
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => openEditTplModal(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title={`确认删除模板「${record.title}」？`}
            okText="确认删除"
            cancelText="取消"
            onConfirm={() => handleDeleteTpl(record.id)}
          >
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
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
      title: '修改字段 / 项目',
      dataIndex: 'fieldLabel',
      width: 180,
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
      title="美甲师助手 · 技能包与交付管理"
      extra={
        activeTab === 'packages' ? (
          <Space>
            <Button icon={<ReloadOutlined />} onClick={loadPackages}>
              刷新
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreatePkgModal}>
              新增技能包
            </Button>
          </Space>
        ) : activeTab === 'templates' ? (
          <Space>
            <Button icon={<ReloadOutlined />} onClick={loadTemplates}>
              刷新
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreateTplModal}>
              新增回复模板
            </Button>
          </Space>
        ) : activeTab === 'config' ? (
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
            key: 'packages',
            label: (
              <span>
                <AppstoreOutlined /> 技能包管理 ({packages.length})
              </span>
            ),
            children: (
              <Space direction="vertical" style={{ width: '100%' }} size={14}>
                <Alert
                  type="info"
                  showIcon
                  message="官网 /assistant 自动按阶段展示已上架技能包"
                  description="仅「上架」状态的技能包会出现在官网 /assistant，且公开接口严格过滤交付二维码与交付链接；买家仅在有效的专属交付页 /assistant/deliver/{token} 才能看到该包的二维码、导入链接和专属安装说明。"
                />
                <Table
                  rowKey="id"
                  loading={loadingPackages}
                  columns={packageColumns}
                  dataSource={packages}
                  pagination={{ pageSize: 20 }}
                  scroll={{ x: 1050 }}
                />
              </Space>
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
                <Card size="small" title="按技能包生成买家专属交付链接（4 小时有效 · 最多打开 3 次）">
                  <Form
                    form={deliveryForm}
                    layout="inline"
                    onFinish={handleCreateDeliveryLink}
                  >
                    <Form.Item
                      name="targetKey"
                      label="选择技能包"
                      rules={[{ required: true, message: '请选择技能包' }]}
                    >
                      <Select
                        style={{ width: 320 }}
                        placeholder="请选择要交付的技能包"
                        options={deliveryTargetOptions}
                      />
                    </Form.Item>
                    <Form.Item name="orderNote" label="订单备注">
                      <Input
                        style={{ width: 260 }}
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
                      message={`已为「${lastCreatedLink.packageName}」生成交付链接，交付页将自动带出该包安装说明`}
                      description={
                        <Space wrap>
                          <Text code copyable={false}>
                            {lastCreatedLink.url}
                          </Text>
                          <Button
                            size="small"
                            type="primary"
                            icon={<CopyOutlined />}
                            onClick={() => copyText(lastCreatedLink.url, '已复制专属交付链接')}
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
                  scroll={{ x: 920 }}
                />
              </Space>
            ),
          },
          {
            key: 'templates',
            label: (
              <span>
                <MessageOutlined /> 自动回复模板 ({templates.length})
              </span>
            ),
            children: (
              <Space direction="vertical" style={{ width: '100%' }} size={14}>
                <Alert
                  type="info"
                  showIcon
                  message="支持占位符变量与一键带交付链接复制"
                  description="正文中可使用 {{技能包名称}}、{{交付链接}}、{{有效期}} 占位符；在「专属交付链接」生成链接后，回到本页点「带链接复制」即可自动替换变量，直接粘贴到闲鱼或微信发送给买家。"
                />
                <Table
                  rowKey="id"
                  loading={loadingTemplates}
                  columns={templateColumns}
                  dataSource={templates}
                  pagination={{ pageSize: 20 }}
                  scroll={{ x: 980 }}
                />
              </Space>
            ),
          },
          {
            key: 'config',
            label: (
              <span>
                <SettingOutlined /> 页面与全局配置
              </span>
            ),
            children: (
              <Spin spinning={loadingConfig}>
                <Alert
                  type="info"
                  showIcon
                  style={{ marginBottom: 20 }}
                  message="全局兜底配置与体验版公开入口"
                  description="当「技能包管理」已有上架技能包时，官网 /assistant 会优先按阶段展示技能包；此处的体验版入口、官方微信二维码、闲鱼号、更新日志和 FAQ 仍即时生效。"
                />

                <Form form={form} layout="vertical">
                  <Divider titlePlacement="start">默认三档价格与活动说明（无上架技能包时兜底）</Divider>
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

                  <Form.Item name="promoBannerNote" label="全局活动说明（展示在官网顶部价格区）">
                    <Input placeholder="例如：新品首发限时优惠，买断均含一年内版本更新" maxLength={300} />
                  </Form.Item>

                  <Divider titlePlacement="start">购买入口与官方联系方式</Divider>
                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item name="xianyuUrl" label="闲鱼总入口链接">
                        <Input placeholder="留空时官网自动降级为微信二维码引导" maxLength={1000} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item name="cozeUrl" label="扣子总入口链接">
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

                  <Divider titlePlacement="start">兼容旧版交付内容（仅兼容旧版基础/进阶链接）</Divider>
                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item name="basicShareUrl" label="基础版技能导入链接">
                        <Input placeholder="仅通过旧版基础版交付链接展示" maxLength={1000} />
                      </Form.Item>
                      {renderQrField('basicShareQrUrl', '基础版分享二维码图片')}
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item name="proShareUrl" label="进阶版技能导入链接">
                        <Input placeholder="仅通过旧版进阶版交付链接展示" maxLength={1000} />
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
            key: 'logs',
            label: (
              <span>
                <HistoryOutlined /> 修改记录
              </span>
            ),
            children: (
              <Space direction="vertical" style={{ width: '100%' }} size={12}>
                <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                  自动记录每次超管修改技能包、回复模板及全局配置的时间、操作人与变更明细。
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

      {/* 技能包新增 / 编辑弹窗 */}
      <Modal
        title={editingPkg ? `编辑技能包：${editingPkg.name}` : '新增技能包'}
        open={pkgModalOpen}
        onOk={handleSavePkg}
        onCancel={() => setPkgModalOpen(false)}
        confirmLoading={savingPkg}
        width={760}
        okText="保存"
        cancelText="取消"
        destroyOnHidden
      >
        <Form form={pkgForm} layout="vertical" style={{ marginTop: 12 }}>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                name="name"
                label="技能包名称"
                rules={[{ required: true, message: '请填写技能包名称' }]}
              >
                <Input placeholder="例如：独立接单基础包" maxLength={100} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="stage"
                label="所属阶段"
                rules={[{ required: true, message: '请选择或填写所属阶段' }]}
              >
                <AutoComplete
                  options={STAGE_SUGGESTIONS}
                  placeholder="例如：阶段二：起步接单"
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                name="targetAudience"
                label="适用对象"
                rules={[{ required: true, message: '请填写适用对象' }]}
              >
                <Input placeholder="例如：刚准备单干或刚开始接单的独立美甲师" maxLength={200} />
              </Form.Item>
            </Col>
            <Col xs={12} md={6}>
              <Form.Item
                name="price"
                label="现价"
                rules={[{ required: true, message: '请填写价格' }]}
              >
                <Input placeholder="例如：¥19.9" maxLength={40} />
              </Form.Item>
            </Col>
            <Col xs={12} md={6}>
              <Form.Item name="originalPrice" label="原价（选填）">
                <Input placeholder="例如：¥99" maxLength={40} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="description"
            label="技能包说明"
            rules={[{ required: true, message: '请填写技能包说明' }]}
          >
            <Input.TextArea
              rows={3}
              placeholder="介绍该技能包包含的核心能力、交付形式与更新权益"
              maxLength={2000}
            />
          </Form.Item>

          <Form.Item label="首图（展示在官网卡片与交付页顶部）">
            <Space align="start" wrap>
              <Form.Item name="coverImageUrl" noStyle>
                <Input placeholder="上传首图或粘贴图片 URL" style={{ width: 420 }} />
              </Form.Item>
              <Upload {...createPkgUploadProps('coverImageUrl')}>
                <Button
                  icon={<UploadOutlined />}
                  loading={uploadingPkgField === 'coverImageUrl'}
                >
                  上传首图
                </Button>
              </Upload>
            </Space>
            {watchedPkg?.coverImageUrl && (
              <div style={{ marginTop: 8 }}>
                <Image
                  src={watchedPkg.coverImageUrl}
                  width={144}
                  height={90}
                  style={{ objectFit: 'cover', borderRadius: 8, border: '1px solid var(--nb-line)' }}
                />
              </div>
            )}
          </Form.Item>

          <Divider titlePlacement="start">交付资产（仅在有效的专属交付页可见，官网公开页绝不下发）</Divider>
          <Form.Item name="deliveryUrl" label="交付导入链接">
            <Input placeholder="粘贴豆包技能分享链接" maxLength={1000} />
          </Form.Item>

          <Form.Item label="交付二维码图片">
            <Space align="start" wrap>
              <Form.Item name="deliveryQrUrl" noStyle>
                <Input placeholder="上传技能导入二维码或粘贴 URL" style={{ width: 420 }} />
              </Form.Item>
              <Upload {...createPkgUploadProps('deliveryQrUrl')}>
                <Button
                  icon={<UploadOutlined />}
                  loading={uploadingPkgField === 'deliveryQrUrl'}
                >
                  上传二维码
                </Button>
              </Upload>
            </Space>
            {watchedPkg?.deliveryQrUrl && (
              <div style={{ marginTop: 8 }}>
                <Image
                  src={watchedPkg.deliveryQrUrl}
                  width={108}
                  height={108}
                  style={{ objectFit: 'cover', borderRadius: 8, border: '1px solid var(--nb-line)' }}
                />
              </div>
            )}
          </Form.Item>

          <Form.Item
            name="installGuide"
            label="安装说明（交付页自动带出，每行一步）"
          >
            <Input.TextArea
              rows={4}
              placeholder={'例如：\n手机扫码或点击上方导入链接打开豆包 App\n确认导入「OnlyNail AI助手」后进入「我的技能」\n随便发送一句话完成约 1 分钟接单评估即可开始使用'}
              maxLength={4000}
            />
          </Form.Item>

          <Divider titlePlacement="start">购买入口与上架设置</Divider>
          <Form.Item name="xianyuUrl" label="闲鱼购买链接（选填）">
            <Input placeholder="留空时官网按钮自动降级为联系官方二维码" maxLength={1000} />
          </Form.Item>

          <Row gutter={16}>
            <Col xs={12} md={8}>
              <Form.Item name="sortOrder" label="排序权重（越小越靠前）">
                <InputNumber min={0} max={9999} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={12} md={8}>
              <Form.Item name="isListed" label="上下架状态" valuePropName="checked">
                <Switch checkedChildren="上架展示" unCheckedChildren="下架隐藏" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* 自动回复模板新增 / 编辑弹窗 */}
      <Modal
        title={editingTpl ? `编辑模板：${editingTpl.title}` : '新增自动回复模板'}
        open={tplModalOpen}
        onOk={handleSaveTpl}
        onCancel={() => setTplModalOpen(false)}
        confirmLoading={savingTpl}
        width={680}
        okText="保存"
        cancelText="取消"
        destroyOnHidden
      >
        <Form form={tplForm} layout="vertical" style={{ marginTop: 12 }}>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                name="title"
                label="模板标题"
                rules={[{ required: true, message: '请填写模板标题' }]}
              >
                <Input placeholder="例如：闲鱼拍下自动发货话术" maxLength={100} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="scene"
                label="适用场景"
                rules={[{ required: true, message: '请选择或填写适用场景' }]}
              >
                <AutoComplete
                  options={REPLY_SCENE_SUGGESTIONS}
                  placeholder="例如：闲鱼拍下自动发货"
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item name="packageId" label="关联技能包（选填）">
                <Select
                  allowClear
                  placeholder="留空表示通用模板"
                  options={packages.map((p) => ({
                    value: p.id,
                    label: `[${p.stage}] ${p.name}`,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="triggerKeywords" label="触发关键词 / 备注（选填）">
                <Input placeholder="例如：怎么买, 拍下了, 发货" maxLength={300} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="content"
            label="自动回复正文"
            extra="支持占位符：{{技能包名称}}、{{交付链接}}、{{有效期}}"
            rules={[{ required: true, message: '请填写自动回复正文' }]}
          >
            <Input.TextArea
              rows={6}
              placeholder={'例如：\n感谢拍下「{{技能包名称}}」～\n这是你的专属交付链接：{{交付链接}}\n注意：{{有效期}}，请尽快在手机端打开扫码导入豆包，导入后即可长期使用！'}
              maxLength={4000}
            />
          </Form.Item>

          <Row gutter={16}>
            <Col xs={12} md={8}>
              <Form.Item name="sortOrder" label="排序权重（越小越靠前）">
                <InputNumber min={0} max={9999} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={12} md={8}>
              <Form.Item name="isActive" label="启用状态" valuePropName="checked">
                <Switch checkedChildren="启用" unCheckedChildren="停用" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </Card>
  );
};

export default AssistantAdmin;
