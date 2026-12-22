import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { BookingMutexService } from './booking-mutex.service';
import { getBusinessDateTimeParts, parseBusinessDateTime } from './business-time';
import { isLaunchTechnician } from '../common/miniprogram-launch-mode';

export const MIN_DAILY_BOOKING_LIMIT = 1;
export const MAX_DAILY_BOOKING_LIMIT = 30;
export const MIN_APPOINTMENT_BUFFER_MINUTES = 15;
export const MAX_APPOINTMENT_BUFFER_MINUTES = 180;
export const APPOINTMENT_BUFFER_STEP_MINUTES = 15;
export const MIN_CONCURRENT_SLOT_CAPACITY = 1;
export const MAX_CONCURRENT_SLOT_CAPACITY = 5;
export const DEFAULT_DAILY_BOOKING_LIMIT = 2;
export const DEFAULT_APPOINTMENT_BUFFER_MINUTES = 60;
export const DEFAULT_CONCURRENT_SLOT_CAPACITY = 1;

export type BookingCapacityPolicy = {
  dailyBookingLimit: number;
  appointmentBufferMinutes: number;
  concurrentSlotCapacity: number;
};

export function maxSimultaneousOverlap(
  intervals: Array<{ startTime: Date; endTime: Date }>,
  windowStart: Date,
  windowEnd: Date,
): number {
  const wStart = windowStart.getTime();
  const wEnd = windowEnd.getTime();
  if (!Number.isFinite(wStart) || !Number.isFinite(wEnd) || wEnd <= wStart) return 0;
  const events: Array<{ t: number; delta: number }> = [];
  for (const item of intervals) {
    const s = Math.max(wStart, new Date(item.startTime).getTime());
    const e = Math.min(wEnd, new Date(item.endTime).getTime());
    if (e > s) {
      events.push({ t: s, delta: 1 });
      events.push({ t: e, delta: -1 });
    }
  }
  events.sort((a, b) => (a.t !== b.t ? a.t - b.t : a.delta - b.delta));
  let active = 0;
  let peak = 0;
  for (const ev of events) {
    active += ev.delta;
    if (active > peak) peak = active;
  }
  return peak;
}

export async function assertSlotCapacityAvailable(
  tx: { blockedTimeSlot?: { findFirst?: Function; findMany?: Function } },
  techId: number,
  startTime: Date,
  endTime: Date,
  slotCapacity = 1,
  excludeOrderId?: number,
  errorMessage = '该时间段已经被其他用户预约，请重新选择预约时间',
) {
  const capacity = Math.max(1, Number(slotCapacity) || 1);
  const where: any = {
    techId,
    ...(excludeOrderId ? { OR: [{ orderId: null }, { orderId: { not: excludeOrderId } }] } : {}),
    startTime: { lt: endTime },
    endTime: { gt: startTime },
  };
  if (capacity <= 1 && typeof tx.blockedTimeSlot?.findMany !== 'function') {
    if (typeof tx.blockedTimeSlot?.findFirst === 'function') {
      const conflict = await tx.blockedTimeSlot.findFirst({ where, select: { id: true } });
      if (conflict) throw new BadRequestException(errorMessage);
    }
    return;
  }
  if (typeof tx.blockedTimeSlot?.findMany !== 'function') return;
  const overlapping = await tx.blockedTimeSlot.findMany({
    where,
    select: { id: true, orderId: true, startTime: true, endTime: true },
  });
  if (!Array.isArray(overlapping) || overlapping.length === 0) return;
  if (overlapping.some((row: { orderId: number | null }) => row.orderId == null)) {
    throw new BadRequestException(errorMessage);
  }
  const peak = maxSimultaneousOverlap(overlapping, startTime, endTime);
  if (peak >= capacity) {
    throw new BadRequestException(
      capacity > 1
        ? `该时段接待名额已满（同时段上限 ${capacity} 位），请选择其他时间`
        : errorMessage,
    );
  }
}

function nextBusinessDate(serviceDate: string) {
  const start = parseBusinessDateTime(serviceDate, '00:00');
  return new Date(start.getTime() + 24 * 60 * 60 * 1000);
}

export function withAppointmentBuffer(endTime: Date, minutes: number) {
  return new Date(endTime.getTime() + minutes * 60 * 1000);
}

export function businessDate(date: Date) {
  const p = getBusinessDateTimeParts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

export function assertBookingDate(value: string) {
  const date = parseBusinessDateTime(value, '00:00');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || businessDate(date) !== value) {
    throw new BadRequestException('预约日期无效');
  }
}

