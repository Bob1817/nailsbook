import { DashboardService } from './dashboard.service';

describe('DashboardService conversion funnel', () => {
  it('aggregates L1-L3 events and L4-L8 database ground truth with biggest dropoff', async () => {
    const prisma: any = {
      platformFunnelEvent: {
        upsert: jest.fn().mockResolvedValue({ id: 1 }),
        findMany: jest.fn().mockResolvedValue([
          { visitorId: 'v1', eventType: 'home_view', sourceChannel: 'douyin', platform: 'website' },
          { visitorId: 'v2', eventType: 'home_view', sourceChannel: 'douyin', platform: 'website' },
          { visitorId: 'v3', eventType: 'home_view', sourceChannel: 'xiaohongshu', platform: 'website' },
          { visitorId: 'v4', eventType: 'home_view', sourceChannel: 'xiaohongshu', platform: 'website' },
          { visitorId: 'v1', eventType: 'register_view', sourceChannel: 'douyin', platform: 'website' },
          { visitorId: 'v3', eventType: 'guest_enter', sourceChannel: 'xiaohongshu', platform: 'wxapp' },
          { visitorId: 'v1', eventType: 'register_submit', sourceChannel: 'douyin', platform: 'website' },
        ]),
      },
      technician: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 1,
            lastLoginAt: new Date('2026-12-01T10:00:00Z'),
            city: '杭州市',
            socialMedia: JSON.stringify({ wechat: 'wx_01' }),
            shopService: true,
            shopAddresses: JSON.stringify([
              { name: '工作室', detailAddress: '西湖区', bookingSelected: true },
            ]),
            homeService: false,
            brandProfile: { publicationStatus: 'published' },
            _count: {
              customers: 2,
              orders: 1,
              nailWorks: 3,
              services: 1,
              bookingQuotes: 1,
              marketingMaterials: 0,
              dataExportAudits: 0,
            },
          },
          {
            id: 2,
            lastLoginAt: new Date('2026-12-01T11:00:00Z'),
            city: '杭州市',
            socialMedia: JSON.stringify({ wechat: 'wx_02' }),
            shopService: false,
            homeService: false,
            brandProfile: null,
            _count: {
              customers: 0,
              orders: 0,
              nailWorks: 0,
              services: 0,
              bookingQuotes: 0,
              marketingMaterials: 0,
              dataExportAudits: 0,
            },
          },
        ]),
      },
    };

    const service = new DashboardService(prisma);
    const res = await service.getConversionFunnel({
      startDate: '2026-11-01',
      endDate: '2026-12-01',
    });

    expect(res.stages.map((s) => s.count)).toEqual([4, 2, 1, 2, 2, 1, 1, 1]);
    expect(res.biggestDropoff).toBeTruthy();
    expect(res.channelBreakdown).toHaveLength(2);
    expect(res.channelBreakdown[0].homeViews).toBe(2);

    const recorded = await service.recordFunnelEvent({
      visitorId: 'v1',
      eventType: 'home_view',
      platform: 'website',
      sourceChannel: 'dy',
      pagePath: '/',
    });
    expect(recorded).toEqual({ ok: true });
    expect(prisma.platformFunnelEvent.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          sourceChannel: 'douyin',
          eventType: 'home_view',
        }),
      }),
    );
  });
});
