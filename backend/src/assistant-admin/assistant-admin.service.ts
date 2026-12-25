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
  CreateAssistantAutoReplyTemplateDto,
  CreateAssistantDeliveryLinkDto,
  CreateAssistantSkillPackageDto,
  UpdateAssistantAutoReplyTemplateDto,
  UpdateAssistantConfigDto,
  UpdateAssistantSkillPackageDto,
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

export interface PublicAssistantSkillPackage {
  id: number;
  name: string;
  stage: string;
  targetAudience: string;
  price: string;
  originalPrice: string;
  description: string;
  coverImageUrl: string;
  installGuide: string;
  xianyuUrl: string;
  sortOrder: number;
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

function requireText(value: string | undefined | null, label: string): string {
  const cleaned = cleanText(value);
  if (!cleaned) {
    throw new BadRequestException(`${label}不能为空`);
  }
  return cleaned;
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

interface AdminActor {
  id?: number;
  username?: string;
  realName?: string;
}

@Injectable()
export class AssistantAdminService {
  constructor(private readonly prisma: PrismaService) {}

  private async recordAuditLog(
    adminUser: AdminActor | undefined,
    fieldKey: string,
    fieldLabel: string,
    oldValue: string | null,
    newValue: string | null,
  ) {
    await this.prisma.assistantConfigChangeLog.create({
      data: {
        adminUserId: adminUser?.id ?? null,
        adminName: adminUser?.realName || adminUser?.username || null,
        fieldKey,
        fieldLabel,
        oldValue,
        newValue,
      },
    });
  }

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
   * 公开官网技能包列表：仅返回已上架技能包，严格不返回 deliveryQrUrl 与 deliveryUrl。
   */
  async listPublicSkillPackages(): Promise<PublicAssistantSkillPackage[]> {
    const rows = await this.prisma.assistantSkillPackage.findMany({
      where: { isListed: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      stage: row.stage,
      targetAudience: row.targetAudience,
      price: row.price,
      originalPrice: row.originalPrice || '',
      description: row.description,
      coverImageUrl: row.coverImageUrl || '',
      installGuide: row.installGuide || '',
      xianyuUrl: row.xianyuUrl || '',
      sortOrder: row.sortOrder,
    }));
  }

  /**
   * 公开官网配置接口：仅返回公开字段、体验版入口与已上架技能包，绝不下发付费技能包交付二维码或导入链接。
   */
  async getPublicConfig() {
    const [cfg, packages] = await Promise.all([
      this.getAdminConfig(),
      this.listPublicSkillPackages(),
    ]);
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
      packages,
      updatedAt: cfg.updatedAt,
    };
  }

  async updateAdminConfig(
    dto: UpdateAssistantConfigDto,
    adminUser?: AdminActor,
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

  // ==================== 技能包 CRUD ====================

  async listSkillPackages() {
    return this.prisma.assistantSkillPackage.findMany({
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
  }

  async createSkillPackage(
    dto: CreateAssistantSkillPackageDto,
    adminUser?: AdminActor,
  ) {
    const name = requireText(dto.name, '技能包名称');
    const stage = requireText(dto.stage, '所属阶段');
    const targetAudience = requireText(dto.targetAudience, '适用对象');
    const price = requireText(dto.price, '价格');
    const description = requireText(dto.description, '说明');

    const created = await this.prisma.assistantSkillPackage.create({
      data: {
        name,
        stage,
        targetAudience,
        price,
        originalPrice: cleanText(dto.originalPrice),
        description,
        coverImageUrl: validateOptionalUrl(cleanText(dto.coverImageUrl), '首图'),
        deliveryQrUrl: validateOptionalUrl(cleanText(dto.deliveryQrUrl), '交付二维码'),
        deliveryUrl: validateOptionalUrl(cleanText(dto.deliveryUrl), '交付链接'),
        installGuide: cleanText(dto.installGuide),
        xianyuUrl: validateOptionalUrl(cleanText(dto.xianyuUrl), '闲鱼链接'),
        isListed: dto.isListed ?? true,
        sortOrder: dto.sortOrder ?? 0,
        createdBy: adminUser?.id ?? null,
        updatedBy: adminUser?.id ?? null,
      },
    });

    await this.recordAuditLog(
      adminUser,
      `package:${created.id}`,
      `新增技能包「${created.name}」`,
      null,
      `阶段:${created.stage} | 价格:${created.price} | 状态:${created.isListed ? '上架' : '下架'}`,
    );

    return created;
  }

  async updateSkillPackage(
    id: number,
    dto: UpdateAssistantSkillPackageDto,
    adminUser?: AdminActor,
  ) {
    const existing = await this.prisma.assistantSkillPackage.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('技能包不存在');
    }

    const updated = await this.prisma.assistantSkillPackage.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: requireText(dto.name, '技能包名称') } : {}),
        ...(dto.stage !== undefined ? { stage: requireText(dto.stage, '所属阶段') } : {}),
        ...(dto.targetAudience !== undefined
          ? { targetAudience: requireText(dto.targetAudience, '适用对象') }
          : {}),
        ...(dto.price !== undefined ? { price: requireText(dto.price, '价格') } : {}),
        ...(dto.originalPrice !== undefined
          ? { originalPrice: cleanText(dto.originalPrice) }
          : {}),
        ...(dto.description !== undefined
          ? { description: requireText(dto.description, '说明') }
          : {}),
        ...(dto.coverImageUrl !== undefined
          ? { coverImageUrl: validateOptionalUrl(cleanText(dto.coverImageUrl), '首图') }
          : {}),
        ...(dto.deliveryQrUrl !== undefined
          ? { deliveryQrUrl: validateOptionalUrl(cleanText(dto.deliveryQrUrl), '交付二维码') }
          : {}),
        ...(dto.deliveryUrl !== undefined
          ? { deliveryUrl: validateOptionalUrl(cleanText(dto.deliveryUrl), '交付链接') }
          : {}),
        ...(dto.installGuide !== undefined
          ? { installGuide: cleanText(dto.installGuide) }
          : {}),
        ...(dto.xianyuUrl !== undefined
          ? { xianyuUrl: validateOptionalUrl(cleanText(dto.xianyuUrl), '闲鱼链接') }
          : {}),
        ...(dto.isListed !== undefined ? { isListed: dto.isListed } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        updatedBy: adminUser?.id ?? null,
      },
    });