export function quickBookingEnabled(technicianId: number, configured?: boolean | null) {
  if (typeof configured === 'boolean') return configured;
  return Number.isInteger(technicianId) && technicianId > 0 && (process.env.QUICK_BOOKING_TECHNICIAN_IDS || '').split(',').some(id => Number(id.trim()) === technicianId);
}

export async function assertBookingDayOpen(tx: Prisma.TransactionClient, technicianId: number, serviceDate: string) {
  assertBookingDate(serviceDate);
  const day = await tx.technicianBookingDay.findUnique({ where: { technicianId_serviceDate: { technicianId, serviceDate } } });
  if (day && !day.accepting) throw new ConflictException('美甲师已停止当日接单，请选择其他日期');
  return day;
}

@Injectable()
export class BookingDaysService {
  constructor(private readonly prisma: PrismaService, private readonly mutex: BookingMutexService) {}

  async settings(technicianId: number) {
    const technician = isLaunchTechnician(technicianId)
      ? await this.prisma.technician.findUnique({ where: { id: technicianId }, select: { id: true, quickBookingEnabled: true, depositMode: true, depositValue: true, dailyBookingLimit: true, appointmentBufferMinutes: true, concurrentSlotCapacity: true } })
      : null;
    if (!technician) {
      throw new NotFoundException('美甲师不存在');
    }
    const days = await this.prisma.technicianBookingDay.findMany({
      where: { technicianId, serviceDate: { gte: businessDate(new Date()) } },
      select: { serviceDate: true, accepting: true, slotCapacity: true, version: true },
      orderBy: { serviceDate: 'asc' },
    });
    const today = parseBusinessDateTime(businessDate(new Date()), '00:00');
    const [blockedSlots, capacitySlots] = await Promise.all([
      this.prisma.blockedTimeSlot.findMany({ where: { techId: technicianId, endTime: { gte: new Date() } }, select: { orderId: true, startTime: true, endTime: true } }),
      this.prisma.blockedTimeSlot.findMany({ where: { techId: technicianId, orderId: { not: null }, startTime: { gte: today } }, select: { orderId: true, startTime: true } }),
    ]);
    // Aggregate per-service deposit as a reference total (actual booking uses per-service calculation)
    const services = await this.prisma.service.findMany({
      where: { technicianId, archivedAt: null, isBookable: true, depositMode: { not: 'none' } },
      select: { priceMinFen: true, depositMode: true, depositValue: true },
    });
    let totalDepositFen = 0;
    for (const svc of services) {
      if (svc.depositMode === 'fixed' && svc.depositValue > 0) {
        totalDepositFen += svc.depositValue;
      } else if (svc.depositMode === 'percentage' && svc.depositValue > 0 && svc.priceMinFen) {
        totalDepositFen += Math.round(svc.priceMinFen * svc.depositValue / 10000);
      }
    }
    const depositMode = totalDepositFen > 0 ? 'fixed' : 'none';
    const depositValue = totalDepositFen;
    const bookingCounts = capacitySlots.reduce<Record<string, number>>((counts, slot: { orderId: number | null; startTime: Date }) => {
      const date = businessDate(slot.startTime);
      counts[date] = (counts[date] || 0) + 1;
      return counts;
    }, {});
    return {
      depositMode,
      depositValue,
      quickBookingEnabled: quickBookingEnabled(technicianId, technician.quickBookingEnabled),
      dailyBookingLimit: technician.dailyBookingLimit,
      appointmentBufferMinutes: technician.appointmentBufferMinutes,
      concurrentSlotCapacity: technician.concurrentSlotCapacity ?? DEFAULT_CONCURRENT_SLOT_CAPACITY,
      bookingCounts,
      days,
      blockedSlots,
    };
  }

  async updateSettings(technicianId: number, quickBookingEnabled: boolean) {
    return this.prisma.technician.update({
      where: { id: technicianId }, data: { quickBookingEnabled }, select: { quickBookingEnabled: true },
    });
  }

