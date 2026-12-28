import { randomBytes, timingSafeEqual } from 'crypto';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { DingtalkAlertService } from '../notifications/dingtalk-alert.service';
import { AssistantMaterialsService } from './assistant-materials.service';
import {
  ActivateDeliveryVipDto,
  AssistantChangelogEntryDto,
  AssistantFaqEntryDto,
  CreateAssistantAutoReplyTemplateDto,
  CreateAssistantDeliveryLinkDto,
  CreateAssistantSkillPackageDto,
  CreatePendingGiftVipDto,
  ImportRegistryConfirmDto,
  ImportRegistryPreviewDto,
  ListExternalClaimsQueryDto,
  ListPendingGiftVipsQueryDto,
  RegistrySkillItemDto,
  SubmitExternalClaimDto,
  TriggerOrderDeliveryLinkDto,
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
  xiaohongshuUrl: string;
  douyinUrl: string;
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
  skillCode: string;
  name: string;
  version: string;
  stage: string;
  targetAudience: string;
  price: string;
  originalPrice: string;
  description: string;
  coverImageUrl: string;
  installGuide: string;
  xianyuUrl: string;
  xiaohongshuUrl: string;
  douyinUrl: string;
  sortOrder: number;
  implementedFeatures: string[];
  changelog: string[];
  latestReleaseNotes: string;
  materialsCatalog: Array<{
    id: number;
    code: string;
    title: string;
    stage: number;
    stageLabel: string;
    layer: string;
    layerLabel: string;
    contentType: string;
    contentTypeLabel: string;
    priority: string;
    tags: string[];
    summary: string;
    category: string;
    version: string;
  }>;
}

const WEBSITE_PUBLIC_ORIGIN =
  process.env.WEBSITE_PUBLIC_ORIGIN || ['https:', '', 'lunails.cn'].join('/');

