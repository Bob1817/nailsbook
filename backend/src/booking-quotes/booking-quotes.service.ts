import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Optional,
  NotFoundException,
} from '@nestjs/common';
import { WechatSubscribeMessagesService } from '../wechat-subscribe-messages/wechat-subscribe-messages.service';
import { ChatGateway } from '../chat/chat.gateway';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { PrismaService } from '../common/prisma/prisma.service';
import { ClientOrdersService } from '../orders/client-orders.service';
import { WorkShareCodeService } from '../technician-works/work-share-code.service';
import { BookBookingQuoteDto } from './dto/book-booking-quote.dto';
import {
  BookingQuoteLineDto,
  CreateBookingQuoteDto,
} from './dto/create-booking-quote.dto';
import { UpdateBookingQuoteDto } from './dto/update-booking-quote.dto';
import * as crypto from 'crypto';

type ShopAddress = {
  name?: string;
  province?: string;
  city?: string;
  district?: string;
  detailAddress?: string;
  enabled?: boolean;
  latitude?: number | string;
  longitude?: number | string;
};

const UPLOAD_BASE_URL = process.env.UPLOAD_BASE_URL || 'http://localhost:3000';
const SVG_FONT_STYLE = `<style>text{font-family:'Noto Sans CJK SC','Noto Sans SC','PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif;}</style>`;