    await this.recordAuditLog(
      adminUser,
      `package:${updated.id}`,
      `更新技能包「${updated.name}」`,
      `阶段:${existing.stage} | 价格:${existing.price} | 状态:${existing.isListed ? '上架' : '下架'}`,
      `阶段:${updated.stage} | 价格:${updated.price} | 状态:${updated.isListed ? '上架' : '下架'}`,
    );

    return updated;
  }

  async toggleSkillPackageListing(
    id: number,
    isListed: boolean,
    adminUser?: AdminActor,
  ) {
    const existing = await this.prisma.assistantSkillPackage.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('技能包不存在');
    }

    const updated = await this.prisma.assistantSkillPackage.update({
      where: { id },
      data: {
        isListed,
        updatedBy: adminUser?.id ?? null,
      },
    });

    await this.recordAuditLog(
      adminUser,
      `package:${updated.id}:listing`,
      `技能包上下架「${updated.name}」`,
      existing.isListed ? '上架' : '下架',
      updated.isListed ? '上架' : '下架',
    );

    return updated;
  }

  async deleteSkillPackage(id: number, adminUser?: AdminActor) {
    const existing = await this.prisma.assistantSkillPackage.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('技能包不存在');
    }

    await this.prisma.assistantSkillPackage.delete({ where: { id } });

    await this.recordAuditLog(
      adminUser,
      `package:${id}`,
      `删除技能包「${existing.name}」`,
      `阶段:${existing.stage} | 价格:${existing.price}`,
      '(已删除)',
    );

    return { deleted: true, id };
  }

  // ==================== 自动回复模板 CRUD ====================

  async listAutoReplyTemplates() {
    return this.prisma.assistantAutoReplyTemplate.findMany({
      orderBy: [{ sortOrder: 'asc' }, { id: 'desc' }],
    });
  }

  async createAutoReplyTemplate(
    dto: CreateAssistantAutoReplyTemplateDto,
    adminUser?: AdminActor,
  ) {
    const title = requireText(dto.title, '模板标题');
    const scene = requireText(dto.scene, '适用场景');
    const content = requireText(dto.content, '回复内容');

    const created = await this.prisma.assistantAutoReplyTemplate.create({
      data: {
        title,
        scene,
        triggerKeywords: cleanText(dto.triggerKeywords),
        content,
        packageId: dto.packageId ?? null,
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? 0,
        createdBy: adminUser?.id ?? null,
        updatedBy: adminUser?.id ?? null,
      },
    });

    await this.recordAuditLog(
      adminUser,
      `reply_template:${created.id}`,
      `新增自动回复模板「${created.title}」`,
      null,
      `场景:${created.scene} | 状态:${created.isActive ? '启用' : '停用'}`,
    );

    return created;
  }

  async updateAutoReplyTemplate(
    id: number,
    dto: UpdateAssistantAutoReplyTemplateDto,
    adminUser?: AdminActor,
  ) {
    const existing = await this.prisma.assistantAutoReplyTemplate.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('自动回复模板不存在');
    }

    const updated = await this.prisma.assistantAutoReplyTemplate.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: requireText(dto.title, '模板标题') } : {}),
        ...(dto.scene !== undefined ? { scene: requireText(dto.scene, '适用场景') } : {}),
        ...(dto.triggerKeywords !== undefined
          ? { triggerKeywords: cleanText(dto.triggerKeywords) }
          : {}),
        ...(dto.content !== undefined
          ? { content: requireText(dto.content, '回复内容') }
          : {}),
        ...(dto.packageId !== undefined ? { packageId: dto.packageId } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        updatedBy: adminUser?.id ?? null,
      },
    });

    await this.recordAuditLog(
      adminUser,
      `reply_template:${updated.id}`,
      `更新自动回复模板「${updated.title}」`,
      `场景:${existing.scene} | 状态:${existing.isActive ? '启用' : '停用'}`,
      `场景:${updated.scene} | 状态:${updated.isActive ? '启用' : '停用'}`,
    );

    return updated;
  }

  async deleteAutoReplyTemplate(id: number, adminUser?: AdminActor) {
    const existing = await this.prisma.assistantAutoReplyTemplate.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('自动回复模板不存在');
    }

    await this.prisma.assistantAutoReplyTemplate.delete({ where: { id } });

    await this.recordAuditLog(
      adminUser,
      `reply_template:${id}`,
      `删除自动回复模板「${existing.title}」`,
      `场景:${existing.scene}`,
      '(已删除)',
    );

    return { deleted: true, id };
  }

  // ==================== 修改日志 & 专属交付链接 ====================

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
      include: {
        skillPackage: {
          select: {
            id: true,
            name: true,
            stage: true,
            price: true,
            isListed: true,
          },
        },
      },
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
    adminUser?: AdminActor,
  ) {
    const expiresInHours = dto.expiresInHours ?? 4;
    const maxOpens = dto.maxOpens ?? 3;
    const token = randomBytes(24).toString('base64url');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + expiresInHours * 60 * 60 * 1000);

    let packageId: number | null = null;
    let packageName: string | null = null;
    let tier: string = dto.tier || 'package';

    if (dto.packageId) {
      const pkg = await this.prisma.assistantSkillPackage.findUnique({
        where: { id: dto.packageId },
      });
      if (!pkg) {
        throw new NotFoundException('所选技能包不存在');
      }
      packageId = pkg.id;
      packageName = pkg.name;
      tier = 'package';
    } else if (dto.tier !== 'basic' && dto.tier !== 'pro') {
      throw new BadRequestException('请选择要生成交付链接的技能包');
    }

    const created = await this.prisma.assistantDeliveryLink.create({
      data: {
        token,
        tier,
        packageId,
        packageName,
        orderNote: cleanText(dto.orderNote),
        maxOpens,
        openCount: 0,
        expiresAt,
        createdByAdminId: adminUser?.id ?? null,
        createdByAdminName: adminUser?.realName || adminUser?.username || null,
      },
      include: {
        skillPackage: {
          select: {
            id: true,
            name: true,
            stage: true,
            price: true,
            isListed: true,
          },
        },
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
      include: {
        skillPackage: {
          select: {
            id: true,
            name: true,
            stage: true,
            price: true,
            isListed: true,
          },
        },
      },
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
      include: {
        skillPackage: {
          select: {
            id: true,
            name: true,
            stage: true,
            price: true,
            isListed: true,
          },
        },
      },
    });
    return {
      ...updated,
      status: 'revoked' as DeliveryLinkStatus,
      path: `/assistant/deliver/${updated.token}`,
    };
  }

  /**
   * 公开校验并消费一次交付链接打开次数。
   * 支持按技能包交付（自动带出该包二维码、导入链接与安装说明），并兼容历史 basic/pro 链接。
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
      include: { skillPackage: true },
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

    if (link.skillPackage) {
      const pkg = link.skillPackage;
      return {
        valid: true as const,
        tier: 'package' as const,
        tierLabel: pkg.name,
        packageId: pkg.id,
        packageName: pkg.name,
        stage: pkg.stage,
        targetAudience: pkg.targetAudience,
        description: pkg.description,
        coverImageUrl: pkg.coverImageUrl || '',
        installGuide: pkg.installGuide || '',
        expiresAt: link.expiresAt.toISOString(),
        serverNow: now.toISOString(),
        openCount: nextOpenCount,
        maxOpens: link.maxOpens,
        remainingOpens: Math.max(0, link.maxOpens - nextOpenCount),
        shareQrUrl: pkg.deliveryQrUrl || '',
        shareUrl: pkg.deliveryUrl || '',
        ...supportFallback,
      };
    }

    const isPro = link.tier === 'pro';
    return {
      valid: true as const,
      tier: (isPro ? 'pro' : 'basic') as 'basic' | 'pro',
      tierLabel: link.packageName || (isPro ? '进阶版' : '基础版'),
      packageId: link.packageId,
      packageName: link.packageName || (isPro ? '进阶版' : '基础版'),
      stage: '',
      targetAudience: '',
      description: '',
      coverImageUrl: '',
      installGuide: '',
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
