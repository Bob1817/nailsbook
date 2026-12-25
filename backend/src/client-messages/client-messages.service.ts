import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ChatGateway } from '../chat/chat.gateway';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateClientMessageDto } from './dto/create-client-message.dto';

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
export class ClientMessagesService {
  constructor(private readonly prisma: PrismaService, private readonly chat: ChatGateway) {}

  async findAll(clientUserId: number, conversationId: number) {
    const conversation = await this.findOwnedConversation(
      clientUserId,
      conversationId,
    );

    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });

    // Get technician info for this conversation
    const technician = await this.prisma.technician.findUnique({
      where: { id: conversation.techId },
      select: {
        id: true,
        name: true,
        avatarUrl: true,
      },
    });

    return {
      technician: technician || null,
      messages: messages.map((message) => this.mapMessage(message)),
    };
  }

  async getConversations(clientUserId: number) {
    const conversations = await this.prisma.conversation.findMany({
      where: { clientId: clientUserId },
      include: {
        technician: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            status: true,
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
        receiverType: 'client',
        receiverId: clientUserId,
        isRead: false,
      },
      _count: { id: true },
    });
    const unreadMap = new Map(
      unreadCounts.map((u) => [u.conversationId, u._count.id]),
    );

    return conversations.map((conv) => ({
      id: conv.id,
      technician: conv.technician,
      lastMessage: conv.lastMessage,
      lastMessageAt: conv.lastMessageAt,
      unreadCount: unreadMap.get(conv.id) ?? 0,
    }));
  }

  async markAsRead(clientUserId: number, conversationId: number) {
    const conversation = await this.findOwnedConversation(clientUserId, conversationId);

    const result = await this.prisma.message.updateMany({
      where: {
        conversationId,
        receiverType: 'client',
        receiverId: clientUserId,
        isRead: false,
      },
      data: { isRead: true },
    });

    if (result.count > 0) this.chat.broadcastRead(conversation, 'client', clientUserId);
    return { updated: result.count };
  }

  async getSystemNotifications(clientUserId: number) {
    const events = await this.prisma.notificationEvent.findMany({
      where: {
        recipientRole: 'client',
        recipientId: clientUserId,
        eventType: {
          in: ['platform_campaign', 'system_notice'],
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
      return {
        id: event.id,
        eventType: event.eventType,
        type: 'system',
        categoryLabel:
          payload.categoryLabel || (isSystemNotice ? '系统通知' : '活动通知'),
        announcementId: payload.announcementId ?? null,
        campaignId: payload.campaignId ?? null,
        title:
          payload.title || (isSystemNotice ? '系统通知' : '官方活动通知'),
        summary:
          payload.summary ||
          (isSystemNotice ? '点击查看系统通知详情' : '点击查看官方活动详情'),
        content: payload.content || payload.summary || '',
        deliveryMode:
          payload.deliveryMode === 'popup' ? 'popup' : 'message',
        showOfficialContact: Boolean(payload.showOfficialContact),
        developerWechat: payload.developerWechat || '',
        developerQrCodeUrl: payload.developerQrCodeUrl || '',
        groupName: payload.groupName || '',
        groupDesc: payload.groupDesc || '',
        groupQrCodeUrl: payload.groupQrCodeUrl || '',
        badgeText:
          payload.badgeText || (isSystemNotice ? '系统通知' : '活动通知'),
        coverUrl: payload.coverUrl || '',
        actionType: payload.actionType || 'page',
        actionUrl: payload.actionUrl || '',
        isRead: event.status === 'resolved',
        createdAt: event.createdAt,
      };
    });
  }

  async markSystemNotificationsAsRead(
    clientUserId: number,
    ids?: number[],
    all?: boolean,
  ) {
    const where: any = {
      recipientRole: 'client',
      recipientId: clientUserId,
      eventType: {
        in: ['platform_campaign', 'system_notice'],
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

  async forward(clientUserId: number, orderId: number) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        technicianId: true,
        orderNo: true,
        serviceType: true,
        startTime: true,
        status: true,
        quotePrice: true,
      },
    });
    if (!order) {
      throw new NotFoundException('预约不存在');
    }

    const preview = `[预约卡片] ${order.orderNo}`;
    const cardContent = JSON.stringify({
      orderNo: order.orderNo,
      serviceType: order.serviceType ?? null,
      startTime: order.startTime,
      status: order.status,
      price: order.quotePrice ?? null,
    });
    const conversation = await this.prisma.conversation.upsert({
      where: {
        clientId_techId: {
          clientId: clientUserId,
          techId: order.technicianId,
        },
      },
      update: { lastMessage: preview, lastMessageAt: new Date() },
      create: { clientId: clientUserId, techId: order.technicianId, lastMessage: preview, lastMessageAt: new Date() },
    });

    const message = await this.prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderType: 'client',
        senderId: clientUserId,
        receiverType: 'technician',
        receiverId: order.technicianId,
        messageType: 'order_card',
        content: cardContent,
        relatedType: 'order',
        relatedId: orderId,
      },
    });

    this.chat.broadcastMessage(message, conversation);
    return { message: this.mapMessage(message), conversationId: conversation.id };
  }

  async create(clientUserId: number, dto: CreateClientMessageDto) {
    this.assertMessageType(dto.messageType);
    if (dto.messageType === 'image' && !dto.imageUrl?.trim()) {
      throw new BadRequestException('图片地址不能为空');
    }

    let conversation;

    if (dto.conversationId) {
      conversation = await this.findOwnedConversation(
        clientUserId,
        dto.conversationId,
      );
    } else if (dto.techId) {
      // Create or find conversation with specific technician
      const binding = await this.prisma.clientTechBinding.findFirst({
        where: {
          clientId: clientUserId,
          techId: dto.techId,
          status: 'active',
        },
      });

      if (!binding) {
        throw new NotFoundException('您未绑定该美甲师');
      }

      const preview = dto.content ?? dto.imageUrl ?? dto.messageType;
      conversation = await this.prisma.conversation.upsert({
        where: {
          clientId_techId: {
            clientId: clientUserId,
            techId: dto.techId,
          },
        },
        update: {},
        create: {
          clientId: clientUserId,
          techId: dto.techId,
          lastMessage: preview,
          lastMessageAt: new Date(),
        },
      });
    } else {
      throw new BadRequestException('需要提供 conversationId 或 techId');
    }

    let reusedImage = false;
    const message = await this.prisma.$transaction(async (tx) => {
      // Reuse the uploaded image on retry, including after a lost HTTP response.
      if (dto.messageType === 'image' && dto.imageUrl) {
        const existing = await tx.message.findFirst({
          where: { conversationId: conversation.id, senderType: 'client', senderId: clientUserId, messageType: 'image', imageUrl: dto.imageUrl },
        });
        if (existing) {
          reusedImage = true;
          return existing;
        }
      }
      const message = await tx.message.create({
        data: {
          conversationId: conversation.id,
          senderType: 'client',
          senderId: clientUserId,
          receiverType: 'technician',
          receiverId: conversation.techId,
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

    // Get technician info
    const technician = await this.prisma.technician.findUnique({
      where: { id: conversation.techId },
      select: {
        id: true,
        name: true,
        avatarUrl: true,
      },
    });

    if (!reusedImage) this.chat.broadcastMessage(message, conversation);
    return {
      technician,
      message: this.mapMessage(message),
    };
  }

  private async findOwnedConversation(
    clientUserId: number,
    conversationId: number,
  ) {
    const conversation = await this.prisma.conversation.findFirst({
      where: {
        id: conversationId,
        clientId: clientUserId,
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
