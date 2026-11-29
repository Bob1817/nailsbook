import React, { useCallback, useEffect, useState } from 'react';
import { Table, Button, Space, Modal, Input, Select, Tag, message, Card, Switch, Image, Drawer } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { CheckOutlined, CloseOutlined, DeleteOutlined, EyeOutlined, StarOutlined } from '@ant-design/icons';
import { adminWorkService } from '../services/adminWork';
import type { AdminWork } from '../services/adminWork';
import AdminPageHeader from '../components/AdminPageHeader';
import TableActions, { type TableActionItem } from '../components/TableActions';

const placeholderStyle: React.CSSProperties = {
  width: 48,
  height: 48,
  borderRadius: 4,
  background: 'var(--nb-line)',
};

const publicationConfig: Record<AdminWork['publicationStatus'], { label: string; color: string }> = {
  draft: { label: '草稿', color: 'default' },
  pending: { label: '待审核', color: 'processing' },
  approved: { label: '已通过', color: 'success' },
  rejected: { label: '已驳回', color: 'error' },
};
const publicationLabels: Record<AdminWork['publicationStatus'], string> = Object.fromEntries(
  Object.entries(publicationConfig).map(([k, v]) => [k, v.label])
) as Record<AdminWork['publicationStatus'], string>;

const Works: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<AdminWork[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [isVisible, setIsVisible] = useState<boolean | undefined>(undefined);
  const [isHomepageFeatured, setIsHomepageFeatured] = useState<boolean | undefined>(undefined);
  const [publicationStatus, setPublicationStatus] = useState<string | undefined>(undefined);
  const [drawerWork, setDrawerWork] = useState<AdminWork | null>(null);

  const pageSize = 20;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await adminWorkService.getAll({
        page,
        pageSize,
        keyword: keyword || undefined,
        isVisible,
        isHomepageFeatured,
        publicationStatus,
      });
      setItems(result.items);
      setTotal(result.total);
    } catch {
      message.error('获取作品列表失败');
    } finally {
      setLoading(false);
    }
  }, [page, keyword, isVisible, isHomepageFeatured, publicationStatus]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleVisibility = async (id: number) => {
    try {
      await adminWorkService.toggleVisibility(id);
      load();
    } catch {
      message.error('操作失败');
    }
  };

  const handleToggleHomepageFeatured = async (id: number) => {
    try {
      const result = await adminWorkService.toggleHomepageFeatured(id);
      setDrawerWork((prev) =>
        prev && prev.id === id ? { ...prev, isHomepageFeatured: result.isHomepageFeatured } : prev,
      );
      load();
    } catch {
      message.error('操作失败');
    }
  };

  const reviewWork = async (id: number, decision: 'approved' | 'rejected', note?: string) => {
    try {
      await adminWorkService.review(id, decision, note);
      message.success(decision === 'approved' ? '作品已审核通过' : '作品已驳回');
      setDrawerWork(null);
      await load();
    } catch {
      message.error('审核操作失败');
      throw new Error('review failed');
    }
  };

  const handleApprove = (record: AdminWork) => {
    Modal.confirm({
      title: '审核通过作品',
      content: `通过后“${record.title || '无标题作品'}”将可被客户公开查看和分享。`,
      okText: '确认通过',
      cancelText: '取消',
      onOk: () => reviewWork(record.id, 'approved'),
    });
  };

  const handleReject = (record: AdminWork) => {
    let note = '';
    Modal.confirm({
      title: '驳回作品',
      content: (
        <Input.TextArea
          autoFocus
          rows={4}
          maxLength={300}
          showCount
          placeholder="请填写驳回原因，供美甲师修改"
          onChange={(event) => { note = event.target.value; }}
        />
      ),
      okText: '确认驳回',
      cancelText: '取消',
      okButtonProps: { danger: true },
      onOk: () => {
        if (!note.trim()) {
          message.error('请填写驳回原因');
          return Promise.reject();
        }
        return reviewWork(record.id, 'rejected', note.trim());
      },
    });
  };

  const handleDelete = (id: number) => {
    Modal.confirm({
      title: '确认删除',
      content: '删除作品后不可恢复，是否继续？',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await adminWorkService.remove(id);
          message.success('已删除');
          load();
        } catch {
          message.error('删除失败');
        }
      },
    });
  };

  const columns: ColumnsType<AdminWork> = [
    {
      title: '封面',
      key: 'cover',
      width: 72,
      render: (_, record) =>
        record.coverUrl ? (
          <Image
            src={record.coverUrl}
            width={48}
            height={48}
            style={{ objectFit: 'cover', borderRadius: 4 }}
          />
        ) : (
          <div style={placeholderStyle} />
        ),
    },
    {
      title: '标题/标签',
      key: 'title',
      render: (_, record) => (
        <div>
          <div style={{ fontWeight: 600 }}>{record.title || '无标题'}</div>
          <div style={{ marginTop: 4 }}>
            {record.tags.slice(0, 3).map((tag) => (
              <Tag key={tag} style={{ fontSize: 12 }}>
                {tag}
              </Tag>
            ))}
          </div>
        </div>
      ),
    },
    {
      title: '美甲师',
      key: 'technician',
      render: (_, record) => record.technician?.name ?? '—',
    },
    {
      title: '点赞/评论',
      key: 'stats',
      render: (_, record) => `${record.likeCount} / ${record.commentCount}`,
    },
    {
      title: '发布状态',
      key: 'publicationStatus',
      width: 120,
      render: (_, record) => {
        if (record.publicationStatus === 'approved' && !record.reviewedAt) {
          return <Tag color="processing">已发布(待巡检)</Tag>;
        }
        const conf = publicationConfig[record.publicationStatus];
        return <Tag color={conf?.color || 'default'}>{conf?.label || record.publicationStatus}</Tag>;
      },
    },
    {
      title: '可见',
      key: 'visible',
      render: (_, record) => (
        <Switch
          size="small"
          checked={record.isVisible}
          onChange={() => handleToggleVisibility(record.id)}
        />
      ),
    },
    {
      title: '官网精选',
      key: 'homepageFeatured',
      render: (_, record) => (
        <Switch
          size="small"
          checked={record.isHomepageFeatured}
          checkedChildren="精选"
          unCheckedChildren="否"
          onChange={() => handleToggleHomepageFeatured(record.id)}
        />
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 140,
      render: (_, record) => {
        const actionItems: TableActionItem[] = [
          {
            key: 'detail',
            label: '详情',
            icon: <EyeOutlined />,
            onClick: () => setDrawerWork(record),
          },
        ];
        if (record.publicationStatus !== 'draft' && (record.publicationStatus !== 'approved' || !record.reviewedAt)) {
          actionItems.push({
            key: 'approve',
            label: record.publicationStatus === 'approved' ? '巡检通过' : '通过',
            icon: <CheckOutlined />,
            onClick: () => handleApprove(record),
          });
        }
        if (record.publicationStatus !== 'rejected' && record.publicationStatus !== 'draft') {
          actionItems.push({
            key: 'reject',
            label: record.publicationStatus === 'approved' ? '驳回下架' : '驳回',
            danger: true,
            icon: <CloseOutlined />,
            onClick: () => handleReject(record),
          });
        }
        actionItems.push({
          key: 'delete',
          label: '删除',
          danger: true,
          icon: <DeleteOutlined />,
          popconfirm: {
            title: '确定要删除该作品吗？',
            description: '删除后无法恢复，并从美甲师主页和发现流下架。',
            onConfirm: () => handleDelete(record.id),
          },
        });
        return <TableActions items={actionItems} maxInline={1} />;
      },
    },
  ];

  return (
    <div>
      <AdminPageHeader title="作品管理" description="审核平台美甲作品、管理首页推荐与可见状态。" />
      <Card className="admin-list-card">
        <div style={{ marginBottom: 16 }}>
          <Space wrap>
            <Input.Search
              placeholder="搜索标题/标签"
              allowClear
              style={{ width: 200 }}
              onSearch={(value) => {
                setKeyword(value);
                setPage(1);
              }}
            />
            <Select
              placeholder="可见性"
              allowClear
              style={{ width: 120 }}
              value={isVisible}
              onChange={(value) => {
                setIsVisible(value);
                setPage(1);
              }}
              options={[
                { value: true, label: '可见' },
                { value: false, label: '已下架' },
              ]}
            />
            <Select
              placeholder="发布状态"
              allowClear
              style={{ width: 120 }}
              value={publicationStatus}
              onChange={(value) => {
                setPublicationStatus(value);
                setPage(1);
              }}
              options={[
                { value: 'unreviewed', label: '待巡检' },
                { value: 'pending', label: '待审核' },
                { value: 'approved', label: '已通过' },
                { value: 'rejected', label: '已驳回' },
              ]}
            />
            <Select
              placeholder="官网精选"
              allowClear
              style={{ width: 120 }}
              value={isHomepageFeatured}
              onChange={(value) => {
                setIsHomepageFeatured(value);
                setPage(1);
              }}
              options={[
                { value: true, label: '精选中' },
                { value: false, label: '未精选' },
              ]}
            />
          </Space>
        </div>

        <Table
          columns={columns}
          dataSource={items}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1000 }}
          pagination={{
            current: page,
            pageSize,
            total,
            showTotal: (t) => `共 ${t} 条`,
            onChange: (p) => setPage(p),
          }}
        />
      </Card>

      <Drawer
        title="作品详情"
        styles={{ wrapper: { width: 480, maxWidth: '100vw' } }}
        open={!!drawerWork}
        onClose={() => setDrawerWork(null)}
      >
        {drawerWork && (
          <div>
            <Image.PreviewGroup>
              <Space wrap>
                {drawerWork.imageUrls.map((url) => (
                  <Image key={url} src={url} width={100} height={100} style={{ objectFit: 'cover' }} />
                ))}
              </Space>
            </Image.PreviewGroup>

            <div style={{ marginTop: 16 }}>
              <strong>标题：</strong>
              {drawerWork.title || '无标题'}
            </div>

            <div style={{ marginTop: 12 }}>
              <strong>标签：</strong>
              <div style={{ marginTop: 4 }}>
                {drawerWork.tags.length > 0 ? (
                  drawerWork.tags.map((tag) => <Tag key={tag}>{tag}</Tag>)
                ) : (
                  '—'
                )}
              </div>
            </div>

            <div style={{ marginTop: 12 }}>
              <strong>发布状态：</strong>
              <Tag style={{ marginLeft: 8 }} color={drawerWork.publicationStatus === 'approved' && !drawerWork.reviewedAt ? 'processing' : undefined}>
                {drawerWork.publicationStatus === 'approved' && !drawerWork.reviewedAt
                  ? '已发布(待巡检)'
                  : (publicationLabels[drawerWork.publicationStatus] || drawerWork.publicationStatus)}
              </Tag>
            </div>

            {drawerWork.reviewNote && (
              <div style={{ marginTop: 12 }}>
                <strong>审核说明：</strong>
                <div style={{ marginTop: 4, color: 'var(--nb-secondary)' }}>{drawerWork.reviewNote}</div>
              </div>
            )}

            <div style={{ marginTop: 12 }}>
              <Space>
                <StarOutlined />
                <span>官网精选</span>
                <Switch
                  size="small"
                  checked={drawerWork.isHomepageFeatured}
                  checkedChildren="精选"
                  unCheckedChildren="否"
                  onChange={() => handleToggleHomepageFeatured(drawerWork.id)}
                />
              </Space>
            </div>

            {drawerWork.publicationStatus !== 'draft' && (
              <Space style={{ marginTop: 20 }}>
                {(drawerWork.publicationStatus !== 'approved' || !drawerWork.reviewedAt) && (
                  <Button icon={<CheckOutlined />} onClick={() => handleApprove(drawerWork)}>
                    {drawerWork.publicationStatus === 'approved' ? '标记已巡检' : '审核通过'}
                  </Button>
                )}
                {drawerWork.publicationStatus !== 'rejected' && (
                  <Button danger icon={<CloseOutlined />} onClick={() => handleReject(drawerWork)}>
                    {drawerWork.publicationStatus === 'approved' ? '驳回下架' : '驳回'}
                  </Button>
                )}
              </Space>
            )}

            {drawerWork.description && (
              <div style={{ marginTop: 12 }}>
                <strong>描述：</strong>
                <div style={{ marginTop: 4, color: 'var(--nb-secondary)' }}>{drawerWork.description}</div>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default Works;
