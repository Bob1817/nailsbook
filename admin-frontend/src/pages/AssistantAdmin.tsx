import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Alert,
  AutoComplete,
  Badge,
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
  Statistic,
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
  AuditOutlined,
  CopyOutlined,
  CrownOutlined,
  DeleteOutlined,
  EditOutlined,
  FolderOpenOutlined,
  HistoryOutlined,
  LinkOutlined,
  MessageOutlined,
  PlusOutlined,
  ReloadOutlined,
  RollbackOutlined,
  SaveOutlined,
  SettingOutlined,
  ShoppingCartOutlined,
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
  type AssistantOrderItem,
  type AssistantOrdersSummary,
  type AssistantSkillPackageItem,
  type AssistantSkillPackagePayload,
  type DeliveryLinkStatus,
  type RegistryImportDiffItem,
  type RegistryImportPreviewResponse,
  type RegistrySkillInput,
} from '../services/assistantAdmin';
import AssistantExternalClaimsTab from '../components/AssistantExternalClaimsTab';
import AssistantPendingGiftVipsTab from '../components/AssistantPendingGiftVipsTab';
import AssistantMaterialsTab from '../components/AssistantMaterialsTab';

const RELEASE_STATUS_TAG_MAP: Record<string, { color: string; label: string }> = {
  synced: { color: 'green', label: '已更新' },
  pending_release: { color: 'orange', label: '已改待更新' },
  needs_enrichment: { color: 'gold', label: '偏薄待补' },
};

const IMPORT_ACTION_TAG_MAP: Record<RegistryImportDiffItem['action'], { color: string; label: string }> = {
  create: { color: 'blue', label: '新增' },
  update: { color: 'green', label: '更新' },
  skip: { color: 'default', label: '跳过' },
  warning: { color: 'orange', label: '警告(降级)' },
  error: { color: 'red', label: '错误' },
};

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
  xiaohongshuUrl: string;
  douyinUrl: string;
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

const ORDER_STATUS_TAG_MAP: Record<string, { color: string; label: string }> = {
  pending: { color: 'default', label: '待支付' },
  paid: { color: 'green', label: '已支付' },
  refund_pending: { color: 'orange', label: '待处理退款' },
  refunded: { color: 'purple', label: '已原路退款' },
  closed: { color: 'default', label: '已关闭' },
  failed: { color: 'red', label: '下单失败' },
};

export type AssistantAdminSection =
  | 'packages'
  | 'materials'
  | 'orders'
  | 'claims'
  | 'pending-vips'
  | 'delivery'
  | 'settings';

interface AssistantAdminProps {
  section?: AssistantAdminSection;
}

const SECTION_TITLES: Record<AssistantAdminSection, string> = {
  packages: '技能包管理',
  materials: '物料与资料库',
  orders: '订单与退款',
  claims: '外部订单审核',
  'pending-vips': '待发会员登记',
  delivery: '专属交付链接',
  settings: '话术与全局配置',
};

const SETTINGS_SUB_TABS = new Set(['templates', 'config', 'logs']);

const VALID_ASSISTANT_TABS = new Set([
  'orders',
  'claims',
  'pending-vips',
  'packages',
  'materials',
  'delivery',
  'templates',
  'config',
  'logs',
]);