  async updateCapacity(
    technicianId: number,
    dailyBookingLimit: number,
    appointmentBufferMinutes: number,
    concurrentSlotCapacity?: number,
  ) {
    if (!Number.isInteger(dailyBookingLimit) || dailyBookingLimit < MIN_DAILY_BOOKING_LIMIT || dailyBookingLimit > MAX_DAILY_BOOKING_LIMIT) {
      throw new BadRequestException(`每日接待上限需设置为 ${MIN_DAILY_BOOKING_LIMIT} 至 ${MAX_DAILY_BOOKING_LIMIT} 人`);
    }
    if (!Number.isInteger(appointmentBufferMinutes)
      || appointmentBufferMinutes < MIN_APPOINTMENT_BUFFER_MINUTES
      || appointmentBufferMinutes > MAX_APPOINTMENT_BUFFER_MINUTES
      || appointmentBufferMinutes % APPOINTMENT_BUFFER_STEP_MINUTES !== 0) {
      throw new BadRequestException('预约间隔需设置为 15 至 180 分钟，且以 15 分钟递增');
    }
    if (concurrentSlotCapacity !== undefined) {
      if (!Number.isInteger(concurrentSlotCapacity) || concurrentSlotCapacity < MIN_CONCURRENT_SLOT_CAPACITY || concurrentSlotCapacity > MAX_CONCURRENT_SLOT_CAPACITY) {
        throw new BadRequestException(`同时段最大接待人数需设置为 ${MIN_CONCURRENT_SLOT_CAPACITY} 至 ${MAX_CONCURRENT_SLOT_CAPACITY} 人`);
      }
    }
    const data: {
      dailyBookingLimit: number;
      appointmentBufferMinutes: number;
      concurrentSlotCapacity?: number;
    } = { dailyBookingLimit, appointmentBufferMinutes };
    if (concurrentSlotCapacity !== undefined) {
      data.concurrentSlotCapacity = concurrentSlotCapacity;
    }
    return this.prisma.technician.update({
      where: { id: technicianId },
      data,
      select: { dailyBookingLimit: true, appointmentBufferMinutes: true, concurrentSlotCapacity: true },
    });
  }

  async updateDayCapacity(
    technicianId: number,
    serviceDate: string,
    slotCapacity: number | null,
  ) {
    assertBookingDate(serviceDate);
    if (serviceDate < businessDate(new Date())) {
      throw new BadRequestException('不能修改过去日期的同时段接待容量');
    }
    if (slotCapacity !== null) {
      if (!Number.isInteger(slotCapacity) || slotCapacity < MIN_CONCURRENT_SLOT_CAPACITY || slotCapacity > MAX_CONCURRENT_SLOT_CAPACITY) {
        throw new BadRequestException(`同时段最大接待人数需设置为 ${MIN_CONCURRENT_SLOT_CAPACITY} 至 ${MAX_CONCURRENT_SLOT_CAPACITY} 人`);
      }
    }
    return this.prisma.technicianBookingDay.upsert({
      where: { technicianId_serviceDate: { technicianId, serviceDate } },
      create: { technicianId, serviceDate, accepting: true, slotCapacity },
      update: { slotCapacity, version: { increment: 1 } },
      select: { serviceDate: true, accepting: true, slotCapacity: true, version: true },
    });
  }

  async prepareSlot(
    tx: Prisma.TransactionClient,
    technicianId: number,
    serviceDate: string,
    serviceEndTime: Date,
    excludeOrderId?: number,
    allowClosedDay = false,
    callerRole: 'client' | 'technician' = 'client',
  ) {
    let dayPolicy: { slotCapacity?: number | null } | null = null;
    if (!allowClosedDay) {
      dayPolicy = await assertBookingDayOpen(tx, technicianId, serviceDate);
    }
    const technician = await tx.technician.findUnique({
      where: { id: technicianId },
      select: { dailyBookingLimit: true, appointmentBufferMinutes: true, concurrentSlotCapacity: true },
    });
    if (!technician) throw new NotFoundException('美甲师不存在');
    const slotCapacity = dayPolicy?.slotCapacity ?? technician.concurrentSlotCapacity ?? DEFAULT_CONCURRENT_SLOT_CAPACITY;
    const bookingCount = await tx.blockedTimeSlot.count({
      where: {
        techId: technicianId,
        AND: [
          { orderId: { not: null } },
          ...(excludeOrderId ? [{ orderId: { not: excludeOrderId } }] : []),
        ],
        startTime: {
          gte: parseBusinessDateTime(serviceDate, '00:00'),
          lt: nextBusinessDate(serviceDate),
        },
      },
    });
    if (bookingCount >= technician.dailyBookingLimit) {
      throw new ConflictException(
        callerRole === 'technician'
          ? `当日预约已达上限（每日 ${technician.dailyBookingLimit} 位），请前往「我的 → 接待能力」调高每日接待上限后再试`
          : `当日预约名额已满（每日限 ${technician.dailyBookingLimit} 位），请选择其他日期或联系美甲师沟通调整`,
      );
    }
    return {
      ...technician,
      slotCapacity,
      bookingCount,
      blockEndTime: withAppointmentBuffer(
        serviceEndTime,
        technician.appointmentBufferMinutes,
      ),
    };
  }