function toAbsoluteUrl(url: string | null): string | null {
  if (!url) return null;
  return url.startsWith('http') ? url : `${UPLOAD_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

function formatYuan(fen: number): string {
  return (Number(fen || 0) / 100).toFixed(2).replace(/\.00$/, '');
}

function formatShortDateTime(value: Date | string | null | undefined): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

@Injectable()
export class BookingQuotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clientOrders: ClientOrdersService,
    private readonly shareCode: WorkShareCodeService,
    @Optional() private readonly wechatSubscribe?: WechatSubscribeMessagesService,
    @Optional() private readonly chatGateway?: ChatGateway,
  ) {}

  async create(technicianId: number, dto: CreateBookingQuoteDto) {
    if (!dto.lines?.length)
      throw new BadRequestException('请至少添加一项报价明细');
    const technician = await this.prisma.technician.findUnique({
      where: { id: technicianId },
      include: {
        brandProfile: {
          select: { latePolicy: true, cancellationPolicy: true },
        },
      },
    });
    if (!technician || technician.status !== 'active') {
      throw new BadRequestException('当前账号暂不能创建报价');
    }
    if (!technician.invitationCode) {
      throw new BadRequestException('请先生成美甲师邀请码后再创建报价');
    }

    const serviceIds = dto.lines
      .filter((line) => line.lineType === 'service')
      .map((line) => line.servicePublicId)
      .filter((id): id is string => Boolean(id));
    const services = await this.prisma.service.findMany({
      where: {
        technicianId,
        publicId: { in: serviceIds },
        archivedAt: null,
        isBookable: true,
      },
    });
    const servicesByPublicId = new Map(
      services.map((item) => [item.publicId, item]),
    );
    const lines = dto.lines.map((line, index) =>
      this.normalizeLine(line, index, servicesByPublicId),
    );
    if (
      serviceIds.length !==
      lines.filter((line) => line.lineType === 'service').length
    ) {
      throw new BadRequestException('基础服务已变更，请重新选择');
    }

    const totals = lines.reduce(
      (sum, line) => {
        sum.totalDurationMinutes += line.durationMinutes * line.quantity;
        if (line.lineType === 'service')
          sum.serviceSubtotalFen += line.subtotalFen;
        if (line.lineType === 'material')
          sum.materialSubtotalFen += line.subtotalFen;
        if (line.lineType === 'surcharge')
          sum.surchargeSubtotalFen += line.subtotalFen;
        return sum;
      },
      {
        serviceSubtotalFen: 0,
        materialSubtotalFen: 0,
        surchargeSubtotalFen: 0,
        totalDurationMinutes: 0,
      },
    );
    totals.totalDurationMinutes =
      dto.totalDurationMinutes ?? totals.totalDurationMinutes;
    if (totals.totalDurationMinutes < 1) {
      throw new BadRequestException('请填写预计服务时长');
    }
    const calculatedFen =
      totals.serviceSubtotalFen +
      totals.materialSubtotalFen +
      totals.surchargeSubtotalFen;
    const promoLineDiscountFen = lines
      .filter((l) => l.lineType === 'promo_discount')
      .reduce((sum, l) => sum + Math.abs(l.subtotalFen), 0);
    const defaultAfterPromoFen = Math.max(0, calculatedFen - promoLineDiscountFen);
    const finalPriceFen = dto.finalPriceFen ?? defaultAfterPromoFen;
    if (finalPriceFen < 1) throw new BadRequestException('最终报价必须大于 0');
    const isHome = dto.serviceType === '上门美甲';
    const shops = this.parseJson<ShopAddress[]>(technician.shopAddresses, []);
    const shop = shops.find((item) => item.enabled !== false) ?? shops[0];
    const shopAddress = shop
      ? [shop.province, shop.city, shop.district, shop.detailAddress]
          .filter(Boolean)
          .join(' ')
      : null;
    const expiresAt = new Date(Date.now() + (dto.validDays ?? 7) * 86400000);
    const quote = await this.prisma.bookingQuote.create({
      data: {
        quoteNo: this.quoteNo(),
        publicToken: crypto.randomBytes(24).toString('hex'),
        technicianId,
        status: 'issued',
        clientName: dto.clientName?.trim() || null,
        requirement: dto.requirement?.trim() || null,
        referenceImages: dto.referenceImages?.length
          ? JSON.stringify(dto.referenceImages)
          : null,
        serviceType: dto.serviceType ?? '到店美甲',
        themeKey: dto.themeKey ?? 'classic',
        greetingNote: dto.greetingNote?.trim() || null,
        technicianNameSnapshot: technician.name,
        technicianAvatarSnapshot: technician.avatarUrl,
        invitationCodeSnapshot: technician.invitationCode,
        shopNameSnapshot: isHome ? null : (shop?.name || null),
        shopAddressSnapshot: isHome ? null : shopAddress,
        shopLatitudeSnapshot: isHome ? null : this.coordinate(shop?.latitude),
        shopLongitudeSnapshot: isHome ? null : this.coordinate(shop?.longitude),
        bookingRulesSnapshot: this.bookingRules(technician),
        ...totals,
        discountAmountFen: Math.max(0, calculatedFen - finalPriceFen),
        finalPriceFen,
        expiresAt,
        lines: {
          create: lines.map(({ lineType, ...line }) => ({ lineType, ...line })),
        },
      },
      include: { lines: { orderBy: { sortOrder: 'asc' } } },
    });
    return this.mapQuote(quote, true);
  }

  async list(technicianId: number) {
    const quotes = await this.prisma.bookingQuote.findMany({
      where: { technicianId },
      include: {
        lines: { orderBy: { sortOrder: 'asc' } },
        order: true,
        customer: { select: { name: true, phone: true, avatarUrl: true } },
        clientUser: { select: { nickname: true, phone: true, avatarUrl: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return quotes.map((quote) => this.mapQuote(quote, true));
  }

  async detail(technicianId: number, id: number) {
    const quote = await this.prisma.bookingQuote.findFirst({
      where: { id, technicianId },
      include: {
        lines: { orderBy: { sortOrder: 'asc' } },
        order: true,
        customer: { select: { name: true, phone: true, avatarUrl: true } },
        clientUser: { select: { nickname: true, phone: true, avatarUrl: true } },
      },
    });
    if (!quote) throw new NotFoundException('报价不存在');
    return this.mapQuote(quote, true);
  }

  async update(technicianId: number, id: number, dto: UpdateBookingQuoteDto) {
    const existing = await this.prisma.bookingQuote.findFirst({
      where: { id, technicianId },
      include: { lines: { orderBy: { sortOrder: 'asc' } } },
    });
    if (!existing) throw new NotFoundException('报价不存在');
    if (
      !['issued', 'viewed', 'accepted_pending_schedule'].includes(existing.status) ||
      existing.orderId !== null
    ) {
      throw new BadRequestException('仅客户未确认预约前的报价可直接改价');
    }
    if (dto.version !== undefined && existing.version !== Number(dto.version)) {
      throw new BadRequestException('报价已更新，请刷新后重试');
    }

    let linesToSave: Array<ReturnType<BookingQuotesService['normalizeLine']>> | null = null;
    let totals = {
      serviceSubtotalFen: existing.serviceSubtotalFen,
      materialSubtotalFen: existing.materialSubtotalFen,
      surchargeSubtotalFen: existing.surchargeSubtotalFen,
      totalDurationMinutes: existing.totalDurationMinutes,
    };
    let calculatedFen =
      existing.serviceSubtotalFen +
      existing.materialSubtotalFen +
      existing.surchargeSubtotalFen;
    let promoLineDiscountFen = (existing.lines || [])
      .filter((l: any) => l.lineType === 'promo_discount')
      .reduce((sum: number, l: any) => sum + Math.abs(l.subtotalFen), 0);

    if (dto.lines !== undefined) {
      if (!dto.lines.length) throw new BadRequestException('请至少添加一项报价明细');
      const serviceIds = dto.lines
        .filter((line) => line.lineType === 'service')
        .map((line) => line.servicePublicId)
        .filter((pid): pid is string => Boolean(pid));
      const services = serviceIds.length
        ? await this.prisma.service.findMany({
            where: {
              technicianId,
              publicId: { in: serviceIds },
              archivedAt: null,
              isBookable: true,
            },
          })
        : [];
      const servicesByPublicId = new Map(
        services.map((item) => [item.publicId, item]),
      );
      linesToSave = dto.lines.map((line, index) =>
        this.normalizeLine(line, index, servicesByPublicId),
      );
      if (
        serviceIds.length !==
        linesToSave.filter((line) => line.lineType === 'service').length
      ) {
        throw new BadRequestException('基础服务已变更，请重新选择');
      }
      totals = linesToSave.reduce(
        (sum, line) => {
          sum.totalDurationMinutes += line.durationMinutes * line.quantity;
          if (line.lineType === 'service') sum.serviceSubtotalFen += line.subtotalFen;
          if (line.lineType === 'material') sum.materialSubtotalFen += line.subtotalFen;
          if (line.lineType === 'surcharge') sum.surchargeSubtotalFen += line.subtotalFen;
          return sum;
        },
        {
          serviceSubtotalFen: 0,
          materialSubtotalFen: 0,
          surchargeSubtotalFen: 0,
          totalDurationMinutes: 0,
        },
      );
      calculatedFen =
        totals.serviceSubtotalFen +
        totals.materialSubtotalFen +
        totals.surchargeSubtotalFen;
      promoLineDiscountFen = linesToSave
        .filter((l) => l.lineType === 'promo_discount')
        .reduce((sum, l) => sum + Math.abs(l.subtotalFen), 0);
    }

    const totalDurationMinutes =
      dto.totalDurationMinutes ?? totals.totalDurationMinutes;
    if (totalDurationMinutes < 1) {
      throw new BadRequestException('请填写预计服务时长');
    }
    const defaultAfterPromoFen = Math.max(0, calculatedFen - promoLineDiscountFen);
    const finalPriceFen =
      dto.finalPriceFen !== undefined
        ? dto.finalPriceFen
        : dto.lines !== undefined
          ? defaultAfterPromoFen
          : existing.finalPriceFen;
    if (finalPriceFen < 1) throw new BadRequestException('最终报价必须大于 0');

    const expiresAt =
      dto.validDays !== undefined
        ? new Date(Date.now() + dto.validDays * 86400000)
        : undefined;

    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.bookingQuote.updateMany({
        where: {
          id,
          technicianId,
          status: { in: ['issued', 'viewed', 'accepted_pending_schedule'] },
          orderId: null,
          ...(dto.version !== undefined ? { version: Number(dto.version) } : { version: existing.version }),
        },
        data: {
          ...(dto.clientName !== undefined ? { clientName: dto.clientName.trim() || null } : {}),
          ...(dto.requirement !== undefined ? { requirement: dto.requirement.trim() || null } : {}),
          ...(dto.referenceImages !== undefined
            ? { referenceImages: dto.referenceImages.length ? JSON.stringify(dto.referenceImages) : null }
            : {}),
          ...(dto.serviceType !== undefined ? { serviceType: dto.serviceType } : {}),
          ...(dto.themeKey !== undefined ? { themeKey: dto.themeKey } : {}),
          ...(dto.greetingNote !== undefined ? { greetingNote: dto.greetingNote.trim() || null } : {}),
          ...(expiresAt ? { expiresAt } : {}),
          serviceSubtotalFen: totals.serviceSubtotalFen,
          materialSubtotalFen: totals.materialSubtotalFen,
          surchargeSubtotalFen: totals.surchargeSubtotalFen,
          totalDurationMinutes,
          discountAmountFen: Math.max(0, calculatedFen - finalPriceFen),
          finalPriceFen,
          version: { increment: 1 },
        },
      });
      if (claimed.count !== 1) {
        throw new BadRequestException('报价状态已变化或已更新，请刷新后重试');
      }
      if (linesToSave) {
        await tx.bookingQuoteLine.deleteMany({ where: { bookingQuoteId: id } });
        await tx.bookingQuoteLine.createMany({
          data: linesToSave.map(({ lineType, ...line }) => ({
            bookingQuoteId: id,
            lineType,
            ...line,
          })),
        });
      }
    });

    this.chatGateway?.broadcastBookingChanged?.({ id, technicianId });
    return this.detail(technicianId, id);
  }

  // 报价单下载图：底部按钮区替换为小程序码，扫码直达报价确认页。
  async renderImage(technicianId: number, id: number) {
    const quote = await this.prisma.bookingQuote.findFirst({
      where: { id, technicianId },
      include: { lines: { orderBy: { sortOrder: 'asc' } }, order: true },
    });
    if (!quote) throw new NotFoundException('报价不存在');
    const code = await this.shareCode.generateForQuote(quote.publicToken);
    const codeSize = 300;
    const { svg, codeTop } = this.renderQuoteSvg(quote, codeSize);
    const codeImage = await sharp(Buffer.from(code.imageBase64, 'base64'))
      .resize(codeSize, codeSize)
      .png()
      .toBuffer();
    const png = await sharp(Buffer.from(svg))
      .png()
      .composite([
        { input: codeImage, top: codeTop, left: (750 - codeSize) / 2 },
      ])
      .toBuffer();
    return {
      imageBase64: png.toString('base64'),
      mimeType: 'image/png',
      fileName: `nailart-quote-${quote.quoteNo}.png`,
    };
  }

  private renderQuoteSvg(quote: any, codeSize: number) {
    const width = 750;
    const money = (fen: number) =>
      (Number(fen || 0) / 100).toFixed(2).replace(/\.00$/, '');
    const short = (value: string, max: number) =>
      value.length > max ? `${value.slice(0, max)}…` : value;
    const rows: string[] = [
      `预计时长 ${Number(quote.totalDurationMinutes || 0)} 分钟`,
    ];
    if (quote.clientName) rows.push(`客户：${quote.clientName}`);
    rows.push(`报价单号 ${quote.quoteNo}`);
    if (quote.expiresAt) {
      const date = new Date(quote.expiresAt);
      rows.push(
        `有效期至 ${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`,
      );
    }
    let y = 382;
    const lineSvg = (quote.lines || [])
      .map((line: any) => {
        const quantity = Number(line.quantity || 1);
        const isDiscount = line.lineType === 'promo_discount' || Number(line.subtotalFen) < 0;
        const amountText = isDiscount
          ? `-¥${money(Math.abs(Number(line.subtotalFen || 0)))}`
          : `¥${money(line.subtotalFen)}`;
        const color = isDiscount ? '#E53935' : '#1D1D1F';
        const svg = `<text x="84" y="${y}" fill="${color}" font-size="28">${this.escapeXml(
          short(String(line.nameSnapshot || ''), 14),
        )}${quantity > 1 ? ` × ${quantity}` : ''}</text><text x="666" y="${y}" text-anchor="end" fill="${color}" font-size="28">${amountText}</text>`;
        y += 64;
        return svg;
      })
      .join('');
    const dividerY = y - 24;
    const totalY = dividerY + 62;
    const metaTop = totalY + 56;
    const metaSvg = rows
      .map(
        (row, index) =>
          `<text x="84" y="${metaTop + index * 46}" fill="#6E6E73" font-size="26">${this.escapeXml(
            row,
          )}</text>`,
      )
      .join('');
    const codeTop = metaTop + rows.length * 46 + 56;
    const height = codeTop + codeSize + 50;
    const headline = String(quote.technicianNameSnapshot || '美甲师').trim();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${SVG_FONT_STYLE}<rect width="${width}" height="${height}" fill="#F4F2EF"/><rect x="36" y="36" width="678" height="${height - 72}" rx="36" fill="#FFFFFF"/><text x="375" y="118" text-anchor="middle" fill="#A8A29E" font-size="22" letter-spacing="6">ONLYNAIL</text><text x="375" y="180" text-anchor="middle" fill="#1D1D1F" font-size="46" font-weight="700">专属美甲方案</text><text x="375" y="234" text-anchor="middle" fill="#6E6E73" font-size="28">${this.escapeXml(
      headline,
    )}</text><line x1="84" y1="282" x2="666" y2="282" stroke="#EDEBE8" stroke-width="2"/><text x="84" y="332" fill="#A8A29E" font-size="24">报价明细</text>${lineSvg}<line x1="84" y1="${dividerY}" x2="666" y2="${dividerY}" stroke="#EDEBE8" stroke-width="2"/><text x="84" y="${totalY}" fill="#6E6E73" font-size="28">合计</text><text x="666" y="${totalY}" text-anchor="end" fill="#1D1D1F" font-size="42" font-weight="700">¥${money(
      quote.finalPriceFen,
    )}</text>${metaSvg}<text x="375" y="${codeTop - 28}" text-anchor="middle" fill="#6E6E73" font-size="26">微信扫码查看报价单 · 确认后可直接预约</text></svg>`;
    return { svg, codeTop };
  }

  // 微信聊天分享卡片图（固定 5:4 比例 1000x800），避免拿美甲师头像直接铺满卡片。
  async renderShareCardImage(token: string): Promise<Buffer> {
    const quote = await this.findByToken(token);
    const svg = this.renderShareCardSvg(quote);
    return sharp(Buffer.from(svg)).png().toBuffer();
  }

  private renderShareCardSvg(quote: any): string {
    const width = 1000;
    const height = 800;
    const money = (fen: number) =>
      (Number(fen || 0) / 100).toFixed(2).replace(/\.00$/, '');
    const short = (value: string, max: number) =>
      value.length > max ? `${value.slice(0, max)}…` : value;
    const minutes = Number(quote.totalDurationMinutes || 0);
    const durationText =
      minutes > 0
        ? minutes % 60 === 0
          ? `${minutes / 60}小时`
          : `${minutes}分钟`
        : '待沟通';
    const isBooked = quote.status === 'booked';
    const badgeText = isBooked ? '✓ 预约已确认' : '1对1 专属报价';
    const techName = String(quote.technicianNameSnapshot || '美甲师').trim();
    const headline = techName;
    const serviceType = String(quote.serviceType || '到店美甲').trim();
    const lines = Array.isArray(quote.lines) ? quote.lines : [];
    const displayLines = lines.slice(0, 2);
    const extraCount = Math.max(0, lines.length - displayLines.length);

    const linesSvg = displayLines
      .map((line: any, idx: number) => {
        const y = 516 + idx * 54;
        const qty = Number(line.quantity || 1);
        const name = short(String(line.nameSnapshot || '美甲服务'), 18);
        const label = `${name}${qty > 1 ? ` × ${qty}` : ''}`;
        return `<circle cx="102" cy="${y - 9}" r="5" fill="#B91C1C"/><text x="122" y="${y}" fill="#292524" font-size="28" font-weight="500">${this.escapeXml(label)}</text><text x="898" y="${y}" text-anchor="end" fill="#57534E" font-size="28" font-weight="600">¥${money(line.subtotalFen)}</text>`;
      })
      .join('');

    const moreHintSvg =
      extraCount > 0
        ? `<text x="122" y="618" fill="#A8A29E" font-size="24">另有 ${extraCount} 项服务明细，点击查看完整方案</text>`
        : displayLines.length === 0
          ? `<text x="102" y="534" fill="#78716C" font-size="26">已为你定制专属美甲方案与透明报价明细</text>`
          : '';

    const originalPriceFen =
      Number(quote.finalPriceFen || 0) + Number(quote.discountAmountFen || 0);
    const hasDiscount = Number(quote.discountAmountFen || 0) > 0;
    const priceText = `¥${money(quote.finalPriceFen)}`;
    const originalPriceSvg = hasDiscount
      ? `<text x="${132 + priceText.length * 52}" y="400" fill="#A8A29E" font-size="28" text-decoration="line-through">¥${money(originalPriceFen)}</text>`
      : '';

    const footerHint = isBooked
      ? '已锁定专属档期 · 点击查看预约详情'
      : '透明明细 · 点击查看详情并预约时间';
    const ctaText = isBooked ? '查看预约 ›' : '查看报价 ›';

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${SVG_FONT_STYLE}<rect width="${width}" height="${height}" fill="#F4F1EC"/><rect x="36" y="36" width="928" height="728" rx="40" fill="#FFFFFF" stroke="#EAE4DC" stroke-width="2"/><rect x="84" y="88" width="212" height="48" rx="24" fill="#1D1D1F"/><text x="190" y="120" text-anchor="middle" fill="#FFFFFF" font-size="23" font-weight="600">${this.escapeXml(badgeText)}</text><rect x="310" y="88" width="132" height="48" rx="24" fill="#F4F1EC"/><text x="376" y="120" text-anchor="middle" fill="#57534E" font-size="22" font-weight="500">${this.escapeXml(serviceType)}</text><text x="916" y="120" text-anchor="end" fill="#A8A29E" font-size="22" letter-spacing="4" font-weight="600">ONLYNAIL</text><text x="84" y="206" fill="#1D1D1F" font-size="40" font-weight="700">${this.escapeXml(short(headline, 18))}</text><rect x="84" y="242" width="832" height="206" rx="28" fill="#FAF8F5" stroke="#EFEAE2" stroke-width="2"/><text x="124" y="294" fill="#78716C" font-size="24" font-weight="500">${isBooked ? '确认方案总价' : '本次专属报价'}</text><text x="124" y="402" fill="#B91C1C" font-size="88" font-weight="700">${this.escapeXml(priceText)}</text>${originalPriceSvg}<line x1="654" y1="286" x2="654" y2="404" stroke="#E7E2DA" stroke-width="2"/><text x="785" y="328" text-anchor="middle" fill="#78716C" font-size="24">预计服务时长</text><text x="785" y="388" text-anchor="middle" fill="#1D1D1F" font-size="40" font-weight="700">${this.escapeXml(durationText)}</text>${linesSvg}${moreHintSvg}<line x1="84" y1="656" x2="916" y2="656" stroke="#EFECE7" stroke-width="2"/><text x="84" y="716" fill="#78716C" font-size="25">${this.escapeXml(footerHint)}</text><rect x="748" y="680" width="168" height="54" rx="27" fill="#1D1D1F"/><text x="832" y="715" text-anchor="middle" fill="#FFFFFF" font-size="24" font-weight="600">${this.escapeXml(ctaText)}</text></svg>`;
  }

  async withdraw(technicianId: number, id: number) {
    const result = await this.prisma.bookingQuote.updateMany({
      where: { id, technicianId, status: { in: ['issued', 'viewed'] } },
      data: { status: 'withdrawn', withdrawnAt: new Date() },
    });
    if (!result.count) throw new BadRequestException('当前报价不能撤回');
    return this.detail(technicianId, id);
  }

  async publicDetail(token: string) {
    let quote = await this.findByToken(token);
    quote = await this.refreshState(quote);
    if (quote.status === 'issued') {
      await this.prisma.bookingQuote.updateMany({
        where: { id: quote.id, status: 'issued', version: quote.version },
        data: { status: 'viewed', viewedAt: quote.viewedAt ?? new Date() },
      });
      quote = await this.findByToken(token);
    }
    return this.mapQuote(quote, false);
  }

  async accept(clientUserId: number, token: string) {
    let quote = await this.findByToken(token);
    quote = await this.refreshState(quote);
    this.assertAcceptable(quote, clientUserId);
    if (quote.clientUserId === clientUserId && ['accepted_pending_schedule', 'booked'].includes(quote.status)) {
      return this.mapQuote(quote, false);
    }
    const client = await this.prisma.clientUser.findUnique({
      where: { id: clientUserId },
    });
    if (!client || client.status !== 'active')
      throw new ForbiddenException('客户账号不可用');
    const hasDefault = await this.prisma.clientTechBinding.count({
      where: { clientId: clientUserId, status: 'active', isDefault: true },
    });
    const accepted = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.bookingQuote.updateMany({
        where: { id: quote.id, clientUserId: null, status: { in: ['issued', 'viewed'] },
          version: quote.version, expiresAt: { gt: new Date() } },
        data: { clientUserId, status: 'accepted_pending_schedule', acceptedAt: new Date() },
      });
      if (claimed.count !== 1) {
        const current = await tx.bookingQuote.findUnique({ where: { id: quote.id },
          include: { lines: { orderBy: { sortOrder: 'asc' } }, order: true } });
        if (current?.clientUserId === clientUserId && ['accepted_pending_schedule', 'booked'].includes(current.status)) return current;
        throw new BadRequestException('报价已被确认、修改或失效，请刷新后查看');
      }
      await tx.clientTechBinding.upsert({
        where: {
          clientId_techId: {
            clientId: clientUserId,
            techId: quote.technicianId,
          },
        },
        update: {
          status: 'active',
          inviteCode: quote.invitationCodeSnapshot,
          bindSource: 'booking_quote',
        },
        create: {
          clientId: clientUserId,
          techId: quote.technicianId,
          inviteCode: quote.invitationCodeSnapshot,
          bindSource: 'booking_quote',
          isDefault: hasDefault === 0,
          status: 'active',
        },
      });
      const customer = await tx.customer.upsert({
        where: {
          technicianId_clientUserId: {
            technicianId: quote.technicianId,
            clientUserId,
          },
        },
        update: { archivedAt: null },
        create: {
          technicianId: quote.technicianId,
          clientUserId,
          name: quote.clientName || client.nickname || client.phone,
          phone: client.phone,
          sourceType: 'booking_quote',
          sourceRef: quote.quoteNo,
        },
      });
      return tx.bookingQuote.update({
        where: { id: quote.id },
        data: {
          clientUserId,
          customerId: customer.id,
          status: 'accepted_pending_schedule',
          acceptedAt: quote.acceptedAt ?? new Date(),
        },
        include: { lines: { orderBy: { sortOrder: 'asc' } }, order: true },
      });
    });
    return this.mapQuote(accepted, false);
  }

  async decline(token: string, reason: string) {
    const trimmedReason = String(reason || '').trim();
    if (!trimmedReason) throw new BadRequestException('请选择或填写原因');
    const quote = await this.refreshState(await this.findByToken(token));
    const now = new Date();
    const applyDecline = async (tx: any) => {
      const result = await tx.bookingQuote.updateMany({
        where: {
          id: quote.id,
          status: { in: ['issued', 'viewed', 'accepted_pending_schedule'] },
          orderId: null,
        },
        data: {
          status: 'declined',
          declinedAt: now,
          declineReason: trimmedReason,
        },
      });
      if (!result.count) throw new BadRequestException('当前报价已失效或不可提交反馈');
      await this.createQuoteNotificationEvent(tx, {
        eventKey: `booking-quote-declined-${quote.id}`,
        eventType: 'booking_quote_declined',
        technicianId: quote.technicianId,
        priority: 'normal',
        payload: {
          quoteId: quote.id,
          quoteNo: quote.quoteNo,
          clientName: quote.clientName || '客户',
          declineReason: trimmedReason,
          finalPriceFen: quote.finalPriceFen,
          title: '客户暂未接受报价',
          summary: `报价单 ${quote.quoteNo}（¥${formatYuan(quote.finalPriceFen)}）已失效，客户反馈：${trimmedReason}`,
          categoryLabel: '报价反馈',
          actionType: 'internal_link',
          actionUrl: '/pages/technician/quote-records/index?tab=declined',
        },
      });
    };
    if (typeof this.prisma.$transaction === 'function') {
      await this.prisma.$transaction(applyDecline);
    } else {
      await applyDecline(this.prisma);
    }
    this.chatGateway?.broadcastBookingChanged?.({
      id: quote.id,
      technicianId: quote.technicianId,
    });
    return { saved: true, status: 'declined', declineReason: trimmedReason };
  }

  async clientDetail(clientUserId: number, token: string) {
    const quote = await this.refreshState(await this.findByToken(token));
    const mine = quote.clientUserId === clientUserId;
    return { ...this.mapQuote(quote, false), isMine: mine,
      canSchedule: mine && quote.status === 'accepted_pending_schedule',
      canAccept: !quote.clientUserId && ['issued', 'viewed'].includes(quote.status) };
  }

  async declineOwned(clientUserId: number, token: string, reason: string) {
    const trimmedReason = String(reason || '').trim();
    if (!trimmedReason) throw new BadRequestException('请选择或填写原因');
    const quote = await this.findByToken(token);
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { applicationKey: `booking-quote-${quote.id}` } });
      if (order) throw new BadRequestException('预约已创建，不能放弃报价');
      const changed = await tx.bookingQuote.updateMany({
        where: { id: quote.id, clientUserId, status: 'accepted_pending_schedule', version: quote.version },
        data: { status: 'declined', declinedAt: now, declineReason: trimmedReason },
      });
      if (changed.count !== 1) throw new ForbiddenException('只能放弃本人已确认且尚未预约的报价');
      await this.createQuoteNotificationEvent(tx, {
        eventKey: `booking-quote-declined-${quote.id}`,
        eventType: 'booking_quote_declined',
        technicianId: quote.technicianId,
        priority: 'normal',
        payload: {
          quoteId: quote.id,
          quoteNo: quote.quoteNo,
          clientName: quote.clientName || '客户',
          declineReason: trimmedReason,
          finalPriceFen: quote.finalPriceFen,
          title: '客户暂未接受报价',
          summary: `报价单 ${quote.quoteNo}（¥${formatYuan(quote.finalPriceFen)}）已失效，客户反馈：${trimmedReason}`,
          categoryLabel: '报价反馈',
          actionType: 'internal_link',
          actionUrl: '/pages/technician/quote-records/index?tab=declined',
        },
      });
    });
    this.chatGateway?.broadcastBookingChanged?.({
      id: quote.id,
      technicianId: quote.technicianId,
    });
    return { saved: true, status: 'declined', declineReason: trimmedReason };
  }

  async book(clientUserId: number, token: string, dto: BookBookingQuoteDto) {
    let quote = await this.findByToken(token);
    quote = await this.refreshState(quote);
    if (quote.clientUserId !== clientUserId)
      throw new ForbiddenException('请先同意该报价');
    if (quote.status === 'booked' && quote.orderId)
      return this.mapQuote(quote, false);
    if (quote.status !== 'accepted_pending_schedule') {
      throw new BadRequestException('当前报价不能创建预约');
    }
    if (quote.version !== dto.version)
      throw new BadRequestException('报价已更新，请重新确认');
    if (quote.bookingRulesSnapshot && dto.bookingRulesAccepted === false) {
      throw new BadRequestException('请先阅读并勾选同意《预约须知》');
    }
    if (quote.serviceType === '上门美甲' && !dto.addressId) {
      throw new BadRequestException('上门美甲请选择服务地址');
    }

    const serviceIds = quote.lines
      .filter(
        (line) => line.lineType === 'service' && line.servicePublicIdSnapshot,
      )
      .map((line) => line.servicePublicIdSnapshot as string);
    const order = await this.clientOrders.create(
      clientUserId,
      {
        techId: quote.technicianId,
        serviceDate: dto.serviceDate,
        startTime: dto.startTime,
        serviceType: quote.serviceType,
        shopAddress: quote.serviceType === '上门美甲' ? undefined : (quote.shopNameSnapshot
          ? { name: quote.shopNameSnapshot }
          : undefined),
        addressId: quote.serviceType === '上门美甲' ? dto.addressId : undefined,
        expectedHomeServiceFeeFen:dto.expectedHomeServiceFeeFen,
        applicationKey: `booking-quote-${quote.id}`,
        selectedServiceIds: serviceIds,
        customTitle: serviceIds.length ? undefined : `报价 ${quote.quoteNo}`,
        customDescription: quote.requirement || '根据专属报价确认预约',
        customImages: this.parseJson<string[]>(quote.referenceImages, []),
        remark: dto.remark,
        attributionSource: 'booking_quote',
      },
      {
        quoteNo: quote.quoteNo,
        quoteId: quote.id,
        quoteVersion: quote.version,
        serviceSubtotalFen:
          quote.serviceSubtotalFen +
          quote.materialSubtotalFen +
          quote.surchargeSubtotalFen,
        finalPriceFen: quote.finalPriceFen,
        totalDurationMinutes: quote.totalDurationMinutes,
        serviceLines: quote.lines.map((line) => ({
          serviceId: line.serviceId,
          servicePublicIdSnapshot: line.servicePublicIdSnapshot,
          nameSnapshot: line.nameSnapshot,
          unitPriceFen: line.unitPriceFen,
          durationMinutes: line.durationMinutes,
          quantity: line.quantity,
          subtotalFen: line.subtotalFen,
          sortOrder: line.sortOrder,
        })),
      },
    );

    const targetStatus = quote.serviceType === '上门美甲' ? 'pending_home' : 'pending_shop';
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: {
          discountAmountFen: quote.discountAmountFen,
          pricingDetails: JSON.stringify({
            quoteNo: quote.quoteNo,
            materialSubtotalFen: quote.materialSubtotalFen,
            surchargeSubtotalFen: quote.surchargeSubtotalFen,
          }),
          status: targetStatus,
          bookingPhase: 'booking',
          confirmedAt: new Date(),
          confirmedStartTime: order.startTime,
          confirmedEndTime: order.endTime,
          ...(quote.bookingRulesSnapshot && dto.bookingRulesAccepted !== false
            ? { bookingRulesAcceptedAt: new Date() }
            : {}),
        },
      });
      const booked = await tx.bookingQuote.update({
        where: { id: quote.id },
        data: { status: 'booked', orderId: order.id, bookedAt: new Date() },
        include: { lines: { orderBy: { sortOrder: 'asc' } }, order: { include: { customer: true } } },
      });
      const customerName =
        booked.order?.customer?.name || quote.clientName || '客户';
      const bookedTimeText = formatShortDateTime(booked.order?.startTime);
      await this.createQuoteNotificationEvent(tx, {
        eventKey: `booking-quote-booked-${quote.id}`,
        eventType: 'booking_quote_booked',
        technicianId: quote.technicianId,
        orderId: order.id,
        priority: 'high',
        payload: {
          quoteId: quote.id,
          quoteNo: quote.quoteNo,
          orderId: order.id,
          orderNo: booked.order?.orderNo || null,
          clientName: customerName,
          serviceType: quote.serviceType,
          startTime: booked.order?.startTime || null,
          finalPriceFen: quote.finalPriceFen,
          title: '客户已同意报价并完成预约',
          summary: `${customerName} 已同意报价单 ${quote.quoteNo}（¥${formatYuan(quote.finalPriceFen)}）并预约 ${bookedTimeText || '新档期'}（${quote.serviceType}）`,
          categoryLabel: '报价成单',
          actionType: 'internal_link',
          actionUrl: `/pages/technician/order-detail/index?id=${order.id}`,
        },
      });
      const notificationOrder = { ...booked.order, shopName: quote.shopNameSnapshot };
      await this.wechatSubscribe?.enqueueBookingEvent(tx, notificationOrder, 'client_success');
      await this.wechatSubscribe?.enqueueBookingEvent(tx, notificationOrder, 'technician_new');
      return booked;
    });
    if (updated.order) {
      this.chatGateway?.broadcastBookingChanged?.(updated.order);
    }
    return this.mapQuote(updated, false);
  }

  /**
   * 免登录快捷报价预约：客户无需注册/登录，选择时间后填写手机号或微信号（上门则补填地址）即可提交预约。
   * 服务端静默按手机号/微信号匹配已有客户，未命中则创建待美甲师维护的免登录客户；响应不回显任何历史隐私数据。
   */
  async guestBook(
    token: string,
    dto: {
      phone?: string;
      wechat?: string;
      clientName?: string;
      customerName?: string;
      serviceDate: string;
      startTime: string;
      address?: string;
      remark?: string;
      note?: string;
      version?: number;
      bookingRulesAccepted?: boolean;
    },
  ) {
    const rawPhone = String(dto.phone || '').trim().replace(/^\+86/, '');
    const rawWechat = String(dto.wechat || '').trim();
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

    const serviceDate = String(dto.serviceDate || '').trim();
    const startTimeStr = String(dto.startTime || '').trim();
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

    let quote = await this.findByToken(token);
    quote = await this.refreshState(quote);
    if (!['issued', 'viewed', 'accepted_pending_schedule'].includes(quote.status) || quote.orderId) {
      throw new BadRequestException('当前报价已失效或已完成预约');
    }
    if (dto.version !== undefined && quote.version !== Number(dto.version)) {
      throw new BadRequestException('报价已更新，请刷新后重试');
    }
    if (quote.bookingRulesSnapshot && dto.bookingRulesAccepted === false) {
      throw new BadRequestException('请先阅读并勾选同意《预约须知》');
    }
    const isHome = quote.serviceType === '上门美甲';
    const guestAddress = String(dto.address || '').trim();
    if (isHome && !guestAddress) {
      throw new BadRequestException('上门美甲请填写详细上门地址');
    }

    const dayAgo = new Date(Date.now() - 24 * 3600_000);
    const recentPendingCount = await this.prisma.order.count({
      where: {
        technicianId: quote.technicianId,
        status: { in: ['pending_confirm', 'pending_home', 'pending_shop'] },
        source: { in: ['quote_guest', 'guest_booking'] },
        createdAt: { gte: dayAgo },
        customer: phone
          ? { phone }
          : { notes: { contains: wechatTag! } },
      },
    });
    if (recentPendingCount >= 3) {
      throw new BadRequestException('今日提交的待确认预约较多，请等待美甲师确认或直接联系美甲师');
    }

    const durationMins = Math.max(30, Number(quote.totalDurationMinutes || 60));
    const endAt = new Date(startAt.getTime() + durationMins * 60_000);
    const targetStatus = isHome ? 'pending_home' : 'pending_shop';
    const now = new Date();
    const orderNo = `ONG${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const rawRemark = String(dto.remark || dto.note || '').trim();
    const orderRemark = [wechatTag, rawRemark].filter(Boolean).join(' · ') || null;

    const result = await this.prisma.$transaction(async (tx) => {
      const conflict = await tx.blockedTimeSlot.findFirst({
        where: {
          techId: quote.technicianId,
          startTime: { lt: endAt },
          endTime: { gt: startAt },
        },
        select: { id: true },
      });
      if (conflict) {
        throw new BadRequestException('该时段已被预约，请重新选择时间');
      }

      let customer = phone
        ? await tx.customer.findFirst({
            where: { technicianId: quote.technicianId, phone, archivedAt: null },
            orderBy: { id: 'asc' },
          })
        : await tx.customer.findFirst({
            where: { technicianId: quote.technicianId, notes: { contains: wechatTag! }, archivedAt: null },
            orderBy: { id: 'asc' },
          });
      const isNewGuestCustomer = !customer;
      if (!customer) {
        const displayName =
          String(dto.clientName || dto.customerName || '').trim().slice(0, 20) ||
          quote.clientName ||
          (phone ? `访客${phone.slice(-4)}` : `访客(${wechat!.slice(0, 8)})`);
        customer = await tx.customer.create({
          data: {
            technicianId: quote.technicianId,
            clientUserId: null,
            name: displayName,
            phone,
            notes: wechatTag,
            address: isHome ? guestAddress : null,
            sourceType: 'guest_booking',
            sourceRef: quote.quoteNo,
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

      const claimed = await tx.bookingQuote.updateMany({
        where: {
          id: quote.id,
          status: { in: ['issued', 'viewed', 'accepted_pending_schedule'] },
          orderId: null,
        },
        data: {
          status: 'booked',
          customerId: customer.id,
          acceptedAt: quote.acceptedAt ?? now,
          bookedAt: now,
        },
      });
      if (claimed.count !== 1) {
        throw new BadRequestException('该报价已被预约或已失效');
      }

      const order = await tx.order.create({
        data: {
          orderNo,
          technicianId: quote.technicianId,
          customerId: customer.id,
          clientUserId: customer.clientUserId ?? null,
          startTime: startAt,
          endTime: endAt,
          serviceType: quote.serviceType,
          address: isHome ? guestAddress : quote.shopAddressSnapshot,
          remark: orderRemark,
          customTitle: `报价 ${quote.quoteNo}`,
          customDescription: quote.requirement || '免登录快捷报价预约',
          customImages: quote.referenceImages,
          status: targetStatus,
          bookingPhase: 'booking',
          confirmedAt: now,
          confirmedStartTime: startAt,
          confirmedEndTime: endAt,
          source: 'quote_guest',
          quotePrice: quote.finalPriceFen / 100,
          serviceSubtotalFen:
            quote.serviceSubtotalFen +
            quote.materialSubtotalFen +
            quote.surchargeSubtotalFen,
          discountAmountFen: quote.discountAmountFen,
          finalPriceFen: quote.finalPriceFen,
          totalDurationMinutes: durationMins,
          applicationKey: `booking-quote-${quote.id}`,
          bookingRulesAcceptedAt:
            quote.bookingRulesSnapshot && dto.bookingRulesAccepted !== false ? now : null,
          pricingDetails: JSON.stringify({
            quoteNo: quote.quoteNo,
            guestBooking: true,
          }),
          serviceLines: {
            create: (quote.lines || []).map((line: any) => ({
              serviceId: line.serviceId,
              servicePublicIdSnapshot: line.servicePublicIdSnapshot,
              nameSnapshot: line.nameSnapshot,
              unitPriceFen: line.unitPriceFen,
              durationMinutes: line.durationMinutes,
              quantity: line.quantity,
              subtotalFen: line.subtotalFen,
              source: 'booking_quote',
              sortOrder: line.sortOrder,
            })),
          },
        },
      });

      await tx.blockedTimeSlot.create({
        data: {
          techId: quote.technicianId,
          orderId: order.id,
          startTime: startAt,
          endTime: endAt,
          reason: 'booking',
        },
      });

      await tx.bookingQuote.update({
        where: { id: quote.id },
        data: { orderId: order.id },
      });

      const timeText = formatShortDateTime(startAt);
      const guestTag = isNewGuestCustomer ? '（免登录新客，可维护至客户管理）' : '（已自动匹配老客档案）';
      await this.createQuoteNotificationEvent(tx, {
        eventKey: `booking-quote-booked-${quote.id}`,
        eventType: 'booking_quote_booked',
        technicianId: quote.technicianId,
        orderId: order.id,
        priority: 'high',
        payload: {
          quoteId: quote.id,
          quoteNo: quote.quoteNo,
          orderId: order.id,
          orderNo: order.orderNo,
          clientName: customer.name,
          isGuestBooking: true,
          pendingProfileReview: isNewGuestCustomer,
          serviceType: quote.serviceType,
          startTime: startAt,
          finalPriceFen: quote.finalPriceFen,
          title: '收到免登录报价预约',
          summary: `${customer.name}${guestTag} 预约了 ${timeText}（${quote.serviceType} · ¥${formatYuan(quote.finalPriceFen)}）`,
          categoryLabel: '免登录预约',
          actionType: 'internal_link',
          actionUrl: `/pages/technician/order-detail/index?id=${order.id}`,
        },
      });

      return { order, customer };
    });

    this.chatGateway?.broadcastBookingChanged?.(result.order);

    return {
      guestBooked: true,
      orderNo: result.order.orderNo,
      status: result.order.status,
      serviceType: quote.serviceType,
      startTime: result.order.startTime,
      endTime: result.order.endTime,
      shopName: quote.shopNameSnapshot,
      shopAddress: isHome ? guestAddress : quote.shopAddressSnapshot,
      technicianName: quote.technicianNameSnapshot,
      finalPriceFen: quote.finalPriceFen,
      totalDurationMinutes: durationMins,
    };
  }

  private normalizeLine(
    input: BookingQuoteLineDto,
    sortOrder: number,
    services: Map<string, any>,
  ) {
    if (input.lineType === 'service') {
      const service = input.servicePublicId
        ? services.get(input.servicePublicId)
        : null;
      if (!service || service.priceMinFen == null) {
        throw new BadRequestException('基础服务不存在或未设置价格');
      }
      const quantity = 1;
      const unitPriceFen =
        input.unitPriceFen != null && input.unitPriceFen >= 0
          ? input.unitPriceFen
          : service.priceMinFen;
      return {
        lineType: input.lineType,
        serviceId: service.id,
        servicePublicIdSnapshot: service.publicId,
        nameSnapshot: service.name,
        unitPriceFen,
        durationMinutes: service.durationMinutes ?? 0,
        quantity,
        subtotalFen: unitPriceFen * quantity,
        sortOrder,
      };
    }
    if (input.lineType === 'promo_discount') {
      const name = input.name?.trim() || '活动优惠';
      const absFen = Math.abs(Math.round(Number(input.unitPriceFen || 0)));
      return {
        lineType: 'promo_discount',
        serviceId: null,
        servicePublicIdSnapshot: null,
        nameSnapshot: name,
        unitPriceFen: -absFen,
        durationMinutes: 0,
        quantity: 1,
        subtotalFen: -absFen,
        sortOrder,
      };
    }
    const name = input.name?.trim();
    if (!name) throw new BadRequestException('请填写材料或附加项名称');
    const unitPriceFen = Math.max(0, input.unitPriceFen ?? 0);
    const quantity = input.quantity ?? 1;
    return {
      lineType: input.lineType,
      serviceId: null,
      servicePublicIdSnapshot: null,
      nameSnapshot: name,
      unitPriceFen,
      durationMinutes: input.durationMinutes ?? 0,
      quantity,
      subtotalFen: unitPriceFen * quantity,
      sortOrder,
    };
  }

  private async findByToken(token: string) {
    if (!/^[a-f0-9]{48}$/.test(token))
      throw new NotFoundException('报价不存在');
    const quote = await this.prisma.bookingQuote.findUnique({
      where: { publicToken: token },
      include: {
        lines: { orderBy: { sortOrder: 'asc' } },
        order: true,
        technician: {
          select: {
            id: true,
            phone: true,
            socialMedia: true,
            city: true,
            province: true,
            serviceArea: true,
            homeServiceRadius: true,
          },
        },
      },
    });
    if (!quote) throw new NotFoundException('报价不存在');
    return quote;
  }

  private async refreshState<
    T extends { id: number; status: string; expiresAt: Date },
  >(quote: T) {
    if (
      ['issued', 'viewed'].includes(quote.status) &&
      quote.expiresAt.getTime() <= Date.now()
    ) {
      await this.prisma.bookingQuote.updateMany({
        where: { id: quote.id, status: { in: ['issued', 'viewed'] }, expiresAt: { lte: new Date() } },
        data: { status: 'expired' },
      });
      return this.prisma.bookingQuote.findUniqueOrThrow({ where: { id: quote.id },
        include: { lines: { orderBy: { sortOrder: 'asc' } }, order: true } });
    }
    return quote as any;
  }

  private assertAcceptable(quote: any, clientUserId: number) {
    if (quote.clientUserId && quote.clientUserId !== clientUserId) {
      throw new ForbiddenException('该报价已由其他客户确认');
    }
    if (
      !['issued', 'viewed', 'accepted_pending_schedule', 'booked'].includes(quote.status)
    ) {
      throw new BadRequestException('当前报价不能确认');
    }
  }

  private async createQuoteNotificationEvent(
    tx: any,
    input: {
      eventKey: string;
      eventType: 'booking_quote_booked' | 'booking_quote_declined';
      technicianId: number;
      orderId?: number;
      priority: 'normal' | 'high';
      payload: Record<string, unknown>;
    },
  ) {
    if (!tx?.notificationEvent?.upsert) return;
    await tx.notificationEvent.upsert({
      where: { eventKey: input.eventKey },
      create: {
        eventKey: input.eventKey,
        eventType: input.eventType,
        recipientRole: 'technician',
        recipientId: input.technicianId,
        orderId: input.orderId ?? null,
        priority: input.priority,
        status: 'pending',
        payloadSnapshot: JSON.stringify(input.payload),
      },
      update: {
        orderId: input.orderId ?? null,
        priority: input.priority,
        status: 'pending',
        resolvedAt: null,
        payloadSnapshot: JSON.stringify(input.payload),
      },
    });
  }

  private mapQuote(quote: any, includeShareToken: boolean) {
    const cleanDeclineReason = quote.declineReason
      ? String(quote.declineReason).replace(/^访客暂缓反馈：/, '').trim()
      : null;
    const effectiveStatus =
      quote.status === 'booked'
        ? 'booked'
        : quote.status === 'declined' || quote.declinedAt || cleanDeclineReason
          ? 'declined'
          : quote.status;
    const isBooked = effectiveStatus === 'booked';
    const bookedClientInfo =
      isBooked && (quote.clientUser || quote.customer)
        ? {
            nickname:
              quote.clientUser?.nickname ||
              quote.customer?.name ||
              quote.clientName ||
              '客户',
            avatarUrl: toAbsoluteUrl(
              quote.clientUser?.avatarUrl || quote.customer?.avatarUrl || null,
            ),
            phone: quote.clientUser?.phone || quote.customer?.phone || null,
          }
        : null;
    return {
      id: quote.id,
      quoteNo: quote.quoteNo,
      ...(includeShareToken ? { publicToken: quote.publicToken } : {}),
      declineReason: cleanDeclineReason,
      declinedAt: quote.declinedAt ?? null,
      ...(includeShareToken
        ? {
            customer: isBooked && quote.customer
              ? {
                  name: quote.customer.name,
                  phone: quote.customer.phone,
                  avatarUrl: toAbsoluteUrl(quote.customer.avatarUrl || null),
                }
              : null,
            clientInfo: bookedClientInfo,
          }
        : {}),
      status: effectiveStatus,
      clientUserId: quote.clientUserId,
      version: quote.version,
      clientName: quote.clientName,
      requirement: quote.requirement,
      referenceImages: this.parseJson<string[]>(quote.referenceImages, []),
      serviceType: quote.serviceType,
      themeKey: quote.themeKey || 'classic',
      greetingNote: quote.greetingNote || null,
      technicianId: quote.technicianId,
      technicianName: quote.technicianNameSnapshot,
      technicianAvatarUrl: toAbsoluteUrl(quote.technicianAvatarSnapshot),
      technicianPhone: quote.technician?.phone || null,
      technicianWechat: (() => {
        const raw = quote.technician?.socialMedia;
        if (!raw) return null;
        if (typeof raw === 'object') return raw.wechat || null;
        try {
          const parsed = JSON.parse(raw);
          return parsed && typeof parsed === 'object' ? (parsed.wechat || null) : null;
        } catch {
          return null;
        }
      })(),
      technicianCity: quote.technician?.city || null,
      technicianProvince: quote.technician?.province || null,
      technicianServiceArea: quote.technician?.serviceArea || null,
      invitationCode: quote.invitationCodeSnapshot,
      shopName: quote.shopNameSnapshot,
      shopAddress: quote.shopAddressSnapshot,
      shopLatitude: quote.shopLatitudeSnapshot,
      shopLongitude: quote.shopLongitudeSnapshot,
      bookingRules: quote.bookingRulesSnapshot,
      serviceSubtotalFen: quote.serviceSubtotalFen,
      materialSubtotalFen: quote.materialSubtotalFen,
      surchargeSubtotalFen: quote.surchargeSubtotalFen,
      discountAmountFen: quote.discountAmountFen,
      finalPriceFen: quote.finalPriceFen,
      totalDurationMinutes: quote.totalDurationMinutes,
      expiresAt: quote.expiresAt,
      issuedAt: quote.issuedAt,
      createdAt: quote.createdAt,
      lines: quote.lines,
      order: quote.order
        ? {
            id: quote.order.id,
            orderNo: quote.order.orderNo,
            status: quote.order.status,
            serviceType: quote.order.serviceType ?? quote.serviceType,
            address: quote.order.address ?? null,
            startTime: quote.order.startTime,
            endTime: quote.order.endTime,
          }
        : null,
      sharePath: includeShareToken
        ? `/pages/client/quote-confirm/index?token=${quote.publicToken}${
            quote.invitationCodeSnapshot
              ? `&invite=${encodeURIComponent(quote.invitationCodeSnapshot)}`
              : ''
          }`
        : undefined,
    };
  }

  private parseJson<T>(raw: string | null | undefined, fallback: T): T {
    if (!raw) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  private escapeXml(value: string) {
    return value.replace(
      /[<>&"']/g,
      (character) =>
        ({
          '<': '&lt;',
          '>': '&gt;',
          '&': '&amp;',
          '"': '&quot;',
          "'": '&apos;',
        })[character] || character,
    );
  }

  // 邀请卡下载图：与预约成功页邀请卡同构；店铺环境图缺省时以品牌装饰兜底。
  async renderInvitationImage(token: string) {
    let quote = await this.findByToken(token);
    quote = await this.refreshState(quote);
    if (quote.status !== 'booked' || !quote.order) {
      throw new BadRequestException('预约完成后才能下载邀请卡');
    }
    const full = await this.prisma.bookingQuote.findUnique({
      where: { id: quote.id },
      include: { lines: { orderBy: { sortOrder: 'asc' } }, order: true },
    });
    if (!full) throw new NotFoundException('报价不存在');
    const heroSource = await this.loadShopCover(
      full.technicianId,
      full.shopNameSnapshot || '',
    );
    let heroBuffer: Buffer | null = null;
    if (heroSource) {
      try {
        heroBuffer = await sharp(heroSource, { limitInputPixels: 25_000_000 })
          .resize(750, 400, { fit: 'cover' })
          .png()
          .toBuffer();
      } catch {
        heroBuffer = null;
      }
    }
    const { svg, scrim } = this.renderInvitationSvg(full, Boolean(heroBuffer));
    const composites = heroBuffer
      ? [
          { input: heroBuffer, top: 0, left: 0 },
          { input: Buffer.from(scrim), top: 0, left: 0 },
        ]
      : [];
    const png = await sharp(Buffer.from(svg))
      .png()
      .composite(composites)
      .toBuffer();
    return {
      imageBase64: png.toString('base64'),
      mimeType: 'image/png',
      fileName: `nailart-invitation-${full.quoteNo}.png`,
    };
  }

  private async loadShopCover(
    technicianId: number,
    shopName: string,
  ): Promise<Buffer | null> {
    try {
      const technician = await this.prisma.technician.findUnique({
        where: { id: technicianId },
        select: { shopAddresses: true },
      });
      const shops = this.parseJson<
        Array<{ name?: string; enabled?: boolean; photos?: string[] }>
      >(technician?.shopAddresses, []);
      const photosOf = (shop: { photos?: string[] }) =>
        Array.isArray(shop?.photos) ? shop.photos.filter(Boolean) : [];
      const shop =
        shops.find(
          (item) => item.name && item.name === shopName && photosOf(item).length,
        ) ||
        shops.find((item) => item.enabled !== false && photosOf(item).length) ||
        shops.find((item) => photosOf(item).length);
      const photo = shop ? photosOf(shop)[0] : '';
      if (!photo) return null;
      if (photo.startsWith('/uploads/')) {
        return fs.readFileSync(
          path.resolve(process.cwd(), 'uploads', photo.slice('/uploads/'.length)),
        );
      }
      if (/^https?:\/\//.test(photo)) {
        const response = await fetch(photo, { signal: AbortSignal.timeout(8000) });
        if (!response.ok) return null;
        return Buffer.from(await response.arrayBuffer());
      }
      return null;
    } catch {
      // 环境图仅用于美化邀请卡，任何失败都回退到品牌装饰版式
      return null;
    }
  }

  private renderInvitationSvg(quote: any, hasHero: boolean) {
    const width = 750;
    const heroHeight = 400;
    const money = (fen: number) =>
      (Number(fen || 0) / 100).toFixed(2).replace(/\.00$/, '');
    const start = quote.order?.startTime ? new Date(quote.order.startTime) : null;
    const valid = start && !Number.isNaN(start.getTime());
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const dateText = valid ? `${start.getMonth() + 1}月${start.getDate()}日` : '待确认';
    const weekday = valid ? weekdays[start.getDay()] : '待定';
    const timeText = valid
      ? `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`
      : '--:--';
    const name = quote.technicianNameSnapshot || '美甲师';
    const orderNo = String(quote.order?.orderNo || quote.quoteNo || '');
    const brandPill = `<rect x="594" y="28" width="128" height="48" rx="24" fill="rgba(29,29,31,0.88)"/><text x="658" y="59" text-anchor="middle" fill="#FFFFFF" font-size="20" font-weight="600">OnlyNail</text>`;
    const statusPill = (dark: boolean) =>
      `<rect x="40" y="${heroHeight - 84}" width="176" height="52" rx="26" fill="${dark ? 'rgba(255,255,255,0.94)' : '#FFFFFF'}"/><text x="128" y="${heroHeight - 50}" text-anchor="middle" fill="#1D1D1F" font-size="22" font-weight="600">✓ 预约成功</text>`;
    const heroSvg = hasHero
      ? `<rect width="${width}" height="${heroHeight}" fill="#ECEAE6"/>`
      : `<rect width="${width}" height="${heroHeight}" fill="#ECEAE6"/><circle cx="640" cy="60" r="180" fill="rgba(29,29,31,.04)"/><circle cx="560" cy="380" r="130" fill="rgba(29,29,31,.04)"/><text x="375" y="212" text-anchor="middle" fill="#6E6E73" font-size="20" letter-spacing="4">ONLYNAIL · PRIVATE APPOINTMENT</text>${brandPill}${statusPill(false)}`;
    let y = heroHeight + 56;
    const headSvg = `<text x="40" y="${y}" fill="#A8A29E" font-size="20" letter-spacing="3">APPOINTMENT INVITATION</text><text x="710" y="${y}" text-anchor="end" fill="#A8A29E" font-size="16">NO. ${this.escapeXml(orderNo)}</text>`;
    y += 48;
    const titleSvg = `<text x="40" y="${y}" fill="#1D1D1F" font-size="36" font-weight="700">专属预约邀请卡</text>`;
    y += 42;
    const greetingSvg = `<text x="40" y="${y}" fill="#48484D" font-size="24">致 ${this.escapeXml(String(quote.clientName || '亲爱的客人'))}，期待与你相见。</text>`;
    const timeTop = y + 28;
    const timeHeight = 150;
    const timeSvg = `<rect x="40" y="${timeTop}" width="670" height="${timeHeight}" rx="20" fill="#F4F2EF"/><text x="207" y="${timeTop + 66}" text-anchor="middle" fill="#1D1D1F" font-size="34" font-weight="700">${this.escapeXml(dateText)}</text><text x="207" y="${timeTop + 106}" text-anchor="middle" fill="#6E6E73" font-size="20">${this.escapeXml(weekday)}</text><line x1="375" y1="${timeTop + 34}" x2="375" y2="${timeTop + timeHeight - 34}" stroke="#E3E0DB" stroke-width="1"/><text x="543" y="${timeTop + 66}" text-anchor="middle" fill="#1D1D1F" font-size="34" font-weight="700">${this.escapeXml(timeText)}</text><text x="543" y="${timeTop + 106}" text-anchor="middle" fill="#6E6E73" font-size="20">已确认到店时间</text>`;
    const factsTop = timeTop + timeHeight + 16;
    const factsHeight = 96;
    const cellWidth = 212;
    const gap = 17;
    const cell = (index: number, label: string, value: string) => {
      const left = 40 + index * (cellWidth + gap);
      return `<rect x="${left}" y="${factsTop}" width="${cellWidth}" height="${factsHeight}" rx="16" fill="#F4F2EF"/><text x="${left + cellWidth / 2}" y="${factsTop + 40}" text-anchor="middle" fill="#A8A29E" font-size="18">${this.escapeXml(label)}</text><text x="${left + cellWidth / 2}" y="${factsTop + 72}" text-anchor="middle" fill="#1D1D1F" font-size="22" font-weight="600">${this.escapeXml(value)}</text>`;
    };
    const factsSvg =
      cell(0, '美甲师', name) +
      cell(1, '预计时长', `${Number(quote.totalDurationMinutes || 0)} 分钟`) +
      cell(2, '确认价格', `¥${money(quote.finalPriceFen)}`);
    const signTop = factsTop + factsHeight + 40;
    const signSvg = `<text x="40" y="${signTop}" fill="#6E6E73" font-size="18" letter-spacing="1">美甲师确认 · ${this.escapeXml(name)}</text><text x="710" y="${signTop}" text-anchor="end" fill="#6E6E73" font-size="18" letter-spacing="3" font-weight="600">ONLYNAIL</text>`;
    const height = signTop + 44;
    const scrim = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${heroHeight}">${SVG_FONT_STYLE}<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(29,29,31,0.10)"/><stop offset="1" stop-color="rgba(29,29,31,0.66)"/></linearGradient></defs><rect width="${width}" height="${heroHeight}" fill="url(#g)"/>${brandPill}${statusPill(true)}</svg>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${SVG_FONT_STYLE}<rect width="${width}" height="${height}" fill="#FFFFFF"/>${heroSvg}${headSvg}${titleSvg}${greetingSvg}${timeSvg}${factsSvg}${signSvg}</svg>`;
    return { svg, scrim };
  }

  private coordinate(value: number | string | null | undefined) {
    if (value == null || value === '') return null;
    const coordinate = Number(value);
    return Number.isFinite(coordinate) ? coordinate : null;
  }

  private bookingRules(technician: any) {
    const composed = [
      technician.bookingNotes,
      technician.brandProfile?.latePolicy
        ? `迟到规则：${technician.brandProfile.latePolicy}`
        : null,
      technician.brandProfile?.cancellationPolicy
        ? `改期/取消规则：${technician.brandProfile.cancellationPolicy}`
        : null,
    ]
      .filter(Boolean)
      .join('\n');
    return (
      composed ||
      '如需改期请提前 12 小时告知；迟到超过 20 分钟可能顺延或需重新协调档期，感谢理解。'
    );
  }

  private quoteNo() {
    const now = new Date();
    const date = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
      now.getDate(),
    ).padStart(2, '0')}`;
    return `ONQ${date}${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  }
}
