import {
  Body,
  Controller, Get, Param, Post,
  NotFoundException, BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam } from '@nestjs/swagger';
import { PrismaService } from '../common/prisma/prisma.service';
import { RewardFundService } from '../referrals/reward-fund.service';
import { ChatGateway } from '../chat/chat.gateway';
import { assertSlotCapacityAvailable } from './booking-days.service';

@ApiTags('公开-预约确认')
@Controller('orders/confirm')
export class PublicOrdersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rewardFunds: RewardFundService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Get(':token')
  @ApiOperation({ summary: '查询待确认预约详情（无需登录）' })
  @ApiParam({ name: 'token', description: '确认 token' })
  async getByToken(@Param('token') token: string) {
    const order = await this.prisma.order.findFirst({
      where: { confirmToken: token },
      include: {
        technician: {
          select: { id: true, name: true, phone: true, avatarUrl: true },
        },
      },
    });

    if (!order) throw new NotFoundException('预约链接无效');

    if (order.confirmTokenExpiresAt && order.confirmTokenExpiresAt < new Date()) {
      return { expired: true, message: '链接已过期，请联系美甲师重新发送' };
    }

    if (order.confirmTokenUsedAt) {
      return {
        alreadyConfirmed: true,
        message: order.status === 'cancelled' ? '预约已取消' : '预约已确认',
        status: order.status,
      };
    }

    return {
      id: order.id,
      orderNo: order.orderNo,
      price: order.quotePrice,
      startTime: order.startTime,
      serviceType: order.serviceType,
      address: order.address,
      remark: order.remark,
      customDescription: order.customDescription,
      technician: order.technician,
      status: order.status,
    };
  }

  @Post(':token/accept')
  @ApiOperation({ summary: '客户确认预约（无需登录）' })
  async acceptByToken(@Param('token') token: string) {
    const order = await this.prisma.order.findFirst({
      where: { confirmToken: token },
    });
    if (!order) throw new NotFoundException('预约链接无效');
    if (order.confirmTokenExpiresAt && order.confirmTokenExpiresAt < new Date()) {
      throw new BadRequestException('链接已过期，请联系美甲师重新发送');
    }

    const result = await this.prisma.order.updateMany({
      where: { id: order.id, confirmTokenUsedAt: null },
      data: {
        status: 'pending_confirm',
        confirmTokenUsedAt: new Date(),
        confirmedAt: new Date(),
      },
    });
    if (result.count === 0) throw new BadRequestException('该链接已使用');
    this.chatGateway.broadcastBookingChanged?.(order);
    return { success: true, message: '预约已确认' };
  }

  @Post(':token/cancel')
  @ApiOperation({ summary: '客户取消预约（无需登录）' })
  async cancelByToken(@Param('token') token: string) {
    const order = await this.prisma.order.findFirst({
      where: { confirmToken: token },
    });
    if (!order) throw new NotFoundException('预约链接无效');
    if (order.confirmTokenExpiresAt && order.confirmTokenExpiresAt < new Date()) {
      throw new BadRequestException('链接已过期，请联系美甲师重新发送');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.order.updateMany({
        where: { id: order.id, confirmTokenUsedAt: null },
        data: {
          status: 'cancelled',
          confirmTokenUsedAt: new Date(),
          cancelledAt: new Date(),
          cancelReason: '客户通过链接取消',
        },
      });
      if (claimed.count > 0) {
        await this.rewardFunds.reverseOrderRedemption(tx, order.id);
      }
      return claimed;
    });
    if (result.count === 0) throw new BadRequestException('该链接已使用');
    this.chatGateway.broadcastBookingChanged?.(order);
    return { success: true, message: '预约已取消' };
  }
}

