import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { calculateCustomerLifecycle } from './customer-lifecycle';
import * as bcrypt from 'bcryptjs';
import { generateRandomPassword } from '../common/auth/random-password';
import {
  decryptManagedPassword,
  encryptManagedPassword,
} from '../common/auth/managed-password';
import { CreateCustomerFollowUpDto } from './dto/create-customer-follow-up.dto';

@Injectable()
export class CustomersService {
  constructor(private prisma: PrismaService) {}

  async findAll(
    page: number = 1,
    limit: number = 20,
    technicianId?: number,
    search?: string,
    tags?: string,
  ) {
    const where: any = {};

    if (technicianId) {
      where.technicianId = technicianId;
    }

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { phone: { contains: search } },
      ];
    }

    if (tags) {
      where.tags = { contains: tags };
    }

    const [customers, total] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          technician: {
            select: {
              id: true,
              name: true,
              phone: true,
            },
          },
          clientUser: {
            select: {
              nickname: true,
              wechat: true,
              avatarUrl: true,
              passwordHash: true,
              managedPasswordCiphertext: true,
              status: true,
              bindings: { select: { techId: true, status: true } },
            },
          },
          _count: { select: { orders: true } },
          orders: {
            orderBy: { startTime: 'desc' },
            select: {
              address: true,
              status: true,
              startTime: true,
              completedAt: true,
            },
          },
          revenues: {
            where: { status: 'confirmed' },
            select: { amount: true },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.prisma.customer.count({ where }),
    ]);

    return {
      data: customers.map((customer) => {
        const { clientUser, ...safeCustomer } = customer;
        const completedServiceDates = customer.orders
          .filter((order) => order.status === 'completed')
          .map((order) => order.completedAt || order.startTime);
        const lifecycle = calculateCustomerLifecycle(completedServiceDates);
        const totalSpent = customer.revenues.reduce(
          (sum, revenue) => sum + revenue.amount,
          0,
        );
        const recentServiceAt =
          completedServiceDates.sort((a, b) => b.getTime() - a.getTime())[0] ??
          null;

        return {
          ...safeCustomer,
          bindingStatus: clientUser?.bindings?.find(binding => binding.techId === customer.technicianId)?.status ?? null,
          accountName: clientUser?.nickname || null,
          wechat: clientUser?.wechat || null,
          avatarUrl: this.absoluteUrl(
            clientUser?.avatarUrl || safeCustomer.avatarUrl,
          ),
          account: customer.clientUserId
            ? {
                linked: true,
                passwordConfigured: Boolean(clientUser?.passwordHash),
                managedPasswordAvailable: Boolean(
                  clientUser?.managedPasswordCiphertext,
                ),
                status: clientUser?.status ?? 'unknown',
              }
            : {
                linked: false,
                passwordConfigured: false,
                managedPasswordAvailable: false,
                status: null,
              },
          orders: undefined,
          revenues: undefined,
          address:
            customer.address ||
            customer.orders.find((order) => order.address)?.address ||
            null,
          orderCount: customer._count.orders,
          totalOrders: completedServiceDates.length,
          totalSpent,
          recentServiceAt,
          lifecycle,
        };
      }),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findRegisteredAccounts(
    page: number = 1,
    limit: number = 20,
    search?: string,
  ) {
    const where: any = { isDemo: false };
    if (search && search.trim()) {
      const keyword = search.trim();
      where.OR = [
        { nickname: { contains: keyword } },
        { phone: { contains: keyword } },
      ];
    }

    const [accounts, total] = await Promise.all([
      this.prisma.clientUser.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          nickname: true,
          phone: true,
          wechat: true,
          status: true,
          createdAt: true,
          bindings: {
            select: {
              id: true,
              status: true,
              bindSource: true,
              technician: {
                select: { id: true, name: true, phone: true },
              },
            },
          },
        },
      }),
      this.prisma.clientUser.count({ where }),
    ]);

    return {
      data: accounts,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async resetPassword(customerId: number) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      select: {
        clientUserId: true,
        clientUser: { select: { status: true } },
      },
    });
    if (!customer) throw new NotFoundException('客户不存在');
    if (!customer.clientUserId || !customer.clientUser) {
      throw new BadRequestException('该客户尚未关联登录账号，无法重置密码');
    }
    if (customer.clientUser.status !== 'active') {
      throw new BadRequestException('该客户账号未启用，无法重置密码');
    }

    const tempPassword = generateRandomPassword();
    const passwordHash = await bcrypt.hash(tempPassword, 10);
    await this.prisma.clientUser.update({
      where: { id: customer.clientUserId },
      data: {
        passwordHash,
        managedPasswordCiphertext: encryptManagedPassword(tempPassword),
        tokenVersion: { increment: 1 },
      },
    });

    return { tempPassword };
  }

  async getManagedPassword(customerId: number) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      select: { clientUser: { select: { managedPasswordCiphertext: true } } },
    });
    if (!customer) throw new NotFoundException('客户不存在');
    if (!customer.clientUser?.managedPasswordCiphertext) {
      throw new BadRequestException('当前密码由用户自行设置，需重置后方可查看');
    }
    return {
      password: decryptManagedPassword(
        customer.clientUser.managedPasswordCiphertext,
      ),
    };
  }

  async findOne(id: number) {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: {
        technician: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
        clientUser: {
          select: {
            nickname: true,
            wechat: true,
            avatarUrl: true,
          },
        },
        orders: {
          select: {
            id: true,
            orderNo: true,
            startTime: true,
            completedAt: true,
            status: true,
            createdAt: true,
            isDepositPaid: true,
            address: true,
            customTitle: true,
            quotePrice: true,
            serviceType: true,
            quickBooking: true,
            totalDurationMinutes: true,
            endTime: true,
            clientAddress: { select: { detailAddress: true, latitude: true, longitude: true } },
            service: { select: { name: true } },
            sourceWork: { select: { title: true } },
            customServiceRequest: { select: { title: true } },
            designRequest: { select: { title: true } },
            serviceLines: { select: { nameSnapshot: true }, orderBy: { sortOrder: 'asc' } },
            review: {
              select: {
                id: true,
                rating: true,
                content: true,
                moderationStatus: true,
                publicationStatus: true,
                technicianReply: true,
                createdAt: true,
              },
            },
          },
          orderBy: { startTime: 'desc' },
        },
        revenues: {
          where: { status: 'confirmed' },
          select: {
            id: true,
            orderId: true,
            revenueNo: true,
            amount: true,
            recognizedAt: true,
          },
          orderBy: { recognizedAt: 'desc' },
        },
        workAccesses: {
          where: { canView: true },
          orderBy: { updatedAt: 'desc' },
          include: {
            work: {
              include: { technician: { select: { id: true, name: true } } },
            },
            order: { select: { id: true, orderNo: true, startTime: true } },
          },
        },
        followUps: {
          orderBy: { plannedAt: 'desc' },
          take: 50,
        },
        leads: { orderBy: { createdAt: 'desc' }, take: 50 },
        serviceRecords: {
          orderBy: { actualEndTime: 'desc' },
          take: 50,
          include: { photos: { orderBy: [{ stage: 'asc' }, { sortOrder: 'asc' }] } },
        },
        profileFacts: {
          where: { status: { in: ['active', 'pending'] } },
          orderBy: { lastConfirmedAt: 'desc' },
        },
        lifecycleHistories: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    const businessSummary = this.buildBusinessSummary(
      customer.orders,
      customer.revenues,
    );
    const calculatedLifecycle = calculateCustomerLifecycle(
      customer.orders
        .filter((order) => order.status === 'completed')
        .map((order) => order.completedAt || order.startTime),
    );
    const lifecycle = customer.lifecycleManual
      ? {
          ...calculatedLifecycle,
          status: customer.lifecycleStage,
          reason: customer.lifecycleHistories[0]?.reason || '人工调整',
          manual: true,
        }
      : calculatedLifecycle;
    const activeSince = new Date();
    activeSince.setFullYear(activeSince.getFullYear() - 1);
    const workAccesses = customer.workAccesses ?? [];
    const interactionDates = [
      ...(customer.orders ?? []).map((item) => item.createdAt),
      ...(customer.revenues ?? []).map((item) => item.recognizedAt),
      ...(customer.followUps ?? []).map((item) => item.createdAt),
      ...(customer.workAccesses ?? []).map((item) => item.createdAt),
    ];
    const archiveEligible =
      !customer.archivedAt &&
      interactionDates.every((date) => new Date(date) < activeSince);

    const followUpOrderIds = [
      ...new Set(
        (customer.followUps ?? [])
          .map((item) => item.relatedOrderId)
          .filter((id): id is number => typeof id === 'number'),
      ),
    ];
    const followUpWorkIds = [
      ...new Set(
        (customer.followUps ?? [])
          .map((item) => item.relatedWorkId)
          .filter((id): id is number => typeof id === 'number'),
      ),
    ];
    let followUpOrders: Array<{
      id: number;
      orderNo: string;
      startTime: Date;
      status: string;
      customTitle: string | null;
      service: { name: string | null } | null;
    }> = [];
    let followUpWorks: Array<{
      id: number;
      title: string | null;
      coverUrl: string | null;
    }> = [];
    if (followUpOrderIds.length) {
      followUpOrders = await this.prisma.order.findMany({
        where: { id: { in: followUpOrderIds } },
        select: {
          id: true,
          orderNo: true,
          startTime: true,
          status: true,
          customTitle: true,
          service: { select: { name: true } },
        },
      });
    }
    if (followUpWorkIds.length) {
      followUpWorks = await this.prisma.nailWork.findMany({
        where: { id: { in: followUpWorkIds } },
        select: { id: true, title: true, coverUrl: true },
      });
    }
    const followUps = (customer.followUps ?? []).map((item) => {
      const relatedOrder =
        followUpOrders.find((order) => order.id === item.relatedOrderId) ||
        null;
      const relatedWork =
        followUpWorks.find((work) => work.id === item.relatedWorkId) || null;
      return {
        ...item,
        relatedOrder,
        relatedWork: relatedWork
          ? { ...relatedWork, coverUrl: this.absoluteUrl(relatedWork.coverUrl) }
          : null,
      };
    });

    const { clientUser, ...safeCustomer } = customer;

    return {
      ...safeCustomer,
      followUps,
      accountName: clientUser?.nickname || null,
      wechat: clientUser?.wechat || null,
      avatarUrl: this.absoluteUrl(
        clientUser?.avatarUrl || safeCustomer.avatarUrl,
      ),
      businessSummary,
      lifecycle,
      archiveEligible,
      relatedWorks: workAccesses
        .filter((access) => access.work.isVisible)
        .map((access) => ({
          id: access.work.id,
          title: access.work.title,
          coverUrl: this.absoluteUrl(access.work.coverUrl),
          tags: this.parseTags(access.work.tags),
          visibilityScope: access.work.visibilityScope,
          orderId: access.orderId,
          orderNo: access.order?.orderNo ?? null,
          serviceDate: access.order?.startTime ?? access.work.createdAt,
          permissions: {
            canShare: access.canShare,
            canFavorite: access.canFavorite,
            canLike: access.canLike,
            canComment: access.canComment,
          },
        })),
      reviews: (customer.orders ?? [])
        .filter((order: any) => order.review)
        .map((order: any) => order.review),
      timeline: [
        ...(customer.leads ?? []).map((item) => ({
          type: 'consultation',
          at: item.createdAt,
          id: item.id,
        })),
        ...customer.orders.map((item) => ({
          type: 'booking',
          at: item.createdAt,
          id: item.id,
          status: item.status,
        })),
        ...(customer.serviceRecords ?? []).map((item) => ({
          type: 'service',
          at: item.actualEndTime || item.updatedAt,
          id: item.id,
          amount: item.actualAmount,
        })),
      ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()),
      // 地址回退：客户地址 → 最近一笔有地址的订单
      address:
        customer.address ||
        customer.orders.find((order) => order.address)?.address ||
        null,
    };
  }

  async updateProfile(
    id: number,
    technicianId: number,
    data: Record<string, unknown>,
  ) {
    await this.assertOwned(id, technicianId);
    const allowed = [
      'notes',
      'preferredStyles',
      'preferredColors',
      'preferredNailShapes',
      'preferredNailLengths',
      'preferredPriceMin',
      'preferredPriceMax',
      'allergies',
      'contraindications',
      'specialReminders',
      'referrer',
    ];
    const update = Object.fromEntries(
      allowed
        .filter((key) => data[key] !== undefined)
        .map((key) => [key, data[key]]),
    );
    if (Number(update.preferredPriceMax) < Number(update.preferredPriceMin))
      throw new BadRequestException('价格区间无效');
    return this.prisma.customer.update({ where: { id }, data: update });
  }

  async updateLifecycle(
    id: number,
    technicianId: number,
    stage: string,
    reason: string,
  ) {
    if (!['potential', 'new', 'active', 'due', 'dormant'].includes(stage))
      throw new BadRequestException('客户阶段无效');
    if (!reason?.trim())
      throw new BadRequestException('人工调整阶段必须填写原因');
    const customer = await this.assertOwned(id, technicianId);
    return this.prisma.$transaction(async (tx) => {
      await tx.customerLifecycleHistory.create({
        data: {
          customerId: id,
          technicianId,
          fromStage: customer.lifecycleStage,
          toStage: stage,
          reason: reason.trim(),
        },
      });
      return tx.customer.update({
        where: { id },
        data: { lifecycleStage: stage, lifecycleManual: true },
      });
    });
  }

  async mergeCustomers(
    technicianId: number,
    targetId: number,
    duplicateId: number,
  ) {
    if (targetId === duplicateId)
      throw new BadRequestException('不能合并同一客户');
    const [target, duplicate] = await Promise.all([
      this.assertOwned(targetId, technicianId),
      this.assertOwned(duplicateId, technicianId),
    ]);
    if (
      target.clientUserId &&
      duplicate.clientUserId &&
      target.clientUserId !== duplicate.clientUserId
    )
      throw new ConflictException('两个客户绑定了不同账号，不能自动合并');
    return this.prisma.$transaction(async (tx) => {
      await tx.order.updateMany({
        where: { customerId: duplicateId },
        data: { customerId: targetId },
      });
      await tx.revenue.updateMany({
        where: { customerId: duplicateId },
        data: { customerId: targetId },
      });
      await tx.serviceRecord.updateMany({
        where: { customerId: duplicateId },
        data: { customerId: targetId },
      });
      await tx.lead.updateMany({
        where: { customerId: duplicateId },
        data: { customerId: targetId },
      });
      await tx.nailWorkClientAccess.updateMany({
        where: { customerId: duplicateId },
        data: { customerId: targetId },
      });
      await tx.publicationConsent.updateMany({
        where: { customerId: duplicateId },
        data: { customerId: targetId },
      });
      await tx.customer.update({
        where: { id: targetId },
        data: {
          completedServiceCount: { increment: duplicate.completedServiceCount },
          lifetimePaidAmount: { increment: duplicate.lifetimePaidAmount },
          lastServiceAt:
            !target.lastServiceAt ||
            (duplicate.lastServiceAt &&
              duplicate.lastServiceAt > target.lastServiceAt)
              ? duplicate.lastServiceAt
              : target.lastServiceAt,
          clientUserId: target.clientUserId || duplicate.clientUserId,
        },
      });
      await tx.customer.delete({ where: { id: duplicateId } });
      return { targetId, mergedCustomerId: duplicateId };
    });
  }

  async anonymizeCustomer(id: number, technicianId: number) {
    await this.assertOwned(id, technicianId);
    return this.prisma.customer.update({
      where: { id },
      data: {
        name: `已匿名客户-${id}`,
        phone: null,
        avatarUrl: null,
        gender: null,
        birthday: null,
        address: null,
        notes: null,
        allergies: null,
        contraindications: null,
        specialReminders: null,
        clientUserId: null,
        anonymizedAt: new Date(),
        archivedAt: new Date(),
      },
    });
  }

  private async assertOwned(id: number, technicianId: number) {
    const customer = await this.prisma.customer.findFirst({
      where: { id, technicianId },
    });
    if (!customer) throw new NotFoundException('客户不存在');
    return customer;
  }

  private absoluteUrl(url: string | null) {
    if (!url || url.startsWith('http')) return url;
    return `${process.env.UPLOAD_BASE_URL || 'http://localhost:3000'}${url}`;
  }

  private parseTags(tags: string | null) {
    return tags
      ? tags
          .split(/[,，]/)
          .map((tag) => tag.trim())
          .filter(Boolean)
      : [];
  }

  private buildBusinessSummary(
    orders: Array<{
      id: number;
      status: string;
      startTime: Date;
      completedAt: Date | null;
    }>,
    revenues: Array<{
      id: number;
      orderId: number;
      amount: number;
    }>,
  ) {
    const defaultServiceCycleDays = 28;
    const completedOrders = orders
      .filter((order) => order.status === 'completed')
      .map((order) => ({
        ...order,
        serviceAt: order.completedAt || order.startTime,
      }))
      .sort((a, b) => a.serviceAt.getTime() - b.serviceAt.getTime());

    const completedServiceCount = completedOrders.length;
    const confirmedSpend = revenues.reduce(
      (sum, revenue) => sum + revenue.amount,
      0,
    );
    const averageTicket =
      completedServiceCount > 0 ? confirmedSpend / completedServiceCount : null;

    let averageServiceCycleDays: number | null = null;
    if (completedServiceCount >= 2) {
      const totalIntervalDays = completedOrders
        .slice(1)
        .reduce((sum, order, index) => {
          const previous = completedOrders[index];
          return (
            sum +
            (order.serviceAt.getTime() - previous.serviceAt.getTime()) /
              86_400_000
          );
        }, 0);
      averageServiceCycleDays =
        Math.round((totalIntervalDays / (completedServiceCount - 1)) * 10) / 10;
    }

    const firstServiceAt = completedOrders[0]?.serviceAt ?? null;
    const lastServiceAt =
      completedOrders[completedServiceCount - 1]?.serviceAt ?? null;
    const serviceCycleDays = averageServiceCycleDays ?? defaultServiceCycleDays;
    const expectedNextServiceAt = lastServiceAt
      ? new Date(lastServiceAt.getTime() + serviceCycleDays * 86_400_000)
      : null;

    return {
      firstServiceAt,
      lastServiceAt,
      completedServiceCount,
      confirmedSpend,
      averageTicket,
      averageServiceCycleDays,
      expectedNextServiceAt,
      serviceCycleDays,
      serviceCycleSource:
        averageServiceCycleDays === null ? 'default' : 'personal',
      defaultServiceCycleDays,
      completedOrderIds: completedOrders.map((order) => order.id),
      revenueIds: revenues.map((revenue) => revenue.id),
    };
  }

  async findOneForTechnician(id: number, technicianId: number) {
    const customer = await this.findOne(id);

    if (customer.technicianId !== technicianId) {
      throw new ForbiddenException('无权访问该客户');
    }

    return customer;
  }

  async archiveCustomer(customerId: number, technicianId: number) {
    await this.assertTechnicianCustomer(customerId, technicianId);
    const activeSince = new Date();
    activeSince.setFullYear(activeSince.getFullYear() - 1);
    const recentInteraction = await this.prisma.customer.findFirst({
      where: {
        id: customerId,
        technicianId,
        OR: [
          { orders: { some: { createdAt: { gte: activeSince } } } },
          { revenues: { some: { createdAt: { gte: activeSince } } } },
          { followUps: { some: { createdAt: { gte: activeSince } } } },
          { workAccesses: { some: { createdAt: { gte: activeSince } } } },
        ],
      },
      select: { id: true },
    });
    if (recentInteraction) {
      throw new BadRequestException('仅可归档最近 12 个月无有效互动的客户');
    }
    return this.prisma.customer.update({
      where: { id: customerId },
      data: { archivedAt: new Date() },
    });
  }

  async createFollowUp(
    customerId: number,
    technicianId: number,
    body: CreateCustomerFollowUpDto,
  ) {
    await this.assertTechnicianCustomer(customerId, technicianId);
    const normalizedContent = body.content.trim();
    if (!normalizedContent) {
      throw new BadRequestException('跟进内容不能为空');
    }
    const plannedDate = new Date(body.plannedAt);
    if (Number.isNaN(plannedDate.getTime())) {
      throw new BadRequestException('计划跟进时间无效');
    }
    if (body.relatedOrderId) {
      const order = await this.prisma.order.findFirst({
        where: { id: body.relatedOrderId, customerId, technicianId },
        select: { id: true },
      });
      if (!order) {
        throw new BadRequestException('关联预约不存在或不属于该客户');
      }
    }
    if (body.relatedWorkId) {
      const work = await this.prisma.nailWork.findFirst({
        where: { id: body.relatedWorkId, techId: technicianId },
        select: { id: true },
      });
      if (!work) {
        throw new BadRequestException('关联作品不存在');
      }
    }
    const nailProjects = body.nailProjects?.trim();
    const materials = body.materials?.trim();
    const tools = body.tools?.trim();
    return this.prisma.customerFollowUp.create({
      data: {
        customerId,
        technicianId,
        content: normalizedContent,
        plannedAt: plannedDate,
        relatedOrderId: body.relatedOrderId || null,
        relatedWorkId: body.relatedWorkId || null,
        beforePhotos: body.beforePhotos?.length
          ? JSON.stringify(body.beforePhotos)
          : null,
        afterPhotos: body.afterPhotos?.length
          ? JSON.stringify(body.afterPhotos)
          : null,
        nailProjects: nailProjects || null,
        materials: materials || null,
        tools: tools || null,
      },
    });
  }

  async completeFollowUp(
    customerId: number,
    followUpId: number,
    technicianId: number,
  ) {
    await this.assertTechnicianCustomer(customerId, technicianId);
    const result = await this.prisma.customerFollowUp.updateMany({
      where: {
        id: followUpId,
        customerId,
        technicianId,
        status: 'pending',
      },
      data: {
        status: 'completed',
        completedAt: new Date(),
      },
    });
    if (result.count === 0) {
      const existing = await this.prisma.customerFollowUp.findFirst({
        where: { id: followUpId, customerId, technicianId },
      });
      if (!existing) throw new NotFoundException('跟进记录不存在');
    }
    return this.prisma.customerFollowUp.findFirst({
      where: { id: followUpId, customerId, technicianId },
    });
  }

  async getTodayFollowUps(technicianId: number, now: Date = new Date()) {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return this.prisma.customerFollowUp.findMany({
      where: {
        technicianId,
        status: 'pending',
        plannedAt: { gte: start, lt: end },
      },
      orderBy: { plannedAt: 'asc' },
      include: {
        customer: {
          select: { id: true, name: true, phone: true, avatarUrl: true },
        },
      },
    });
  }

  async createProfileFact(
    customerId: number,
    technicianId: number,
    category: string,
    content: string,
  ) {
    await this.assertTechnicianCustomer(customerId, technicianId);
    if (!['allergy', 'contraindication', 'preference', 'communication', 'reminder'].includes(category)) {
      throw new BadRequestException('档案分类不正确');
    }
    const text = String(content || '').trim();
    if (!text) {
      throw new BadRequestException('档案内容不能为空');
    }
    const now = new Date();
    return this.prisma.customerProfileFact.upsert({
      where: { customerId_category_content: { customerId, category, content: text } },
      create: {
        customerId,
        category,
        content: text,
        status: 'active',
        confirmedById: technicianId,
        firstObservedAt: now,
        lastConfirmedAt: now,
      },
      update: {
        status: 'active',
        confirmedById: technicianId,
        lastConfirmedAt: now,
      },
    });
  }

  async updateProfileFact(
    customerId: number,
    factId: number,
    technicianId: number,
    status: 'active' | 'inactive',
  ) {
    await this.assertTechnicianCustomer(customerId, technicianId);
    if (!['active', 'inactive'].includes(status)) {
      throw new BadRequestException('档案状态不正确');
    }
    const result = await this.prisma.customerProfileFact.updateMany({
      where: { id: factId, customerId },
      data: {
        status,
        lastConfirmedAt: new Date(),
        confirmedById: technicianId,
      },
    });
    if (result.count === 0) {
      throw new NotFoundException('客户档案信息不存在');
    }
    return this.prisma.customerProfileFact.findUnique({ where: { id: factId } });
  }

  private async assertTechnicianCustomer(
    customerId: number,
    technicianId: number,
  ) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      select: { technicianId: true },
    });
    if (!customer) throw new NotFoundException('客户不存在');
    if (customer.technicianId !== technicianId) {
      throw new ForbiddenException('无权访问该客户');
    }
  }

  async updateTags(id: number, technicianId: number, tags: string) {
    const customer = await this.findOne(id);

    if (customer.technicianId !== technicianId) {
      throw new ForbiddenException('无权修改该客户标签');
    }

    return this.prisma.customer.update({
      where: { id },
      data: { tags: tags || null },
      select: { id: true, name: true, tags: true },
    });
  }

  async updateName(id: number, technicianId: number, name: string) {
    const customer = await this.findOne(id);

    if (customer.technicianId !== technicianId) {
      throw new ForbiddenException('无权修改该客户名称');
    }

    if (!name || !name.trim()) {
      throw new ForbiddenException('客户名称不能为空');
    }

    return this.prisma.customer.update({
      where: { id },
      data: { name: name.trim() },
      select: { id: true, name: true, tags: true },
    });
  }

  async updateNotes(
    id: number,
    technicianId: number,
    notes: string,
  ) {
    await this.assertOwned(id, technicianId);
    return this.prisma.customer.update({
      where: { id },
      data: { notes: (notes || '').trim() || null },
      select: { id: true, notes: true },
    });
  }

  async getDistinctTags(technicianId: number) {
    const [customers, templates] = await Promise.all([
      this.prisma.customer.findMany({
        where: { technicianId, tags: { not: null } },
        select: { tags: true },
      }),
      this.getTagTemplates(technicianId, 'customer'),
    ]);

    const tagSet = new Set<string>(templates.map((item) => item.name));
    for (const c of customers) {
      if (c.tags) {
        c.tags
          .split(/[,，]/)
          .map((t) => t.trim())
          .filter(Boolean)
          .forEach((t) => tagSet.add(t));
      }
    }
    return [...tagSet].sort();
  }

  async getTagTemplates(
    technicianId: number,
    type: 'customer' | 'work' = 'customer',
  ) {
    return (await this.getAllTagTemplates(technicianId)).filter(
      (item) => item.type === type,
    );
  }

  private async getAllTagTemplates(technicianId: number) {
    const technician = await this.prisma.technician.findUnique({
      where: { id: technicianId },
      select: { customTags: true },
    });
    if (!technician) throw new NotFoundException('美甲师不存在');
    return this.parseTagTemplates(technician.customTags);
  }

  async createTagTemplate(
    technicianId: number,
    rawName: string,
    type: 'customer' | 'work' = 'customer',
  ) {
    const name = (rawName || '').trim();
    if (!name) throw new BadRequestException('标签名称不能为空');
    if (name.length > 12) throw new BadRequestException('标签名称最多12个字');
    const templates = await this.getAllTagTemplates(technicianId);
    const categoryTemplates = templates.filter((item) => item.type === type);
    if (categoryTemplates.some((item) => item.name === name)) {
      throw new ConflictException('标签已存在');
    }
    if (categoryTemplates.length >= 30)
      throw new BadRequestException('最多创建30个标签');
    const created = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      type,
    };
    await this.saveTagTemplates(technicianId, templates.concat(created));
    return created;
  }

  async deleteTagTemplate(technicianId: number, templateId: string) {
    const templates = await this.getAllTagTemplates(technicianId);
    const next = templates.filter((item) => item.id !== templateId);
    if (next.length === templates.length)
      throw new NotFoundException('标签不存在');
    await this.saveTagTemplates(technicianId, next);
    return { success: true };
  }

  private parseTagTemplates(
    value: string | null,
  ): Array<{
    id: string;
    name: string;
    type: 'customer' | 'work';
    color?: string;
  }> {
    if (!value) return [];
    try {
      const parsed = JSON.parse(value);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((item, index) =>
          typeof item === 'string'
            ? { id: `legacy-${index}`, name: item.trim(), type: 'customer' as const }
            : {
                id: String(item.id || `legacy-${index}`),
                name: String(item.name || '').trim(),
                type: item.type === 'work' ? ('work' as const) : ('customer' as const),
                ...(item.color ? { color: String(item.color) } : {}),
              },
        )
        .filter((item) => item.name);
    } catch {
      return [];
    }
  }

  private async saveTagTemplates(
    technicianId: number,
    templates: Array<{
      id: string;
      name: string;
      type: 'customer' | 'work';
      color?: string;
    }>,
  ) {
    await this.prisma.technician.update({
      where: { id: technicianId },
      data: { customTags: JSON.stringify(templates) },
    });
  }
}