const FIELD_LABELS: Record<string, string> = {
  basicPrice: '基础版价格',
  basicOriginalPrice: '基础版原价',
  basicPromoNote: '基础版活动说明',
  proPrice: '进阶版价格',
  proOriginalPrice: '进阶版原价',
  proPromoNote: '进阶版活动说明',
  promoBannerNote: '全局活动说明',
  xianyuUrl: '闲鱼购买链接',
  xiaohongshuUrl: '小红书主页/店铺链接',
  douyinUrl: '抖音主页/橱窗链接',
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

function parseStringArrayJson(raw?: string | null): string[] {
  const parsed = safeParseJson<unknown>(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .map((item) => String(item ?? '').trim())
    .filter(Boolean);
}

function sanitizeStringArray(list?: string[] | null): string[] {
  if (!Array.isArray(list)) return [];
  return list.map((item) => String(item ?? '').trim()).filter(Boolean);
}

function normalizeSemver(version?: string | null): [number, number, number] | null {
  const raw = String(version ?? '').trim().replace(/^v/i, '');
  const match = raw.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!match) return null;
  return [
    parseInt(match[1] || '0', 10),
    parseInt(match[2] || '0', 10),
    parseInt(match[3] || '0', 10),
  ];
}

function compareSemver(a?: string | null, b?: string | null): number {
  const pa = normalizeSemver(a);
  const pb = normalizeSemver(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

function formatPriceCny(value?: number | string | null): string {
  if (value === undefined || value === null || String(value).trim() === '') return '¥0';
  const s = String(value).trim();
  if (s.startsWith('¥') || s.startsWith('￥') || s === '免费') return s;
  const num = Number(s);
  if (Number.isFinite(num)) {
    return num === 0 ? '免费' : `¥${num}`;
  }
  return `¥${s}`;
}

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((v, i) => v === b[i]);
}

const GIFT_VIP_REASON = 'assistant_gift_vip';
const GIFT_VIP_DURATION_DAYS = 365;
const EXTERNAL_CLAIM_PLATFORM_LABELS: Record<string, string> = {
  xiaohongshu: '小红书',
  xianyu: '闲鱼',
  douyin: '抖音',
  other: '其他平台',
};

function normalizeChinesePhone(raw?: string | null): string {
  const phone = String(raw || '').trim();
  if (!/^1[3-9]\d{9}$/.test(phone)) {
    throw new BadRequestException('请输入正确的 11 位中国大陆手机号');
  }
  return phone;
}

function maskPhone(phone: string): string {
  return phone.length === 11
    ? `${phone.slice(0, 3)}****${phone.slice(7)}`
    : phone;
}

function extractVipRedeemCode(orderNote?: string | null): string {
  const text = String(orderNote || '').trim();
  if (!text) return '';
  const match = text.match(/(?:VIP|兑换码)\s*[:：=]\s*([A-Za-z0-9_-]{4,40})/i);
  return match ? match[1].trim() : '';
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
  private readonly logger = new Logger(AssistantAdminService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly dingtalkAlert?: DingtalkAlertService,
    @Optional() private readonly materialsService?: AssistantMaterialsService,
  ) {}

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
    xiaohongshuUrl: string | null;
    douyinUrl: string | null;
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
      xiaohongshuUrl: row?.xiaohongshuUrl || '',
      douyinUrl: row?.douyinUrl || '',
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
   * 公开官网技能包列表：仅返回已上架技能包，严格不返回 deliveryQrUrl、deliveryUrl、workbuddyUrl、pendingFeatures 与 releaseStatus。
   */
  async listPublicSkillPackages(): Promise<PublicAssistantSkillPackage[]> {
    const [rows, catalogItems] = await Promise.all([
      this.prisma.assistantSkillPackage.findMany({
        where: { isListed: true },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      }),
      this.materialsService
        ? this.materialsService.listPublicCatalogItems()
        : Promise.resolve([]),
    ]);
    return rows.map((row) => {
      const changelog = parseStringArrayJson(row.changelogJson);
      const code = row.skillCode || '';
      const matchedCatalog = catalogItems
        .filter(
          (item) =>
            item.packageCodes.includes('*') ||
            (code && item.packageCodes.includes(code)) ||
            code === 'onlynail-master',
        )
        .map(({ packageCodes: _codes, ...pub }) => pub);
      return {
        id: row.id,
        skillCode: code,
        name: row.name,
        version: row.version || 'v1.0',
        stage: row.stage,
        targetAudience: row.targetAudience,
        price: row.price,
        originalPrice: row.originalPrice || '',
        description: row.description,
        coverImageUrl: row.coverImageUrl || '',
        installGuide: row.installGuide || '',
        xianyuUrl: row.xianyuUrl || '',
        xiaohongshuUrl: row.xiaohongshuUrl || '',
        douyinUrl: row.douyinUrl || '',
        sortOrder: row.sortOrder,
        implementedFeatures: parseStringArrayJson(row.implementedFeaturesJson),
        changelog: changelog.slice(0, 3),
        latestReleaseNotes: changelog[0] || '',
        materialsCatalog: matchedCatalog,
      };
    });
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
      xiaohongshuUrl: cfg.xiaohongshuUrl,
      douyinUrl: cfg.douyinUrl,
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
      xiaohongshuUrl:
        dto.xiaohongshuUrl !== undefined
          ? validateOptionalUrl(cleanText(dto.xiaohongshuUrl), '小红书主页/店铺链接')
          : (existing?.xiaohongshuUrl ?? null),
      douyinUrl:
        dto.douyinUrl !== undefined
          ? validateOptionalUrl(cleanText(dto.douyinUrl), '抖音主页/橱窗链接')
          : (existing?.douyinUrl ?? null),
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

  private formatAdminSkillPackage<
    T extends {
      implementedFeaturesJson?: string | null;
      pendingFeaturesJson?: string | null;
      changelogJson?: string | null;
      versionHistories?: Array<{
        id: number;
        version: string;
        releaseNotes: string | null;
        sourceUrl: string | null;
        workbuddyUrl: string | null;
        publishedAt: Date;
      }>;
    },
  >(row: T) {
    return {
      ...row,
      implementedFeatures: parseStringArrayJson(row.implementedFeaturesJson),
      pendingFeatures: parseStringArrayJson(row.pendingFeaturesJson),
      changelog: parseStringArrayJson(row.changelogJson),
      versionHistories: (row.versionHistories || []).map((v) => ({
        id: v.id,
        version: v.version,
        releaseNotes: v.releaseNotes || '',
        hasSourceUrl: Boolean(v.sourceUrl),
        hasWorkbuddyUrl: Boolean(v.workbuddyUrl),
        publishedAt: v.publishedAt.toISOString(),
      })),
    };
  }

  async listSkillPackages() {
    const rows = await this.prisma.assistantSkillPackage.findMany({
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      include: {
        versionHistories: {
          orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
          take: 20,
        },
      },
    });
    return rows.map((row) => this.formatAdminSkillPackage(row));
  }

  async createSkillPackage(
    dto: CreateAssistantSkillPackageDto,
    adminUser?: AdminActor,
  ) {
    const skillCode = cleanText(dto.skillCode);
    const name = requireText(dto.name, '技能包名称');
    const version = cleanText(dto.version) || 'v1.0';
    const stage = requireText(dto.stage, '所属阶段');
    const targetAudience = requireText(dto.targetAudience, '适用对象');
    const price = requireText(dto.price, '价格');
    const description = requireText(dto.description, '说明');
    const deliveryUrl = validateOptionalUrl(cleanText(dto.deliveryUrl), '真实导入源链接');
    const workbuddyUrl = validateOptionalUrl(cleanText(dto.workbuddyUrl), 'WorkBuddy 链接');
    const implementedFeatures = sanitizeStringArray(dto.implementedFeatures);
    const pendingFeatures = sanitizeStringArray(dto.pendingFeatures);
    const changelog = sanitizeStringArray(dto.changelog);
    const releaseNotes = cleanText(dto.releaseNotes) || changelog[0] || null;

    const created = await this.prisma.$transaction(async (tx) => {
      const pkg = await tx.assistantSkillPackage.create({
        data: {
          skillCode,
          name,
          version,
          stage,
          targetAudience,
          price,
          originalPrice: cleanText(dto.originalPrice),
          description,
          coverImageUrl: validateOptionalUrl(cleanText(dto.coverImageUrl), '首图'),
          deliveryQrUrl: validateOptionalUrl(cleanText(dto.deliveryQrUrl), '交付二维码'),
          deliveryUrl,
          workbuddyUrl,
          installGuide: cleanText(dto.installGuide),
          xianyuUrl: validateOptionalUrl(cleanText(dto.xianyuUrl), '闲鱼链接'),
          xiaohongshuUrl: validateOptionalUrl(cleanText(dto.xiaohongshuUrl), '小红书链接'),
          douyinUrl: validateOptionalUrl(cleanText(dto.douyinUrl), '抖音链接'),
          releaseStatus: cleanText(dto.releaseStatus) || 'synced',
          updateFreq: cleanText(dto.updateFreq),
          implementedFeaturesJson: JSON.stringify(implementedFeatures),
          pendingFeaturesJson: JSON.stringify(pendingFeatures),
          changelogJson: JSON.stringify(changelog),
          isListed: dto.isListed ?? true,
          sortOrder: dto.sortOrder ?? 0,
          createdBy: adminUser?.id ?? null,
          updatedBy: adminUser?.id ?? null,
        },
      });

      await tx.assistantSkillPackageVersion.create({
        data: {
          packageId: pkg.id,
          version: pkg.version,
          releaseNotes: releaseNotes || '初始创建',
          sourceUrl: pkg.deliveryUrl,
          workbuddyUrl: pkg.workbuddyUrl,
        },
      });

      return tx.assistantSkillPackage.findUniqueOrThrow({
        where: { id: pkg.id },
        include: {
          versionHistories: {
            orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
            take: 20,
          },
        },
      });
    });

    await this.recordAuditLog(
      adminUser,
      `package:${created.id}`,
      `新增技能包「${created.name}」`,
      null,
      `版本:${created.version} | 阶段:${created.stage} | 价格:${created.price} | 状态:${created.isListed ? '上架' : '下架'}`,
    );

    return this.formatAdminSkillPackage(created);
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

    const nextVersion =
      dto.version !== undefined ? cleanText(dto.version) || 'v1.0' : existing.version;
    const nextDeliveryUrl =
      dto.deliveryUrl !== undefined
        ? validateOptionalUrl(cleanText(dto.deliveryUrl), '真实导入源链接')
        : existing.deliveryUrl;
    const nextWorkbuddyUrl =
      dto.workbuddyUrl !== undefined
        ? validateOptionalUrl(cleanText(dto.workbuddyUrl), 'WorkBuddy 链接')
        : existing.workbuddyUrl;
    const nextChangelog =
      dto.changelog !== undefined
        ? sanitizeStringArray(dto.changelog)
        : parseStringArrayJson(existing.changelogJson);
    const shouldSnapshotVersion =
      nextVersion !== existing.version || Boolean(cleanText(dto.releaseNotes));

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.assistantSkillPackage.update({
        where: { id },
        data: {
          ...(dto.skillCode !== undefined ? { skillCode: cleanText(dto.skillCode) } : {}),
          ...(dto.name !== undefined ? { name: requireText(dto.name, '技能包名称') } : {}),
          ...(dto.version !== undefined ? { version: nextVersion } : {}),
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
          ...(dto.deliveryUrl !== undefined ? { deliveryUrl: nextDeliveryUrl } : {}),
          ...(dto.workbuddyUrl !== undefined ? { workbuddyUrl: nextWorkbuddyUrl } : {}),
          ...(dto.installGuide !== undefined
            ? { installGuide: cleanText(dto.installGuide) }
            : {}),
          ...(dto.xianyuUrl !== undefined
            ? { xianyuUrl: validateOptionalUrl(cleanText(dto.xianyuUrl), '闲鱼链接') }
            : {}),
          ...(dto.xiaohongshuUrl !== undefined
            ? { xiaohongshuUrl: validateOptionalUrl(cleanText(dto.xiaohongshuUrl), '小红书链接') }
            : {}),
          ...(dto.douyinUrl !== undefined
            ? { douyinUrl: validateOptionalUrl(cleanText(dto.douyinUrl), '抖音链接') }
            : {}),
          ...(dto.releaseStatus !== undefined
            ? { releaseStatus: cleanText(dto.releaseStatus) || 'synced' }
            : {}),
          ...(dto.updateFreq !== undefined ? { updateFreq: cleanText(dto.updateFreq) } : {}),
          ...(dto.implementedFeatures !== undefined
            ? { implementedFeaturesJson: JSON.stringify(sanitizeStringArray(dto.implementedFeatures)) }
            : {}),
          ...(dto.pendingFeatures !== undefined
            ? { pendingFeaturesJson: JSON.stringify(sanitizeStringArray(dto.pendingFeatures)) }
            : {}),
          ...(dto.changelog !== undefined
            ? { changelogJson: JSON.stringify(nextChangelog) }
            : {}),
          ...(dto.isListed !== undefined ? { isListed: dto.isListed } : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
          updatedBy: adminUser?.id ?? null,
        },
      });

      if (shouldSnapshotVersion) {
        await tx.assistantSkillPackageVersion.create({
          data: {
            packageId: id,
            version: nextVersion,
            releaseNotes: cleanText(dto.releaseNotes) || nextChangelog[0] || `更新至 ${nextVersion}`,
            sourceUrl: nextDeliveryUrl,
            workbuddyUrl: nextWorkbuddyUrl,
          },
        });
      }

      return tx.assistantSkillPackage.findUniqueOrThrow({
        where: { id },
        include: {
          versionHistories: {
            orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
            take: 20,
          },
        },
      });
    });

    await this.recordAuditLog(
      adminUser,
      `package:${updated.id}`,
      `更新技能包「${updated.name}」`,
      `版本:${existing.version || 'v1.0'} | 阶段:${existing.stage} | 价格:${existing.price} | 状态:${existing.isListed ? '上架' : '下架'}`,
      `版本:${updated.version || 'v1.0'} | 阶段:${updated.stage} | 价格:${updated.price} | 状态:${updated.isListed ? '上架' : '下架'}`,
    );

    if (dto.deliveryUrl !== undefined && existing.deliveryUrl !== nextDeliveryUrl) {
      await this.recordAuditLog(
        adminUser,
        `package:${updated.id}:source_url`,
        `轮换源链接「${updated.name}」`,
        existing.deliveryUrl ? '(已配置旧源链接)' : '(空)',
        nextDeliveryUrl
          ? '(已更新新源链接：新生成交付链接自动生效，旧链接按原规则失效)'
          : '(已清空)',
      );
    }

    return this.formatAdminSkillPackage(updated);
  }

  // ==================== registry.json 批量增量导入 ====================

  private buildRegistryDiffItem(
    item: RegistrySkillItemDto,
    existingByCode: Map<string, any>,
    existingByName: Map<string, any>,
  ) {
    const skillCode = String(item.id || '').trim();
    const name = String(item.name || '').trim();
    const incomingVersion = String(item.version || '').trim() || '1.0.0';
    const incomingStage =
      cleanText(item.stage_name) || (item.stage !== undefined ? `阶段${item.stage}` : '通用阶段');
    const incomingPrice = formatPriceCny(item.price_cny);
    const incomingImpl = sanitizeStringArray(item.implemented_features);
    const incomingPending = sanitizeStringArray(item.pending_features);
    const incomingChangelog = sanitizeStringArray(item.changelog);
    const incomingStatus = cleanText(item.release_status) || 'synced';
    const incomingFreq = cleanText(item.freq) || '';

    if (!skillCode || !name) {
      return {
        skillCode,
        name: name || '(未命名)',
        action: 'error' as const,
        reason: '缺少 id 或 name',
        existingId: null,
        oldVersion: null,
        newVersion: incomingVersion,
        stage: incomingStage,
        price: incomingPrice,
        changedFields: [] as string[],
        releaseNotesPreview: incomingChangelog[0] || '',
      };
    }

    const matched = existingByCode.get(skillCode) || existingByName.get(name) || null;
    if (!matched) {
      return {
        skillCode,
        name,
        action: 'create' as const,
        reason: '后台不存在，将新增',
        existingId: null,
        oldVersion: null,
        newVersion: incomingVersion,
        stage: incomingStage,
        price: incomingPrice,
        changedFields: ['新增技能包', 'version', 'stage', 'price', 'implementedFeatures'],
        releaseNotesPreview: incomingChangelog[0] || '',
      };
    }

    const oldVersion = matched.version || 'v1.0';
    const cmp = compareSemver(incomingVersion, oldVersion);
    if (cmp < 0) {
      return {
        skillCode,
        name,
        action: 'warning' as const,
        reason: `版本疑似降级（${oldVersion} → ${incomingVersion}），默认跳过`,
        existingId: matched.id,
        oldVersion,
        newVersion: incomingVersion,
        stage: incomingStage,
        price: incomingPrice,
        changedFields: ['version(降级风险)'],
        releaseNotesPreview: incomingChangelog[0] || '',
      };
    }

    const changedFields: string[] = [];
    if (!matched.skillCode && skillCode) changedFields.push('skillCode');
    if (matched.version !== incomingVersion) changedFields.push(`version(${oldVersion}→${incomingVersion})`);
    if (matched.stage !== incomingStage) changedFields.push('stage');
    if (matched.price !== incomingPrice && item.price_cny !== undefined) changedFields.push('price');
    if ((matched.releaseStatus || 'synced') !== incomingStatus) changedFields.push('releaseStatus');
    if ((matched.updateFreq || '') !== incomingFreq) changedFields.push('updateFreq');
    if (!arraysEqual(parseStringArrayJson(matched.implementedFeaturesJson), incomingImpl)) {
      changedFields.push(`implementedFeatures(${incomingImpl.length}项)`);
    }
    if (!arraysEqual(parseStringArrayJson(matched.pendingFeaturesJson), incomingPending)) {
      changedFields.push(`pendingFeatures(${incomingPending.length}项)`);
    }
    if (!arraysEqual(parseStringArrayJson(matched.changelogJson), incomingChangelog)) {
      changedFields.push(`changelog(${incomingChangelog.length}条)`);
    }
    if (cleanText(item.doubao_share_url) && cleanText(item.doubao_share_url) !== matched.deliveryUrl) {
      changedFields.push('deliveryUrl');
    }
    if (cleanText(item.workbuddy_url) && cleanText(item.workbuddy_url) !== matched.workbuddyUrl) {
      changedFields.push('workbuddyUrl');
    }
    if (
      typeof item.skill_markdown === 'string' &&
      item.skill_markdown.trim() &&
      item.skill_markdown.trim() !== String(matched.skillMarkdown || '').trim()
    ) {
      changedFields.push('skillMarkdown');
    }

    if (changedFields.length === 0) {
      return {
        skillCode,
        name,
        action: 'skip' as const,
        reason: '无变化，跳过',
        existingId: matched.id,
        oldVersion,
        newVersion: incomingVersion,
        stage: incomingStage,
        price: incomingPrice,
        changedFields: [] as string[],
        releaseNotesPreview: incomingChangelog[0] || '',
      };
    }

    return {
      skillCode,
      name,
      action: 'update' as const,
      reason: cmp > 0 ? `版本升级（${oldVersion} → ${incomingVersion}）` : '内容或状态有更新',
      existingId: matched.id,
      oldVersion,
      newVersion: incomingVersion,
      stage: incomingStage,
      price: incomingPrice,
      changedFields,
      releaseNotesPreview: incomingChangelog[0] || '',
    };
  }

  async previewRegistryImport(dto: ImportRegistryPreviewDto) {
    const existing = await this.prisma.assistantSkillPackage.findMany();
    const existingByCode = new Map<string, (typeof existing)[number]>();
    const existingByName = new Map<string, (typeof existing)[number]>();
    for (const row of existing) {
      if (row.skillCode) existingByCode.set(row.skillCode, row);
      existingByName.set(row.name, row);
    }

    const items = (dto.skills || []).map((item) =>
      this.buildRegistryDiffItem(item, existingByCode, existingByName),
    );
    const summary = {
      total: items.length,
      create: items.filter((i) => i.action === 'create').length,
      update: items.filter((i) => i.action === 'update').length,
      skip: items.filter((i) => i.action === 'skip').length,
      warning: items.filter((i) => i.action === 'warning').length,
      error: items.filter((i) => i.action === 'error').length,
    };
    return { summary, items };
  }

  async confirmRegistryImport(dto: ImportRegistryConfirmDto, adminUser?: AdminActor) {
    const existing = await this.prisma.assistantSkillPackage.findMany();
    const existingByCode = new Map<string, (typeof existing)[number]>();
    const existingByName = new Map<string, (typeof existing)[number]>();
    for (const row of existing) {
      if (row.skillCode) existingByCode.set(row.skillCode, row);
      existingByName.set(row.name, row);
    }

    const selectedSet =
      dto.selectedSkillCodes && dto.selectedSkillCodes.length > 0
        ? new Set(dto.selectedSkillCodes.map((s) => String(s).trim()).filter(Boolean))
        : null;

    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    await this.prisma.$transaction(async (tx) => {
      for (const item of dto.skills || []) {
        const diff = this.buildRegistryDiffItem(item, existingByCode, existingByName);
        if (selectedSet && !selectedSet.has(diff.skillCode)) {
          skippedCount += 1;
          continue;
        }
        if (diff.action === 'error' || diff.action === 'skip') {
          skippedCount += 1;
          continue;
        }
        if (diff.action === 'warning' && !dto.allowDowngrade) {
          skippedCount += 1;
          continue;
        }

        const implementedFeatures = sanitizeStringArray(item.implemented_features);
        const pendingFeatures = sanitizeStringArray(item.pending_features);
        const changelog = sanitizeStringArray(item.changelog);
        const incomingDeliveryUrl = validateOptionalUrl(
          cleanText(item.doubao_share_url),
          `技能包 ${diff.name} 豆包链接`,
        );
        const incomingWorkbuddyUrl = validateOptionalUrl(
          cleanText(item.workbuddy_url),
          `技能包 ${diff.name} WorkBuddy 链接`,
        );
        const incomingSkillMarkdown =
          typeof item.skill_markdown === 'string' && item.skill_markdown.trim()
            ? item.skill_markdown.trim()
            : null;
        const descriptionText =
          cleanText(item.description) ||
          (implementedFeatures.length > 0
            ? implementedFeatures.join('；')
            : `${diff.name} AI 技能包（支持豆包与 WorkBuddy）`);
        const audienceText = cleanText(item.target_audience) || `${diff.stage} 美甲师`;

        if (diff.action === 'create') {
          const pkg = await tx.assistantSkillPackage.create({
            data: {
              skillCode: diff.skillCode,
              name: diff.name,
              version: diff.newVersion,
              stage: diff.stage,
              targetAudience: audienceText,
              price: diff.price,
              description: descriptionText,
              deliveryUrl: incomingDeliveryUrl,
              workbuddyUrl: incomingWorkbuddyUrl,
              skillMarkdown: incomingSkillMarkdown,
              releaseStatus: cleanText(item.release_status) || 'synced',
              updateFreq: cleanText(item.freq),
              implementedFeaturesJson: JSON.stringify(implementedFeatures),
              pendingFeaturesJson: JSON.stringify(pendingFeatures),
              changelogJson: JSON.stringify(changelog),
              isListed: true,
              sortOrder: item.order !== undefined ? item.order * 10 : 0,
              createdBy: adminUser?.id ?? null,
              updatedBy: adminUser?.id ?? null,
            },
          });
          await tx.assistantSkillPackageVersion.create({
            data: {
              packageId: pkg.id,
              version: pkg.version,
              releaseNotes: changelog[0] || `从 registry.json 导入创建 ${pkg.version}`,
              sourceUrl: pkg.deliveryUrl,
              workbuddyUrl: pkg.workbuddyUrl,
            },
          });
          createdCount += 1;
        } else if (diff.existingId) {
          const current = existing.find((r) => r.id === diff.existingId);
          const nextDeliveryUrl = incomingDeliveryUrl ?? current?.deliveryUrl ?? null;
          const nextWorkbuddyUrl = incomingWorkbuddyUrl ?? current?.workbuddyUrl ?? null;
          const updatedPkg = await tx.assistantSkillPackage.update({
            where: { id: diff.existingId },
            data: {
              skillCode: diff.skillCode,
              name: diff.name,
              version: diff.newVersion,
              stage: diff.stage,
              ...(item.price_cny !== undefined ? { price: diff.price } : {}),
              ...(cleanText(item.description) ? { description: cleanText(item.description)! } : {}),
              ...(cleanText(item.target_audience) ? { targetAudience: cleanText(item.target_audience)! } : {}),
              ...(incomingDeliveryUrl !== null ? { deliveryUrl: incomingDeliveryUrl } : {}),
              ...(incomingWorkbuddyUrl !== null ? { workbuddyUrl: incomingWorkbuddyUrl } : {}),
              ...(incomingSkillMarkdown !== null ? { skillMarkdown: incomingSkillMarkdown } : {}),
              releaseStatus: cleanText(item.release_status) || 'synced',
              updateFreq: cleanText(item.freq),
              implementedFeaturesJson: JSON.stringify(implementedFeatures),
              pendingFeaturesJson: JSON.stringify(pendingFeatures),
              changelogJson: JSON.stringify(changelog),
              ...(item.order !== undefined ? { sortOrder: item.order * 10 } : {}),
              updatedBy: adminUser?.id ?? null,
            },
          });

          if (current && current.version !== diff.newVersion) {
            await tx.assistantSkillPackageVersion.create({
              data: {
                packageId: updatedPkg.id,
                version: updatedPkg.version,
                releaseNotes: changelog[0] || `从 registry.json 批量更新至 ${updatedPkg.version}`,
                sourceUrl: nextDeliveryUrl,
                workbuddyUrl: nextWorkbuddyUrl,
              },
            });
          }
          updatedCount += 1;
        }
      }
    });

    await this.recordAuditLog(
      adminUser,
      'packages:registry_import',
      '批量导入 registry.json',
      null,
      `新增 ${createdCount} 个 | 更新 ${updatedCount} 个 | 跳过 ${skippedCount} 个`,
    );

    return {
      createdCount,
      updatedCount,
      skippedCount,
    };
  }

  private verifyRegistrySyncSecret(secret?: string) {
    const expected = (
      process.env.ASSISTANT_REGISTRY_SYNC_SECRET ||
      process.env.ASSISTANT_ORDER_WEBHOOK_SECRET ||
      ''
    ).trim();
    if (!expected) {
      throw new UnauthorizedException(
        '注册表同步尚未配置密钥（ASSISTANT_REGISTRY_SYNC_SECRET 或 ASSISTANT_ORDER_WEBHOOK_SECRET）',
      );
    }
    const provided = (secret || '').trim();
    const expectedBuf = Buffer.from(expected, 'utf8');
    const providedBuf = Buffer.from(provided, 'utf8');
    if (
      expectedBuf.length !== providedBuf.length ||
      !timingSafeEqual(expectedBuf, providedBuf)
    ) {
      throw new UnauthorizedException('注册表同步密钥校验失败');
    }
  }

  async previewRegistrySyncBySecret(
    dto: ImportRegistryPreviewDto,
    secret?: string,
  ) {
    this.verifyRegistrySyncSecret(secret);
    return this.previewRegistryImport(dto);
  }

  async confirmRegistrySyncBySecret(
    dto: ImportRegistryConfirmDto,
    secret?: string,
  ) {
    this.verifyRegistrySyncSecret(secret);
    return this.confirmRegistryImport(dto, { realName: 'nailAI sync-registry 脚本' });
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

  private buildDeliveryUrl(token: string): string {
    return `${WEBSITE_PUBLIC_ORIGIN.replace(/\/+$/, '')}/assistant/deliver/${token}`;
  }

  private async renderAutoReplyForDelivery(params: {
    packageId: number | null;
    packageName: string;
    version: string;
    deliveryUrl: string;
    expiresInHours: number;
    maxOpens: number;
  }): Promise<string> {
    const { packageId, packageName, version, deliveryUrl, expiresInHours, maxOpens } =
      params;
    const expiresLabel = `${expiresInHours} 小时内有效（最多打开 ${maxOpens} 次）`;

    const activeTemplates = await this.prisma.assistantAutoReplyTemplate.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'desc' }],
    });

    const matched =
      (packageId
        ? activeTemplates.find(
            (t) =>
              t.packageId === packageId &&
              (t.content.includes('{deliver_url}') ||
                t.content.includes('{{交付链接}}') ||
                t.scene.includes('发货')),
          )
        : undefined) ||
      activeTemplates.find(
        (t) =>
          !t.packageId &&
          (t.content.includes('{deliver_url}') ||
            t.content.includes('{{交付链接}}') ||
            t.scene.includes('发货')),
      );

    const rawTemplate =
      matched?.content ||
      '感谢拍下「{package_name}」（{version}）～\n这是你的专属限时交付链接：{deliver_url}\n提示：{expires_in}，请在手机端打开一键导入豆包；如链接过期或次数用完，请随时联系客服重新获取。';

    return rawTemplate
      .replace(/\{deliver_url\}/g, deliveryUrl)
      .replace(/\{package_name\}/g, packageName)
      .replace(/\{version\}/g, version)
      .replace(/\{expires_in\}/g, expiresLabel)
      .replace(/\{\{交付链接\}\}/g, deliveryUrl)
      .replace(/\{\{技能包名称\}\}/g, packageName)
      .replace(/\{\{有效期\}\}/g, expiresLabel);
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
            version: true,
            stage: true,
            price: true,
            isListed: true,
          },
        },
      },
    });
    const now = new Date();
    return rows.map(({ sourceUrlSnapshot, ...row }) => ({
      ...row,
      hasSourceUrlSnapshot: Boolean(sourceUrlSnapshot),
      status: computeDeliveryLinkStatus(row, now),
      path: `/assistant/deliver/${row.token}`,
      deliveryUrl: this.buildDeliveryUrl(row.token),
    }));
  }

  async createDeliveryLink(
    dto: CreateAssistantDeliveryLinkDto,
    adminUser?: AdminActor,
  ) {
    const expiresInHours = dto.expiresInHours ?? 4;
    const maxOpens = dto.maxOpens ?? 5;
    const token = randomBytes(24).toString('base64url');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + expiresInHours * 60 * 60 * 1000);

    let packageId: number | null = null;
    let packageName: string | null = null;
    let tier: string = dto.tier || 'package';
    let sourceUrlSnapshot: string | null = null;
    let sourceVersionSnapshot: string | null = 'v1.0';

    if (dto.packageId) {
      const pkg = await this.prisma.assistantSkillPackage.findUnique({
        where: { id: dto.packageId },
      });
      if (!pkg) {
        throw new NotFoundException('所选技能包不存在');
      }
      if (!pkg.deliveryUrl && !pkg.deliveryQrUrl) {
        throw new BadRequestException(
          `技能包「${pkg.name}」尚未配置真实导入源链接（豆包分享链接），请先编辑配置后再生成交付链接`,
        );
      }
      packageId = pkg.id;
      packageName = pkg.name;
      tier = 'package';
      sourceUrlSnapshot = pkg.deliveryUrl || null;
      sourceVersionSnapshot = pkg.version || 'v1.0';
    } else if (dto.tier === 'basic' || dto.tier === 'pro') {
      const cfg = await this.getAdminConfig();
      sourceUrlSnapshot =
        (dto.tier === 'pro' ? cfg.proShareUrl : cfg.basicShareUrl) || null;
      packageName = dto.tier === 'pro' ? '进阶版' : '基础版';
    } else {
      throw new BadRequestException('请选择要生成交付链接的技能包');
    }

    const created = await this.prisma.assistantDeliveryLink.create({
      data: {
        token,
        tier,
        packageId,
        packageName,
        sourceUrlSnapshot,
        sourceVersionSnapshot,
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
            version: true,
            stage: true,
            price: true,
            isListed: true,
          },
        },
      },
    });

    const deliveryUrl = this.buildDeliveryUrl(created.token);
    const resolvedName = created.skillPackage?.name || created.packageName || 'OnlyNail 技能包';
    const resolvedVersion =
      created.sourceVersionSnapshot || created.skillPackage?.version || 'v1.0';
    const autoReplyText = await this.renderAutoReplyForDelivery({
      packageId: created.packageId,
      packageName: resolvedName,
      version: resolvedVersion,
      deliveryUrl,
      expiresInHours,
      maxOpens,
    });

    const { sourceUrlSnapshot: _snap, ...safeCreated } = created;
    return {
      ...safeCreated,
      hasSourceUrlSnapshot: Boolean(_snap),
      status: computeDeliveryLinkStatus(created, now),
      path: `/assistant/deliver/${created.token}`,
      deliveryUrl,
      autoReplyText,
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
            version: true,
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
      const { sourceUrlSnapshot: _snap, ...safeExisting } = existing;
      return {
        ...safeExisting,
        hasSourceUrlSnapshot: Boolean(_snap),
        status: 'revoked' as DeliveryLinkStatus,
        path: `/assistant/deliver/${existing.token}`,
        deliveryUrl: this.buildDeliveryUrl(existing.token),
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
            version: true,
            stage: true,
            price: true,
            isListed: true,
          },
        },
      },
    });
    const { sourceUrlSnapshot: _snap, ...safeUpdated } = updated;
    return {
      ...safeUpdated,
      hasSourceUrlSnapshot: Boolean(_snap),
      status: 'revoked' as DeliveryLinkStatus,
      path: `/assistant/deliver/${updated.token}`,
      deliveryUrl: this.buildDeliveryUrl(updated.token),
    };
  }

  async regenerateDeliveryLink(id: number, adminUser?: AdminActor) {
    const existing = await this.prisma.assistantDeliveryLink.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('原交付链接不存在');
    }

    if (!existing.revokedAt) {
      await this.prisma.assistantDeliveryLink.update({
        where: { id },
        data: { revokedAt: new Date() },
      });
    }

    const regenerated = await this.createDeliveryLink(
      {
        packageId: existing.packageId ?? undefined,
        tier:
          existing.packageId
            ? 'package'
            : ((existing.tier === 'pro' ? 'pro' : 'basic') as 'basic' | 'pro'),
        orderNote: existing.orderNote || undefined,
        expiresInHours: 4,
        maxOpens: existing.maxOpens || 5,
      },
      adminUser,
    );

    await this.recordAuditLog(
      adminUser,
      `delivery_link:${existing.id}:regenerate`,
      `重新生成交付链接「${regenerated.packageName || regenerated.tier}」`,
      `原记录 #${existing.id}（已作废）`,
      `新记录 #${regenerated.id}（版本:${regenerated.sourceVersionSnapshot || 'v1.0'}）`,
    );

    return {
      ...regenerated,
      regeneratedFromId: existing.id,
    };
  }

  async triggerOrderDeliveryLink(
    dto: TriggerOrderDeliveryLinkDto,
    secret?: string,
  ) {
    const expected = (process.env.ASSISTANT_ORDER_WEBHOOK_SECRET || '').trim();
    if (!expected) {
      throw new UnauthorizedException(
        '订单自动发货 Webhook 尚未配置密钥（ASSISTANT_ORDER_WEBHOOK_SECRET）',
      );
    }
    const provided = (secret || '').trim();
    const expectedBuf = Buffer.from(expected, 'utf8');
    const providedBuf = Buffer.from(provided, 'utf8');
    if (
      expectedBuf.length !== providedBuf.length ||
      !timingSafeEqual(expectedBuf, providedBuf)
    ) {
      throw new UnauthorizedException('Webhook 密钥校验失败');
    }

    const noteParts = [
      dto.orderNo ? `订单:${dto.orderNo.trim()}` : '',
      dto.buyerNote ? dto.buyerNote.trim() : '',
    ].filter(Boolean);

    const created = await this.createDeliveryLink(
      {
        packageId: dto.packageId,
        orderNote: noteParts.join(' | ') || '闲鱼订单自动发货',
        expiresInHours: dto.expiresInHours ?? 4,
        maxOpens: dto.maxOpens ?? 5,
      },
      { realName: '闲鱼订单自动触发' },
    );

    return {
      id: created.id,
      token: created.token,
      deliveryUrl: created.deliveryUrl,
      path: created.path,
      packageId: created.packageId,
      packageName: created.packageName,
      version: created.sourceVersionSnapshot || 'v1.0',
      expiresAt: created.expiresAt,
      maxOpens: created.maxOpens,
      autoReplyText: created.autoReplyText,
    };
  }

  /**
   * 公开校验并消费一次交付链接打开次数。
   * 优先使用该链接生成时快照的源链接（支持源链接轮换：新链接用新源链接，旧链接按原过期规则失效）。
   */
  async assertDeliveryLinkValidForPreview(token: string) {
    const normalizedToken = String(token || '').trim();
    if (!normalizedToken || normalizedToken.length < 16 || normalizedToken.length > 128) {
      throw new BadRequestException('交付链接无效');
    }
    const link = await this.prisma.assistantDeliveryLink.findUnique({
      where: { token: normalizedToken },
    });
    if (!link || link.revokedAt || link.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('交付链接已失效，请重新获取后再预览');
    }
    return link;
  }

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
        message: '交付链接无效或不存在，请核对链接或联系客服重新获取。',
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
        message: '交付链接无效或不存在，请核对链接或联系客服重新获取。',
        ...supportFallback,
      };
    }

    const now = new Date();
    if (link.revokedAt) {
      return {
        valid: false as const,
        reason: 'revoked' as const,
        message: '该专属交付链接已失效或已作废，请联系客服重新获取。',
        ...supportFallback,
      };
    }

    if (link.expiresAt.getTime() <= now.getTime()) {
      return {
        valid: false as const,
        reason: 'expired' as const,
        message: '该专属交付链接已超过 4 小时有效期，请联系客服重新获取。',
        ...supportFallback,
      };
    }

    if (link.openCount >= link.maxOpens) {
      return {
        valid: false as const,
        reason: 'exhausted' as const,
        message: `该专属交付链接已超过最多打开次数限制（${link.maxOpens} 次），请联系客服重新获取。`,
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
        message: '该专属交付链接已过期或已达打开次数上限，请联系客服重新获取。',
        ...supportFallback,
      };
    }

    const nextOpenCount = link.openCount + 1;
    const vipActivation = await this.getDeliveryVipActivationStatus(link.id);

    if (link.skillPackage) {
      const pkg = link.skillPackage;
      // 优先使用服务器当前最新的技能包源链接与版本，保证用户永远拿到最新版
      const effectiveShareUrl = pkg.deliveryUrl || link.sourceUrlSnapshot || '';
      const effectiveVersion = pkg.version || link.sourceVersionSnapshot || 'v1.0';
      const pkgChangelog = parseStringArrayJson(pkg.changelogJson);
      const hasUpdate =
        Boolean(pkg.version) &&
        Boolean(link.sourceVersionSnapshot) &&
        compareSemver(pkg.version, link.sourceVersionSnapshot) > 0;
      const materialsBundle = this.materialsService
        ? await this.materialsService.getDeliveryMaterialsForPackage(pkg)
        : null;
      return {
        valid: true as const,
        tier: 'package' as const,
        tierLabel: pkg.name,
        packageId: pkg.id,
        packageName: pkg.name,
        version: effectiveVersion,
        hasUpdate,
        latestVersion: pkg.version || effectiveVersion,
        latestReleaseNotes: pkgChangelog[0] || '',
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
        shareUrl: effectiveShareUrl,
        skillCode: pkg.skillCode || '',
        workbuddyUrl: pkg.workbuddyUrl || '',
        skillMarkdown: pkg.skillMarkdown || '',
        vipRedeemCode: extractVipRedeemCode(link.orderNote),
        vipActivation,
        materialsBundle,
        ...supportFallback,
      };
    }

    const isPro = link.tier === 'pro';
    const legacyShareUrl =
      link.sourceUrlSnapshot || (isPro ? cfg.proShareUrl : cfg.basicShareUrl);
    return {
      valid: true as const,
      tier: (isPro ? 'pro' : 'basic') as 'basic' | 'pro',
      tierLabel: link.packageName || (isPro ? '进阶版' : '基础版'),
      packageId: link.packageId,
      packageName: link.packageName || (isPro ? '进阶版' : '基础版'),
      version: link.sourceVersionSnapshot || 'v1.0',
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
      shareUrl: legacyShareUrl,
      vipActivation,
      ...supportFallback,
    };
  }

  // ==================== 买技能包赠 1 年最高版小程序会员（手机号直充，不可累加） ====================

  private async findHighestActivePaidPlan() {
    return this.prisma.subscriptionPlan.findFirst({
      where: {
        status: 'active',
        price: { gt: 0 },
      },
      orderBy: [{ price: 'desc' }, { sortOrder: 'desc' }, { id: 'desc' }],
    });
  }

  async getDeliveryVipActivationStatus(deliveryLinkId: number) {
    const record = await this.prisma.subscriptionChange.findFirst({
      where: {
        reason: GIFT_VIP_REASON,
        metadata: { contains: `\"deliveryLinkId\":${deliveryLinkId}` },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        technician: {
          select: {
            phone: true,
            subscription: {
              include: { plan: { select: { name: true, code: true } } },
            },
          },
        },
      },
    });
    if (!record) {
      return { claimed: false as const };
    }
    const meta = safeParseJson<{
      maskedPhone?: string;
      planName?: string;
      expiredAt?: string;
    }>(record.metadata);
    return {
      claimed: true as const,
      maskedPhone:
        meta?.maskedPhone ||
        (record.technician?.phone ? maskPhone(record.technician.phone) : ''),
      planName:
        meta?.planName ||
        record.technician?.subscription?.plan?.name ||
        '最高版会员',
      expiredAt:
        meta?.expiredAt ||
        record.technician?.subscription?.expiredAt?.toISOString() ||
        null,
    };
  }

  private async enqueuePendingGiftVip(params: {
    phone: string;
    source: 'wechat_order' | 'delivery_page' | 'external_claim' | 'admin_manual';
    orderNo?: string | null;
    packageName?: string | null;
    deliveryLinkId?: number | null;
    externalClaimId?: number | null;
    note?: string | null;
    adminUser?: AdminActor;
  }) {
    const existing = await this.prisma.assistantPendingGiftVip.findFirst({
      where: { phone: params.phone, status: 'pending' },
      orderBy: { id: 'desc' },
    });
    if (existing) {
      return this.prisma.assistantPendingGiftVip.update({
        where: { id: existing.id },
        data: {
          source: existing.source || params.source,
          ...(params.orderNo ? { orderNo: params.orderNo } : {}),
          ...(params.packageName ? { packageName: params.packageName } : {}),
          ...(params.deliveryLinkId ? { deliveryLinkId: params.deliveryLinkId } : {}),
          ...(params.externalClaimId ? { externalClaimId: params.externalClaimId } : {}),
          ...(params.note ? { note: params.note } : {}),
        },
      });
    }
    return this.prisma.assistantPendingGiftVip.create({
      data: {
        phone: params.phone,
        source: params.source,
        orderNo: cleanText(params.orderNo),
        packageName: cleanText(params.packageName),
        deliveryLinkId: params.deliveryLinkId ?? null,
        externalClaimId: params.externalClaimId ?? null,
        note: cleanText(params.note),
        status: 'pending',
        createdByAdminId: params.adminUser?.id ?? null,
        createdByAdminName:
          params.adminUser?.realName || params.adminUser?.username || null,
      },
    });
  }

  async grantAssistantGiftVipByPhone(params: {
    phone: string;
    deliveryLinkId?: number | null;
    orderNo?: string | null;
    packageName?: string | null;
    externalClaimId?: number | null;
    note?: string | null;
    adminUser?: AdminActor;
    source: 'wechat_order' | 'delivery_page' | 'external_claim' | 'admin_manual';
  }): Promise<{
    status: 'activated' | 'already_claimed' | 'not_registered' | 'link_already_used' | 'plan_unavailable';
    message: string;
    maskedPhone?: string;
    planName?: string;
    planCode?: string;
    expiredAt?: string | null;
    pendingQueued?: boolean;
    pendingRecordId?: number;
  }> {
    const phone = normalizeChinesePhone(params.phone);
    const masked = maskPhone(phone);

    const technician = await this.prisma.technician.findFirst({
      where: {
        phone: { in: [phone, `+86${phone}`] },
      },
      include: {
        subscription: {
          include: { plan: true },
        },
      },
    });
    if (!technician || technician.isDemo) {
      const pending = await this.enqueuePendingGiftVip({
        phone,
        source: params.source,
        orderNo: params.orderNo,
        packageName: params.packageName,
        deliveryLinkId: params.deliveryLinkId,
        externalClaimId: params.externalClaimId,
        note: params.note,
        adminUser: params.adminUser,
      });
      return {
        status: 'not_registered',
        maskedPhone: masked,
        pendingQueued: true,
        pendingRecordId: pending.id,
        message: `手机号 ${masked} 暂未注册 OnlyNail 小程序，已自动登记至「待发会员名单」；使用该手机号注册并登录小程序后，系统将自动下发 1 年最高版会员。`,
      };
    }

    const highestPlan = await this.findHighestActivePaidPlan();
    if (!highestPlan) {
      return {
        status: 'plan_unavailable',
        maskedPhone: masked,
        message: '暂未找到可用的小程序最高版套餐配置，请联系客服协助开通。',
      };
    }

    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      if (params.deliveryLinkId) {
        const linkClaim = await tx.subscriptionChange.findFirst({
          where: {
            reason: GIFT_VIP_REASON,
            metadata: { contains: `\"deliveryLinkId\":${params.deliveryLinkId}` },
          },
        });
        if (linkClaim) {
          if (linkClaim.technicianId === technician.id) {
            const currentSub = await tx.technicianSubscription.findUnique({
              where: { technicianId: technician.id },
              include: { plan: true },
            });
            await tx.assistantPendingGiftVip.updateMany({
              where: { phone, status: 'pending' },
              data: {
                status: 'fulfilled',
                fulfilledTechnicianId: technician.id,
                fulfilledPlanName: currentSub?.plan?.name || highestPlan.name,
                fulfilledExpiredAt: currentSub?.expiredAt || null,
                fulfilledAt: now,
              },
            });
            return {
              status: 'already_claimed' as const,
              maskedPhone: masked,
              planName: currentSub?.plan?.name || highestPlan.name,
              planCode: currentSub?.plan?.code || highestPlan.code,
              expiredAt: currentSub?.expiredAt?.toISOString() || null,
              message: `该手机号（${masked}）已通过本链接激活 1 年「${currentSub?.plan?.name || highestPlan.name}」，无需重复激活。`,
            };
          }
          return {
            status: 'link_already_used' as const,
            maskedPhone: masked,
            message: '该交付链接已用于激活过 1 个小程序账号的赠品会员，每个链接仅限激活 1 个账号。',
          };
        }
      }

      const priorAccountClaim = await tx.subscriptionChange.findFirst({
        where: {
          technicianId: technician.id,
          reason: GIFT_VIP_REASON,
        },
        orderBy: { createdAt: 'desc' },
      });
      if (priorAccountClaim) {
        const currentSub = await tx.technicianSubscription.findUnique({
          where: { technicianId: technician.id },
          include: { plan: true },
        });
        await tx.assistantPendingGiftVip.updateMany({
          where: { phone, status: 'pending' },
          data: {
            status: 'fulfilled',
            fulfilledTechnicianId: technician.id,
            fulfilledPlanName: currentSub?.plan?.name || highestPlan.name,
            fulfilledExpiredAt: currentSub?.expiredAt || null,
            fulfilledAt: now,
          },
        });
        return {
          status: 'already_claimed' as const,
          maskedPhone: masked,
          planName: currentSub?.plan?.name || highestPlan.name,
          planCode: currentSub?.plan?.code || highestPlan.code,
          expiredAt: currentSub?.expiredAt?.toISOString() || null,
          message: `该手机号（${masked}）已领取过购技能包赠送的 1 年「${currentSub?.plan?.name || highestPlan.name}」（同一账号不可累加），当前会员权益持续有效。`,
        };
      }

      const existingSub = await tx.technicianSubscription.findUnique({
        where: { technicianId: technician.id },
        include: { plan: true },
      });

      const durationMs = GIFT_VIP_DURATION_DAYS * 24 * 60 * 60 * 1000;
      const isSameHighestAndActive =
        existingSub &&
        existingSub.planId === highestPlan.id &&
        existingSub.status === 'active' &&
        existingSub.expiredAt &&
        existingSub.expiredAt.getTime() > now.getTime();

      const nextExpiredAt = isSameHighestAndActive
        ? new Date(existingSub.expiredAt!.getTime() + durationMs)
        : new Date(now.getTime() + durationMs);

      await tx.technicianSubscription.upsert({
        where: { technicianId: technician.id },
        create: {
          technicianId: technician.id,
          planId: highestPlan.id,
          status: 'active',
          startedAt: now,
          expiredAt: nextExpiredAt,
          lastPaidAmountCents: 0,
        },
        update: {
          planId: highestPlan.id,
          status: 'active',
          startedAt: isSameHighestAndActive ? existingSub.startedAt : now,
          expiredAt: nextExpiredAt,
          cancelledAt: null,
          pendingPlanCode: null,
          changeEffectiveAt: null,
        },
      });

      await tx.subscriptionChange.create({
        data: {
          technicianId: technician.id,
          fromPlanCode: existingSub?.plan?.code || null,
          toPlanCode: highestPlan.code,
          reason: GIFT_VIP_REASON,
          effectiveAt: now,
          metadata: JSON.stringify({
            source: params.source,
            deliveryLinkId: params.deliveryLinkId ?? null,
            orderNo: params.orderNo ?? null,
            durationDays: GIFT_VIP_DURATION_DAYS,
            maskedPhone: masked,
            planName: highestPlan.name,
            expiredAt: nextExpiredAt.toISOString(),
          }),
        },
      });

      await tx.assistantPendingGiftVip.updateMany({
        where: { phone, status: 'pending' },
        data: {
          status: 'fulfilled',
          fulfilledTechnicianId: technician.id,
          fulfilledPlanName: highestPlan.name,
          fulfilledExpiredAt: nextExpiredAt,
          fulfilledAt: now,
        },
      });

      return {
        status: 'activated' as const,
        maskedPhone: masked,
        planName: highestPlan.name,
        planCode: highestPlan.code,
        expiredAt: nextExpiredAt.toISOString(),
        message: `已为 ${masked} 免费开通 1 年「${highestPlan.name}」，重新进入 OnlyNail 小程序即可生效！`,
      };
    });
  }

  async activateDeliveryGiftVip(token: string, dto: ActivateDeliveryVipDto) {
    const normalizedToken = String(token || '').trim();
    if (!normalizedToken || normalizedToken.length < 16 || normalizedToken.length > 128) {
      throw new BadRequestException('交付链接无效，请核对后重试');
    }
    const phone = normalizeChinesePhone(dto.phone);
    const confirmPhone = normalizeChinesePhone(dto.confirmPhone);
    if (phone !== confirmPhone) {
      throw new BadRequestException('两次输入的手机号不一致，请核对后重新提交');
    }

    const link = await this.prisma.assistantDeliveryLink.findUnique({
      where: { token: normalizedToken },
    });
    if (!link) {
      throw new NotFoundException('交付链接不存在或已失效');
    }
    if (link.revokedAt) {
      throw new BadRequestException('该交付链接已作废，无法激活赠品会员');
    }
    if (link.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('该交付链接已超过有效期，请联系客服重新获取后再激活');
    }

    const result = await this.grantAssistantGiftVipByPhone({
      phone,
      deliveryLinkId: link.id,
      packageName: link.packageName || undefined,
      source: 'delivery_page',
    });

    if (result.status === 'link_already_used' || result.status === 'plan_unavailable') {
      throw new BadRequestException(result.message);
    }

    return result;
  }

  // ==================== 外部平台（小红书/闲鱼/抖音）自助领取与审核放行 ====================

  private formatExternalClaimPublic(row: {
    id: number;
    platform: string;
    externalOrderNo: string;
    phone: string;
    packageId: number;
    packageName: string;
    buyerNote: string | null;
    status: string;
    rejectReason: string | null;
    vipStatus: string | null;
    vipMessage: string | null;
    createdAt: Date;
    reviewedAt: Date | null;
    deliveryLink?: { token: string; expiresAt: Date; openCount: number; maxOpens: number; revokedAt: Date | null } | null;
  }) {
    const deliveryUrl =
      row.status === 'approved' && row.deliveryLink?.token
        ? this.buildDeliveryUrl(row.deliveryLink.token)
        : '';
    return {
      id: row.id,
      platform: row.platform,
      platformLabel: EXTERNAL_CLAIM_PLATFORM_LABELS[row.platform] || row.platform,
      externalOrderNo: row.externalOrderNo,
      maskedPhone: maskPhone(row.phone),
      packageId: row.packageId,
      packageName: row.packageName,
      buyerNote: row.buyerNote || '',
      status: row.status as 'pending' | 'approved' | 'rejected',
      rejectReason: row.rejectReason || '',
      deliveryUrl,
      deliveryExpiresAt: row.deliveryLink?.expiresAt ? row.deliveryLink.expiresAt.toISOString() : null,
      vipStatus: row.vipStatus || '',
      vipMessage: row.vipMessage || '',
      createdAt: row.createdAt.toISOString(),
      reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    };
  }

  private notifyExternalClaimDingtalk(
    claim: {
      id: number;
      platform: string;
      externalOrderNo: string;
      packageName: string;
      phone: string;
      buyerNote: string | null;
    },
    isResubmit: boolean,
  ) {
    if (!this.dingtalkAlert) return;
    const platformLabel =
      EXTERNAL_CLAIM_PLATFORM_LABELS[claim.platform] || claim.platform;
    this.dingtalkAlert
      .notifyAssistantExternalClaim({
        claimId: claim.id,
        platformLabel,
        externalOrderNo: claim.externalOrderNo,
        packageName: claim.packageName,
        phone: claim.phone,
        buyerNote: claim.buyerNote,
        isResubmit,
      })
      .catch((err) => {
        this.logger.error(`推送外部订单加急领取通知到钉钉失败: ${String(err)}`);
      });
  }

  async submitExternalClaim(dto: SubmitExternalClaimDto) {
    const phone = normalizeChinesePhone(dto.phone);
    const confirmPhone = normalizeChinesePhone(dto.confirmPhone);
    if (phone !== confirmPhone) {
      throw new BadRequestException('两次输入的手机号不一致，请核对后重新提交');
    }
    const externalOrderNo = requireText(dto.externalOrderNo, '平台订单号');
    if (externalOrderNo.length < 4) {
      throw new BadRequestException('请输入完整的平台订单号（至少 4 位）');
    }
    const pkg = await this.prisma.assistantSkillPackage.findUnique({
      where: { id: dto.packageId },
    });
    if (!pkg || !pkg.isListed) {
      throw new NotFoundException('所选技能包不存在或已下架');
    }

    const existing = await this.prisma.assistantExternalClaim.findUnique({
      where: {
        platform_externalOrderNo: {
          platform: dto.platform,
          externalOrderNo,
        },
      },
      include: { deliveryLink: true },
    });

    if (existing) {
      if (existing.status === 'approved') {
        if (existing.phone === phone) {
          return this.formatExternalClaimPublic(existing);
        }
        throw new BadRequestException('该订单号已由其他手机号完成领取，如有疑问请联系客服');
      }
      if (existing.status === 'pending') {
        if (existing.phone === phone) {
          return this.formatExternalClaimPublic(existing);
        }
        throw new BadRequestException('该订单号已提交领取申请，正在审核中');
      }
      const resubmitted = await this.prisma.assistantExternalClaim.update({
        where: { id: existing.id },
        data: {
          phone,
          packageId: pkg.id,
          packageName: pkg.name,
          buyerNote: cleanText(dto.buyerNote),
          status: 'pending',
          rejectReason: null,
          reviewedByAdminId: null,
          reviewedByAdminName: null,
          reviewedAt: null,
        },
        include: { deliveryLink: true },
      });
      this.notifyExternalClaimDingtalk(resubmitted, true);
      return this.formatExternalClaimPublic(resubmitted);
    }

    const created = await this.prisma.assistantExternalClaim.create({
      data: {
        platform: dto.platform,
        externalOrderNo,
        phone,
        packageId: pkg.id,
        packageName: pkg.name,
        buyerNote: cleanText(dto.buyerNote),
        status: 'pending',
      },
      include: { deliveryLink: true },
    });
    this.notifyExternalClaimDingtalk(created, false);
    return this.formatExternalClaimPublic(created);
  }

  async queryExternalClaimStatus(params: {
    platform?: string;
    externalOrderNo?: string;
    phone?: string;
  }) {
    const platform = String(params.platform || '').trim();
    if (!['xiaohongshu', 'xianyu', 'douyin', 'other'].includes(platform)) {
      throw new BadRequestException('请选择正确的购买平台');
    }
    const externalOrderNo = requireText(params.externalOrderNo, '平台订单号');
    const phone = normalizeChinesePhone(params.phone);

    const existing = await this.prisma.assistantExternalClaim.findUnique({
      where: {
        platform_externalOrderNo: {
          platform,
          externalOrderNo,
        },
      },
      include: { deliveryLink: true },
    });

    if (!existing || existing.phone !== phone) {
      throw new NotFoundException('未查到匹配的领取记录，请核对购买平台、订单号和手机号');
    }

    return this.formatExternalClaimPublic(existing);
  }

  async listAdminExternalClaims(query: ListExternalClaimsQueryDto) {
    const take = Math.min(Math.max(parseInt(query.limit || '100', 10) || 100, 1), 200);
    const status = cleanText(query.status);
    const keyword = cleanText(query.keyword);

    const where: Record<string, unknown> = {};
    if (status && ['pending', 'approved', 'rejected'].includes(status)) {
      where.status = status;
    }
    if (keyword) {
      where.OR = [
        { externalOrderNo: { contains: keyword } },
        { phone: { contains: keyword } },
        { packageName: { contains: keyword } },
        { buyerNote: { contains: keyword } },
      ];
    }

    const [rows, pendingCount] = await Promise.all([
      this.prisma.assistantExternalClaim.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take,
        include: {
          deliveryLink: {
            select: {
              id: true,
              token: true,
              expiresAt: true,
              openCount: true,
              maxOpens: true,
              revokedAt: true,
            },
          },
        },
      }),
      this.prisma.assistantExternalClaim.count({
        where: { status: 'pending' },
      }),
    ]);

    return {
      pendingCount,
      items: rows.map((row) => ({
        id: row.id,
        platform: row.platform,
        platformLabel: EXTERNAL_CLAIM_PLATFORM_LABELS[row.platform] || row.platform,
        externalOrderNo: row.externalOrderNo,
        phone: row.phone,
        packageId: row.packageId,
        packageName: row.packageName,
        buyerNote: row.buyerNote || '',
        status: row.status as 'pending' | 'approved' | 'rejected',
        rejectReason: row.rejectReason || '',
        deliveryLinkId: row.deliveryLinkId,
        deliveryUrl: row.deliveryLink?.token ? this.buildDeliveryUrl(row.deliveryLink.token) : '',
        vipStatus: row.vipStatus || '',
        vipMessage: row.vipMessage || '',
        reviewedByAdminName: row.reviewedByAdminName || '',
        reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  async approveExternalClaim(id: number, adminUser?: AdminActor) {
    const claim = await this.prisma.assistantExternalClaim.findUnique({
      where: { id },
      include: { deliveryLink: true },
    });
    if (!claim) {
      throw new NotFoundException('领取申请不存在');
    }
    if (claim.status === 'approved') {
      return {
        ...claim,
        platformLabel: EXTERNAL_CLAIM_PLATFORM_LABELS[claim.platform] || claim.platform,
        deliveryUrl: claim.deliveryLink?.token ? this.buildDeliveryUrl(claim.deliveryLink.token) : '',
      };
    }

    const platformLabel = EXTERNAL_CLAIM_PLATFORM_LABELS[claim.platform] || claim.platform;
    const link = await this.createDeliveryLink(
      {
        packageId: claim.packageId,
        orderNote: `${platformLabel}订单:${claim.externalOrderNo} | 手机:${maskPhone(claim.phone)}`,
        expiresInHours: 72,
        maxOpens: 20,
      },
      adminUser,
    );

    const vipResult = await this.grantAssistantGiftVipByPhone({
      phone: claim.phone,
      deliveryLinkId: link.id,
      orderNo: claim.externalOrderNo,
      packageName: claim.packageName,
      externalClaimId: claim.id,
      adminUser,
      source: 'external_claim',
    });

    const now = new Date();
    const updated = await this.prisma.assistantExternalClaim.update({
      where: { id: claim.id },
      data: {
        status: 'approved',
        rejectReason: null,
        deliveryLinkId: link.id,
        vipStatus: vipResult.status,
        vipMessage: vipResult.message,
        reviewedByAdminId: adminUser?.id ?? null,
        reviewedByAdminName: adminUser?.realName || adminUser?.username || null,
        reviewedAt: now,
      },
    });

    await this.recordAuditLog(
      adminUser,
      `external_claim:${claim.id}:approve`,
      `通过外部领取「${platformLabel} ${claim.externalOrderNo}」`,
      'pending',
      `已通过 | 套餐:${claim.packageName} | 手机:${maskPhone(claim.phone)} | 会员:${vipResult.status}`,
    );

    return {
      ...updated,
      platformLabel,
      deliveryUrl: link.deliveryUrl,
      vipStatus: vipResult.status,
      vipMessage: vipResult.message,
    };
  }

  async rejectExternalClaim(id: number, reason?: string, adminUser?: AdminActor) {
    const claim = await this.prisma.assistantExternalClaim.findUnique({
      where: { id },
    });
    if (!claim) {
      throw new NotFoundException('领取申请不存在');
    }
    if (claim.status === 'approved') {
      throw new BadRequestException('已通过的领取申请不可驳回，如需作废链接请在交付链接列表中操作');
    }

    const finalReason = cleanText(reason) || '未核对到有效订单，请核对订单号后重新提交';
    const platformLabel = EXTERNAL_CLAIM_PLATFORM_LABELS[claim.platform] || claim.platform;
    const updated = await this.prisma.assistantExternalClaim.update({
      where: { id: claim.id },
      data: {
        status: 'rejected',
        rejectReason: finalReason,
        reviewedByAdminId: adminUser?.id ?? null,
        reviewedByAdminName: adminUser?.realName || adminUser?.username || null,
        reviewedAt: new Date(),
      },
    });

    await this.recordAuditLog(
      adminUser,
      `external_claim:${claim.id}:reject`,
      `驳回外部领取「${platformLabel} ${claim.externalOrderNo}」`,
      claim.status,
      `已驳回 | 原因:${finalReason}`,
    );

    return {
      ...updated,
      platformLabel,
    };
  }

  // ==================== 未注册美甲师待发会员登记（注册后自动发放） ====================

  async listPendingGiftVips(query: ListPendingGiftVipsQueryDto) {
    const take = Math.min(Math.max(parseInt(query.limit || '100', 10) || 100, 1), 200);
    const status = cleanText(query.status);
    const keyword = cleanText(query.keyword);

    const where: Record<string, unknown> = {};
    if (status && ['pending', 'fulfilled', 'cancelled'].includes(status)) {
      where.status = status;
    }
    if (keyword) {
      where.OR = [
        { phone: { contains: keyword } },
        { orderNo: { contains: keyword } },
        { packageName: { contains: keyword } },
        { note: { contains: keyword } },
      ];
    }

    const [rows, pendingCount] = await Promise.all([
      this.prisma.assistantPendingGiftVip.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take,
      }),
      this.prisma.assistantPendingGiftVip.count({
        where: { status: 'pending' },
      }),
    ]);

    return {
      pendingCount,
      items: rows.map((row) => ({
        id: row.id,
        phone: row.phone,
        source: row.source,
        orderNo: row.orderNo || '',
        packageName: row.packageName || '',
        deliveryLinkId: row.deliveryLinkId,
        externalClaimId: row.externalClaimId,
        note: row.note || '',
        status: row.status as 'pending' | 'fulfilled' | 'cancelled',
        fulfilledTechnicianId: row.fulfilledTechnicianId,
        fulfilledPlanName: row.fulfilledPlanName || '',
        fulfilledExpiredAt: row.fulfilledExpiredAt ? row.fulfilledExpiredAt.toISOString() : null,
        fulfilledAt: row.fulfilledAt ? row.fulfilledAt.toISOString() : null,
        createdByAdminName: row.createdByAdminName || '',
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  async createPendingGiftVip(dto: CreatePendingGiftVipDto, adminUser?: AdminActor) {
    const phone = normalizeChinesePhone(dto.phone);
    const orderNo = cleanText(dto.orderNo);
    const packageName = cleanText(dto.packageName);
    const note = cleanText(dto.note);

    const result = await this.grantAssistantGiftVipByPhone({
      phone,
      orderNo,
      packageName,
      note,
      adminUser,
      source: 'admin_manual',
    });

    if (result.status === 'plan_unavailable') {
      throw new BadRequestException(result.message);
    }

    await this.recordAuditLog(
      adminUser,
      `pending_gift_vip:${phone}`,
      `登记待发会员「${maskPhone(phone)}」`,
      null,
      `结果:${result.status} | 订单:${orderNo || '-'} | 套餐:${packageName || '-'} | 备注:${note || '-'}`,
    );

    return result;
  }

  async cancelPendingGiftVip(id: number, adminUser?: AdminActor) {
    const existing = await this.prisma.assistantPendingGiftVip.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('待发会员记录不存在');
    }
    if (existing.status !== 'pending') {
      throw new BadRequestException('仅「待注册自动发放」状态的记录可取消');
    }

    const updated = await this.prisma.assistantPendingGiftVip.update({
      where: { id },
      data: { status: 'cancelled' },
    });

    await this.recordAuditLog(
      adminUser,
      `pending_gift_vip:${id}:cancel`,
      `取消待发会员「${maskPhone(existing.phone)}」`,
      'pending',
      'cancelled',
    );

    return updated;
  }
}