  assertOpen(tx: Prisma.TransactionClient, technicianId: number, serviceDate: string) {
    return assertBookingDayOpen(tx, technicianId, serviceDate);
  }

  async save(tx: Prisma.TransactionClient, technicianId: number, serviceDate: string, accepting: boolean, version: number) {
    assertBookingDate(serviceDate);
    if (serviceDate < businessDate(new Date())) throw new BadRequestException('不能修改过去日期的接单设置');
    if (typeof accepting !== 'boolean' || !Number.isInteger(version) || version < 0) throw new BadRequestException('请确认当日是否继续接单');
    const where = { technicianId_serviceDate: { technicianId, serviceDate } };
    const current = await tx.technicianBookingDay.findUnique({ where });
    if ((current?.version ?? 0) !== version) throw new ConflictException('当日接单设置已更新，请刷新后重试');
    if (!current) return tx.technicianBookingDay.create({ data: { technicianId, serviceDate, accepting } });
    const changed = await tx.technicianBookingDay.updateMany({
      where: { id: current.id, version }, data: { accepting, version: { increment: 1 } },
    });
    if (!changed.count) throw new ConflictException('当日接单设置已更新，请刷新后重试');
    return tx.technicianBookingDay.findUnique({ where });
  }

  update(technicianId: number, serviceDate: string, accepting: boolean, version: number) {
    return this.mutex.runExclusive(technicianId, () => this.prisma.$transaction(tx => this.save(tx, technicianId, serviceDate, accepting, version)));
  }

  async listBlockedSlots(technicianId: number, date?: string) {
    const where: Prisma.BlockedTimeSlotWhereInput = {
      techId: technicianId,
      orderId: null,
    };
    if (date) {
      assertBookingDate(date);
      const start = parseBusinessDateTime(date, '00:00');
      const end = nextBusinessDate(date);
      where.startTime = { gte: start, lt: end };
    } else {
      where.endTime = { gte: new Date() };
    }
    return this.prisma.blockedTimeSlot.findMany({
      where,
      select: {
        id: true,
        startTime: true,
        endTime: true,
        reason: true,
        createdAt: true,
      },
      orderBy: { startTime: 'asc' },
    });
  }

  async createBlockedSlot(
    technicianId: number,
    dto: { startTime: string | Date; endTime: string | Date; reason?: string },
  ) {
    const start = new Date(dto.startTime);
    const end = new Date(dto.endTime);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
      throw new BadRequestException('锁档时间格式无效');
    }
    if (start >= end) {
      throw new BadRequestException('开始时间必须早于结束时间');
    }
    const durationMs = end.getTime() - start.getTime();
    if (durationMs < 15 * 60 * 1000) {
      throw new BadRequestException('锁档时长至少需 15 分钟');
    }
    if (durationMs > 24 * 60 * 60 * 1000) {
      throw new BadRequestException('单次锁档时长不能超过 24 小时');
    }

    const conflictingOrder = await this.prisma.order.findFirst({
      where: {
        technicianId,
        status: { notIn: ['cancelled'] },
        startTime: { lt: end },
        endTime: { gt: start },
      },
      select: { id: true, orderNo: true, startTime: true, endTime: true },
    });
    if (conflictingOrder) {
      throw new BadRequestException('该时段已有预约订单，无法重复锁档');
    }

    const overlappingSlot = await this.prisma.blockedTimeSlot.findFirst({
      where: {
        techId: technicianId,
        orderId: null,
        startTime: { lt: end },
        endTime: { gt: start },
      },
    });
    if (overlappingSlot) {
      throw new BadRequestException('该时段已有锁档记录，请勿重复锁定');
    }

    return this.prisma.blockedTimeSlot.create({
      data: {
        techId: technicianId,
        startTime: start,
        endTime: end,
        reason: dto.reason?.trim() || '临时锁档',
        orderId: null,
      },
      select: {
        id: true,
        techId: true,
        startTime: true,
        endTime: true,
        reason: true,
        createdAt: true,
      },
    });
  }

  async deleteBlockedSlot(technicianId: number, id: number) {
    const slot = await this.prisma.blockedTimeSlot.findFirst({
      where: { id, techId: technicianId, orderId: null },
    });
    if (!slot) {
      throw new NotFoundException('锁档记录不存在或无法解锁');
    }
    await this.prisma.blockedTimeSlot.delete({ where: { id } });
    return { success: true };
  }
}
