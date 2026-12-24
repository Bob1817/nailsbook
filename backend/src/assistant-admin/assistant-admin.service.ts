import { randomBytes } from 'crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import {
  AssistantChangelogEntryDto,
  AssistantFaqEntryDto,
  CreateAssistantDeliveryLinkDto,
  UpdateAssistantConfigDto,
} from './assistant-admin.dto';

export interface AssistantConfigRecord {
  basicPrice: string;
  basicOriginalPrice: string;
  basicPromoNote: string;
  proPrice: string;
  proOriginalPrice: string;
  proPromoNote: string;
  promoBannerNote: string;
  xianyuUrl: string;
  cozeUrl: string;
  xianyuAccount: string;
  officialWechatQrUrl: string;
  trialShareQrUrl: string;
  trialShareUrl: string;
  basicShareQrUrl: string;
  basicShareUrl: string;
  proShareQrUrl: string;
  proShareUrl: string;
  changelog: AssistantChangelogEntryDto[] | null;
  faqs: AssistantFaqEntryDto[] | null;
  updatedAt: string | null;
}

const FIELD_LABELS: Record<string, string> = {
  basicPrice: '基础版价格',
  basicOriginalPrice: '基础版原价',
  basicPromoNote: '基础版活动说明',
  proPrice: '进阶版价格',
  proOriginalPrice: '进阶版原价',
  proPromoNote: '进阶版活动说明',
  promoBannerNote: '全局活动说明',
  xianyuUrl: '闲鱼购买链接',
  cozeUrl: '扣子购买链接',
  xianyuAccount: '闲鱼号',
  officialWechatQrUrl: '官方微信二维码',
  trialShareQrUrl: '体验版分享二维码',
  trialShareUrl: '体验版导入链接',
  basicShareQrUrl: '基础版交付二维码',
  basicShareUrl: '基础版交付链接',
  proShareQrUrl: '进阶版交付二维码',
  proShareUrl: '进阶版交付链接',
  changelogJson: '更新日志',
  faqsJson: '常见问题 FAQ',
};

function cleanText(value?: string | null): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
}

function validateOptionalUrl(value: string | null, label: string): string | null {
  if (!value) return null;
  if (
    value.startsWith('http://') ||
    value.startsWith('https://') ||
    value.startsWith('/')
  ) {
    return value;
  }
  throw new BadRequestException(`${label}格式不正确，请以 http://、https:// 或 / 开头`);
}

