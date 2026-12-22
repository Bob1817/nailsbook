import { Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../common/prisma/prisma.service';

export interface CalendarSubscriptionResult {
  httpsUrl: string;
  webcalUrl: string;
  token: string;
}

const EXCLUDED_STATUSES = ['cancelled', 'rejected', 'expired'];

const STATUS_LABELS: Record<string, string> = {
  pending_quote: '待报价',
  pending_agree: '待客户确认',
  pending_client_confirm: '待客户确认',
  pending_confirm: '待我确认',
  quoted: '待客户确认',
  confirmed: '已确认',
  pending_shop: '待到店',
  pending_home: '待上门',
  in_progress: '服务中',
  completed: '已完成',
};

const TENTATIVE_STATUSES = new Set([
  'pending_quote',
  'pending_agree',
  'pending_client_confirm',
  'pending_confirm',
  'quoted',
]);

@Injectable()
export class CalendarSubscriptionService {
  constructor(private readonly prisma: PrismaService) {}

  private generateToken(): string {
    return crypto.randomBytes(16).toString('hex');
  }

  private resolvePublicOrigin(): string {
    const raw = (
      process.env.PUBLIC_API_BASE_URL ||
      process.env.API_BASE_URL ||
      process.env.UPLOAD_BASE_URL ||
      'https://api.lunails.cn'
    ).trim();
    const cleaned = raw.replace(/\/uploads\/?$/i, '').replace(/\/+$/, '');
    return cleaned || 'https://api.lunails.cn';
  }

  private formatSubscription(token: string): CalendarSubscriptionResult {
    const origin = this.resolvePublicOrigin();
    const httpsUrl = `${origin}/api/public/calendar/${token}.ics`;
    const webcalUrl = httpsUrl.replace(/^https?:\/\//i, 'webcal://');
    return { httpsUrl, webcalUrl, token };
  }

  async getSubscription(
    technicianId: number,
  ): Promise<CalendarSubscriptionResult> {
    const technician = await this.prisma.technician.findUnique({
      where: { id: technicianId },
      select: { id: true, calendarToken: true },
    });
    if (!technician) {
      throw new NotFoundException('美甲师账号不存在');
    }

    if (technician.calendarToken) {
      return this.formatSubscription(technician.calendarToken);
    }

    const token = this.generateToken();
    await this.prisma.technician.update({
      where: { id: technicianId },
      data: { calendarToken: token },
    });
    return this.formatSubscription(token);
  }

  async resetToken(technicianId: number): Promise<CalendarSubscriptionResult> {
    const technician = await this.prisma.technician.findUnique({
      where: { id: technicianId },
      select: { id: true },
    });
    if (!technician) {
      throw new NotFoundException('美甲师账号不存在');
    }

    const token = this.generateToken();
    await this.prisma.technician.update({
      where: { id: technicianId },
      data: { calendarToken: token },
    });
    return this.formatSubscription(token);
  }

  async buildIcsFeedByToken(rawToken: string): Promise<string> {
    const token = String(rawToken || '')
      .trim()
      .replace(/\.ics$/i, '');

    if (!/^[a-f0-9]{16,64}$/i.test(token)) {
      throw new NotFoundException('日历订阅链接无效或已重置');
    }

    const technician = await this.prisma.technician.findUnique({
      where: { calendarToken: token },
      select: { id: true, name: true },
    });
    if (!technician) {
      throw new NotFoundException('日历订阅链接无效或已重置');
    }

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const orders = await this.prisma.order.findMany({
      where: {
        technicianId: technician.id,
        status: { notIn: EXCLUDED_STATUSES },
        startTime: { gte: thirtyDaysAgo },
      },
      orderBy: { startTime: 'asc' },
      take: 500,
      include: {
        customer: { select: { name: true, phone: true } },
        service: { select: { name: true } },
        serviceLines: {
          orderBy: { sortOrder: 'asc' },
          select: { nameSnapshot: true },
        },
        sourceWork: { select: { title: true } },
      },
    });

    const nowUtc = this.formatIcsUtc(new Date());
    const calName = technician.name
      ? `OnlyNail 排期 · ${technician.name}`
      : 'OnlyNail 排期日历';

    const lines: string[] = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//OnlyNail//Technician Schedule//ZH',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      `X-WR-CALNAME:${this.escapeIcsText(calName)}`,
      'X-WR-TIMEZONE:Asia/Shanghai',
      'REFRESH-INTERVAL;VALUE=DURATION:PT15M',
      'X-PUBLISHED-TTL:PT15M',
    ];

    for (const order of orders) {
      const start = new Date(order.startTime);
      if (Number.isNaN(start.getTime())) continue;

      let end = order.endTime ? new Date(order.endTime) : null;
      if (!end || Number.isNaN(end.getTime()) || end <= start) {
        const durationMin = Math.max(30, Number(order.totalDurationMinutes) || 120);
        end = new Date(start.getTime() + durationMin * 60 * 1000);
      }

      const customerName = order.customer?.name || '客户';
      const serviceNames = (order.serviceLines || [])
        .map((line) => line.nameSnapshot)
        .filter(Boolean);
      const serviceName =
        order.customTitle ||
        order.sourceWork?.title ||
        serviceNames.join('、') ||
        order.service?.name ||
        '美甲服务';
      const statusLabel = STATUS_LABELS[order.status] || '预约';
      const isTentative = TENTATIVE_STATUSES.has(order.status);

      const summary = isTentative
        ? `[${statusLabel}] ${customerName} · ${serviceName}`
        : `${customerName} · ${serviceName}`;

      const amount =
        order.actualAmount ??
        order.quotePrice ??
        (order.finalPriceFen != null ? order.finalPriceFen / 100 : null);

      const descParts: string[] = [
        `预约号：${order.orderNo || order.id}`,
        `状态：${statusLabel}`,
        `客户：${customerName}`,
      ];
      if (order.customer?.phone) {
        descParts.push(`电话：${order.customer.phone}`);
      }
      descParts.push(`项目：${serviceName}`);
      if (amount != null && Number.isFinite(Number(amount)) && Number(amount) > 0) {
        descParts.push(`金额：¥${Number(amount)}`);
      }
      if (order.remark) {
        descParts.push(`备注：${order.remark}`);
      }

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:onlynail-order-${order.id}@lunails.cn`);
      lines.push(`DTSTAMP:${nowUtc}`);
      lines.push(`DTSTART:${this.formatIcsUtc(start)}`);
      lines.push(`DTEND:${this.formatIcsUtc(end)}`);
      lines.push(`SUMMARY:${this.escapeIcsText(summary)}`);
      if (order.address) {
        lines.push(`LOCATION:${this.escapeIcsText(order.address)}`);
      }
      lines.push(`DESCRIPTION:${this.escapeIcsText(descParts.join('\n'))}`);
      lines.push(`STATUS:${isTentative ? 'TENTATIVE' : 'CONFIRMED'}`);

      // 提前 1 小时提醒
      lines.push('BEGIN:VALARM');
      lines.push('TRIGGER:-PT60M');
      lines.push('ACTION:DISPLAY');
      lines.push(
        `DESCRIPTION:${this.escapeIcsText(`1小时后预约：${customerName} · ${serviceName}`)}`,
      );
      lines.push('END:VALARM');

      // 提前 15 分钟提醒
      lines.push('BEGIN:VALARM');
      lines.push('TRIGGER:-PT15M');
      lines.push('ACTION:DISPLAY');
      lines.push(
        `DESCRIPTION:${this.escapeIcsText(`15分钟后预约：${customerName} · ${serviceName}`)}`,
      );
      lines.push('END:VALARM');

      lines.push('END:VEVENT');
    }

    lines.push('END:VCALENDAR');
    return `${lines.join('\r\n')}\r\n`;
  }

  private formatIcsUtc(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return (
      date.getUTCFullYear() +
      pad(date.getUTCMonth() + 1) +
      pad(date.getUTCDate()) +
      'T' +
      pad(date.getUTCHours()) +
      pad(date.getUTCMinutes()) +
      pad(date.getUTCSeconds()) +
      'Z'
    );
  }

  private escapeIcsText(value: string): string {
    return String(value || '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r\n|\r|\n/g, '\\n');
  }
}
