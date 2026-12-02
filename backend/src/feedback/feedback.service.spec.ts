import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FeedbackService } from './feedback.service';
import { PublicCustomerServiceController } from './public-customer-service.controller';

describe('FeedbackService', () => {
  const prisma = {
    feedback: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    technician: {
      findUnique: jest.fn(),
    },
  };
  const dingtalkAlert = {
    sendMarkdown: jest.fn().mockResolvedValue(undefined),
  };
  const service = new FeedbackService(
    prisma as never,
    dingtalkAlert as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it('scopes client detail lookup to the signed-in owner', async () => {
    prisma.feedback.findFirst.mockResolvedValue(null);
    await expect(service.findMineById(8, 'client', 21)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.feedback.findFirst).toHaveBeenCalledWith({
      where: { id: 8, sourceType: 'client', sourceId: 21 },
    });
  });

  it('requires a reply before feedback can be resolved', async () => {
    prisma.feedback.findUnique.mockResolvedValue({
      id: 8,
      replyContent: null,
      repliedAt: null,
    });
    await expect(
      service.reply(8, { status: 'resolved', replyContent: '' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.feedback.update).not.toHaveBeenCalled();
  });

  it('stores the reply, reply time, and selected status together', async () => {
    prisma.feedback.findUnique.mockResolvedValue({
      id: 8,
      replyContent: null,
      repliedAt: null,
    });
    prisma.feedback.update.mockImplementation(({ data }) =>
      Promise.resolve({ id: 8, attachmentUrls: '[]', ...data }),
    );
    const result = await service.reply(8, {
      status: 'processing',
      replyContent: '已收到，正在核查。',
    });
    expect(result.replyContent).toBe('已收到，正在核查。');
    expect(result.status).toBe('processing');
    expect(result.repliedAt).toBeInstanceOf(Date);
  });

  it('appends admin feedback deep link to dingtalk markdown on create', async () => {
    prisma.technician.findUnique.mockResolvedValue({
      name: '测试美甲师',
      phone: '19900000001',
    });
    prisma.feedback.create.mockResolvedValue({
      id: 42,
      sourceType: 'technician',
      sourceId: 1,
      sourceName: '测试美甲师',
      sourcePhone: '19900000001',
      title: '无法导出海报',
      type: '功能建议',
      content: '点击导出没反应',
      attachmentUrls: '[]',
      status: 'pending',
    });

    await service.create({
      sourceType: 'technician',
      sourceId: 1,
      title: '无法导出海报',
      type: '功能建议',
      content: '点击导出没反应',
    });

    expect(dingtalkAlert.sendMarkdown).toHaveBeenCalledWith(
      'OnlyNail 收到新问题反馈',
      expect.stringContaining(
        '[点击直达超管后台回复 (#42)](https://admin.lunails.cn/feedback?id=42)',
      ),
    );
  });
});

describe('PublicCustomerServiceController', () => {
  const prisma = {
    feedback: {
      create: jest.fn(),
    },
  };
  const dingtalkAlert = {
    sendMarkdown: jest.fn().mockResolvedValue(undefined),
  };
  const wechatAlert = {
    notifyCustomerServiceMessage: jest.fn().mockResolvedValue(undefined),
  };
  const controller = new PublicCustomerServiceController(
    prisma as never,
    dingtalkAlert as never,
    wechatAlert as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it('maps technician_web_help and website_contact labels and appends direct reply link', async () => {
    prisma.feedback.create.mockResolvedValue({ id: 99 });

    await controller.submitMessage({
      source: 'technician_web_help',
      role: 'technician',
      content: '网页端如何导出记录？',
      phone: '19900000001',
    });

    expect(dingtalkAlert.sendMarkdown).toHaveBeenCalledWith(
      'OnlyNail 收到客服新留言',
      expect.stringContaining('美甲师 Web 后台「帮助与反馈」'),
    );
    expect(dingtalkAlert.sendMarkdown).toHaveBeenCalledWith(
      'OnlyNail 收到客服新留言',
      expect.stringContaining(
        '[点击直达超管后台回复 (#99)](https://admin.lunails.cn/feedback?id=99)',
      ),
    );

    jest.clearAllMocks();
    prisma.feedback.create.mockRejectedValue(new Error('db down'));

    await controller.submitMessage({
      source: 'website_contact',
      role: 'guest',
      content: '想了解预约功能',
    });

    expect(dingtalkAlert.sendMarkdown).toHaveBeenCalledWith(
      'OnlyNail 收到客服新留言',
      expect.stringContaining('产品官网「联系我们」'),
    );
    expect(dingtalkAlert.sendMarkdown).toHaveBeenCalledWith(
      'OnlyNail 收到客服新留言',
      expect.stringContaining(
        '[点击直达超管后台回复](https://admin.lunails.cn/feedback)',
      ),
    );
  });
});
