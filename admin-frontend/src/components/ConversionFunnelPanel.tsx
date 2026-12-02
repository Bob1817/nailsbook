import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Row,
  Segmented,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
} from 'antd';
import { FunnelPlotOutlined, RightOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { dashboardService } from '../services/dashboard';
import type { ConversionFunnelData, FunnelChannelItem } from '../services/dashboard';

const { Text, Title } = Typography;

type RangePreset = '7d' | '30d' | '90d';

function computeDateRange(preset: RangePreset): { startDate: string; endDate: string } {
  const end = new Date();
  const start = new Date();
  const days = preset === '7d' ? 7 : preset === '30d' ? 30 : 90;
  start.setDate(start.getDate() - days);
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
}

const ConversionFunnelPanel: React.FC = () => {
  const navigate = useNavigate();
  const [rangePreset, setRangePreset] = useState<RangePreset>('30d');
  const [platform, setPlatform] = useState<string>('all');
  const [sourceChannel, setSourceChannel] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [funnel, setFunnel] = useState<ConversionFunnelData | null>(null);

  const loadFunnel = useCallback(async () => {
    setLoading(true);
    try {
      const { startDate, endDate } = computeDateRange(rangePreset);
      const data = await dashboardService.getConversionFunnel({
        startDate,
        endDate,
        platform: platform === 'all' ? undefined : platform,
        sourceChannel: sourceChannel === 'all' ? undefined : sourceChannel,
      });
      setFunnel(data);
    } catch {
      setFunnel(null);
    } finally {
      setLoading(false);
    }
  }, [platform, rangePreset, sourceChannel]);

  useEffect(() => {
    void loadFunnel();
  }, [loadFunnel]);

  const maxStageCount = Math.max(
    1,
    ...(funnel?.stages || []).map((stage) => stage.count),
  );

  const channelColumns = [
    { title: '来源渠道', dataIndex: 'channelLabel', key: 'channelLabel' },
    { title: '主页访问 UV', dataIndex: 'homeViews', key: 'homeViews' },
    { title: '进注册/体验 UV', dataIndex: 'registerOrGuest', key: 'registerOrGuest' },
    { title: '发起注册提交', dataIndex: 'registerSubmits', key: 'registerSubmits' },
    {
      title: '访问→意向',
      dataIndex: 'intentRate',
      key: 'intentRate',
      render: (val: number) => <Tag color={val >= 20 ? 'success' : 'default'}>{val}%</Tag>,
    },
    {
      title: '意向→提交',
      dataIndex: 'submitRate',
      key: 'submitRate',
      render: (val: number) => <Tag color={val >= 30 ? 'blue' : 'default'}>{val}%</Tag>,
    },
  ];

  return (
    <section className="admin-section">
      <div className="admin-section-heading">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <FunnelPlotOutlined />
          <Title level={4} style={{ margin: 0 }}>
            全链路转化漏斗（访问 → 注册 → 登录 → 配置 → 使用）
          </Title>
          <Tag color="blue">L1–L3 轻埋点 · L4–L8 真库聚合</Tag>
        </div>
        <Space wrap size={8}>
          <Segmented
            size="small"
            value={rangePreset}
            onChange={(val) => setRangePreset(val as RangePreset)}
            options={[
              { label: '近 7 天', value: '7d' },
              { label: '近 30 天', value: '30d' },
              { label: '近 90 天', value: '90d' },
            ]}
          />
          <Select
            size="small"
            value={platform}
            onChange={setPlatform}
            style={{ width: 112 }}
            options={[
              { value: 'all', label: '全部端' },
              { value: 'website', label: '官网' },
              { value: 'wxapp', label: '微信小程序' },
            ]}
          />
          <Select
            size="small"
            value={sourceChannel}
            onChange={setSourceChannel}
            style={{ width: 120 }}
            options={[
              { value: 'all', label: '全部渠道' },
              { value: 'douyin', label: '抖音' },
              { value: 'xiaohongshu', label: '小红书' },
              { value: 'wechat', label: '微信 / 公众号' },
              { value: 'search', label: '搜索引擎' },
              { value: 'direct', label: '直接访问' },
            ]}
          />
        </Space>
      </div>

      <Card className="admin-dashboard-card">
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin />
          </div>
        ) : !funnel ? (
          <Empty description="暂未获取到转化漏斗数据" />
        ) : (
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            {funnel.biggestDropoff && funnel.biggestDropoff.dropoffRate > 0 && (
              <Alert
                type="warning"
                showIcon
                style={{ borderRadius: 10 }}
                message={
                  <span>
                    当前最大流失环节：
                    <strong>
                      {funnel.biggestDropoff.fromCode} {funnel.biggestDropoff.fromLabel}（
                      {funnel.biggestDropoff.fromCount}） → {funnel.biggestDropoff.toCode}{' '}
                      {funnel.biggestDropoff.toLabel}（{funnel.biggestDropoff.toCount}）
                    </strong>
                    ，转化率 {funnel.biggestDropoff.conversionRate}%（流失{' '}
                    {funnel.biggestDropoff.dropoffRate}%）
                  </span>
                }
                action={
                  funnel.biggestDropoff.drilldownBlocker ? (
                    <Button
                      size="small"
                      type="primary"
                      onClick={() =>
                        navigate(
                          `/technicians?onboardingBlocker=${funnel.biggestDropoff?.drilldownBlocker}`,
                        )
                      }
                    >
                      查看卡点名单
                    </Button>
                  ) : null
                }
              />
            )}

            {/* 8 步阶梯漏斗条 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {funnel.stages.map((stage) => {
                const widthPct =
                  stage.count > 0
                    ? Math.max(8, Math.round((stage.count / maxStageCount) * 100))
                    : 4;
                const isDropTarget =
                  funnel.biggestDropoff?.toCode === stage.code &&
                  funnel.biggestDropoff.dropoffRate > 0;
                const canDrill = Boolean(stage.drilldownBlocker);
                return (
                  <div
                    key={stage.key}
                    onClick={() => {
                      if (stage.drilldownBlocker) {
                        navigate(`/technicians?onboardingBlocker=${stage.drilldownBlocker}`);
                      }
                    }}
                    style={{
                      padding: '10px 14px',
                      borderRadius: 10,
                      background: 'var(--nb-page)',
                      border: `1px solid ${isDropTarget ? 'var(--nb-ink)' : 'var(--nb-line)'}`,
                      cursor: canDrill ? 'pointer' : 'default',
                    }}
                  >
                    <Row gutter={[12, 6]} align="middle">
                      <Col xs={24} md={7}>
                        <Space size={6} wrap>
                          <Tag
                            color={stage.source === 'event' ? 'default' : 'blue'}
                            style={{ marginInlineEnd: 0 }}
                          >
                            {stage.code}
                          </Tag>
                          <Text strong style={{ fontSize: 13 }}>
                            {stage.label}
                          </Text>
                          {isDropTarget && <Tag color="error">最大流失</Tag>}
                        </Space>
                        <div style={{ fontSize: 11, color: 'var(--nb-muted)', marginTop: 2 }}>
                          {stage.description}
                        </div>
                      </Col>

                      <Col xs={24} md={10}>
                        <div
                          style={{
                            width: '100%',
                            height: 22,
                            borderRadius: 6,
                            background: 'var(--nb-surface)',
                            border: '1px solid var(--nb-line)',
                            overflow: 'hidden',
                            display: 'flex',
                            alignItems: 'center',
                          }}
                        >
                          <div
                            style={{
                              width: `${widthPct}%`,
                              height: '100%',
                              background:
                                stage.source === 'event' ? 'var(--nb-link)' : 'var(--nb-ink)',
                              transition: 'width 0.3s ease',
                            }}
                          />
                        </div>
                      </Col>

                      <Col xs={24} md={7} style={{ textAlign: 'right' }}>
                        <Space size={10} wrap style={{ justifyContent: 'flex-end' }}>
                          <Text strong style={{ fontSize: 15 }}>
                            {stage.count}
                          </Text>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            较上步：{stage.stepRate == null ? '—' : `${stage.stepRate}%`}
                          </Text>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            总转化：{stage.overallRate}%
                          </Text>
                          {canDrill && (
                            <Text style={{ fontSize: 12, color: 'var(--nb-link)' }}>
                              看卡点 <RightOutlined style={{ fontSize: 10 }} />
                            </Text>
                          )}
                        </Space>
                      </Col>
                    </Row>
                  </div>
                );
              })}
            </div>

            {/* 渠道对比简表 */}
            {funnel.channelBreakdown.length > 0 && (
              <div>
                <Text strong style={{ display: 'block', marginBottom: 8, fontSize: 13 }}>
                  来源渠道前端转化对比（{funnel.range.startDate} 至 {funnel.range.endDate}）
                </Text>
                <Table<FunnelChannelItem>
                  size="small"
                  rowKey="channel"
                  pagination={false}
                  scroll={{ x: 520 }}
                  dataSource={funnel.channelBreakdown}
                  columns={channelColumns}
                />
              </div>
            )}
          </Space>
        )}
      </Card>
    </section>
  );
};

export default ConversionFunnelPanel;
