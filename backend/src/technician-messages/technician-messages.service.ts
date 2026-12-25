import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ChatGateway } from '../chat/chat.gateway';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateTechnicianMessageDto } from './dto/create-technician-message.dto';

const ALLOWED_MESSAGE_TYPES = new Set([
  'text',
  'image',
  'voice',
  'system',
  'quote',
  'booking',
  'order_card',
]);

@Injectable()
export class TechnicianMessagesService {
  constructor(private readonly prisma: PrismaService, private readonly chat: ChatGateway) {}

  async findAll(technicianId: number, conversationId: number) {
    const conversation = await this.findOwnedConversation(
      technicianId,
      conversationId,
    );

    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });

    // Get client info for this conversation
    const client = await this.prisma.clientUser.findUnique({
      where: { id: conversation.clientId },
      select: {
        id: true,
        nickname: true,
        avatarUrl: true,
      },
    });

    return {
      client: client || null,
      messages: messages.map((message) => this.mapMessage(message)),
    };
  }

  async getConversations(technicianId: number) {
    const conversations = await this.prisma.conversation.findMany({
      where: { techId: technicianId },
      include: {
        client: {
          select: {
            id: true,
            nickname: true,
            avatarUrl: true,
            phone: true,
          },
        },
      },
      orderBy: { lastMessageAt: 'desc' },
    });

    const conversationIds = conversations.map((c) => c.id);
    const unreadCounts = await this.prisma.message.groupBy({
      by: ['conversationId'],
      where: {
        conversationId: { in: conversationIds },
        receiverType: 'technician',
        receiverId: technicianId,
        isRead: false,
      },
      _count: { id: true },
    });
    const unreadMap = new Map(
      unreadCounts.map((u) => [u.conversationId, u._count.id]),
    );

    return conversations.map((conv) => ({
      id: conv.id,
      client: conv.client,
      lastMessage: conv.lastMessage,
      lastMessageAt: conv.lastMessageAt,
      unreadCount: unreadMap.get(conv.id) ?? 0,
    }));
  }

  async markAsRead(technicianId: number, conversationId: number) {
    const conversation = await this.findOwnedConversation(technicianId, conversationId);

    const result = await this.prisma.message.updateMany({
      where: {
        conversationId,
        receiverType: 'technician',
        receiverId: technicianId,
        isRead: false,
      },
      data: { isRead: true },
    });

    if (result.count > 0) this.chat.broadcastRead(conversation, 'technician', technicianId);
    return { updated: result.count };
  }

  async getSystemNotifications(technicianId: number) {
    const events = await this.prisma.notificationEvent.findMany({
      where: {
        recipientRole: 'technician',
        recipientId: technicianId,
        eventType: {
          in: [
            'platform_campaign',
            'system_notice',
            'booking_quote_booked',
            'booking_quote_declined',
          ],
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return events.map((event) => {
      let payload: any = {};
      try {
        payload = JSON.parse(event.payloadSnapshot || '{}');
      } catch {
        payload = {};
      }
      const isSystemNotice = event.eventType === 'system_notice';
      const defaultCategory =
        event.eventType === 'booking_quote_booked'
          ? '报价成单'
          : event.eventType === 'booking_quote_declined'
            ? '报价反馈'
            : isSystemNotice
              ? '系统通知'
              : '活动通知';
      const defaultTitle =
        event.eventType === 'booking_quote_booked'
          ? '客户已同意报价并完成预约'
          : event.eventType === 'booking_quote_declined'
            ? '客户暂未接受报价'
            : isSystemNotice
              ? '系统通知'
              : '官方活动通知';
      return {
        id: event.id,
        eventType: event.eventType,
        type: event.eventType === 'booking_quote_booked' ? 'booking' : 'system',
        categoryLabel: payload.categoryLabel || defaultCategory,
        announcementId: payload.announcementId ?? null,
        campaignId: payload.campaignId ?? null,
        quoteId: payload.quoteId ?? null,
        quoteNo: payload.quoteNo ?? null,
        orderId: payload.orderId ?? event.orderId ?? null,
        orderNo: payload.orderNo ?? null,
        declineReason: payload.declineReason ?? null,
        clientName: payload.clientName ?? null,
        title: payload.title || defaultTitle,
        summary: payload.summary || '点击查看详情',
        content: payload.content || payload.summary || '',
        deliveryMode:
          payload.deliveryMode === 'popup' ? 'popup' : 'message',
        showOfficialContact: Boolean(payload.showOfficialContact),
        developerWechat: payload.developerWechat || '',
        developerQrCodeUrl: payload.developerQrCodeUrl || '',
        groupName: payload.groupName || '',
        groupDesc: payload.groupDesc || '',
        groupQrCodeUrl: payload.groupQrCodeUrl || '',
        badgeText: payload.badgeText || payload.categoryLabel || defaultCategory,
        coverUrl: payload.coverUrl || '',
        actionType: payload.actionType || 'page',
        actionUrl: payload.actionUrl || '',
        isRead: event.status === 'resolved',
        createdAt: event.createdAt,
      };
    });
  }

  async markSystemNotificationsAsRead(
    technicianId: number,
    ids?: number[],
    all?: boolean,
  ) {
    const where: any = {
      recipientRole: 'technician',
      recipientId: technicianId,
      eventType: {
        in: [
          'platform_campaign',
          'system_notice',
          'booking_quote_booked',
          'booking_quote_declined',
        ],
      },
      status: 'pending',
    };
    if (!all) {
      const validIds = Array.isArray(ids)
        ? ids.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)
        : [];
      if (validIds.length === 0) return { updated: 0 };
      where.id = { in: validIds };
    }
    const result = await this.prisma.notificationEvent.updateMany({
      where,
      data: { status: 'resolved', resolvedAt: new Date() },
    });
    return { updated: result.count };
  }

  async forward(technicianId: number, orderId: number) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        technicianId: true,
        clientUserId: true,
        orderNo: true,
        serviceType: true,
        startTime: true,
        endTime: true,
        status: true,
        quotePrice: true,
        depositAmount: true,
        address: true,
        customTitle: true,
      },
    });
    if (!order) {
      throw new NotFoundException('预约不存在');
    }
    if (order.technicianId !== technicianId) {
      throw new BadRequestException('无权操作该预约');
    }
    if (!order.clientUserId) {
      throw new BadRequestException('该预约客户未注册，无法发送');
    }

    const preview = `[预约卡片] ${order.orderNo}`;
    const cardContent = JSON.stringify({
      orderId: order.id,
      orderNo: order.orderNo,
      serviceType: order.serviceType ?? null,
      startTime: order.startTime,
      endTime: order.endTime,
      status: order.status,
      price: order.quotePrice ?? null,
      depositAmount: order.depositAmount ?? null,
      address: order.address ?? null,
      customTitle: order.customTitle ?? null,
    });
    const conversation = await this.prisma.conversation.upsert({
      where: {
        clientId_techId: {
          clientId: order.clientUserId,
          techId: technicianId,
        },
      },
      update: { lastMessage: preview, lastMessageAt: new Date() },
      create: { clientId: order.clientUserId, techId: technicianId, lastMessage: preview, lastMessageAt: new Date() },
    });

    const message = await this.prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderType: 'technician',
        senderId: technicianId,
        receiverType: 'client',
        receiverId: order.clientUserId,
        messageType: 'order_card',
        content: cardContent,
        relatedType: 'order',
        relatedId: orderId,
      },
    });

    this.chat.broadcastMessage(message, conversation);
    return { message: this.mapMessage(message), conversationId: conversation.id };
  }

  async create(technicianId: number, dto: CreateTechnicianMessageDto) {
    this.assertMessageType(dto.messageType);
    if (dto.messageType === 'image' && !dto.imageUrl?.trim()) {
      throw new BadRequestException('图片地址不能为空');
    }

    let conversation;

    if (dto.conversationId) {
      conversation = await this.findOwnedConversation(
        technicianId,
        dto.conversationId,
      );
    } else if (dto.clientId) {
      // Verify this client is bound to this technician
      const binding = await this.prisma.clientTechBinding.findFirst({
        where: {
          clientId: dto.clientId,
          techId: technicianId,
          status: 'active',
        },
      });

      if (!binding) {
        throw new NotFoundException('该客户未绑定您');
      }

      const preview = dto.content ?? dto.imageUrl ?? dto.messageType;
      conversation = await this.prisma.conversation.upsert({
        where: {
          clientId_techId: {
            clientId: dto.clientId,
            techId: technicianId,
          },
        },
        update: {},
        create: {
          clientId: dto.clientId,
          techId: technicianId,
          lastMessage: preview,
          lastMessageAt: new Date(),
        },
      });
    } else {
      throw new BadRequestException('需要提供 conversationId 或 clientId');
    }

    let reusedImage = false;
    const message = await this.prisma.$transaction(async (tx) => {
      // Reuse the uploaded image on retry, including after a lost HTTP response.
      if (dto.messageType === 'image' && dto.imageUrl) {
        const existing = await tx.message.findFirst({
          where: { conversationId: conversation.id, senderType: 'technician', senderId: technicianId, messageType: 'image', imageUrl: dto.imageUrl },
        });
        if (existing) {
          reusedImage = true;
          return existing;
        }
      }
      const message = await tx.message.create({
        data: {
          conversationId: conversation.id,
          senderType: 'technician',
          senderId: technicianId,
          receiverType: 'client',
          receiverId: conversation.clientId,
          messageType: dto.messageType,
          content: dto.content ?? null,
          imageUrl: dto.imageUrl ?? null,
          relatedType: dto.relatedType ?? null,
          relatedId: dto.relatedId ?? null,
        },
      });
      conversation = await tx.conversation.update({
        where: { id: conversation.id },
        data: {
          lastMessage: dto.messageType === 'image' ? '[图片]' : dto.content?.slice(0, 100) || '',
          lastMessageAt: message.createdAt,
        },
      });
      return message;
    });

    // Get client info
    const client = await this.prisma.clientUser.findUnique({
      where: { id: conversation.clientId },
      select: {
        id: true,
        nickname: true,
        avatarUrl: true,
      },
    });

    if (!reusedImage) this.chat.broadcastMessage(message, conversation);
    return {
      client,
      message: this.mapMessage(message),
    };
  }

  private async findOwnedConversation(
    technicianId: number,
    conversationId: number,
  ) {
    const conversation = await this.prisma.conversation.findFirst({
      where: {
        id: conversationId,
        techId: technicianId,
      },
    });

    if (!conversation) {
      throw new NotFoundException('会话不存在');
    }

    return conversation;
  }

  private assertMessageType(messageType: string) {
    if (!ALLOWED_MESSAGE_TYPES.has(messageType)) {
      throw new BadRequestException('消息类型不支持');
    }
  }

  private mapMessage(message: any) {
    return {
      id: message.id,
      conversationId: message.conversationId,
      senderType: message.senderType ?? null,
      senderId: message.senderId ?? null,
      receiverType: message.receiverType ?? null,
      receiverId: message.receiverId ?? null,
      messageType: message.messageType ?? null,
      content: message.content ?? null,
      imageUrl: message.imageUrl ?? null,
      relatedType: message.relatedType ?? null,
      relatedId: message.relatedId ?? null,
      isRead: message.isRead,
      createdAt: message.createdAt,
    };
  }
}