function safeParseJson<T>(raw?: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function sanitizeChangelog(
  list?: AssistantChangelogEntryDto[] | null,
): AssistantChangelogEntryDto[] | null {
  if (list === undefined || list === null) return null;
  const cleaned = list
    .map((item) => ({
      version: String(item.version || '').trim(),
      date: String(item.date || '').trim(),
      ...(item.tag && String(item.tag).trim()
        ? { tag: String(item.tag).trim() }
        : {}),
      changes: (Array.isArray(item.changes) ? item.changes : [])
        .map((c) => String(c || '').trim())
        .filter(Boolean),
    }))
    .filter((item) => item.version && item.date && item.changes.length > 0);
  return cleaned.length > 0 ? cleaned : null;
}

function sanitizeFaqs(
  list?: AssistantFaqEntryDto[] | null,
): AssistantFaqEntryDto[] | null {
  if (list === undefined || list === null) return null;
  const cleaned = list
    .map((item) => ({
      q: String(item.q || '').trim(),
      a: String(item.a || '').trim(),
    }))
    .filter((item) => item.q && item.a);
  return cleaned.length > 0 ? cleaned : null;
}

function summarizeJsonDiff(raw: string | null, kind: 'changelog' | 'faqs'): string {
  if (!raw) return '(使用代码默认配置)';
  const parsed = safeParseJson<unknown[]>(raw);
  if (!Array.isArray(parsed)) return raw.slice(0, 120);
  if (kind === 'changelog') {
    const versions = (parsed as AssistantChangelogEntryDto[])
      .map((i) => `${i.version}(${i.date})`)
      .join(', ');
    return `${parsed.length} 条记录: ${versions}`;
  }
  return `${parsed.length} 条 FAQ`;
}

export type DeliveryLinkStatus = 'active' | 'expired' | 'exhausted' | 'revoked';

function computeDeliveryLinkStatus(
  link: {
    revokedAt: Date | null;
    expiresAt: Date;
    openCount: number;
    maxOpens: number;
  },
  now = new Date(),
): DeliveryLinkStatus {
  if (link.revokedAt) return 'revoked';
  if (link.expiresAt.getTime() <= now.getTime()) return 'expired';
  if (link.openCount >= link.maxOpens) return 'exhausted';
  return 'active';
}

@Injectable()
export class AssistantAdminService {
  constructor(private readonly prisma: PrismaService) {}

  private toConfigRecord(row: {
    basicPrice: string | null;
    basicOriginalPrice: string | null;
    basicPromoNote: string | null;
    proPrice: string | null;
    proOriginalPrice: string | null;
    proPromoNote: string | null;
    promoBannerNote: string | null;
    xianyuUrl: string | null;
    cozeUrl: string | null;
    xianyuAccount: string | null;
    officialWechatQrUrl: string | null;
    trialShareQrUrl: string | null;
    trialShareUrl: string | null;
    basicShareQrUrl: string | null;
    basicShareUrl: string | null;
    proShareQrUrl: string | null;
    proShareUrl: string | null;
    changelogJson: string | null;
    faqsJson: string | null;
    updatedAt: Date;
  } | null): AssistantConfigRecord {
    return {
      basicPrice: row?.basicPrice || '',
      basicOriginalPrice: row?.basicOriginalPrice || '',
      basicPromoNote: row?.basicPromoNote || '',
      proPrice: row?.proPrice || '',
      proOriginalPrice: row?.proOriginalPrice || '',
      proPromoNote: row?.proPromoNote || '',
      promoBannerNote: row?.promoBannerNote || '',
      xianyuUrl: row?.xianyuUrl || '',
      cozeUrl: row?.cozeUrl || '',
      xianyuAccount: row?.xianyuAccount || '',
      officialWechatQrUrl: row?.officialWechatQrUrl || '',
      trialShareQrUrl: row?.trialShareQrUrl || '',
      trialShareUrl: row?.trialShareUrl || '',
      basicShareQrUrl: row?.basicShareQrUrl || '',
      basicShareUrl: row?.basicShareUrl || '',
      proShareQrUrl: row?.proShareQrUrl || '',
      proShareUrl: row?.proShareUrl || '',
      changelog: safeParseJson<AssistantChangelogEntryDto[]>(row?.changelogJson),
      faqs: safeParseJson<AssistantFaqEntryDto[]>(row?.faqsJson),
      updatedAt: row?.updatedAt ? row.updatedAt.toISOString() : null,
    };
  }

  async getAdminConfig(): Promise<AssistantConfigRecord> {
    const row = await this.prisma.assistantConfig.findUnique({
      where: { id: 1 },
    });
    return this.toConfigRecord(row);
  }

  /**
   * 公开官网配置接口：仅返回公开字段与体验版入口，绝不下发基础版/进阶版交付二维码或导入链接。
   */
  async getPublicConfig() {
    const cfg = await this.getAdminConfig();
    return {
      basicPrice: cfg.basicPrice,
      basicOriginalPrice: cfg.basicOriginalPrice,
      basicPromoNote: cfg.basicPromoNote,
      proPrice: cfg.proPrice,
      proOriginalPrice: cfg.proOriginalPrice,
      proPromoNote: cfg.proPromoNote,
      promoBannerNote: cfg.promoBannerNote,
      xianyuUrl: cfg.xianyuUrl,
      cozeUrl: cfg.cozeUrl,
      xianyuAccount: cfg.xianyuAccount,
      officialWechatQrUrl: cfg.officialWechatQrUrl,
      trialShareQrUrl: cfg.trialShareQrUrl,
      trialShareUrl: cfg.trialShareUrl,
      changelog: cfg.changelog,
      faqs: cfg.faqs,
      updatedAt: cfg.updatedAt,
    };
  }

  async updateAdminConfig(
    dto: UpdateAssistantConfigDto,
    adminUser?: { id?: number; username?: string; realName?: string },
  ) {
    const existing = await this.prisma.assistantConfig.findUnique({
      where: { id: 1 },
    });

    const nextData = {
      basicPrice:
        dto.basicPrice !== undefined
          ? cleanText(dto.basicPrice)
          : (existing?.basicPrice ?? null),
      basicOriginalPrice:
        dto.basicOriginalPrice !== undefined
          ? cleanText(dto.basicOriginalPrice)
          : (existing?.basicOriginalPrice ?? null),
      basicPromoNote:
        dto.basicPromoNote !== undefined
          ? cleanText(dto.basicPromoNote)
          : (existing?.basicPromoNote ?? null),
      proPrice:
        dto.proPrice !== undefined
          ? cleanText(dto.proPrice)
          : (existing?.proPrice ?? null),
      proOriginalPrice:
        dto.proOriginalPrice !== undefined
          ? cleanText(dto.proOriginalPrice)
          : (existing?.proOriginalPrice ?? null),
      proPromoNote:
        dto.proPromoNote !== undefined
          ? cleanText(dto.proPromoNote)
          : (existing?.proPromoNote ?? null),
      promoBannerNote:
        dto.promoBannerNote !== undefined
          ? cleanText(dto.promoBannerNote)
          : (existing?.promoBannerNote ?? null),
      xianyuUrl:
        dto.xianyuUrl !== undefined
          ? validateOptionalUrl(cleanText(dto.xianyuUrl), '闲鱼购买链接')
          : (existing?.xianyuUrl ?? null),
      cozeUrl:
        dto.cozeUrl !== undefined
          ? validateOptionalUrl(cleanText(dto.cozeUrl), '扣子购买链接')
          : (existing?.cozeUrl ?? null),
      xianyuAccount:
        dto.xianyuAccount !== undefined
          ? cleanText(dto.xianyuAccount)
          : (existing?.xianyuAccount ?? null),
      officialWechatQrUrl:
        dto.officialWechatQrUrl !== undefined
          ? validateOptionalUrl(cleanText(dto.officialWechatQrUrl), '官方微信二维码')
          : (existing?.officialWechatQrUrl ?? null),
      trialShareQrUrl:
        dto.trialShareQrUrl !== undefined
          ? validateOptionalUrl(cleanText(dto.trialShareQrUrl), '体验版分享二维码')
          : (existing?.trialShareQrUrl ?? null),
      trialShareUrl:
        dto.trialShareUrl !== undefined
          ? validateOptionalUrl(cleanText(dto.trialShareUrl), '体验版导入链接')
          : (existing?.trialShareUrl ?? null),
      basicShareQrUrl:
        dto.basicShareQrUrl !== undefined
          ? validateOptionalUrl(cleanText(dto.basicShareQrUrl), '基础版交付二维码')
          : (existing?.basicShareQrUrl ?? null),
      basicShareUrl:
        dto.basicShareUrl !== undefined
          ? validateOptionalUrl(cleanText(dto.basicShareUrl), '基础版交付链接')
          : (existing?.basicShareUrl ?? null),
      proShareQrUrl:
        dto.proShareQrUrl !== undefined
          ? validateOptionalUrl(cleanText(dto.proShareQrUrl), '进阶版交付二维码')
          : (existing?.proShareQrUrl ?? null),
      proShareUrl:
        dto.proShareUrl !== undefined
          ? validateOptionalUrl(cleanText(dto.proShareUrl), '进阶版交付链接')
          : (existing?.proShareUrl ?? null),
      changelogJson:
        dto.changelog !== undefined
          ? (() => {
              const sanitized = sanitizeChangelog(dto.changelog);
              return sanitized ? JSON.stringify(sanitized) : null;
            })()
          : (existing?.changelogJson ?? null),
      faqsJson:
        dto.faqs !== undefined
          ? (() => {
              const sanitized = sanitizeFaqs(dto.faqs);
              return sanitized ? JSON.stringify(sanitized) : null;
            })()
          : (existing?.faqsJson ?? null),
      updatedBy: adminUser?.id ?? null,
    };

    const diffLogs: Array<{
      adminUserId: number | null;
      adminName: string | null;
      fieldKey: string;
      fieldLabel: string;
      oldValue: string | null;
      newValue: string | null;
    }> = [];

    const adminName = adminUser?.realName || adminUser?.username || null;
    const trackedKeys = Object.keys(FIELD_LABELS) as Array<keyof typeof nextData>;

    for (const key of trackedKeys) {
      if (key === 'updatedBy') continue;
      const oldRaw = existing ? (existing[key] ?? null) : null;
      const newRaw = nextData[key] ?? null;
      if (oldRaw === newRaw) continue;

      const oldDisplay =
        key === 'changelogJson'
          ? summarizeJsonDiff(oldRaw, 'changelog')
          : key === 'faqsJson'
            ? summarizeJsonDiff(oldRaw, 'faqs')
            : (oldRaw ?? '');
      const newDisplay =
        key === 'changelogJson'
          ? summarizeJsonDiff(newRaw, 'changelog')
          : key === 'faqsJson'
            ? summarizeJsonDiff(newRaw, 'faqs')
            : (newRaw ?? '');

      diffLogs.push({
        adminUserId: adminUser?.id ?? null,
        adminName,
        fieldKey: key,
        fieldLabel: FIELD_LABELS[key] || key,
        oldValue: oldDisplay,
        newValue: newDisplay,
      });
    }

    const saved = await this.prisma.$transaction(async (tx) => {
      const upserted = await tx.assistantConfig.upsert({
        where: { id: 1 },
        create: { id: 1, ...nextData },
        update: nextData,
      });
      if (diffLogs.length > 0) {
        await tx.assistantConfigChangeLog.createMany({
          data: diffLogs,
        });
      }
      return upserted;
    });

    return {
      config: this.toConfigRecord(saved),
      changedFieldsCount: diffLogs.length,
    };
  }

  async listChangeLogs(limit = 100) {
    const take = Math.min(Math.max(limit, 1), 200);
    return this.prisma.assistantConfigChangeLog.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
    });
  }

  async listDeliveryLinks(limit = 100) {
    const take = Math.min(Math.max(limit, 1), 200);
    const rows = await this.prisma.assistantDeliveryLink.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
    });
    const now = new Date();
    return rows.map((row) => ({
      ...row,
      status: computeDeliveryLinkStatus(row, now),
      path: `/assistant/deliver/${row.token}`,
    }));
  }

  async createDeliveryLink(
    dto: CreateAssistantDeliveryLinkDto,
    adminUser?: { id?: number; username?: string; realName?: string },
  ) {
    const expiresInHours = dto.expiresInHours ?? 4;
    const maxOpens = dto.maxOpens ?? 3;
    const token = randomBytes(24).toString('base64url');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + expiresInHours * 60 * 60 * 1000);

    const created = await this.prisma.assistantDeliveryLink.create({
      data: {
        token,
        tier: dto.tier,
        orderNote: cleanText(dto.orderNote),
        maxOpens,
        openCount: 0,
        expiresAt,
        createdByAdminId: adminUser?.id ?? null,
        createdByAdminName: adminUser?.realName || adminUser?.username || null,
      },
    });

    return {
      ...created,
      status: computeDeliveryLinkStatus(created, now),
      path: `/assistant/deliver/${created.token}`,
    };
  }

  async revokeDeliveryLink(id: number) {
    const existing = await this.prisma.assistantDeliveryLink.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('交付链接不存在');
    }
    if (existing.revokedAt) {
      return {
        ...existing,
        status: 'revoked' as DeliveryLinkStatus,
        path: `/assistant/deliver/${existing.token}`,
      };
    }
    const updated = await this.prisma.assistantDeliveryLink.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
    return {
      ...updated,
      status: 'revoked' as DeliveryLinkStatus,
      path: `/assistant/deliver/${updated.token}`,
    };
  }

  /**
   * 公开校验并消费一次交付链接打开次数。
   * 使用条件更新避免并发超次，失效时返回明确原因与官方联系兜底信息。
   */
  async consumeDeliveryLink(token: string) {
    const normalizedToken = String(token || '').trim();
    const cfg = await this.getAdminConfig();
    const supportFallback = {
      officialWechatQrUrl: cfg.officialWechatQrUrl,
      xianyuAccount: cfg.xianyuAccount,
    };

    if (!normalizedToken || normalizedToken.length < 16 || normalizedToken.length > 128) {
      return {
        valid: false as const,
        reason: 'not_found' as const,
        message: '交付链接无效或不存在，请核对链接是否完整。',
        ...supportFallback,
      };
    }

    const link = await this.prisma.assistantDeliveryLink.findUnique({
      where: { token: normalizedToken },
    });

    if (!link) {
      return {
        valid: false as const,
        reason: 'not_found' as const,
        message: '交付链接无效或不存在，请核对链接是否完整。',
        ...supportFallback,
      };
    }

    const now = new Date();
    if (link.revokedAt) {
      return {
        valid: false as const,
        reason: 'revoked' as const,
        message: '该专属交付链接已被管理员作废，如需重新获取请联系官方客服。',
        ...supportFallback,
      };
    }

    if (link.expiresAt.getTime() <= now.getTime()) {
      return {
        valid: false as const,
        reason: 'expired' as const,
        message: '该专属交付链接已超过 4 小时有效期，请联系官方客服重新发放。',
        ...supportFallback,
      };
    }

    if (link.openCount >= link.maxOpens) {
      return {
        valid: false as const,
        reason: 'exhausted' as const,
        message: `该专属交付链接已达到最大打开次数上限（${link.maxOpens} 次），如需协助请联系官方客服。`,
        ...supportFallback,
      };
    }

    const updated = await this.prisma.assistantDeliveryLink.updateMany({
      where: {
        id: link.id,
        revokedAt: null,
        expiresAt: { gt: now },
        openCount: { lt: link.maxOpens },
      },
      data: {
        openCount: { increment: 1 },
        lastOpenedAt: now,
      },
    });

    if (updated.count === 0) {
      return {
        valid: false as const,
        reason: 'exhausted' as const,
        message: '该专属交付链接已失效或已达打开次数上限，请联系官方客服重新获取。',
        ...supportFallback,
      };
    }

    const nextOpenCount = link.openCount + 1;
    const isPro = link.tier === 'pro';

    return {
      valid: true as const,
      tier: link.tier as 'basic' | 'pro',
      tierLabel: isPro ? '进阶版' : '基础版',
      expiresAt: link.expiresAt.toISOString(),
      serverNow: now.toISOString(),
      openCount: nextOpenCount,
      maxOpens: link.maxOpens,
      remainingOpens: Math.max(0, link.maxOpens - nextOpenCount),
      shareQrUrl: isPro ? cfg.proShareQrUrl : cfg.basicShareQrUrl,
      shareUrl: isPro ? cfg.proShareUrl : cfg.basicShareUrl,
      ...supportFallback,
    };
  }
}