@ApiTags('公开-免登录预约')
@Controller('public/orders')
export class PublicGuestOrdersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Post('guest-book')
  @ApiOperation({ summary: '客户免登录直接提交预约（选时间 + 填手机号或微信号，上门则填地址）' })
  async guestBook(
    @Body()
    body: {
      technicianId: number;
      phone?: string;
      wechat?: string;
      clientName?: string;
      customerName?: string;
      serviceType?: string;
      serviceDate: string;
      startTime: string;
      address?: string;
      remark?: string;
      note?: string;
      workId?: number;
      serviceIds?: string[];
    },
  ) {
    const technicianId = Number(body.technicianId);
    if (!Number.isInteger(technicianId) || technicianId <= 0) {
      throw new BadRequestException('缺少有效的美甲师信息');
    }
    const rawPhone = String(body.phone || '').trim().replace(/^\+86/, '');
    const rawWechat = String(body.wechat || '').trim();
    const hasPhone = rawPhone.length > 0;
    const hasWechat = rawWechat.length > 0;
    if (!hasPhone && !hasWechat) {
      throw new BadRequestException('请至少填写手机号或微信号');
    }
    if (hasPhone && !/^1[3-9]\d{9}$/.test(rawPhone)) {
      throw new BadRequestException('请输入正确的 11 位手机号');
    }
    if (hasWechat && (rawWechat.length < 2 || rawWechat.length > 40)) {
      throw new BadRequestException('请输入有效的微信号（2-40位）');
    }
    const phone = hasPhone ? rawPhone : null;
    const wechat = hasWechat ? rawWechat : null;
    const wechatTag = wechat ? `微信号：${wechat}` : null;

    const serviceDate = String(body.serviceDate || '').trim();
    const startTimeStr = String(body.startTime || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(serviceDate) || !/^\d{1,2}:\d{2}$/.test(startTimeStr)) {
      throw new BadRequestException('请先选择有效的预约日期和时间');
    }
    const [hour, minute] = startTimeStr.split(':').map(Number);
    const startAt = new Date(
      `${serviceDate}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+08:00`,
    );
    if (Number.isNaN(startAt.getTime()) || startAt.getTime() < Date.now() - 5 * 60_000) {
      throw new BadRequestException('所选预约时间无效或已过期');
    }

    const technician = await this.prisma.technician.findFirst({
      where: { id: technicianId, status: 'active' },
    });
    if (!technician) {
      throw new NotFoundException('美甲师暂未开放预约');
    }
    let daySlotCapacity: number | null = null;
    if (this.prisma.technicianBookingDay?.findUnique) {
      const dayPolicy = await this.prisma.technicianBookingDay.findUnique({
        where: { technicianId_serviceDate: { technicianId, serviceDate } },
        select: { accepting: true, slotCapacity: true },
      });
      if (dayPolicy?.accepting === false) {
        throw new BadRequestException('该美甲师当日暂未开放接单，请选择其他日期');
      }
      daySlotCapacity = dayPolicy?.slotCapacity ?? null;
    }

    const rawType = String(body.serviceType || 'shop').trim();
    const isHome = rawType === 'home' || rawType === '上门美甲';
    if (isHome && technician.homeService === false) {
      throw new BadRequestException('该美甲师暂不支持上门美甲');
    }
    if (!isHome && technician.shopService === false) {
      throw new BadRequestException('该美甲师暂不支持到店美甲');
    }
    const guestAddress = String(body.address || '').trim();
    if (isHome && !guestAddress) {
      throw new BadRequestException('上门美甲请填写详细上门地址');
    }

    // 防刷单限流：24 小时内同一手机号/微信号向同一美甲师最多 3 笔待确认免登录预约
    const dayAgo = new Date(Date.now() - 24 * 3600_000);
    const recentPendingCount = await this.prisma.order.count({
      where: {
        technicianId,
        status: 'pending_confirm',
        source: { in: ['guest_booking', 'quote_guest'] },
        createdAt: { gte: dayAgo },
        customer: phone
          ? { phone }
          : { notes: { contains: wechatTag! } },
      },
    });
    if (recentPendingCount >= 3) {
      throw new BadRequestException('今日提交的待确认预约较多，请等待美甲师确认或直接联系美甲师');
    }

    let shopName: string | null = null;
    let shopAddress: string | null = null;
    if (!isHome) {
      try {
        const shops = technician.shopAddresses ? JSON.parse(technician.shopAddresses) : [];
        const shop = Array.isArray(shops)
          ? shops.find((s: any) => s && s.enabled !== false) || shops[0]
          : null;
        if (shop) {
          shopName = shop.name || null;
          shopAddress =
            [shop.province, shop.city, shop.district, shop.detailAddress]
              .filter(Boolean)
              .join(' ') ||
            shop.address ||
            null;
        }
      } catch {
        shopAddress = null;
      }
    }

    const durationMinutes = 90;
    const endAt = new Date(startAt.getTime() + durationMinutes * 60_000);
    const effectiveSlotCapacity = daySlotCapacity ?? technician.concurrentSlotCapacity ?? 1;
    await assertSlotCapacityAvailable(
      this.prisma,
      technicianId,
      startAt,
      endAt,
      effectiveSlotCapacity,
      undefined,
      '该时间段已被预约，请重新选择预约时间',
    );
    const now = new Date();
    const randomSuffix = Math.random().toString(16).slice(2, 10).toUpperCase();
    const orderNo = `ONG${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}${randomSuffix}`;

    const rawRemark = String(body.remark || body.note || '').trim();
    const orderRemark = [wechatTag, rawRemark].filter(Boolean).join(' · ') || null;

    const result = await this.prisma.$transaction(async (tx) => {
      let customer = phone
        ? await tx.customer.findFirst({
            where: { technicianId, phone, archivedAt: null },
            orderBy: { id: 'asc' },
          })
        : await tx.customer.findFirst({
            where: { technicianId, notes: { contains: wechatTag! }, archivedAt: null },
            orderBy: { id: 'asc' },
          });
      const isNewGuestCustomer = !customer;
      if (!customer) {
        const displayName =
          String(body.clientName || body.customerName || '').trim().slice(0, 20) ||
          (phone ? `访客${phone.slice(-4)}` : `访客(${wechat!.slice(0, 8)})`);
        customer = await tx.customer.create({
          data: {
            technicianId,
            clientUserId: null,
            name: displayName,
            phone,
            notes: wechatTag,
            address: isHome ? guestAddress : null,
            sourceType: 'guest_booking',
            pendingProfileReview: true,
            lifecycleStage: 'potential',
          },
        });
      } else if (wechatTag && !(customer.notes || '').includes(wechatTag)) {
        const nextNotes = [customer.notes, wechatTag].filter(Boolean).join('\n');
        await tx.customer.update({
          where: { id: customer.id },
          data: { notes: nextNotes },
        });
      }

      const order = await tx.order.create({
        data: {
          orderNo,
          technicianId,
          customerId: customer.id,
          clientUserId: customer.clientUserId ?? null,
          sourceWorkId: body.workId ? Number(body.workId) : null,
          startTime: startAt,
          endTime: endAt,
          serviceType: isHome ? '上门美甲' : '到店美甲',
          address: isHome ? guestAddress : shopAddress,
          remark: orderRemark,
          customTitle: '免登录线上预约',
          status: 'pending_confirm',
          bookingPhase: 'application',
          source: 'guest_booking',
          totalDurationMinutes: durationMinutes,
        },
      });

      if (tx.notificationEvent?.upsert) {
        const guestTag = isNewGuestCustomer ? '（免登录新客，可维护至客户管理）' : '（已自动匹配老客档案）';
        await tx.notificationEvent.upsert({
          where: { eventKey: `guest-order-${order.id}` },
          create: {
            eventKey: `guest-order-${order.id}`,
            eventType: 'guest_order_created',
            recipientRole: 'technician',
            recipientId: technicianId,
            orderId: order.id,
            priority: 'high',
            status: 'pending',
            payloadSnapshot: JSON.stringify({
              orderId: order.id,
              orderNo: order.orderNo,
              clientName: customer.name,
              isGuestBooking: true,
              pendingProfileReview: isNewGuestCustomer,
              serviceType: order.serviceType,
              startTime: startAt,
              title: '收到免登录新预约',
              summary: `${customer.name}${guestTag} 预约了 ${serviceDate} ${startTimeStr}（${order.serviceType}）`,
              categoryLabel: '免登录预约',
              actionType: 'internal_link',
              actionUrl: `/pages/technician/order-detail/index?id=${order.id}`,
            }),
          },
          update: {
            status: 'pending',
            resolvedAt: null,
          },
        });
      }

      return { order, customer, isNewGuestCustomer };
    });

    this.chatGateway.broadcastBookingChanged?.(result.order);

    // 仅返回脱敏预约凭证，不回显历史客户信息
    return {
      guestBooked: true,
      orderNo: result.order.orderNo,
      status: result.order.status,
      serviceType: result.order.serviceType,
      startTime: result.order.startTime,
      endTime: result.order.endTime,
      shopName,
      shopAddress: isHome ? guestAddress : shopAddress,
      technicianName: technician.name,
      totalDurationMinutes: durationMinutes,
    };
  }
}
