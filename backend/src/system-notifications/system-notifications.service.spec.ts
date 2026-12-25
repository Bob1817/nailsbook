import { SystemNotificationsService } from './system-notifications.service';

describe('SystemNotificationsService', () => {
  const createMocks = () => {
    const prisma: any = {
      systemAnnouncement: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      officialContactConfig: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
      clientUser: {
        findMany: jest.fn().mockResolvedValue([{ id: 10 }, { id: 11 }]),
      },
      technician: {
        findMany: jest.fn().mockResolvedValue([{ id: 20 }]),
      },
      notificationEvent: {
        upsert: jest.fn().mockResolvedValue({ id: 1 }),
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
    };
    const storage: any = {
      uploadImage: jest.fn().mockResolvedValue({
        url: '/uploads/official/qr.png',
        highUrl: '/uploads/official/qr.png',
        mediumUrl: '/uploads/official/qr.png',
        thumbnailUrl: '/uploads/official/qr.png',
        bytesStored: 1024,
      }),
    };
    return {
      prisma,
      storage,
      service: new SystemNotificationsService(prisma, storage),
    };
  };

  it('publishes popup announcement with official contact payload to all audiences', async () => {
    const { prisma, service } = createMocks();
    const record = {
      id: 7,
      title: '系统升级公告',
      summary: null,
      content: '今晚升级完成，欢迎联系开发者或加入官方群。',
      audience: 'all',
      deliveryMode: 'popup',
      showOfficialContact: true,
      developerWechat: 'onlynail_dev',
      developerQrCodeUrl: '/uploads/official/dev.png',
      groupName: 'OnlyNail 官方交流群',
      groupDesc: '扫码加入交流群',
      groupQrCodeUrl: '/uploads/official/group.png',
      status: 'draft',
      publishedAt: null,
    };
    prisma.systemAnnouncement.create.mockResolvedValue(record);
    prisma.systemAnnouncement.findUnique.mockResolvedValue(record);
    prisma.systemAnnouncement.update
      .mockResolvedValueOnce({ ...record, status: 'published', publishedAt: new Date() })
      .mockResolvedValueOnce({ ...record, status: 'published', dispatchedCount: 3 });

    const res = await service.saveAnnouncement(
      {
        title: record.title,
        content: record.content,
        audience: 'all',
        deliveryMode: 'popup',
        showOfficialContact: true,
        developerWechat: record.developerWechat,
        developerQrCodeUrl: record.developerQrCodeUrl,
        groupName: record.groupName,
        groupDesc: record.groupDesc,
        groupQrCodeUrl: record.groupQrCodeUrl,
        publishNow: true,
      },
      1,
    );

    expect(res.dispatchedCount).toBe(3);
    expect(prisma.notificationEvent.upsert).toHaveBeenCalledTimes(3);
    const firstCall = prisma.notificationEvent.upsert.mock.calls[0][0];
    expect(firstCall.create.eventType).toBe('system_notice');
    expect(firstCall.create.priority).toBe('high');
    const snapshot = JSON.parse(firstCall.create.payloadSnapshot);
    expect(snapshot.deliveryMode).toBe('popup');
    expect(snapshot.showOfficialContact).toBe(true);
    expect(snapshot.developerWechat).toBe('onlynail_dev');
    expect(snapshot.groupQrCodeUrl).toBe(record.groupQrCodeUrl);
  });

  it('dispatches message-only announcement with normal priority and no popup', async () => {
    const { prisma, service } = createMocks();
    const record = {
      id: 8,
      title: '日常提醒',
      summary: '不弹窗仅消息',
      content: '仅发送系统消息。',
      audience: 'client',
      deliveryMode: 'message',
      showOfficialContact: false,
      developerWechat: null,
      developerQrCodeUrl: null,
      groupName: null,
      groupDesc: null,
      groupQrCodeUrl: null,
      status: 'draft',
      publishedAt: null,
    };
    prisma.systemAnnouncement.findUnique.mockResolvedValue(record);
    prisma.systemAnnouncement.update
      .mockResolvedValueOnce({ ...record, status: 'published', publishedAt: new Date() })
      .mockResolvedValueOnce({ ...record, status: 'published', dispatchedCount: 2 });

    await service.publishAnnouncement(8);

    expect(prisma.notificationEvent.upsert).toHaveBeenCalledTimes(2);
    const firstCall = prisma.notificationEvent.upsert.mock.calls[0][0];
    expect(firstCall.create.priority).toBe('normal');
    const snapshot = JSON.parse(firstCall.create.payloadSnapshot);
    expect(snapshot.deliveryMode).toBe('message');
    expect(snapshot.showOfficialContact).toBe(false);
  });

  it('revokes announcement and resolves pending events', async () => {
    const { prisma, service } = createMocks();
    prisma.systemAnnouncement.findUnique.mockResolvedValue({ id: 9, status: 'published' });
    prisma.systemAnnouncement.update.mockResolvedValue({ id: 9, status: 'revoked' });

    const res = await service.revokeAnnouncement(9);

    expect(res.status).toBe('revoked');
    expect(prisma.notificationEvent.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          eventType: 'system_notice',
          eventKey: { startsWith: 'system_notice:9:' },
          status: 'pending',
        }),
      }),
    );
  });

  it('returns default official contact config when not yet saved', async () => {
    const { prisma, service } = createMocks();
    prisma.officialContactConfig.findUnique.mockResolvedValue(null);

    const config = await service.getOfficialContact();
    expect(config.title).toBe('官方联系');
    expect(config.developerLabel).toBe('官方开发者微信');
  });
});