const AssistantAdmin: React.FC<AssistantAdminProps> = ({ section }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const resolveInitialTab = () => {
    const tabParam = searchParams.get('tab');
    if (section === 'settings') {
      return tabParam && SETTINGS_SUB_TABS.has(tabParam) ? tabParam : 'templates';
    }
    if (section) {
      return section;
    }
    return tabParam && VALID_ASSISTANT_TABS.has(tabParam) ? tabParam : 'packages';
  };
  const [activeTab, setActiveTab] = useState(resolveInitialTab);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (section === 'settings') {
      const next = tabParam && SETTINGS_SUB_TABS.has(tabParam) ? tabParam : 'templates';
      setActiveTab((prev) => (SETTINGS_SUB_TABS.has(prev) && !tabParam ? prev : next));
      return;
    }
    if (section) {
      setActiveTab(section);
      return;
    }
    if (tabParam && VALID_ASSISTANT_TABS.has(tabParam) && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [section, searchParams]);

  // 技能包状态
  const [packages, setPackages] = useState<AssistantSkillPackageItem[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState<AssistantSkillPackageItem | null>(null);
  const [savingPkg, setSavingPkg] = useState(false);
  const [uploadingPkgField, setUploadingPkgField] = useState<string | null>(null);
  const [pkgForm] = Form.useForm<
    AssistantSkillPackagePayload & {
      implementedFeaturesText?: string;
      pendingFeaturesText?: string;
      changelogText?: string;
    }
  >();
  const watchedPkg = Form.useWatch([], pkgForm);

  // registry.json 批量增量导入状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importSkills, setImportSkills] = useState<RegistrySkillInput[]>([]);
  const [importPreview, setImportPreview] = useState<RegistryImportPreviewResponse | null>(null);
  const [importSelectedCodes, setImportSelectedCodes] = useState<React.Key[]>([]);
  const [importAllowDowngrade, setImportAllowDowngrade] = useState(false);
  const [loadingImportPreview, setLoadingImportPreview] = useState(false);
  const [confirmingImport, setConfirmingImport] = useState(false);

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
  const [quickGeneratingPkgId, setQuickGeneratingPkgId] = useState<number | null>(null);
  const [regeneratingLinkId, setRegeneratingLinkId] = useState<number | null>(null);
  const [lastCreatedLink, setLastCreatedLink] = useState<{
    url: string;
    packageName: string;
    version?: string;
    autoReplyText?: string;
  } | null>(null);
  const [deliveryForm] = Form.useForm<{
    targetKey: string;
    orderNote?: string;
  }>();

  // 修改记录状态
  const [changeLogs, setChangeLogs] = useState<AssistantChangeLogItem[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // 微信支付订单与退款状态
  const [orders, setOrders] = useState<AssistantOrderItem[]>([]);
  const [ordersSummary, setOrdersSummary] = useState<AssistantOrdersSummary>({
    paidCount: 0,
    paidRevenueCents: 0,
    pendingRefundCount: 0,
    refundedCount: 0,
  });
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [orderKeyword, setOrderKeyword] = useState<string>('');
  const [refundModalOrder, setRefundModalOrder] = useState<AssistantOrderItem | null>(null);
  const [refundReasonInput, setRefundReasonInput] = useState<string>('');
  const [refundingOrder, setRefundingOrder] = useState(false);
  const [pendingExternalClaimsCount, setPendingExternalClaimsCount] = useState<number>(0);
  const [pendingGiftVipsCount, setPendingGiftVipsCount] = useState<number>(0);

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
        xiaohongshuUrl: data.xiaohongshuUrl || '',
        douyinUrl: data.douyinUrl || '',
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

  const loadOrders = async (statusOverride?: string, keywordOverride?: string) => {
    setLoadingOrders(true);
    try {
      const statusVal = statusOverride ?? orderStatusFilter;
      const keywordVal = keywordOverride ?? orderKeyword;
      const res = await assistantAdminApi.listOrders({
        status: statusVal === 'all' ? undefined : statusVal,
        keyword: keywordVal.trim() || undefined,
        limit: 100,
      });
      setOrders(res.items || []);
      if (res.summary) setOrdersSummary(res.summary);
    } catch (err: any) {
      message.error(err?.response?.data?.message || '加载订单列表失败');
    } finally {
      setLoadingOrders(false);
    }
  };

  const handleConfirmAdminRefund = async () => {
    if (!refundModalOrder) return;
    setRefundingOrder(true);
    try {
      const res = await assistantAdminApi.refundOrder(
        refundModalOrder.id,
        refundReasonInput,
      );
      message.success(
        `订单 ${res.orderNo} 已发起微信原路退款（退款单号：${res.refundNo}）`,
      );
      setRefundModalOrder(null);
      setRefundReasonInput('');
      await Promise.all([loadOrders(), loadDeliveryLinks(), loadChangeLogs()]);
    } catch (err: any) {
      message.error(err?.response?.data?.message || '执行原路退款失败');
    } finally {
      setRefundingOrder(false);
    }
  };

  useEffect(() => {
    loadPackages();
    loadTemplates();
    loadConfig();
    loadDeliveryLinks();
    loadChangeLogs();
    loadOrders();
  }, []);

  // ==================== 技能包 CRUD ====================

  const openCreatePkgModal = () => {
    setEditingPkg(null);
    pkgForm.resetFields();
    pkgForm.setFieldsValue({
      version: '1.0.0',
      releaseStatus: 'synced',
      isListed: true,
      sortOrder: packages.length * 10,
    });
    setPkgModalOpen(true);
  };

  const openEditPkgModal = (record: AssistantSkillPackageItem) => {
    setEditingPkg(record);
    pkgForm.setFieldsValue({
      skillCode: record.skillCode || '',
      name: record.name,
      version: record.version || 'v1.0',
      stage: record.stage,
      targetAudience: record.targetAudience,
      price: record.price,
      originalPrice: record.originalPrice || '',
      description: record.description,
      coverImageUrl: record.coverImageUrl || '',
      deliveryQrUrl: record.deliveryQrUrl || '',
      deliveryUrl: record.deliveryUrl || '',
      workbuddyUrl: record.workbuddyUrl || '',
      installGuide: record.installGuide || '',
      xianyuUrl: record.xianyuUrl || '',
      xiaohongshuUrl: record.xiaohongshuUrl || '',
      douyinUrl: record.douyinUrl || '',
      releaseStatus: record.releaseStatus || 'synced',
      updateFreq: record.updateFreq || '',
      implementedFeaturesText: (record.implementedFeatures || []).join('\n'),
      pendingFeaturesText: (record.pendingFeatures || []).join('\n'),
      changelogText: (record.changelog || []).join('\n'),
      releaseNotes: '',
      isListed: record.isListed,
      sortOrder: record.sortOrder,
    });
    setPkgModalOpen(true);
  };

  const handleSavePkg = async () => {
    try {
      const values = await pkgForm.validateFields();
      setSavingPkg(true);
      const splitLines = (raw?: string) =>
        String(raw || '')
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean);
      const payload: AssistantSkillPackagePayload = {
        skillCode: values.skillCode?.trim() || undefined,
        name: values.name.trim(),
        version: values.version?.trim() || 'v1.0',
        stage: values.stage.trim(),
        targetAudience: values.targetAudience.trim(),
        price: values.price.trim(),
        originalPrice: values.originalPrice?.trim() || '',
        description: values.description.trim(),
        coverImageUrl: values.coverImageUrl?.trim() || '',
        deliveryQrUrl: values.deliveryQrUrl?.trim() || '',
        deliveryUrl: values.deliveryUrl?.trim() || '',
        workbuddyUrl: values.workbuddyUrl?.trim() || '',
        installGuide: values.installGuide?.trim() || '',
        xianyuUrl: values.xianyuUrl?.trim() || '',
        xiaohongshuUrl: values.xiaohongshuUrl?.trim() || '',
        douyinUrl: values.douyinUrl?.trim() || '',
        releaseStatus: values.releaseStatus || 'synced',
        updateFreq: values.updateFreq?.trim() || '',
        implementedFeatures: splitLines(values.implementedFeaturesText),
        pendingFeatures: splitLines(values.pendingFeaturesText),
        changelog: splitLines(values.changelogText),
        releaseNotes: values.releaseNotes?.trim() || undefined,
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

  const handleRegistryFileUpload: UploadProps['beforeUpload'] = async (file) => {
    setLoadingImportPreview(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { skills?: RegistrySkillInput[] } | RegistrySkillInput[];
      const skills = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.skills) ? parsed.skills : [];
      if (skills.length === 0) {
        message.error('未在 JSON 中找到 skills 数组');
        return false;
      }
      const preview = await assistantAdminApi.previewRegistryImport(skills);
      setImportSkills(skills);
      setImportPreview(preview);
      setImportAllowDowngrade(false);
      setImportSelectedCodes(
        preview.items
          .filter((item) => item.action === 'create' || item.action === 'update')
          .map((item) => item.skillCode),
      );
      setImportModalOpen(true);
    } catch (err: any) {
      message.error(err?.response?.data?.message || err?.message || '解析 registry.json 失败');
    } finally {
      setLoadingImportPreview(false);
    }
    return false;
  };

  const handleConfirmRegistryImport = async () => {
    if (importSkills.length === 0) return;
    setConfirmingImport(true);
    try {
      const res = await assistantAdminApi.confirmRegistryImport({
        skills: importSkills,
        selectedSkillCodes: importSelectedCodes.map(String),
        allowDowngrade: importAllowDowngrade,
      });
      message.success(
        `批量导入完成：新增 ${res.createdCount} 个，更新 ${res.updatedCount} 个，跳过 ${res.skippedCount} 个`,
      );
      setImportModalOpen(false);
      setImportPreview(null);
      setImportSkills([]);
      await Promise.all([loadPackages(), loadChangeLogs()]);
    } catch (err: any) {
      message.error(err?.response?.data?.message || '确认导入失败');
    } finally {
      setConfirmingImport(false);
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

  const handleQuickGenerateDeliver = async (pkg: AssistantSkillPackageItem) => {
    if (!pkg.deliveryUrl && !pkg.deliveryQrUrl) {
      message.warning(`请先为「${pkg.name}」配置真实导入源链接（豆包分享链接）`);
      openEditPkgModal(pkg);
      return;
    }
    setQuickGeneratingPkgId(pkg.id);
    try {
      const created = await assistantAdminApi.createDeliveryLink({
        packageId: pkg.id,
        expiresInHours: 4,
        maxOpens: 3,
      });
      const fullUrl = created.deliveryUrl || `${WEBSITE_ORIGIN}${created.path}`;
      const pkgLabel = created.skillPackage?.name || created.packageName || pkg.name;
      setLastCreatedLink({
        url: fullUrl,
        packageName: pkgLabel,
        version: created.sourceVersionSnapshot || pkg.version || 'v1.0',
        autoReplyText: created.autoReplyText,
      });
      await copyText(fullUrl, `已一键生成并复制「${pkgLabel}」专属交付链接（4小时/3次有效）`);
      deliveryForm.setFieldsValue({ targetKey: `pkg:${pkg.id}` });
      if (section) {
        navigate('/admin/assistant/delivery');
      } else {
        setActiveTab('delivery');
      }
      await loadDeliveryLinks();
    } catch (err: any) {
      message.error(err?.response?.data?.message || '一键生成交付链接失败');
    } finally {
      setQuickGeneratingPkgId(null);
    }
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
    const versionLabel = linkedPkg?.version || lastCreatedLink?.version || 'v1.0';
    const deliverUrl = lastCreatedLink?.url || `${WEBSITE_ORIGIN}/assistant`;
    const expiresLabel = '4 小时内有效（最多打开 3 次）';
    return tpl.content
      .replace(/\{deliver_url\}/g, deliverUrl)
      .replace(/\{package_name\}/g, pkgLabel)
      .replace(/\{version\}/g, versionLabel)
      .replace(/\{expires_in\}/g, expiresLabel)
      .replace(/\{\{技能包名称\}\}/g, pkgLabel)
      .replace(/\{\{交付链接\}\}/g, deliverUrl)
      .replace(/\{\{有效期\}\}/g, expiresLabel);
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
        xiaohongshuUrl: values.xiaohongshuUrl?.trim() || '',
        douyinUrl: values.douyinUrl?.trim() || '',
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
      const fullUrl = created.deliveryUrl || `${WEBSITE_ORIGIN}${created.path}`;
      const pkgLabel =
        created.skillPackage?.name ||
        created.packageName ||
        (created.tier === 'pro' ? '进阶版' : '基础版');

      setLastCreatedLink({
        url: fullUrl,
        packageName: pkgLabel,
        version: created.sourceVersionSnapshot || created.skillPackage?.version || 'v1.0',
        autoReplyText: created.autoReplyText,
      });
      deliveryForm.resetFields(['orderNote']);
      await copyText(fullUrl, `已为「${pkgLabel}」生成并复制专属交付链接（4 小时有效，最多打开 3 次）`);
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

  const handleRegenerateLink = async (id: number) => {
    setRegeneratingLinkId(id);
    try {
      const created = await assistantAdminApi.regenerateDeliveryLink(id);
      const fullUrl = created.deliveryUrl || `${WEBSITE_ORIGIN}${created.path}`;
      const pkgLabel =
        created.skillPackage?.name ||
        created.packageName ||
        (created.tier === 'pro' ? '进阶版' : '基础版');
      setLastCreatedLink({
        url: fullUrl,
        packageName: pkgLabel,
        version: created.sourceVersionSnapshot || created.skillPackage?.version || 'v1.0',
        autoReplyText: created.autoReplyText,
      });
      await copyText(fullUrl, `已为「${pkgLabel}」重新生成并复制新交付链接（旧链接已作废）`);
      await Promise.all([loadDeliveryLinks(), loadChangeLogs()]);
    } catch (err: any) {
      message.error(err?.response?.data?.message || '重新生成失败');
    } finally {
      setRegeneratingLinkId(null);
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
      width: 240,
      render: (name: string, record) => {
        const statusMeta = RELEASE_STATUS_TAG_MAP[record.releaseStatus || 'synced'] || {
          color: 'default',
          label: record.releaseStatus || '已更新',
        };
        return (
          <Space direction="vertical" size={2}>
            <Space size={6} wrap>
              <Text strong>{name}</Text>
              <Tag>{record.version || 'v1.0'}</Tag>
              <Tag color={statusMeta.color}>{statusMeta.label}</Tag>
            </Space>
            <Space size={6} wrap>
              {record.skillCode && (
                <Text code style={{ fontSize: 11 }}>
                  {record.skillCode}
                </Text>
              )}
              {record.updateFreq && (
                <Text type="secondary" style={{ fontSize: 11 }}>
                  {record.updateFreq}
                </Text>
              )}
            </Space>
            <Text type="secondary" style={{ fontSize: 12 }}>
              对象：{record.targetAudience}
              {(record.implementedFeatures?.length || 0) > 0
                ? ` · 已实现 ${record.implementedFeatures!.length} 项`
                : ''}
              {(record.pendingFeatures?.length || 0) > 0
                ? ` / 待更新 ${record.pendingFeatures!.length} 项`
                : ''}
            </Text>
          </Space>
        );
      },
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
      title: '源链接 & 交付配置',
      key: 'deliveryAssets',
      width: 210,
      render: (_: unknown, record) => (
        <Space size={4} wrap>
          <Tag color={record.deliveryUrl ? 'green' : 'orange'}>
            {record.deliveryUrl ? '已配源链接' : '未配源链接'}
          </Tag>
          <Tag color={record.deliveryUrl ? 'blue' : record.deliveryQrUrl ? 'green' : 'default'}>
            {record.deliveryUrl ? '自动生成二维码' : record.deliveryQrUrl ? '自定义二维码' : '无二维码'}
          </Tag>
          <Tag color={record.installGuide ? 'blue' : 'default'}>
            {record.installGuide ? '专属安装说明' : '默认说明'}
          </Tag>
          <Tag color={record.xianyuUrl ? 'gold' : 'default'}>
            {record.xianyuUrl ? '已配闲鱼' : '用全局闲鱼'}
          </Tag>
          {record.xiaohongshuUrl && <Tag color="red">已配小红书</Tag>}
          {record.douyinUrl && <Tag color="geekblue">已配抖音</Tag>}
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
      width: 250,
      render: (_: unknown, record) => (
        <Space size="small" wrap>
          <Button
            size="small"
            type="primary"
            ghost
            icon={<LinkOutlined />}
            loading={quickGeneratingPkgId === record.id}
            onClick={() => handleQuickGenerateDeliver(record)}
          >
            一键生成链接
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
      title: '生成时间',
      dataIndex: 'createdAt',
      width: 165,
      render: (val: string) => formatDateTime(val),
    },
    {
      title: '技能包 / 版本',
      key: 'packageInfo',
      width: 230,
      render: (_: unknown, record) => {
        const ver = record.sourceVersionSnapshot || record.skillPackage?.version || 'v1.0';
        if (record.skillPackage) {
          return (
            <Space direction="vertical" size={2}>
              <Space size={6} wrap>
                <Text strong>{record.skillPackage.name}</Text>
                <Tag>{ver}</Tag>
              </Space>
              <Tag color="geekblue">{record.skillPackage.stage}</Tag>
            </Space>
          );
        }
        if (record.packageName) {
          return (
            <Space size={6} wrap>
              <Tag color="blue">{record.packageName}</Tag>
              <Tag>{ver}</Tag>
            </Space>
          );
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
      width: 240,
      render: (_: unknown, record) => {
        const fullUrl = record.deliveryUrl || `${WEBSITE_ORIGIN}${record.path}`;
        return (
          <Space size="small" wrap>
            <Button
              size="small"
              icon={<CopyOutlined />}
              onClick={() => copyText(fullUrl, '已复制专属交付链接')}
            >
              复制
            </Button>
            <Popconfirm
              title="确认重新生成新的专属交付链接？"
              description="若当前链接仍有效将自动作废，新链接自动使用该包最新源链接（4 小时/3 次有效）。"
              okText="确认重新生成"
              cancelText="取消"
              onConfirm={() => handleRegenerateLink(record.id)}
            >
              <Button
                size="small"
                icon={<ReloadOutlined />}
                loading={regeneratingLinkId === record.id}
              >
                重新生成
              </Button>
            </Popconfirm>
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

  const orderColumns: ColumnsType<AssistantOrderItem> = [
    {
      title: '订单号 / 下单时间',
      key: 'orderNo',
      width: 210,
      render: (_: unknown, record) => (
        <Space direction="vertical" size={2}>
          <Text code style={{ fontSize: 12 }}>
            {record.orderNo}
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {formatDateTime(record.createdAt)}
          </Text>
        </Space>
      ),
    },
    {
      title: '技能包 / 版本',
      key: 'pkg',
      width: 200,
      render: (_: unknown, record) => (
        <Space direction="vertical" size={2}>
          <Space size={4} wrap>
            <Text strong>{record.packageName}</Text>
            <Tag>{record.packageVersion || 'v1.0'}</Tag>
          </Space>
          {record.stage && <Tag color="geekblue">{record.stage}</Tag>}
        </Space>
      ),
    },
    {
      title: '买家手机号',
      dataIndex: 'phone',
      width: 125,
      render: (val: string) => <Text copyable>{val}</Text>,
    },
    {
      title: '金额 / 方式',
      key: 'amount',
      width: 110,
      render: (_: unknown, record) => (
        <Space direction="vertical" size={2}>
          <Text strong>¥{record.amount.toFixed(2)}</Text>
          <Text type="secondary" style={{ fontSize: 11 }}>
            微信 {record.tradeType === 'h5' ? 'H5' : 'Native'}
          </Text>
        </Space>
      ),
    },
    {
      title: '订单状态',
      dataIndex: 'status',
      width: 110,
      render: (status: string, record) => {
        const meta = ORDER_STATUS_TAG_MAP[status] || { color: 'default', label: status };
        return (
          <Space direction="vertical" size={2}>
            <Tag color={meta.color}>{meta.label}</Tag>
            {record.paidAt && (
              <Text type="secondary" style={{ fontSize: 11 }}>
                {formatDateTime(record.paidAt).slice(5, 16)}
              </Text>
            )}
          </Space>
        );
      },
    },
    {
      title: '交付链接与打开次数',
      key: 'delivery',
      width: 190,
      render: (_: unknown, record) => {
        if (!record.deliveryLink) return <Text type="secondary">未生成</Text>;
        const linkMeta = STATUS_TAG_MAP[record.deliveryLink.status] || {
          color: 'default',
          label: record.deliveryLink.status,
        };
        return (
          <Space direction="vertical" size={2}>
            <Space size={4}>
              <Tag color={linkMeta.color}>{linkMeta.label}</Tag>
              <Text style={{ fontSize: 12 }}>
                {record.deliveryLink.openCount} / {record.deliveryLink.maxOpens} 次
              </Text>
            </Space>
            <Button
              size="small"
              type="link"
              style={{ padding: 0, height: 'auto' }}
              icon={<CopyOutlined />}
              onClick={() =>
                copyText(record.deliveryLink!.deliveryUrl, '已复制专属交付链接')
              }
            >
              复制链接{record.reissueCount > 0 ? `（重发${record.reissueCount}次）` : ''}
            </Button>
          </Space>
        );
      },
    },
    {
      title: '短信发货',
      key: 'sms',
      width: 120,
      render: (_: unknown, record) => {
        if (record.smsSentAt) {
          return <Tag color="green">已发送</Tag>;
        }
        if (record.smsError) {
          return (
            <Tag color="orange" title={record.smsError}>
              未送达
            </Tag>
          );
        }
        return <Text type="secondary">-</Text>;
      },
    },
    {
      title: '退款记录',
      key: 'refundInfo',
      width: 180,
      render: (_: unknown, record) => {
        if (record.status === 'refunded') {
          return (
            <Space direction="vertical" size={2}>
              <Text style={{ fontSize: 12 }}>
                已退 ¥{((record.refundAmountCents || record.amountCents) / 100).toFixed(2)}
              </Text>
              <Text type="secondary" style={{ fontSize: 11 }}>
                {record.refundReason || '-'}（{record.refundedByAdminName || '超管'}）
              </Text>
            </Space>
          );
        }
        if (record.status === 'refund_pending') {
          return (
            <Text type="warning" style={{ fontSize: 12 }}>
              申请原因：{record.refundReason || '用户申请退款'}
            </Text>
          );
        }
        return <Text type="secondary">-</Text>;
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 115,
      fixed: 'right',
      render: (_: unknown, record) => {
        const canRefund = record.status === 'paid' || record.status === 'refund_pending';
        if (!canRefund) return <Text type="secondary">-</Text>;
        return (
          <Button
            size="small"
            danger={record.status === 'refund_pending'}
            type={record.status === 'refund_pending' ? 'primary' : 'default'}
            icon={<RollbackOutlined />}
            onClick={() => {
              setRefundModalOrder(record);
              setRefundReasonInput(
                record.refundReason ||
                  (record.deliveryLink?.openCount === 0
                    ? '未打开交付链接原路退款'
                    : '客服核实原路退款'),
              );
            }}
          >
            原路退款
          </Button>
        );
      },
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
      title={section ? SECTION_TITLES[section] : '美甲师助手 · 技能包与交付管理'}
      extra={
        activeTab === 'packages' ? (
          <Space>
            <Button icon={<ReloadOutlined />} onClick={loadPackages}>
              刷新
            </Button>
            <Upload
              accept=".json,application/json"
              showUploadList={false}
              beforeUpload={handleRegistryFileUpload}
            >
              <Button icon={<UploadOutlined />} loading={loadingImportPreview}>
                导入 registry.json
              </Button>
            </Upload>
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
        ) : activeTab === 'orders' ? (
          <Button icon={<ReloadOutlined />} onClick={() => loadOrders()}>
            刷新订单
          </Button>
        ) : activeTab === 'claims' || activeTab === 'pending-vips' || activeTab === 'materials' ? null : activeTab === 'delivery' ? (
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
      {(() => {
        const allTabItems = [
          {
            key: 'orders',
            label: (
              <Space size={6}>
                <ShoppingCartOutlined />
                <span>订单与退款</span>
                {ordersSummary.pendingRefundCount > 0 && (
                  <Badge count={ordersSummary.pendingRefundCount} size="small" />
                )}
              </Space>
            ),
            children: (
              <Space direction="vertical" style={{ width: '100%' }} size={16}>
                <Row gutter={16}>
                  <Col xs={12} md={6}>
                    <Card size="small">
                      <Statistic title="已支付订单" value={ordersSummary.paidCount} suffix="笔" />
                    </Card>
                  </Col>
                  <Col xs={12} md={6}>
                    <Card size="small">
                      <Statistic
                        title="有效成交总额"
                        value={ordersSummary.paidRevenueCents / 100}
                        precision={2}
                        prefix="¥"
                      />
                    </Card>
                  </Col>
                  <Col xs={12} md={6}>
                    <Card size="small">
                      <Statistic
                        title="待处理退款"
                        value={ordersSummary.pendingRefundCount}
                        suffix="笔"
                      />
                    </Card>
                  </Col>
                  <Col xs={12} md={6}>
                    <Card size="small">
                      <Statistic
                        title="已完成退款"
                        value={ordersSummary.refundedCount}
                        suffix="笔"
                      />
                    </Card>
                  </Col>
                </Row>

                <Alert
                  type="info"
                  showIcon
                  message="微信支付直购自动发货与原路退款"
                  description="复用美甲师订阅微信支付商户通道。买家支付回调验签成功后自动生成 4 小时/3 次专属交付链接并短信通知；对于未打开交付链接或重复购买的订单，可在此执行微信原路退款并自动作废交付链接。"
                />

                <Space wrap>
                  <Select
                    style={{ width: 150 }}
                    value={orderStatusFilter}
                    onChange={(val) => {
                      setOrderStatusFilter(val);
                      loadOrders(val, orderKeyword);
                    }}
                    options={[
                      { value: 'all', label: '全部状态' },
                      { value: 'paid', label: '已支付' },
                      { value: 'refund_pending', label: '待处理退款' },
                      { value: 'refunded', label: '已原路退款' },
                      { value: 'pending', label: '待支付' },
                      { value: 'closed', label: '已关闭' },
                    ]}
                  />
                  <Input.Search
                    style={{ width: 280 }}
                    allowClear
                    placeholder="搜索订单号 / 手机号 / 技能包名"
                    value={orderKeyword}
                    onChange={(e) => setOrderKeyword(e.target.value)}
                    onSearch={(val) => loadOrders(orderStatusFilter, val)}
                  />
                </Space>

                <Table
                  rowKey="id"
                  loading={loadingOrders}
                  columns={orderColumns}
                  dataSource={orders}
                  pagination={{ pageSize: 20 }}
                  scroll={{ x: 1350 }}
                />
              </Space>
            ),
          },
          {
            key: 'claims',
            label: (
              <Space size={6}>
                <AuditOutlined />
                <span>外部订单领取审核</span>
                {pendingExternalClaimsCount > 0 && (
                  <Badge count={pendingExternalClaimsCount} size="small" />
                )}
              </Space>
            ),
            children: (
              <AssistantExternalClaimsTab
                onPendingCountChange={setPendingExternalClaimsCount}
                onApproved={() => {
                  loadDeliveryLinks();
                  loadChangeLogs();
                }}
              />
            ),
          },
          {
            key: 'pending-vips',
            label: (
              <Space size={6}>
                <CrownOutlined />
                <span>待发会员登记</span>
                {pendingGiftVipsCount > 0 && (
                  <Badge count={pendingGiftVipsCount} size="small" />
                )}
              </Space>
            ),
            children: (
              <AssistantPendingGiftVipsTab
                onPendingCountChange={setPendingGiftVipsCount}
                onChanged={() => {
                  loadChangeLogs();
                }}
              />
            ),
          },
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
            key: 'materials',
            label: (
              <span>
                <FolderOpenOutlined /> 物料与资料库
              </span>
            ),
            children: (
              <AssistantMaterialsTab
                onChanged={() => {
                  loadPackages();
                  loadChangeLogs();
                }}
              />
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
                      message={`已为「${lastCreatedLink.packageName}」（${lastCreatedLink.version || 'v1.0'}）生成专属交付链接`}
                      description={
                        <Space direction="vertical" size={8} style={{ width: '100%' }}>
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
                              复制专属链接
                            </Button>
                            {lastCreatedLink.autoReplyText && (
                              <Button
                                size="small"
                                icon={<MessageOutlined />}
                                onClick={() =>
                                  copyText(
                                    lastCreatedLink.autoReplyText!,
                                    '已复制闲鱼发货文案（已自动替换 {deliver_url}）',
                                  )
                                }
                              >
                                复制发货文案
                              </Button>
                            )}
                          </Space>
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
                  scroll={{ x: 1020 }}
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
                  message="闲鱼自动发货文案支持 {deliver_url} 变量自动替换"
                  description="正文中预留 {deliver_url}（专属交付链接）、{package_name}（技能包名）、{version}（版本号）、{expires_in}（有效期说明），同时兼容 {{交付链接}} / {{技能包名称}} / {{有效期}}。生成交付链接或订单自动触发后将自动替换为买家专属限时链接。"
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

                  <Divider titlePlacement="start">购买入口与官方联系方式（配置后官网点击直达对应平台）</Divider>
                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item name="xianyuUrl" label="闲鱼总入口链接（全局兜底）">
                        <Input placeholder="填写后官网点击直接打开闲鱼；留空则隐藏闲鱼入口" maxLength={1000} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item name="xiaohongshuUrl" label="小红书主页 / 店铺链接（全局兜底）">
                        <Input placeholder="填写后官网点击直接打开小红书；留空则隐藏小红书入口" maxLength={1000} />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item name="douyinUrl" label="抖音主页 / 橱窗链接（全局兜底）">
                        <Input placeholder="填写后官网点击直接打开抖音；留空则隐藏抖音入口" maxLength={1000} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item name="cozeUrl" label="扣子总入口链接">
                        <Input placeholder="选填，扣子官方链接" maxLength={1000} />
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
        ];
        if (section && section !== 'settings') {
          return allTabItems.find((item) => item.key === section)?.children ?? null;
        }
        if (section === 'settings') {
          return (
            <Tabs
              activeKey={SETTINGS_SUB_TABS.has(activeTab) ? activeTab : 'templates'}
              onChange={setActiveTab}
              items={allTabItems.filter((item) => SETTINGS_SUB_TABS.has(item.key))}
            />
          );
        }
        return (
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={allTabItems}
          />
        );
      })()}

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
            <Col xs={24} md={10}>
              <Form.Item
                name="name"
                label="技能包名称"
                rules={[{ required: true, message: '请填写技能包名称' }]}
              >
                <Input placeholder="例如：独立接单基础包" maxLength={100} />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item name="version" label="版本号">
                <Input placeholder="v1.0" maxLength={40} />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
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

          <Divider titlePlacement="start">真实源链接配置（仅后台可见，公开页绝不下发，支持自动轮换）</Divider>
          <Form.Item
            name="deliveryUrl"
            label="真实导入源链接（豆包分享链接）"
            extra="每个技能包配置一次即可。交付页将自动由源链接生成导入二维码与一键导入按钮；后续更新源链接时，新生成的交付链接自动使用新源链接，旧交付链接按原过期规则失效。"
          >
            <Input placeholder="粘贴豆包技能真实分享链接" maxLength={1000} />
          </Form.Item>

          <Form.Item
            label="自定义二维码图片（选填，留空则交付页自动由源链接生成）"
          >
            <Space align="start" wrap>
              <Form.Item name="deliveryQrUrl" noStyle>
                <Input placeholder="留空自动生成；如需覆盖可上传二维码图片或粘贴 URL" style={{ width: 420 }} />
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

          <Divider titlePlacement="start">版本看板与功能清单（仅公开「已实现功能」与「更新日志」）</Divider>
          <Row gutter={16}>
            <Col xs={24} md={8}>
              <Form.Item name="skillCode" label="技能包标识（skillCode）">
                <Input placeholder="例如：onlynail-quote" maxLength={80} />
              </Form.Item>
            </Col>
            <Col xs={12} md={8}>
              <Form.Item name="releaseStatus" label="发布状态（仅后台可见）">
                <Select
                  options={[
                    { value: 'synced', label: '已更新' },
                    { value: 'pending_release', label: '已改待更新' },
                    { value: 'needs_enrichment', label: '偏薄待补' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={12} md={8}>
              <Form.Item name="updateFreq" label="更新频率（选填）">
                <Input placeholder="例如：高频迭代 / 中频 / 低频稳定" maxLength={40} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="workbuddyUrl" label="WorkBuddy 市场链接（选填，仅后台与交付可见）">
            <Input placeholder="粘贴 WorkBuddy 上架链接" maxLength={1000} />
          </Form.Item>

          <Form.Item
            name="implementedFeaturesText"
            label="已实现功能（每行一条，官网卡片公开展示）"
          >
            <Input.TextArea rows={4} placeholder="每行填写一项当前已实现并可交付的功能点" />
          </Form.Item>

          <Form.Item
            name="pendingFeaturesText"
            label="待更新功能（每行一条，仅后台可见，绝不在官网展示）"
          >
            <Input.TextArea rows={3} placeholder="每行填写一项计划优化或待上线的事项" />
          </Form.Item>

          <Form.Item
            name="changelogText"
            label="更新日志（每行一条，最新版本放第一行，官网公开展示）"
          >
            <Input.TextArea rows={3} placeholder="例如：v2.0.0（2026-12-25）：完成图片报价拆解升级" />
          </Form.Item>

          <Form.Item
            name="releaseNotes"
            label="本次版本快照说明（选填，填写或升版时自动写入版本历史）"
          >
            <Input placeholder="例如：修复多图识别并补充 CSV 导出指引" maxLength={500} />
          </Form.Item>

          {editingPkg?.versionHistories && editingPkg.versionHistories.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                历史版本快照（最近 {editingPkg.versionHistories.length} 条）
              </Text>
              <Table
                size="small"
                rowKey="id"
                pagination={false}
                dataSource={editingPkg.versionHistories}
                columns={[
                  { title: '版本', dataIndex: 'version', width: 90, render: (v: string) => <Tag>{v}</Tag> },
                  { title: '说明', dataIndex: 'releaseNotes', ellipsis: true },
                  {
                    title: '时间',
                    dataIndex: 'publishedAt',
                    width: 155,
                    render: (val: string) => formatDateTime(val),
                  },
                ]}
              />
            </div>
          )}

          <Divider titlePlacement="start">购买入口与上架设置（填写后官网点击直达；留空自动复用全局链接）</Divider>
          <Form.Item name="xianyuUrl" label="闲鱼购买链接（选填，留空用全局链接）">
            <Input placeholder="粘贴本技能包专属闲鱼商品链接，留空自动复用全局闲鱼链接" maxLength={1000} />
          </Form.Item>
          <Form.Item name="xiaohongshuUrl" label="小红书购买 / 笔记链接（选填，留空用全局链接）">
            <Input placeholder="粘贴本技能包专属小红书商品或笔记链接，留空自动复用全局小红书链接" maxLength={1000} />
          </Form.Item>
          <Form.Item name="douyinUrl" label="抖音购买 / 橱窗链接（选填，留空用全局链接）">
            <Input placeholder="粘贴本技能包专属抖音商品或视频链接，留空自动复用全局抖音链接" maxLength={1000} />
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
            extra="预留变量：{deliver_url}（专属交付链接）、{package_name}（包名）、{version}（版本）、{expires_in}（有效期），兼容 {{交付链接}}"
            rules={[{ required: true, message: '请填写自动回复正文' }]}
          >
            <Input.TextArea
              rows={6}
              placeholder={'例如：\n感谢拍下「{package_name}」（{version}）～\n这是你的专属限时交付链接：{deliver_url}\n提示：{expires_in}，请尽快在手机端打开一键导入豆包；过期或超次请联系客服重新获取！'}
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

      {/* 微信支付原路退款确认弹窗 */}
      <Modal
        title={
          refundModalOrder
            ? `确认原路退款：${refundModalOrder.orderNo}`
            : '确认原路退款'
        }
        open={Boolean(refundModalOrder)}
        onOk={handleConfirmAdminRefund}
        onCancel={() => {
          setRefundModalOrder(null);
          setRefundReasonInput('');
        }}
        confirmLoading={refundingOrder}
        okText="确认执行微信原路退款"
        okButtonProps={{ danger: true }}
        cancelText="取消"
        destroyOnHidden
      >
        {refundModalOrder && (
          <Space direction="vertical" style={{ width: '100%' }} size={12}>
            <Alert
              type="warning"
              showIcon
              message={`将向买家微信支付账户原路全额退回 ¥${refundModalOrder.amount.toFixed(2)}`}
              description={`技能包：${refundModalOrder.packageName}（${refundModalOrder.packageVersion || 'v1.0'}）｜ 手机号：${refundModalOrder.phone} ｜ 交付链接打开次数：${refundModalOrder.deliveryLink?.openCount ?? 0} / ${refundModalOrder.deliveryLink?.maxOpens ?? 3} 次。退款成功后交付链接将自动作废。`}
            />
            <div>
              <Text strong>退款原因（将写入微信退款单与操作日志）：</Text>
              <Input.TextArea
                style={{ marginTop: 8 }}
                rows={3}
                maxLength={200}
                value={refundReasonInput}
                onChange={(e) => setRefundReasonInput(e.target.value)}
                placeholder="例如：未打开交付链接原路退款 / 重复购买退一笔"
              />
            </div>
          </Space>
        )}
      </Modal>
      {/* registry.json 批量增量导入差异预览弹窗 */}
      <Modal
        title="批量增量导入 registry.json · 差异预览"
        open={importModalOpen}
        onOk={handleConfirmRegistryImport}
        onCancel={() => setImportModalOpen(false)}
        confirmLoading={confirmingImport}
        okText={`确认导入（已选 ${importSelectedCodes.length} 项）`}
        okButtonProps={{ disabled: importSelectedCodes.length === 0 }}
        cancelText="取消"
        width={920}
        destroyOnHidden
      >
        {importPreview && (
          <Space direction="vertical" style={{ width: '100%' }} size={14}>
            <Row gutter={12}>
              <Col span={4}>
                <Card size="small">
                  <Statistic title="总计" value={importPreview.summary.total} />
                </Card>
              </Col>
              <Col span={4}>
                <Card size="small">
                  <Statistic title="新增" value={importPreview.summary.create} valueStyle={{ color: '#1677ff' }} />
                </Card>
              </Col>
              <Col span={4}>
                <Card size="small">
                  <Statistic title="更新" value={importPreview.summary.update} valueStyle={{ color: '#389e0d' }} />
                </Card>
              </Col>
              <Col span={4}>
                <Card size="small">
                  <Statistic title="跳过" value={importPreview.summary.skip} />
                </Card>
              </Col>
              <Col span={4}>
                <Card size="small">
                  <Statistic title="降级警告" value={importPreview.summary.warning} valueStyle={{ color: '#d46b08' }} />
                </Card>
              </Col>
              <Col span={4}>
                <Card size="small">
                  <Statistic title="错误" value={importPreview.summary.error} valueStyle={{ color: '#cf1322' }} />
                </Card>
              </Col>
            </Row>

            {importPreview.summary.warning > 0 && (
              <Alert
                type="warning"
                showIcon
                message="检测到版本疑似降级的技能包"
                description={
                  <Space>
                    <span>默认跳过降级项以防误覆盖线上高版本。</span>
                    <Switch
                      size="small"
                      checked={importAllowDowngrade}
                      onChange={setImportAllowDowngrade}
                      checkedChildren="允许降级"
                      unCheckedChildren="拦截降级"
                    />
                  </Space>
                }
              />
            )}

            <Table
              size="small"
              rowKey="skillCode"
              pagination={false}
              scroll={{ y: 360 }}
              dataSource={importPreview.items}
              rowSelection={{
                selectedRowKeys: importSelectedCodes,
                onChange: setImportSelectedCodes,
                getCheckboxProps: (record) => ({
                  disabled:
                    record.action === 'error' ||
                    record.action === 'skip' ||
                    (record.action === 'warning' && !importAllowDowngrade),
                }),
              }}
              columns={[
                {
                  title: '动作',
                  dataIndex: 'action',
                  width: 96,
                  render: (action: RegistryImportDiffItem['action']) => {
                    const meta = IMPORT_ACTION_TAG_MAP[action] || { color: 'default', label: action };
                    return <Tag color={meta.color}>{meta.label}</Tag>;
                  },
                },
                {
                  title: '技能包',
                  key: 'name',
                  width: 210,
                  render: (_: unknown, record) => (
                    <Space direction="vertical" size={0}>
                      <Text strong>{record.name}</Text>
                      <Text code style={{ fontSize: 11 }}>{record.skillCode}</Text>
                    </Space>
                  ),
                },
                {
                  title: '版本变更',
                  key: 'version',
                  width: 145,
                  render: (_: unknown, record) =>
                    record.oldVersion ? `${record.oldVersion} → ${record.newVersion}` : `新建 ${record.newVersion}`,
                },
                {
                  title: '变更字段 / 说明',
                  key: 'reason',
                  render: (_: unknown, record) => (
                    <Space direction="vertical" size={2}>
                      <Text style={{ fontSize: 12 }}>{record.reason}</Text>
                      {record.changedFields.length > 0 && (
                        <Text type="secondary" style={{ fontSize: 11 }}>
                          {record.changedFields.join('、')}
                        </Text>
                      )}
                    </Space>
                  ),
                },
              ]}
            />
          </Space>
        )}
      </Modal>
    </Card>
  );
};

export default AssistantAdmin;
