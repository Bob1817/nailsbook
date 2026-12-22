import { SystemErrorsService } from './system-errors.service';

describe('SystemErrorsService', () => {
  let service: SystemErrorsService;
  const prisma: any = {
    systemErrorLog: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  const dingtalkAlert: any = {
    notifySystemError: jest.fn().mockResolvedValue(true),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SystemErrorsService(prisma, dingtalkAlert);
  });

  it('记录异常并异步触发钉钉告警', async () => {
    prisma.systemErrorLog.create.mockResolvedValue({ id: 1 });

    const result = await service.recordError(
      {
        source: 'mini_program',
        errorType: 'js_error',
        message: 'Cannot read properties of undefined',
        stack: 'TypeError at pages/technician/profile/index.js:50',
        route: 'pages/technician/profile/index',
        userRole: 'technician',
        userId: 12,
        deviceInfo: JSON.stringify({ model: 'iPhone 15', system: 'iOS 17' }),
      },
      '127.0.0.1',
    );

    expect(result).toEqual({ success: true, id: 1 });
    expect(prisma.systemErrorLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          source: 'mini_program',
          errorType: 'js_error',
          message: 'Cannot read properties of undefined',
          route: 'pages/technician/profile/index',
          userId: 12,
        }),
      }),
    );
    expect(dingtalkAlert.notifySystemError).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'mini_program',
        errorType: 'js_error',
        message: 'Cannot read properties of undefined',
      }),
    );
  });

  it('获取今日与未解决异常统计', async () => {
    prisma.systemErrorLog.count
      .mockResolvedValueOnce(5) // today
      .mockResolvedValueOnce(8) // unresolved
      .mockResolvedValueOnce(20); // total
    prisma.systemErrorLog.findMany.mockResolvedValueOnce([
      { userId: 1 },
      { userId: 2 },
    ]);

    const stats = await service.getStats();
    expect(stats).toEqual({
      todayCount: 5,
      unresolvedCount: 8,
      resolvedCount: 12,
      totalCount: 20,
      impactedUsersToday: 2,
    });
  });

  it('按同类型合并错误并标注归因分类、修复动作与优先级', async () => {
    const now = new Date('2026-11-26T06:00:00.000Z');
    prisma.systemErrorLog.findMany.mockResolvedValueOnce([
      {
        id: 21,
        source: 'mini_program',
        errorType: 'api_500',
        message: 'HTTP 502',
        route: '/api/platform-campaigns/active?location=top',
        statusCode: 502,
        userId: 8,
        userRole: 'client',
        resolved: false,
        createdAt: now,
      },
      {
        id: 19,
        source: 'mini_program',
        errorType: 'api_500',
        message: 'HTTP 502',
        route: '/api/platform-campaigns/active?location=chat',
        statusCode: 502,
        userId: 9,
        userRole: 'client',
        resolved: false,
        createdAt: new Date('2026-11-26T05:00:00.000Z'),
      },
      {
        id: 18,
        source: 'mini_program',
        errorType: 'js_error',
        message: 'Component is not found in path "wx://not-found"',
        route: 'wx05644a205a1844a0',
        userId: null,
        resolved: false,
        createdAt: new Date('2026-11-26T04:00:00.000Z'),
      },
    ]);

    const res = await service.findGroups({ resolved: false });
    expect(res.total).toBe(2);
    expect(res.summary.p0Count).toBe(1);
    expect(res.summary.p3Count).toBe(1);
    expect(res.items[0].category).toBe('server');
    expect(res.items[0].categoryLabel).toBe('服务器/网关错误');
    expect(res.items[0].fixAction).toContain('服务器重启');
    expect(res.items[0].priority).toBe('P0');
    expect(res.items[0].occurrenceCount).toBe(2);
    expect(res.items[0].ids).toEqual([21, 19]);
    expect(res.items[1].priority).toBe('P3');
    expect(res.items[1].category).toBe('other');
  });

  it('标记异常为已排查', async () => {
    prisma.systemErrorLog.findUnique.mockResolvedValue({
      id: 1,
      resolved: false,
    });
    prisma.systemErrorLog.update.mockResolvedValue({
      id: 1,
      resolved: true,
      resolvedNote: '已修复空指针',
    });

    const res = await service.resolve(1, '已修复空指针');
    expect(res.resolved).toBe(true);
    expect(prisma.systemErrorLog.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1 },
        data: expect.objectContaining({
          resolved: true,
          resolvedNote: '已修复空指针',
        }),
      }),
    );
  });

  it('终端单次 request:fail timeout 归类为终端网络/超时且不误报为 P0', async () => {
    prisma.systemErrorLog.findMany.mockResolvedValueOnce([
      {
        id: 69,
        source: 'mini_program',
        errorType: 'network_error',
        message: 'request:fail timeout',
        route: '/api/technician/orders/income-calendar',
        statusCode: null,
        userId: 5,
        userRole: 'technician',
        resolved: false,
        createdAt: new Date('2026-12-02T07:04:22.000Z'),
      },
    ]);

    const res = await service.findGroups({ resolved: false });
    expect(res.total).toBe(1);
    expect(res.summary.p0Count).toBe(0);
    expect(res.summary.p3Count).toBe(1);
    expect(res.items[0].category).toBe('other');
    expect(res.items[0].categoryLabel).toBe('终端网络/超时');
    expect(res.items[0].priority).toBe('P3');
  });

  it('单次访客图片加载失败归类为 P2，脚本资源失败归类为 P1', async () => {
    prisma.systemErrorLog.findMany.mockResolvedValueOnce([
      {
        id: 122,
        source: 'website',
        errorType: 'resource_error',
        message: '官网静态资源加载失败 [IMG] /images/showcase/showcase-work-20.webp (极光流金微波延长甲)',
        route: '/',
        statusCode: null,
        userId: null,
        userRole: 'guest',
        resolved: false,
        createdAt: new Date('2026-12-14T09:23:06.000Z'),
      },
      {
        id: 123,
        source: 'website',
        errorType: 'resource_error',
        message: '官网静态资源加载失败 [SCRIPT] /assets/index.js',
        route: '/',
        statusCode: null,
        userId: null,
        userRole: 'guest',
        resolved: false,
        createdAt: new Date('2026-12-14T09:24:06.000Z'),
      },
    ]);

    const res = await service.findGroups({ resolved: false });
    const imgGroup = res.items.find((item) => item.latestError.message.includes('[IMG]'));
    const scriptGroup = res.items.find((item) => item.latestError.message.includes('[SCRIPT]'));
    expect(imgGroup?.categoryLabel).toBe('静态资源/图片加载失败');
    expect(imgGroup?.priority).toBe('P2');
    expect(scriptGroup?.categoryLabel).toBe('静态资源/图片加载失败');
    expect(scriptGroup?.priority).toBe('P1');
  });

  it('未登录访客重复后端 404 扫描探测均保持 P3，已登录用户触发的路由缺失保持 P0', async () => {
    prisma.systemErrorLog.findMany.mockResolvedValueOnce([
      ...[161, 162, 163, 164].map((id, idx) => ({
        id,
        source: 'backend',
        errorType: 'api_route_missing',
        message: 'Cannot GET /api/.env',
        route: '/api/.env',
        statusCode: 404,
        userId: null,
        userRole: null,
        resolved: false,
        createdAt: new Date(`2026-12-21T04:15:2${idx}.000Z`),
      })),
      ...[151, 152, 153, 154, 155].map((id, idx) => ({
        id,
        source: 'backend',
        errorType: 'api_route_missing',
        message: 'Cannot GET /api/public/customer-service/message',
        route: '/api/public/customer-service/message',
        statusCode: 404,
        userId: null,
        userRole: null,
        resolved: false,
        createdAt: new Date(`2026-12-21T04:15:0${idx}.000Z`),
      })),
      {
        id: 147,
        source: 'mini_program',
        errorType: 'api_route_missing',
        message: 'Cannot GET /api/technician/calendar/subscription',
        route: '/api/technician/calendar/subscription',
        statusCode: 404,
        userId: 67,
        userRole: 'technician',
        resolved: false,
        createdAt: new Date('2026-12-20T09:58:17.000Z'),
      },
    ]);

    const res = await service.findGroups({ resolved: false });
    const envProbeGroup = res.items.find((item) => item.latestError.route === '/api/.env');
    const apiProbeGroup = res.items.find(
      (item) => item.latestError.route === '/api/public/customer-service/message',
    );
    const realMissingGroup = res.items.find((item) => item.latestError.id === 147);
    expect(envProbeGroup?.occurrenceCount).toBe(4);
    expect(envProbeGroup?.category).toBe('other');
    expect(envProbeGroup?.categoryLabel).toBe('疑似外部扫描/非法路径探测');
    expect(envProbeGroup?.priority).toBe('P3');
    expect(apiProbeGroup?.occurrenceCount).toBe(5);
    expect(apiProbeGroup?.category).toBe('other');
    expect(apiProbeGroup?.categoryLabel).toBe('疑似外部扫描/非法路径探测');
    expect(apiProbeGroup?.priority).toBe('P3');
    expect(realMissingGroup?.category).toBe('backend');
    expect(realMissingGroup?.categoryLabel).toBe('接口路由缺失（前后端版本错位）');
    expect(realMissingGroup?.priority).toBe('P0');
  });
});
