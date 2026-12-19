import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { UpdateActionTaskDto } from './dto/update-action-task.dto';

type Candidate = {
  taskKey: string;
  type: string;
  title: string;
  description?: string;
  priority: string;
  relatedType: string;
  relatedId: number;
  actionPath: string;
  dueAt?: Date;
};

export const DYNAMIC_ACTION_TASK_TYPES = [
  'new_consultation',
  'overdue_follow_up',
  'pending_booking',
  'today_booking',
  'time_conflict',
  'address_risk',
  'allergy_risk',
  'booking_preparation',
  'deposit_pending',
  'setup_password',
  'repurchase_contact',
];
@Injectable()
export class ActionTasksService {
  private readonly inflightToday = new Map<number, Promise<any>>();

  constructor(private readonly prisma: PrismaService) {}

  async today(technicianId: number) {
    const inflight = this.inflightToday.get(technicianId);
    if (inflight) return inflight;
    const promise = this.computeToday(technicianId).finally(() => {
      if (this.inflightToday.get(technicianId) === promise) {
        this.inflightToday.delete(technicianId);
      }
    });
    this.inflightToday.set(technicianId, promise);
    return promise;
  }

  private async computeToday(technicianId: number) {
    const now = new Date(),
      start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const [leads, orders, repurchaseCustomers, technician] = await Promise.all([
      this.prisma.lead.findMany({
        where: {
          technicianId,
          status: { in: ['new', 'following_up', 'paused'] },
        },
        select: {
          id: true,
          nickname: true,
          status: true,
          nextFollowUpAt: true,
          createdAt: true,
        },
      }),
      this.prisma.order.findMany({
        where: {
          technicianId,
          status: {
            notIn: ['completed', 'cancelled', 'expired', 'rejected', 'no_show'],
          },
        },
        include: {
          intentWorks: { include: { work: true } },
          sourceWork: { include: { preparation: true } },
          customer: {
            select: {
              name: true,
              allergies: true,
              contraindications: true,
              specialReminders: true,
              profileFacts: {
                where: { status: 'active', category: { in: ['allergy', 'contraindication'] } },
                take: 10,
              },
            },
          },
        },
      }),
      this.prisma.customer.findMany({
        where: {
          technicianId,
          archivedAt: null,
          suggestedMaintenanceAt: { lte: new Date(now.getTime() + 3 * 86400000) },
          completedServiceCount: { gt: 0 },
        },
        select: {
          id: true,
          name: true,
          suggestedMaintenanceAt: true,
          lastServiceAt: true,
        },
      }),
      this.prisma.technician?.findUnique
        ? this.prisma.technician.findUnique({
            where: { id: technicianId },
            select: { id: true, mustChangePassword: true },
          })
        : Promise.resolve(null),
    ]);
    const candidates: Candidate[] = [];
    if (technician?.mustChangePassword) {
      candidates.push({
        taskKey: `${technicianId}:setup_password:technician:${technicianId}`,
        type: 'setup_password',
        title: '修改登录密码',
        description: '微信快捷注册后建议设置自定义密码，方便多端登录与找回',
        priority: 'high',
        relatedType: 'technician',
        relatedId: technicianId,
        actionPath: '/pages/technician/set-password/index',
      });
    }
    for (const lead of leads) {
      if (lead.status === 'new')
        candidates.push(
          this.leadTask(
            technicianId,
            lead,
            'new_consultation',
            '新咨询待处理',
            'high',
          ),
        );
      if (lead.nextFollowUpAt && lead.nextFollowUpAt < now)
        candidates.push(
          this.leadTask(
            technicianId,
            lead,
            'overdue_follow_up',
            '线索跟进已逾期',
            'urgent',
            lead.nextFollowUpAt,
          ),
        );
    }
    // 排除当前已有未完结有效预约的客户，避免重复打扰
    const customersWithActiveOrder = new Set(
      orders.map((order) => order.customerId).filter(Boolean),
    );
    for (const customer of repurchaseCustomers) {
      if (customersWithActiveOrder.has(customer.id)) continue;
      const dormant = Boolean(
        customer.suggestedMaintenanceAt &&
        now.getTime() - customer.suggestedMaintenanceAt.getTime() >=
          28 * 86400000,
      );
      candidates.push({
        taskKey: `${technicianId}:repurchase_contact:customer:${customer.id}:${customer.lastServiceAt?.toISOString() || 'none'}`,
        type: 'repurchase_contact',
        title: dormant ? '沉睡客户复购联系' : '老客到换甲周期',
        description: customer.name,
        priority: dormant ? 'normal' : 'high',
        relatedType: 'customer',
        relatedId: customer.id,
        actionPath: '/pages/technician/maintenance-recall/index',
        dueAt: customer.suggestedMaintenanceAt ?? undefined,
      });
    }
    for (const order of orders) {
      const path = `/pages/technician/order-detail/index?id=${order.id}`;
      if (order.bookingPhase === 'application')
        candidates.push(
          this.orderTask(
            technicianId,
            order,
            'pending_booking',
            '预约申请待确认',
            'high',
            path,
          ),
        );
      if (
        order.bookingPhase === 'booking' &&
        order.startTime >= start &&
        order.startTime < end
      )
        candidates.push(
          this.orderTask(
            technicianId,
            order,
            'today_booking',
            '今日预约',
            'high',
            path,
            order.startTime,
          ),
        );
      if (!order.address)
        candidates.push(
          this.orderTask(
            technicianId,
            order,
            'address_risk',
            '服务地址未确认',
            'urgent',
            path,
          ),
        );
      if ((order.depositAmount || 0) > 0 && !order.isDepositPaid)
        candidates.push(
          this.orderTask(
            technicianId,
            order,
            'deposit_pending',
            '定金待记录',
            'high',
            path,
          ),
        );
      const text = [
        order.remark,
        order.customDescription,
        order.customer?.allergies,
        order.customer?.contraindications,
        ...((order.customer?.profileFacts || []).map((fact) => fact.content)),
        ...order.intentWorks.map((x) => JSON.stringify(x.work)),
      ]
        .filter(Boolean)
        .join(' ');
      if (/过敏|敏感/i.test(text))
        candidates.push(
          this.orderTask(
            technicianId,
            order,
            'allergy_risk',
            '存在过敏风险',
            'urgent',
            path,
          ),
        );
      if (
        order.sourceWork?.preparation &&
        ['pending_home', 'pending_shop', 'in_progress'].includes(order.status)
      ) {
        candidates.push(
          this.orderTask(
            technicianId,
            order,
            'booking_preparation',
            '确认同款制作准备',
            'high',
            path,
            new Date(order.startTime.getTime() - 24 * 60 * 60 * 1000),
          ),
        );
      }
    }
    const confirmed = orders.filter((o) =>
      ['pending_home', 'pending_shop', 'in_progress'].includes(o.status),
    );
    for (let i = 0; i < confirmed.length; i++)
      for (let j = i + 1; j < confirmed.length; j++)
        if (
          confirmed[i].startTime < confirmed[j].endTime &&
          confirmed[i].endTime > confirmed[j].startTime
        )
          candidates.push(
            this.orderTask(
              technicianId,
              confirmed[i],
              'time_conflict',
              '预约时间存在冲突',
              'urgent',
              `/pages/technician/order-detail/index?id=${confirmed[i].id}`,
            ),
          );
    const uniqueByKey = new Map<string, Candidate>();
    for (const c of candidates) {
      if (!uniqueByKey.has(c.taskKey)) uniqueByKey.set(c.taskKey, c);
    }
    const uniqueCandidates = Array.from(uniqueByKey.values());
    const activeKeys = uniqueCandidates.map((x) => x.taskKey);
    const activeKeySet = new Set(activeKeys);

    const existingTasks = await this.prisma.actionTask.findMany({
      where: {
        technicianId,
        OR: [
          ...(activeKeys.length ? [{ taskKey: { in: activeKeys } }] : []),
          {
            status: 'pending',
            type: { in: DYNAMIC_ACTION_TASK_TYPES },
          },
        ],
      },
      select: {
        taskKey: true,
        type: true,
        status: true,
        title: true,
        description: true,
        priority: true,
        dueAt: true,
        actionPath: true,
      },
    });

    const existingByKey = new Map(existingTasks.map((t) => [t.taskKey, t]));
    const toUpsert = uniqueCandidates.filter((c) => {
      const prev = existingByKey.get(c.taskKey);
      if (!prev) return true;
      const prevDue = prev.dueAt ? prev.dueAt.getTime() : null;
      const nextDue = c.dueAt ? c.dueAt.getTime() : null;
      return (
        prev.title !== c.title ||
        (prev.description ?? null) !== (c.description ?? null) ||
        prev.priority !== c.priority ||
        prevDue !== nextDue ||
        prev.actionPath !== c.actionPath
      );
    });
    const hasStaleDynamic = existingTasks.some(
      (t) =>
        t.status === 'pending' &&
        DYNAMIC_ACTION_TASK_TYPES.includes(t.type) &&
        !activeKeySet.has(t.taskKey),
    );

    if (toUpsert.length > 0 || hasStaleDynamic) {
      await this.prisma.$transaction(async (tx) => {
        for (const c of toUpsert) {
          await tx.actionTask.upsert({
            where: { taskKey: c.taskKey },
            create: { technicianId, ...c },
            update: {
              title: c.title,
              description: c.description,
              priority: c.priority,
              dueAt: c.dueAt,
              actionPath: c.actionPath,
            },
          });
        }
        if (hasStaleDynamic) {
          await tx.actionTask.updateMany({
            where: {
              technicianId,
              status: 'pending',
              type: { in: DYNAMIC_ACTION_TASK_TYPES },
              taskKey: { notIn: activeKeys },
            },
            data: { status: 'completed', resolvedAt: now },
          });
        }
      }, { timeout: 15000 });
    }
    return this.prisma.actionTask.findMany({
      where: {
        technicianId,
        OR: [
          { status: 'pending' },
          { status: 'snoozed', remindAt: { lte: now } },
        ],
      },
      orderBy: [{ priority: 'asc' }, { dueAt: 'asc' }, { createdAt: 'asc' }],
    });
  }
  async update(technicianId: number, id: number, dto: UpdateActionTaskDto) {
    const task = await this.prisma.actionTask.findFirst({
      where: { id, technicianId },
    });
    if (!task) throw new NotFoundException('行动任务不存在');
    if (dto.status === 'snoozed' && !dto.remindAt)
      throw new BadRequestException('稍后提醒必须设置提醒时间');
    return this.prisma.actionTask.update({
      where: { id },
      data: {
        status: dto.status,
        remindAt: dto.remindAt ? new Date(dto.remindAt) : null,
        resolvedAt: ['completed', 'ignored'].includes(dto.status)
          ? new Date()
          : null,
      },
    });
  }
  private leadTask(
    t: number,
    x: any,
    type: string,
    title: string,
    priority: string,
    dueAt?: Date,
  ): Candidate {
    return {
      taskKey: `${t}:${type}:lead:${x.id}`,
      type,
      title,
      description: x.nickname || '匿名咨询',
      priority,
      relatedType: 'lead',
      relatedId: x.id,
      actionPath:
        type === 'new_consultation'
          ? '/pages/technician/chat/index'
          : '/pages/technician/customers/index',
      dueAt,
    };
  }
  private orderTask(
    t: number,
    x: any,
    type: string,
    title: string,
    priority: string,
    path: string,
    dueAt?: Date,
  ): Candidate {
    return {
      taskKey: `${t}:${type}:order:${x.id}`,
      type,
      title,
      description: x.customer?.name || x.remark || `预约 #${x.id}`,
      priority,
      relatedType: 'order',
      relatedId: x.id,
      actionPath: path,
      dueAt,
    };
  }
}
