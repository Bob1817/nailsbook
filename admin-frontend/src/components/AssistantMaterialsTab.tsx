import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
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
import type { UploadFile } from 'antd/es/upload/interface';
import {
  CloudUploadOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  EyeOutlined,
  FileExcelOutlined,
  FileImageOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  FileZipOutlined,
  HistoryOutlined,
  Html5Outlined,
  PlusOutlined,
  ReloadOutlined,
  RollbackOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import {
  assistantAdminApi,
  type AssistantMaterialItem,
  type AssistantMaterialPackageBundleInfo,
  type AssistantMaterialPreviewResponse,
} from '../services/assistantAdmin';

const { Text } = Typography;

const STAGE_OPTIONS = [
  { value: 0, label: '00 · 通用必读与随身工具' },
  { value: 1, label: '01 · 阶段一（入门避坑与配胶）' },
  { value: 2, label: '02 · 阶段二（接单报价与防砍价）' },
  { value: 3, label: '03 · 阶段三（开店选址与老客复购）' },
];

const LAYER_OPTIONS = [
  { value: 'industry', label: '行业与市场调研' },
  { value: 'practice', label: '日常实战与经营工具' },
  { value: 'selection', label: '选品与设备装修避坑' },
];

const CONTENT_TYPE_OPTIONS = [
  { value: 'report', label: '调研报告' },
  { value: 'handbook', label: '实操手册' },
  { value: 'calculator', label: '算账表格' },
  { value: 'checklist', label: '避坑清单' },
  { value: 'script', label: '话术文案' },
  { value: 'card', label: '速查图卡' },
  { value: 'tool', label: '互动工具' },
];

const PRIORITY_OPTIONS = [
  { value: 'P0', label: 'P0 · 核心必看' },
  { value: 'P1', label: 'P1 · 进阶推荐' },
  { value: 'P2', label: 'P2 · 拓展选修' },
];

const LAYER_META: Record<string, { label: string; color: string }> = {
  industry: { label: '行业调研', color: 'geekblue' },
  practice: { label: '实战工具', color: 'cyan' },
  selection: { label: '选品避坑', color: 'purple' },
};

const PRIORITY_META: Record<string, { label: string; color: string }> = {
  P0: { label: 'P0 必看', color: 'red' },
  P1: { label: 'P1 推荐', color: 'gold' },
  P2: { label: 'P2 进阶', color: 'default' },
};

const SKU_OPTIONS = [
  { value: 'onlynail-master', label: '全周期三合一完整版' },
  { value: 'onlynail-stage1', label: '阶段01·入门避坑版' },
  { value: 'onlynail-stage2', label: '阶段02·接单提升版' },
  { value: 'onlynail-stage3', label: '阶段03·开店经营版' },
];

const SKU_LABEL_MAP: Record<string, { label: string; color: string }> = {
  'onlynail-master': { label: '三合一', color: 'gold' },
  'onlynail-stage1': { label: '入门版', color: 'green' },
  'onlynail-stage2': { label: '接单版', color: 'volcano' },
  'onlynail-stage3': { label: '开店版', color: 'blue' },
};

const CATEGORY_META: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  pdf: { label: 'PDF 手册', color: 'red', icon: <FilePdfOutlined /> },
  xlsx: { label: 'Excel 表格', color: 'green', icon: <FileExcelOutlined /> },
  image: { label: '手机图卡', color: 'purple', icon: <FileImageOutlined /> },
  html: { label: 'H5 工具', color: 'orange', icon: <Html5Outlined /> },
  text: { label: '文本文档', color: 'default', icon: <FileTextOutlined /> },
  zip: { label: 'ZIP 压缩包', color: 'geekblue', icon: <FileZipOutlined /> },
};

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTime(val?: string | null): string {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface AssistantMaterialsTabProps {
  onChanged?: () => void;
}

const AssistantMaterialsTab: React.FC<AssistantMaterialsTabProps> = ({ onChanged }) => {
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<AssistantMaterialItem[]>([]);
  const [packages, setPackages] = useState<AssistantMaterialPackageBundleInfo[]>([]);
  const [summary, setSummary] = useState({ totalCount: 0, activeCount: 0, totalSizeBytes: 0 });
  const [stageFilter, setStageFilter] = useState<number | 'all'>('all');
  const [layerFilter, setLayerFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [keyword, setKeyword] = useState('');
  const [rebuildingZips, setRebuildingZips] = useState(false);

  // 新增物料弹窗
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createFileList, setCreateFileList] = useState<UploadFile[]>([]);
  const [createForm] = Form.useForm();

  // 编辑元信息弹窗
  const [editItem, setEditItem] = useState<AssistantMaterialItem | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm] = Form.useForm();

  // 上传新版替换弹窗
  const [replaceItem, setReplaceItem] = useState<AssistantMaterialItem | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [replaceFileList, setReplaceFileList] = useState<UploadFile[]>([]);
  const [replaceForm] = Form.useForm();

  // 版本历史与回滚弹窗
  const [historyItem, setHistoryItem] = useState<AssistantMaterialItem | null>(null);
  const [rollingBackId, setRollingBackId] = useState<number | null>(null);

  // 在线预览弹窗
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState<AssistantMaterialPreviewResponse | null>(null);
  const [previewSourceItem, setPreviewSourceItem] = useState<AssistantMaterialItem | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await assistantAdminApi.listMaterials();
      setItems(res.items || []);
      setPackages(res.packages || []);
      setSummary(res.summary || { totalCount: 0, activeCount: 0, totalSizeBytes: 0 });
    } catch (err: any) {
      message.error(err?.response?.data?.message || '加载物料库失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredItems = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return items.filter((item) => {
      if (stageFilter !== 'all' && item.stage !== stageFilter) return false;
      if (layerFilter !== 'all' && (item.layer || 'practice') !== layerFilter) return false;
      if (priorityFilter !== 'all' && (item.priority || 'P1') !== priorityFilter) return false;
      if (!kw) return true;
      return (
        item.code.toLowerCase().includes(kw) ||
        item.title.toLowerCase().includes(kw) ||
        item.fileName.toLowerCase().includes(kw) ||
        (item.summary || '').toLowerCase().includes(kw) ||
        (item.tags || []).some((t) => t.toLowerCase().includes(kw))
      );
    });
  }, [items, stageFilter, layerFilter, priorityFilter, keyword]);

  const handleOpenPreview = async (record: AssistantMaterialItem) => {
    setPreviewSourceItem(record);
    setPreviewOpen(true);
    setPreviewLoading(true);
    setPreviewData(null);
    try {
      const data = await assistantAdminApi.previewMaterial(record.id);
      setPreviewData(data);
    } catch (err: any) {
      message.error(err?.response?.data?.message || '加载在线预览失败');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleCreateSubmit = async () => {
    try {
      const values = await createForm.validateFields();
      const rawFile = createFileList[0]?.originFileObj;
      if (!rawFile) {
        message.warning('请先选择要上传的物料文件');
        return;
      }
      setCreating(true);
      const fd = new FormData();
      fd.append('file', rawFile);
      if (values.code) fd.append('code', values.code.trim());
      if (values.title) fd.append('title', values.title.trim());
      fd.append('stage', String(values.stage ?? 0));
      fd.append('layer', values.layer || 'practice');
      fd.append('contentType', values.contentType || 'handbook');
      fd.append('priority', values.priority || 'P1');
      fd.append('tags', JSON.stringify(values.tags || []));
      if (values.summary) fd.append('summary', values.summary.trim());
      fd.append('packageCodes', JSON.stringify(values.packageCodes || ['onlynail-master']));
      if (values.version) fd.append('version', values.version.trim());
      if (values.releaseNotes) fd.append('releaseNotes', values.releaseNotes.trim());
      fd.append('sortOrder', String(values.sortOrder ?? 0));
      fd.append('isActive', String(values.isActive ?? true));

      await assistantAdminApi.createMaterial(fd);
      message.success('物料上传成功！如需同步到整包下载，请点击「一键重打全部最新 ZIP」');
      setCreateOpen(false);
      setCreateFileList([]);
      createForm.resetFields();
      await loadData();
      onChanged?.();
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(err?.response?.data?.message || '上传物料失败');
    } finally {
      setCreating(false);
    }
  };

  const handleOpenEdit = (record: AssistantMaterialItem) => {
    setEditItem(record);
    editForm.setFieldsValue({
      title: record.title,
      stage: record.stage,
      layer: record.layer || 'practice',
      contentType: record.contentType || 'handbook',
      priority: record.priority || 'P1',
      tags: record.tags || [],
      summary: record.summary || '',
      packageCodes: record.packageCodes,
      releaseNotes: record.releaseNotes,
      sortOrder: record.sortOrder,
      isActive: record.isActive,
    });
  };

  const handleSaveEdit = async () => {
    if (!editItem) return;
    try {
      const values = await editForm.validateFields();
      setSavingEdit(true);
      await assistantAdminApi.updateMaterial(editItem.id, values);
      message.success('物料信息已更新');
      setEditItem(null);
      await loadData();
      onChanged?.();
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(err?.response?.data?.message || '更新失败');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleOpenReplace = (record: AssistantMaterialItem) => {
    setReplaceItem(record);
    setReplaceFileList([]);
    replaceForm.setFieldsValue({
      version: '',
      releaseNotes: '',
    });
  };

  const handleReplaceSubmit = async () => {
    if (!replaceItem) return;
    try {
      const values = await replaceForm.validateFields();
      const rawFile = replaceFileList[0]?.originFileObj;
      if (!rawFile) {
        message.warning('请选择新版文件');
        return;
      }
      setReplacing(true);
      const fd = new FormData();
      fd.append('file', rawFile);
      if (values.version) fd.append('version', values.version.trim());
      if (values.releaseNotes) fd.append('releaseNotes', values.releaseNotes.trim());

      const updated = await assistantAdminApi.replaceMaterialFile(replaceItem.id, fd);
      message.success(`「${updated.title}」已升级至 ${updated.version}，交付页单文件已即时生效！`);
      setReplaceItem(null);
      setReplaceFileList([]);
      await loadData();
      onChanged?.();
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(err?.response?.data?.message || '上传新版失败');
    } finally {
      setReplacing(false);
    }
  };

  const handleRollback = async (materialId: number, versionId: number) => {
    setRollingBackId(versionId);
    try {
      const updated = await assistantAdminApi.rollbackMaterialVersion(materialId, versionId);
      message.success(`已回滚至 ${updated.version}`);
      setHistoryItem(updated);
      await loadData();
      onChanged?.();
    } catch (err: any) {
      message.error(err?.response?.data?.message || '回滚失败');
    } finally {
      setRollingBackId(null);
    }
  };

  const handleToggleActive = async (record: AssistantMaterialItem, checked: boolean) => {
    try {
      await assistantAdminApi.updateMaterial(record.id, { isActive: checked });
      message.success(checked ? `已启用「${record.title}」` : `已停用「${record.title}」`);
      await loadData();
    } catch (err: any) {
      message.error(err?.response?.data?.message || '切换状态失败');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await assistantAdminApi.deleteMaterial(id);
      message.success('物料已删除');
      await loadData();
      onChanged?.();
    } catch (err: any) {
      message.error(err?.response?.data?.message || '删除失败');
    }
  };

  const handleRebuildZips = async () => {
    setRebuildingZips(true);
    try {
      const res = await assistantAdminApi.rebuildMaterialZips();
      message.success(
        `已为 ${res.rebuiltCount} 个 SKU 重新打包最新 ZIP（版本：${res.bundleVersion}），买家交付页已自动切换最新版！`,
      );
      await loadData();
      onChanged?.();
    } catch (err: any) {
      message.error(err?.response?.data?.message || '重打 ZIP 失败');
    } finally {
      setRebuildingZips(false);
    }
  };

  const columns: ColumnsType<AssistantMaterialItem> = [
    {
      title: '编码 / 资料名称',
      key: 'title',
      width: 300,
      render: (_: unknown, record) => {
        const cat = CATEGORY_META[record.category] || {
          label: record.category,
          color: 'default',
          icon: <FileTextOutlined />,
        };
        return (
          <Space direction="vertical" size={2}>
            <Space size={6} wrap>
              <Tag color={cat.color} icon={cat.icon}>
                {record.code}
              </Tag>
              <Text strong>{record.title}</Text>
            </Space>
            {record.summary && (
              <Text type="secondary" style={{ fontSize: 12 }} ellipsis={{ tooltip: record.summary }}>
                {record.summary}
              </Text>
            )}
            <Text type="secondary" style={{ fontSize: 11 }}>
              {record.fileName}（{formatBytes(record.sizeBytes)}）
            </Text>
          </Space>
        );
      },
    },
    {
      title: '阶段 / 层面 / 重要性',
      key: 'taxonomy',
      width: 220,
      render: (_: unknown, record) => {
        const labels = ['通用/工具', '阶段一·入门', '阶段二·接单', '阶段三·开店'];
        const colors = ['default', 'green', 'volcano', 'blue'];
        const layerMeta = LAYER_META[record.layer || 'practice'] || { label: record.layerLabel || '实战工具', color: 'cyan' };
        const prioMeta = PRIORITY_META[record.priority || 'P1'] || { label: record.priority || 'P1', color: 'default' };
        return (
          <Space direction="vertical" size={4}>
            <Space size={4} wrap>
              <Tag color={colors[record.stage] || 'default'} style={{ marginInlineEnd: 0 }}>
                {labels[record.stage] || `阶段${record.stage}`}
              </Tag>
              <Tag color={layerMeta.color} style={{ marginInlineEnd: 0 }}>
                {layerMeta.label}
              </Tag>
              <Tag color={prioMeta.color} style={{ marginInlineEnd: 0 }}>
                {prioMeta.label}
              </Tag>
            </Space>
            {record.tags && record.tags.length > 0 && (
              <Space size={4} wrap>
                {record.tags.slice(0, 4).map((tag) => (
                  <Tag key={tag} style={{ marginInlineEnd: 0, fontSize: 11 }}>
                    #{tag}
                  </Tag>
                ))}
              </Space>
            )}
          </Space>
        );
      },
    },
    {
      title: '可见 SKU 权限',
      dataIndex: 'packageCodes',
      width: 170,
      render: (codes: string[]) => (
        <Space size={4} wrap>
          {(codes || []).map((c) => {
            const meta = SKU_LABEL_MAP[c] || { label: c, color: 'default' };
            return (
              <Tag key={c} color={meta.color} style={{ marginInlineEnd: 0 }}>
                {meta.label}
              </Tag>
            );
          })}
        </Space>
      ),
    },
    {
      title: '当前版本',
      key: 'version',
      width: 150,
      render: (_: unknown, record) => (
        <Space direction="vertical" size={2}>
          <Space size={4}>
            <Tag color="geekblue">{record.version}</Tag>
            <Tag color={record.storageProvider === 'oss' ? 'cyan' : 'default'}>
              {record.storageProvider === 'oss' ? 'OSS' : '本地'}
            </Tag>
          </Space>
          <Text type="secondary" style={{ fontSize: 11 }}>
            {formatDateTime(record.updatedAt)}
          </Text>
        </Space>
      ),
    },
    {
      title: '启用',
      dataIndex: 'isActive',
      width: 80,
      render: (isActive: boolean, record) => (
        <Switch
          size="small"
          checked={isActive}
          onChange={(checked) => handleToggleActive(record, checked)}
        />
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 355,
      fixed: 'right',
      render: (_: unknown, record) => (
        <Space size="small" wrap>
          <Button
            size="small"
            type="primary"
            icon={<EyeOutlined />}
            onClick={() => handleOpenPreview(record)}
          >
            在线预览
          </Button>
          <Button
            size="small"
            icon={<CloudUploadOutlined />}
            onClick={() => handleOpenReplace(record)}
          >
            上传新版
          </Button>
          <Button
            size="small"
            icon={<HistoryOutlined />}
            onClick={() => setHistoryItem(record)}
          >
            历史({record.versions?.length || 1})
          </Button>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleOpenEdit(record)}
          />
          <Popconfirm
            title={`确认删除物料「${record.title}」？`}
            okText="确认删除"
            cancelText="取消"
            onConfirm={() => handleDelete(record.id)}
          >
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const renderPreviewBody = () => {
    if (previewLoading) {
      return (
        <div style={{ textAlign: 'center', padding: '64px 0' }}>
          <Spin size="large" tip="正在加载物料内容..." />
        </div>
      );
    }
    if (!previewData) {
      return <Empty description="暂无预览内容" />;
    }

    if (previewData.mode === 'pdf') {
      return (
        <iframe
          title={previewData.title}
          src={previewData.inlineUrl}
          style={{
            width: '100%',
            height: '72vh',
            border: '1px solid var(--nb-line)',
            borderRadius: 8,
            background: 'var(--nb-bg)',
          }}
        />
      );
    }

    if (previewData.mode === 'image') {
      return (
        <div
          style={{
            textAlign: 'center',
            padding: 16,
            background: 'var(--nb-bg)',
            borderRadius: 8,
            maxHeight: '72vh',
            overflow: 'auto',
          }}
        >
          <Image
            src={previewData.inlineUrl}
            alt={previewData.title}
            style={{ maxHeight: '66vh', objectFit: 'contain' }}
          />
        </div>
      );
    }

    if (previewData.mode === 'html') {
      return (
        <iframe
          title={previewData.title}
          srcDoc={previewData.html || ''}
          sandbox="allow-scripts allow-same-origin"
          style={{
            width: '100%',
            height: '72vh',
            border: '1px solid var(--nb-line)',
            borderRadius: 8,
            background: 'var(--nb-surface)',
          }}
        />
      );
    }

    if (previewData.mode === 'text') {
      return (
        <pre
          style={{
            margin: 0,
            padding: 16,
            maxHeight: '72vh',
            overflow: 'auto',
            background: 'var(--nb-bg)',
            border: '1px solid var(--nb-line)',
            borderRadius: 8,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            fontSize: 13,
            lineHeight: 1.7,
          }}
        >
          {previewData.text || ''}
        </pre>
      );
    }

    if (previewData.mode === 'xlsx') {
      const sheets = previewData.sheets || [];
      if (sheets.length === 0) {
        return <Empty description="未解析到工作表内容" />;
      }
      return (
        <Tabs
          type="card"
          items={sheets.map((sheet, sIdx) => {
            const maxCols = sheet.rows.reduce((m, r) => Math.max(m, r.length), 0);
            const headerRow = sheet.rows[0] || [];
            const bodyRows = sheet.rows.slice(1);
            const cols = Array.from({ length: maxCols }, (_, cIdx) => ({
              title: headerRow[cIdx] || `列 ${cIdx + 1}`,
              dataIndex: `c_${cIdx}`,
              key: `c_${cIdx}`,
              width: 150,
              ellipsis: true,
            }));
            const dataSource = bodyRows.map((r, rIdx) => {
              const obj: Record<string, string | number> = { key: rIdx };
              for (let c = 0; c < maxCols; c += 1) {
                obj[`c_${c}`] = r[c] ?? '';
              }
              return obj;
            });
            return {
              key: `${sIdx}-${sheet.name}`,
              label: `${sheet.name} (${sheet.totalRows}行)`,
              children: (
                <Space direction="vertical" style={{ width: '100%' }} size={8}>
                  {sheet.truncated && (
                    <Alert
                      type="info"
                      showIcon
                      message={`当前表格共 ${sheet.totalRows} 行，在线预览展示前 200 行；如需查看全部请点击右上角下载。`}
                    />
                  )}
                  <Table
                    size="small"
                    bordered
                    columns={cols}
                    dataSource={dataSource}
                    pagination={{ pageSize: 50, showSizeChanger: false }}
                    scroll={{ x: Math.max(700, maxCols * 150), y: 460 }}
                  />
                </Space>
              ),
            };
          })}
        />
      );
    }

    return (
      <Empty description="该文件格式暂不支持内置预览，请点击右上角下载查看。" />
    );
  };

  return (
    <Space direction="vertical" style={{ width: '100%' }} size={16}>
      <Row gutter={16}>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="物料总数" value={summary.totalCount} suffix="份" />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="当前启用" value={summary.activeCount} suffix="份" />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="启用物料总大小" value={formatBytes(summary.totalSizeBytes)} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="已打包 SKU 整包" value={packages.filter((p) => p.bundleZipUrl).length} suffix={`/ ${packages.length}`} />
          </Card>
        </Col>
      </Row>

      <Alert
        type="info"
        showIcon
        message="阿里云 OSS 签名直链 + 免下载在线预览 + 服务器最新版本号同步"
        description="点击任意资料的「在线预览」可直接查看 PDF 手册、Excel 表格、手机图卡、H5 计算器与 TXT 正文内容；替换文件后单文件在买家交付页即时生效，点「一键重打全部最新 ZIP」即可同步刷新 4 个 SKU 的最新整包下载。"
      />

      {/* 各 SKU 最新整包 ZIP 状态条 */}
      {packages.length > 0 && (
        <Card
          size="small"
          title="各 SKU 最新整包 ZIP 状态（买家交付页「一键下载整包」直连此处）"
          extra={
            <Space>
              <Button icon={<ReloadOutlined />} onClick={loadData}>
                刷新
              </Button>
              <Button
                type="primary"
                icon={<FileZipOutlined />}
                loading={rebuildingZips}
                onClick={handleRebuildZips}
              >
                一键重打全部最新 ZIP
              </Button>
              <Button
                type="primary"
                ghost
                icon={<PlusOutlined />}
                onClick={() => {
                  createForm.resetFields();
                  createForm.setFieldsValue({
                    stage: 0,
                    layer: 'practice',
                    contentType: 'handbook',
                    priority: 'P1',
                    tags: [],
                    summary: '',
                    version: 'v4.2',
                    packageCodes: ['onlynail-master'],
                    sortOrder: items.length * 10,
                    isActive: true,
                  });
                  setCreateFileList([]);
                  setCreateOpen(true);
                }}
              >
                上传新增物料
              </Button>
            </Space>
          }
        >
          <Row gutter={[12, 12]}>
            {packages.map((pkg) => (
              <Col xs={24} sm={12} lg={6} key={pkg.id}>
                <Card size="small" style={{ background: 'var(--nb-bg)' }}>
                  <Space direction="vertical" size={4} style={{ width: '100%' }}>
                    <Text strong ellipsis>
                      {pkg.name}
                    </Text>
                    {pkg.bundleZipUrl ? (
                      <>
                        <Space size={4} wrap>
                          <Tag color="green">{pkg.bundleZipVersion}</Tag>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {formatBytes(pkg.bundleZipSizeBytes)}
                          </Text>
                        </Space>
                        <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                          <Text type="secondary" style={{ fontSize: 11 }}>
                            {formatDateTime(pkg.bundleZipUpdatedAt)}
                          </Text>
                          <a href={pkg.bundleZipUrl} target="_blank" rel="noopener noreferrer">
                            <DownloadOutlined /> 下载核验
                          </a>
                        </Space>
                      </>
                    ) : (
                      <Text type="warning" style={{ fontSize: 12 }}>
                        尚未打包，请点右上角「一键重打全部最新 ZIP」
                      </Text>
                    )}
                  </Space>
                </Card>
              </Col>
            ))}
          </Row>
        </Card>
      )}

      {/* 筛选栏 */}
      <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
        <Space wrap>
          <Select
            style={{ width: 210 }}
            value={stageFilter}
            onChange={(v) => setStageFilter(v)}
            options={[
              { value: 'all', label: '全部阶段资料' },
              ...STAGE_OPTIONS,
            ]}
          />
          <Select
            style={{ width: 175 }}
            value={layerFilter}
            onChange={(v) => setLayerFilter(v)}
            options={[
              { value: 'all', label: '全部三大层面' },
              ...LAYER_OPTIONS,
            ]}
          />
          <Select
            style={{ width: 150 }}
            value={priorityFilter}
            onChange={(v) => setPriorityFilter(v)}
            options={[
              { value: 'all', label: '全部重要性' },
              ...PRIORITY_OPTIONS,
            ]}
          />
          <Input.Search
            style={{ width: 260 }}
            allowClear
            placeholder="搜索编码 / 名称 / 摘要 / 标签"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </Space>
        <Text type="secondary">共显示 {filteredItems.length} 份资料</Text>
      </Space>

      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={filteredItems}
        pagination={{ pageSize: 30 }}
        scroll={{ x: 1260 }}
      />

      {/* 在线预览弹窗（支持 PDF / 图片 / HTML / TXT / Excel 表格） */}
      <Modal
        open={previewOpen}
        onCancel={() => setPreviewOpen(false)}
        width="86%"
        style={{ top: 24 }}
        footer={null}
        destroyOnHidden
        title={
          previewSourceItem ? (
            <Space wrap>
              <Tag color="geekblue">{previewSourceItem.code}</Tag>
              <span>{previewSourceItem.title}</span>
              <Tag color="green">{previewData?.version || previewSourceItem.version}</Tag>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {previewData?.fileName || previewSourceItem.fileName}（
                {formatBytes(previewData?.sizeBytes ?? previewSourceItem.sizeBytes)}）
              </Text>
            </Space>
          ) : (
            '物料在线预览'
          )
        }
      >
        {previewData && (
          <Space
            style={{
              width: '100%',
              justifyContent: 'space-between',
              marginBottom: 12,
            }}
            wrap
          >
            <Text type="secondary" style={{ fontSize: 12 }}>
              更新说明：{previewData.releaseNotes || '无'}
            </Text>
            <Space>
              {previewSourceItem && (
                <Button
                  size="small"
                  icon={<CloudUploadOutlined />}
                  onClick={() => {
                    setPreviewOpen(false);
                    handleOpenReplace(previewSourceItem);
                  }}
                >
                  上传替换新版
                </Button>
              )}
              <Button
                size="small"
                type="primary"
                icon={<DownloadOutlined />}
                href={previewData.downloadUrl}
                target="_blank"
              >
                下载此文件
              </Button>
            </Space>
          </Space>
        )}
        {renderPreviewBody()}
      </Modal>

      {/* 上传新增物料弹窗 */}
      <Modal
        title="上传新增物料"
        open={createOpen}
        onOk={handleCreateSubmit}
        onCancel={() => setCreateOpen(false)}
        confirmLoading={creating}
        okText="上传并入库"
        cancelText="取消"
        width={620}
        destroyOnHidden
      >
        <Form form={createForm} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item label="选择文件（支持 PDF / XLSX / PNG / JPG / HTML / TXT）" required>
            <Upload
              beforeUpload={() => false}
              maxCount={1}
              fileList={createFileList}
              onChange={({ fileList }) => {
                setCreateFileList(fileList.slice(-1));
                const name = fileList[0]?.name;
                if (name && !createForm.getFieldValue('title')) {
                  createForm.setFieldValue('title', name.replace(/\.[^.]+$/, ''));
                }
              }}
            >
              <Button icon={<UploadOutlined />}>选择本地文件（最大 30MB）</Button>
            </Upload>
          </Form.Item>
          <Row gutter={12}>
            <Col span={10}>
              <Form.Item name="code" label="物料编码（选填，留空自动生成）">
                <Input placeholder="如：M-04 / B-12 / D-32" />
              </Form.Item>
            </Col>
            <Col span={14}>
              <Form.Item
                name="title"
                label="资料名称"
                rules={[{ required: true, message: '请填写资料名称' }]}
              >
                <Input placeholder="例如：美甲师报价防亏手册" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="stage" label="所属阶段">
                <Select options={STAGE_OPTIONS} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="layer" label="资料层面">
                <Select options={LAYER_OPTIONS} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="contentType" label="内容类型">
                <Select options={CONTENT_TYPE_OPTIONS} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="priority" label="重要性">
                <Select options={PRIORITY_OPTIONS} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="version" label="初始版本号">
                <Input placeholder="v4.2" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="tags" label="场景标签（输入回车添加）">
            <Select mode="tags" placeholder="如：选课避坑、报价、美团运营" />
          </Form.Item>
          <Form.Item name="summary" label="官网展示简介（一句话讲清包含什么与解决什么问题）">
            <Input.TextArea rows={2} placeholder="展示在官网 SKU 详情页资料清单里，让买家一目了然" />
          </Form.Item>
          <Form.Item name="packageCodes" label="哪些 SKU 买家可见">
            <Select mode="multiple" options={SKU_OPTIONS} placeholder="选择可见 SKU" />
          </Form.Item>
          <Form.Item name="releaseNotes" label="版本说明">
            <Input placeholder="例如：新增 2026 春季报价模板" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="sortOrder" label="排序权重（越小越靠前）">
                <InputNumber min={0} max={9999} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="isActive" label="立即启用" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* 编辑物料信息弹窗 */}
      <Modal
        title={editItem ? `编辑物料：${editItem.title}` : '编辑物料'}
        open={Boolean(editItem)}
        onOk={handleSaveEdit}
        onCancel={() => setEditItem(null)}
        confirmLoading={savingEdit}
        okText="保存"
        cancelText="取消"
        width={580}
        destroyOnHidden
      >
        <Form form={editForm} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item
            name="title"
            label="资料名称"
            rules={[{ required: true, message: '请填写资料名称' }]}
          >
            <Input />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="stage" label="所属阶段">
                <Select options={STAGE_OPTIONS} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="layer" label="资料层面">
                <Select options={LAYER_OPTIONS} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="contentType" label="内容类型">
                <Select options={CONTENT_TYPE_OPTIONS} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="priority" label="重要性">
                <Select options={PRIORITY_OPTIONS} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="tags" label="场景标签">
            <Select mode="tags" placeholder="输入后回车添加标签" />
          </Form.Item>
          <Form.Item name="summary" label="官网展示简介">
            <Input.TextArea rows={2} placeholder="展示在官网 SKU 详情页资料清单里" />
          </Form.Item>
          <Form.Item name="packageCodes" label="哪些 SKU 买家可见">
            <Select mode="multiple" options={SKU_OPTIONS} />
          </Form.Item>
          <Form.Item name="releaseNotes" label="当前版本备注">
            <Input />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="sortOrder" label="排序权重">
                <InputNumber min={0} max={9999} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="isActive" label="启用状态" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* 上传新版替换弹窗 */}
      <Modal
        title={replaceItem ? `上传新版替换：${replaceItem.title}（当前 ${replaceItem.version}）` : '上传新版'}
        open={Boolean(replaceItem)}
        onOk={handleReplaceSubmit}
        onCancel={() => setReplaceItem(null)}
        confirmLoading={replacing}
        okText="上传并立即升版"
        cancelText="取消"
        width={560}
        destroyOnHidden
      >
        <Form form={replaceForm} layout="vertical" style={{ marginTop: 12 }}>
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 14 }}
            message="替换后旧版本会自动保留在版本历史中，可随时一键回滚；替换完成后记得点「一键重打全部最新 ZIP」同步整包。"
          />
          <Form.Item label="选择新版文件" required>
            <Upload
              beforeUpload={() => false}
              maxCount={1}
              fileList={replaceFileList}
              onChange={({ fileList }) => setReplaceFileList(fileList.slice(-1))}
            >
              <Button icon={<UploadOutlined />}>选择新版文件</Button>
            </Upload>
          </Form.Item>
          <Form.Item name="version" label="新版本号（留空自动小版本 +1）">
            <Input placeholder="例如：v4.2" />
          </Form.Item>
          <Form.Item name="releaseNotes" label="本次更新说明">
            <Input.TextArea rows={3} placeholder="写清楚本次补充或修改了什么内容，买家和自己都能一目了然" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 版本历史与回滚弹窗 */}
      <Modal
        title={historyItem ? `版本历史：${historyItem.title}` : '版本历史'}
        open={Boolean(historyItem)}
        onCancel={() => setHistoryItem(null)}
        footer={null}
        width={760}
        destroyOnHidden
      >
        {historyItem && (
          <Table
            size="small"
            rowKey="id"
            pagination={false}
            dataSource={historyItem.versions || []}
            columns={[
              {
                title: '版本',
                dataIndex: 'version',
                width: 90,
                render: (v: string, _, idx) => (
                  <Space size={4}>
                    <Tag color={idx === 0 ? 'green' : 'default'}>{v}</Tag>
                  </Space>
                ),
              },
              { title: '文件名', dataIndex: 'fileName', ellipsis: true },
              {
                title: '大小',
                dataIndex: 'sizeBytes',
                width: 90,
                render: (b: number) => formatBytes(b),
              },
              { title: '更新说明', dataIndex: 'releaseNotes', ellipsis: true },
              {
                title: '时间 / 操作人',
                key: 'time',
                width: 170,
                render: (_: unknown, row) => (
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {formatDateTime(row.createdAt)} · {row.uploadedByName}
                  </Text>
                ),
              },
              {
                title: '操作',
                key: 'op',
                width: 95,
                render: (_: unknown, row, idx) =>
                  idx === 0 ? (
                    <Tag color="green">当前线上</Tag>
                  ) : (
                    <Popconfirm
                      title={`确认将「${historyItem.title}」回滚到 ${row.version}？`}
                      okText="确认回滚"
                      cancelText="取消"
                      onConfirm={() => handleRollback(historyItem.id, row.id)}
                    >
                      <Button
                        size="small"
                        icon={<RollbackOutlined />}
                        loading={rollingBackId === row.id}
                      >
                        回滚
                      </Button>
                    </Popconfirm>
                  ),
              },
            ]}
          />
        )}
      </Modal>
    </Space>
  );
};

export default AssistantMaterialsTab;
