import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import * as path from 'path';
import { PrismaService } from '../common/prisma/prisma.service';
import { StorageService, UploadFile } from '../common/storage/storage.service';
import {
  createZipBuffer,
  parseXlsxPreview,
  XlsxSheetPreview,
} from './zip-and-xlsx.util';

export interface AdminMaterialActor {
  id?: number;
  username?: string;
  realName?: string;
}

export interface CreateMaterialMetadataInput {
  code?: string;
  title?: string;
  stage?: number | string;
  layer?: string;
  contentType?: string;
  priority?: string;
  tags?: string[] | string;
  summary?: string;
  packageCodes?: string[] | string;
  version?: string;
  releaseNotes?: string;
  sortOrder?: number | string;
  isActive?: boolean | string;
}

export interface UpdateMaterialMetadataInput {
  title?: string;
  stage?: number | string;
  layer?: string;
  contentType?: string;
  priority?: string;
  tags?: string[] | string;
  summary?: string;
  packageCodes?: string[] | string;
  version?: string;
  releaseNotes?: string;
  sortOrder?: number | string;
  isActive?: boolean | string;
}

const STAGE_FOLDER_NAMES: Record<number, string> = {
  0: '00-通用必读与随身工具',
  1: '01-阶段一-入门避坑与配胶',
  2: '02-阶段二-接单报价与防砍价',
  3: '03-阶段三-开店选址与老客复购',
};

const LAYER_LABELS: Record<string, string> = {
  industry: '行业与市场调研',
  practice: '日常实战与经营工具',
  selection: '选品与设备装修避坑',
};

const CONTENT_TYPE_LABELS: Record<string, string> = {
  report: '调研报告',
  handbook: '实操手册',
  calculator: '算账表格',
  checklist: '避坑清单',
  script: '话术文案',
  card: '速查图卡',
  tool: '互动工具',
};

const ALLOWED_EXT_CATEGORY: Record<string, { category: string; mime: string }> = {
  '.pdf': { category: 'pdf', mime: 'application/pdf' },
  '.xlsx': {
    category: 'xlsx',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  '.png': { category: 'image', mime: 'image/png' },
  '.jpg': { category: 'image', mime: 'image/jpeg' },
  '.jpeg': { category: 'image', mime: 'image/jpeg' },
  '.webp': { category: 'image', mime: 'image/webp' },
  '.html': { category: 'html', mime: 'text/html; charset=utf-8' },
  '.htm': { category: 'html', mime: 'text/html; charset=utf-8' },
  '.txt': { category: 'text', mime: 'text/plain; charset=utf-8' },
  '.md': { category: 'text', mime: 'text/markdown; charset=utf-8' },
  '.csv': { category: 'text', mime: 'text/csv; charset=utf-8' },
  '.zip': { category: 'zip', mime: 'application/zip' },
};

function decodeFilename(raw?: string): string {
  if (!raw) return 'material.bin';
  // Multer sometimes decodes UTF-8 filenames as latin1
  try {
    const converted = Buffer.from(raw, 'latin1').toString('utf8');
    if (/[\u4e00-\u9fa5]/.test(converted) && !/[\u4e00-\u9fa5]/.test(raw)) {
      return converted;
    }
  } catch {
    // ignore
  }
  return raw;
}

function detectFileMeta(fileName: string, fallbackMime?: string) {
  const ext = path.extname(fileName).toLowerCase();
  const matched = ALLOWED_EXT_CATEGORY[ext];
  if (!matched) {
    throw new BadRequestException(
      `暂不支持的文件类型（${ext || '未知'}），支持 PDF / XLSX / PNG / JPG / WEBP / HTML / TXT / MD / CSV`,
    );
  }
  return {
    ext,
    category: matched.category,
    mimeType: matched.mime || fallbackMime || 'application/octet-stream',
  };
}

function parsePackageCodes(raw?: string[] | string | null): string[] {
  if (!raw) return ['onlynail-master'];
  if (Array.isArray(raw)) {
    const cleaned = raw.map((s) => String(s).trim()).filter(Boolean);
    return cleaned.length > 0 ? [...new Set(cleaned)] : ['onlynail-master'];
  }
  const str = String(raw).trim();
  if (!str) return ['onlynail-master'];
  try {
    const parsed = JSON.parse(str);
    if (Array.isArray(parsed)) {
      const cleaned = parsed.map((s) => String(s).trim()).filter(Boolean);
      return cleaned.length > 0 ? [...new Set(cleaned)] : ['onlynail-master'];
    }
  } catch {
    // fallback comma-separated
  }
  const split = str
    .split(/[,，\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return split.length > 0 ? [...new Set(split)] : ['onlynail-master'];
}

function parseBoolean(val?: boolean | string, defaultVal = true): boolean {
  if (val === undefined || val === null || val === '') return defaultVal;
  if (typeof val === 'boolean') return val;
  return val === 'true' || val === '1';
}

function normalizeLayer(val?: string | null): string {
  const s = String(val || '').trim().toLowerCase();
  return s in LAYER_LABELS ? s : 'practice';
}

function normalizeContentType(val?: string | null): string {
  const s = String(val || '').trim().toLowerCase();
  return s in CONTENT_TYPE_LABELS ? s : 'handbook';
}

function normalizePriority(val?: string | null): string {
  const s = String(val || '').trim().toUpperCase();
  return s === 'P0' || s === 'P1' || s === 'P2' ? s : 'P1';
}

function parseTags(raw?: string[] | string | null): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return [...new Set(raw.map((s) => String(s).trim()).filter(Boolean))];
  }
  const str = String(raw).trim();
  if (!str) return [];
  try {
    const parsed = JSON.parse(str);
    if (Array.isArray(parsed)) {
      return [...new Set(parsed.map((s) => String(s).trim()).filter(Boolean))];
    }
  } catch {
    // fallback comma-separated
  }
  return [
    ...new Set(
      str
        .split(/[,，、;；\n]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];
}

function bumpMinorVersion(current?: string | null): string {
  const raw = String(current || 'v4.1').trim();
  const match = raw.match(/^(v?)(\d+)\.(\d+)(?:\.(\d+))?$/i);
  if (!match) return `${raw}.1`;
  const prefix = match[1] || 'v';
  const major = parseInt(match[2], 10);
  const minor = parseInt(match[3], 10);
  if (match[4] !== undefined) {
    return `${prefix}${major}.${minor}.${parseInt(match[4], 10) + 1}`;
  }
  return `${prefix}${major}.${minor + 1}`;
}

@Injectable()
export class AssistantMaterialsService {
  private readonly logger = new Logger(AssistantMaterialsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  private async recordAudit(
    actor: AdminMaterialActor | undefined,
    fieldKey: string,
    fieldLabel: string,
    oldValue: string | null,
    newValue: string | null,
  ) {
    await this.prisma.assistantConfigChangeLog.create({
      data: {
        adminUserId: actor?.id ?? null,
        adminName: actor?.realName || actor?.username || null,
        fieldKey,
        fieldLabel,
        oldValue,
        newValue,
      },
    });
  }

  private formatMaterial(row: {
    id: number;
    code: string;
    title: string;
    stage: number;
    layer: string;
    contentType: string;
    priority: string;
    tagsJson: string;
    summary: string | null;
    category: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    storageKey: string;
    storageProvider: string;
    version: string;
    releaseNotes: string | null;
    packageCodesJson: string;
    sortOrder: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    versions?: Array<{
      id: number;
      version: string;
      fileName: string;
      sizeBytes: number;
      releaseNotes: string | null;
      uploadedByName: string | null;
      createdAt: Date;
    }>;
  }) {
    const packageCodes = parsePackageCodes(row.packageCodesJson);
    const layer = normalizeLayer(row.layer);
    const contentType = normalizeContentType(row.contentType);
    const priority = normalizePriority(row.priority);
    const tags = parseTags(row.tagsJson);
    return {
      id: row.id,
      code: row.code,
      title: row.title,
      stage: row.stage,
      stageLabel: STAGE_FOLDER_NAMES[row.stage] || `阶段 ${row.stage}`,
      layer,
      layerLabel: LAYER_LABELS[layer] || layer,
      contentType,
      contentTypeLabel: CONTENT_TYPE_LABELS[contentType] || contentType,
      priority,
      tags,
      summary: row.summary || '',
      category: row.category,
      fileName: row.fileName,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      storageProvider: row.storageProvider,
      version: row.version,
      releaseNotes: row.releaseNotes || '',
      packageCodes,
      sortOrder: row.sortOrder,
      isActive: row.isActive,
      downloadUrl: this.storage.getSignedFileUrl(
        row.storageKey,
        row.storageProvider,
        { expiresSeconds: 900, filename: row.fileName, inline: false },
      ),
      inlineUrl: this.storage.getSignedFileUrl(
        row.storageKey,
        row.storageProvider,
        { expiresSeconds: 900, inline: true },
      ),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      versions: (row.versions || []).map((v) => ({
        id: v.id,
        version: v.version,
        fileName: v.fileName,
        sizeBytes: v.sizeBytes,
        releaseNotes: v.releaseNotes || '',
        uploadedByName: v.uploadedByName || '超管',
        createdAt: v.createdAt.toISOString(),
      })),
    };
  }

  async listAdminMaterials() {
    const [rows, packages] = await Promise.all([
      this.prisma.assistantMaterial.findMany({
        orderBy: [{ stage: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
        include: {
          versions: {
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: 15,
          },
        },
      }),
      this.prisma.assistantSkillPackage.findMany({
        where: { isListed: true },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          skillCode: true,
          name: true,
          version: true,
          bundleZipKey: true,
          bundleZipProvider: true,
          bundleZipVersion: true,
          bundleZipSizeBytes: true,
          bundleZipUpdatedAt: true,
        },
      }),
    ]);

    const items = rows.map((r) => this.formatMaterial(r));
    const totalSizeBytes = items
      .filter((i) => i.isActive)
      .reduce((acc, i) => acc + i.sizeBytes, 0);

    return {
      summary: {
        totalCount: items.length,
        activeCount: items.filter((i) => i.isActive).length,
        totalSizeBytes,
      },
      packages: packages.map((p) => ({
        id: p.id,
        skillCode: p.skillCode || '',
        name: p.name,
        version: p.version || 'v4.1',
        bundleZipVersion: p.bundleZipVersion || '',
        bundleZipSizeBytes: p.bundleZipSizeBytes || 0,
        bundleZipUpdatedAt: p.bundleZipUpdatedAt
          ? p.bundleZipUpdatedAt.toISOString()
          : null,
        bundleZipUrl: p.bundleZipKey
          ? this.storage.getSignedFileUrl(
              p.bundleZipKey,
              p.bundleZipProvider || undefined,
              {
                expiresSeconds: 900,
                filename: `${p.name}-${p.bundleZipVersion || 'latest'}.zip`,
              },
            )
          : '',
      })),
      items,
    };
  }

  async createMaterial(
    file: UploadFile,
    input: CreateMaterialMetadataInput,
    actor?: AdminMaterialActor,
  ) {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('请选择要上传的物料文件');
    }
    const fileName = decodeFilename(file.originalname);
    const meta = detectFileMeta(fileName, file.mimetype);
    const title =
      String(input.title || '').trim() ||
      path.basename(fileName, meta.ext);
    const code =
      String(input.code || '').trim() ||
      `MAT-${Date.now().toString(36).toUpperCase()}`;
    const stage = Number.isFinite(Number(input.stage))
      ? Math.max(0, Math.min(3, Number(input.stage)))
      : 0;
    const layer = normalizeLayer(input.layer);
    const contentType = normalizeContentType(input.contentType);
    const priority = normalizePriority(input.priority);
    const tags = parseTags(input.tags);
    const summary = String(input.summary || '').trim() || null;
    const version = String(input.version || '').trim() || 'v4.2';
    const releaseNotes = String(input.releaseNotes || '').trim() || '初始上传';
    const packageCodes = parsePackageCodes(input.packageCodes);
    const sortOrder = Number.isFinite(Number(input.sortOrder))
      ? Number(input.sortOrder)
      : 0;
    const isActive = parseBoolean(input.isActive, true);

    const existingCode = await this.prisma.assistantMaterial.findUnique({
      where: { code },
    });
    if (existingCode) {
      throw new BadRequestException(`物料编码「${code}」已存在，请更换编码或使用「上传新版」`);
    }

    const safeCode = code.replace(/[^A-Za-z0-9_-]/g, '_');
    const storageKey = `assistant-materials/${safeCode}/${version}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${meta.ext}`;
    const uploaded = await this.storage.uploadRawFile(file.buffer, {
      key: storageKey,
      mimetype: meta.mimeType,
    });

    const created = await this.prisma.$transaction(async (tx) => {
      const mat = await tx.assistantMaterial.create({
        data: {
          code,
          title,
          stage,
          layer,
          contentType,
          priority,
          tagsJson: JSON.stringify(tags),
          summary,
          category: meta.category,
          fileName,
          mimeType: meta.mimeType,
          sizeBytes: file.buffer.length,
          storageKey: uploaded.storageKey,
          storageProvider: uploaded.storageProvider,
          version,
          releaseNotes,
          packageCodesJson: JSON.stringify(packageCodes),
          sortOrder,
          isActive,
          createdBy: actor?.id ?? null,
          updatedBy: actor?.id ?? null,
        },
      });
      await tx.assistantMaterialVersion.create({
        data: {
          materialId: mat.id,
          version,
          fileName,
          mimeType: meta.mimeType,
          sizeBytes: file.buffer.length,
          storageKey: uploaded.storageKey,
          storageProvider: uploaded.storageProvider,
          releaseNotes,
          uploadedBy: actor?.id ?? null,
          uploadedByName: actor?.realName || actor?.username || '超管',
        },
      });
      return tx.assistantMaterial.findUniqueOrThrow({
        where: { id: mat.id },
        include: {
          versions: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 15 },
        },
      });
    });

    await this.recordAudit(
      actor,
      `material:${created.code}`,
      `新增物料「${created.title}」`,
      null,
      `版本:${created.version} | 文件:${created.fileName} | 阶段:${created.stage}`,
    );

    return this.formatMaterial(created);
  }

  async updateMaterialMetadata(
    id: number,
    input: UpdateMaterialMetadataInput,
    actor?: AdminMaterialActor,
  ) {
    const existing = await this.prisma.assistantMaterial.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('物料不存在');
    }

    const updated = await this.prisma.assistantMaterial.update({
      where: { id },
      data: {
        ...(input.title !== undefined && String(input.title).trim()
          ? { title: String(input.title).trim() }
          : {}),
        ...(input.stage !== undefined && Number.isFinite(Number(input.stage))
          ? { stage: Math.max(0, Math.min(3, Number(input.stage))) }
          : {}),
        ...(input.layer !== undefined
          ? { layer: normalizeLayer(input.layer) }
          : {}),
        ...(input.contentType !== undefined
          ? { contentType: normalizeContentType(input.contentType) }
          : {}),
        ...(input.priority !== undefined
          ? { priority: normalizePriority(input.priority) }
          : {}),
        ...(input.tags !== undefined
          ? { tagsJson: JSON.stringify(parseTags(input.tags)) }
          : {}),
        ...(input.summary !== undefined
          ? { summary: String(input.summary).trim() || null }
          : {}),
        ...(input.packageCodes !== undefined
          ? { packageCodesJson: JSON.stringify(parsePackageCodes(input.packageCodes)) }
          : {}),
        ...(input.releaseNotes !== undefined
          ? { releaseNotes: String(input.releaseNotes).trim() || null }
          : {}),
        ...(input.sortOrder !== undefined && Number.isFinite(Number(input.sortOrder))
          ? { sortOrder: Number(input.sortOrder) }
          : {}),
        ...(input.isActive !== undefined
          ? { isActive: parseBoolean(input.isActive, existing.isActive) }
          : {}),
        updatedBy: actor?.id ?? null,
      },
      include: {
        versions: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 15 },
      },
    });

    await this.recordAudit(
      actor,
      `material:${updated.code}:meta`,
      `更新物料配置「${updated.title}」`,
      `阶段:${existing.stage} | 启用:${existing.isActive}`,
      `阶段:${updated.stage} | 启用:${updated.isActive}`,
    );

    return this.formatMaterial(updated);
  }

  async replaceMaterialFile(
    id: number,
    file: UploadFile,
    input: { version?: string; releaseNotes?: string },
    actor?: AdminMaterialActor,
  ) {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('请选择新版物料文件');
    }
    const existing = await this.prisma.assistantMaterial.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('物料不存在');
    }

    const fileName = decodeFilename(file.originalname);
    const meta = detectFileMeta(fileName, file.mimetype);
    const nextVersion =
      String(input.version || '').trim() || bumpMinorVersion(existing.version);
    const releaseNotes =
      String(input.releaseNotes || '').trim() || `替换升级至 ${nextVersion}`;

    const safeCode = existing.code.replace(/[^A-Za-z0-9_-]/g, '_');
    const storageKey = `assistant-materials/${safeCode}/${nextVersion}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${meta.ext}`;
    const uploaded = await this.storage.uploadRawFile(file.buffer, {
      key: storageKey,
      mimetype: meta.mimeType,
    });

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.assistantMaterial.update({
        where: { id },
        data: {
          category: meta.category,
          fileName,
          mimeType: meta.mimeType,
          sizeBytes: file.buffer.length,
          storageKey: uploaded.storageKey,
          storageProvider: uploaded.storageProvider,
          version: nextVersion,
          releaseNotes,
          updatedBy: actor?.id ?? null,
        },
      });
      await tx.assistantMaterialVersion.create({
        data: {
          materialId: id,
          version: nextVersion,
          fileName,
          mimeType: meta.mimeType,
          sizeBytes: file.buffer.length,
          storageKey: uploaded.storageKey,
          storageProvider: uploaded.storageProvider,
          releaseNotes,
          uploadedBy: actor?.id ?? null,
          uploadedByName: actor?.realName || actor?.username || '超管',
        },
      });
      return tx.assistantMaterial.findUniqueOrThrow({
        where: { id },
        include: {
          versions: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 15 },
        },
      });
    });

    await this.recordAudit(
      actor,
      `material:${updated.code}:version`,
      `升级物料版本「${updated.title}」`,
      `${existing.version} (${existing.fileName})`,
      `${updated.version} (${updated.fileName}) · ${releaseNotes}`,
    );

    return this.formatMaterial(updated);
  }

  async rollbackMaterialVersion(
    id: number,
    versionId: number,
    actor?: AdminMaterialActor,
  ) {
    const existing = await this.prisma.assistantMaterial.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('物料不存在');

    const targetVer = await this.prisma.assistantMaterialVersion.findFirst({
      where: { id: versionId, materialId: id },
    });
    if (!targetVer) throw new NotFoundException('目标历史版本不存在');

    const meta = detectFileMeta(targetVer.fileName, targetVer.mimeType);
    const note = `回滚至历史版本 ${targetVer.version}`;

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.assistantMaterial.update({
        where: { id },
        data: {
          category: meta.category,
          fileName: targetVer.fileName,
          mimeType: targetVer.mimeType,
          sizeBytes: targetVer.sizeBytes,
          storageKey: targetVer.storageKey,
          storageProvider: targetVer.storageProvider,
          version: targetVer.version,
          releaseNotes: note,
          updatedBy: actor?.id ?? null,
        },
      });
      await tx.assistantMaterialVersion.create({
        data: {
          materialId: id,
          version: targetVer.version,
          fileName: targetVer.fileName,
          mimeType: targetVer.mimeType,
          sizeBytes: targetVer.sizeBytes,
          storageKey: targetVer.storageKey,
          storageProvider: targetVer.storageProvider,
          releaseNotes: note,
          uploadedBy: actor?.id ?? null,
          uploadedByName: actor?.realName || actor?.username || '超管',
        },
      });
      return tx.assistantMaterial.findUniqueOrThrow({
        where: { id },
        include: {
          versions: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 15 },
        },
      });
    });

    await this.recordAudit(
      actor,
      `material:${updated.code}:rollback`,
      `回滚物料「${updated.title}」`,
      existing.version,
      targetVer.version,
    );

    return this.formatMaterial(updated);
  }

  async deleteMaterial(id: number, actor?: AdminMaterialActor) {
    const existing = await this.prisma.assistantMaterial.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('物料不存在');
    await this.prisma.assistantMaterial.delete({ where: { id } });

    await this.recordAudit(
      actor,
      `material:${existing.code}:delete`,
      `删除物料「${existing.title}」`,
      `${existing.version} (${existing.fileName})`,
      '(已删除)',
    );
    return { deleted: true, id };
  }

  /**
   * 超管后台在线内容预览（支持 PDF / 图片 / HTML / TXT / Excel 表格全格式免下载直接查看）。
   */
  async getMaterialPreview(id: number): Promise<{
    id: number;
    code: string;
    title: string;
    version: string;
    fileName: string;
    category: string;
    mimeType: string;
    sizeBytes: number;
    releaseNotes: string;
    mode: 'pdf' | 'image' | 'html' | 'text' | 'xlsx' | 'unsupported';
    inlineUrl: string;
    downloadUrl: string;
    text?: string;
    html?: string;
    sheets?: XlsxSheetPreview[];
  }> {
    const row = await this.prisma.assistantMaterial.findUnique({
      where: { id },
    });
    if (!row) throw new NotFoundException('物料不存在');

    const inlineUrl = this.storage.getSignedFileUrl(
      row.storageKey,
      row.storageProvider,
      { expiresSeconds: 900, inline: true },
    );
    const downloadUrl = this.storage.getSignedFileUrl(
      row.storageKey,
      row.storageProvider,
      { expiresSeconds: 900, filename: row.fileName, inline: false },
    );

    const base = {
      id: row.id,
      code: row.code,
      title: row.title,
      version: row.version,
      fileName: row.fileName,
      category: row.category,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      releaseNotes: row.releaseNotes || '',
      inlineUrl,
      downloadUrl,
    };

    if (row.category === 'pdf') {
      return { ...base, mode: 'pdf' };
    }
    if (row.category === 'image') {
      return { ...base, mode: 'image' };
    }
    if (row.category === 'text') {
      const buf = await this.storage.readRawFile(row.storageKey, row.storageProvider);
      return {
        ...base,
        mode: 'text',
        text: buf.toString('utf8').slice(0, 200_000),
      };
    }
    if (row.category === 'html') {
      const buf = await this.storage.readRawFile(row.storageKey, row.storageProvider);
      return {
        ...base,
        mode: 'html',
        html: buf.toString('utf8'),
      };
    }
    if (row.category === 'xlsx') {
      const buf = await this.storage.readRawFile(row.storageKey, row.storageProvider);
      const sheets = parseXlsxPreview(buf, 200, 26);
      return {
        ...base,
        mode: 'xlsx',
        sheets,
      };
    }

    return { ...base, mode: 'unsupported' };
  }

  /**
   * 为所有已上架 SKU 一键重新打包最新整包 ZIP 并上传 OSS/本地。
   */
  async rebuildAllPackageZips(actor?: AdminMaterialActor) {
    const [packages, materials] = await Promise.all([
      this.prisma.assistantSkillPackage.findMany({
        where: { isListed: true },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.assistantMaterial.findMany({
        where: { isActive: true },
        orderBy: [{ stage: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
      }),
    ]);

    if (materials.length === 0) {
      throw new BadRequestException('当前没有已启用的物料，无法打包 ZIP');
    }

    // Read each active material buffer once to save OSS traffic & memory
    const bufferCache = new Map<number, Buffer>();
    for (const mat of materials) {
      try {
        const buf = await this.storage.readRawFile(mat.storageKey, mat.storageProvider);
        bufferCache.set(mat.id, buf);
      } catch (err) {
        this.logger.warn(`读取物料 [${mat.code}] 失败，已跳过：${String(err)}`);
      }
    }

    const now = new Date();
    const versionStamp = `v4.2.${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
    const results: Array<{
      packageId: number;
      skillCode: string;
      name: string;
      fileCount: number;
      sizeBytes: number;
      bundleVersion: string;
    }> = [];

    for (const pkg of packages) {
      const code = pkg.skillCode || '';
      const matched = materials.filter((mat) => {
        if (!bufferCache.has(mat.id)) return false;
        const allowed = parsePackageCodes(mat.packageCodesJson);
        return (
          allowed.includes('*') ||
          allowed.includes(code) ||
          code === 'onlynail-master'
        );
      });
      if (matched.length === 0) continue;

      const entries = matched.map((mat) => {
        const folder = STAGE_FOLDER_NAMES[mat.stage] || `阶段-${mat.stage}`;
        return {
          name: `${folder}/${mat.fileName}`,
          data: bufferCache.get(mat.id)!,
        };
      });

      const zipBuffer = createZipBuffer(entries);
      const safeSku = (code || `pkg-${pkg.id}`).replace(/[^A-Za-z0-9_-]/g, '_');
      const zipKey = `assistant-materials/bundles/${safeSku}-${versionStamp}.zip`;
      const uploaded = await this.storage.uploadRawFile(zipBuffer, {
        key: zipKey,
        mimetype: 'application/zip',
      });

      await this.prisma.assistantSkillPackage.update({
        where: { id: pkg.id },
        data: {
          bundleZipKey: uploaded.storageKey,
          bundleZipProvider: uploaded.storageProvider,
          bundleZipVersion: versionStamp,
          bundleZipSizeBytes: zipBuffer.length,
          bundleZipUpdatedAt: now,
        },
      });

      results.push({
        packageId: pkg.id,
        skillCode: code,
        name: pkg.name,
        fileCount: matched.length,
        sizeBytes: zipBuffer.length,
        bundleVersion: versionStamp,
      });
    }

    await this.recordAudit(
      actor,
      'materials:rebuild_zips',
      '一键重打全部 SKU 最新资料包 ZIP',
      null,
      results
        .map((r) => `${r.skillCode || r.name}(${r.fileCount}份,${(r.sizeBytes / 1024 / 1024).toFixed(2)}MB)`)
        .join(' | '),
    );

    return {
      bundleVersion: versionStamp,
      rebuiltCount: results.length,
      results,
    };
  }

  /**
   * 供买家交付页 `/public/assistant/deliver/:token` 拉取当前服务器最新物料清单与临时签名链接。
   */
  async getDeliveryMaterialsForPackage(pkg: {
    skillCode?: string | null;
    name: string;
    bundleZipKey?: string | null;
    bundleZipProvider?: string | null;
    bundleZipVersion?: string | null;
    bundleZipSizeBytes?: number | null;
    bundleZipUpdatedAt?: Date | null;
  }) {
    const code = pkg.skillCode || '';
    const allActive = await this.prisma.assistantMaterial.findMany({
      where: { isActive: true },
      orderBy: [{ stage: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
    });

    if (allActive.length === 0) {
      return null;
    }

    const matched = allActive.filter((mat) => {
      const allowed = parsePackageCodes(mat.packageCodesJson);
      return (
        allowed.includes('*') ||
        allowed.includes(code) ||
        !code ||
        code === 'onlynail-master'
      );
    });

    if (matched.length === 0) return null;

    const expiresSeconds = 1800; // 30 minutes signed URL for buyer delivery session
    const bundleZipUrl = pkg.bundleZipKey
      ? this.storage.getSignedFileUrl(
          pkg.bundleZipKey,
          pkg.bundleZipProvider || undefined,
          {
            expiresSeconds,
            filename: `${pkg.name}-${pkg.bundleZipVersion || 'latest'}.zip`,
            inline: false,
          },
        )
      : '';

    return {
      bundleVersion: pkg.bundleZipVersion || matched[0]?.version || 'v4.1',
      bundleZipUrl,
      bundleZipSizeBytes: pkg.bundleZipSizeBytes || 0,
      bundleZipUpdatedAt: pkg.bundleZipUpdatedAt
        ? pkg.bundleZipUpdatedAt.toISOString()
        : null,
      items: matched.map((mat) => {
        const layer = normalizeLayer(mat.layer);
        const contentType = normalizeContentType(mat.contentType);
        return {
          id: mat.id,
          code: mat.code,
          title: mat.title,
          stage: mat.stage,
          stageLabel: STAGE_FOLDER_NAMES[mat.stage] || `阶段 ${mat.stage}`,
          layer,
          layerLabel: LAYER_LABELS[layer] || layer,
          contentType,
          contentTypeLabel: CONTENT_TYPE_LABELS[contentType] || contentType,
          priority: normalizePriority(mat.priority),
          tags: parseTags(mat.tagsJson),
          summary: mat.summary || '',
          category: mat.category,
          fileName: mat.fileName,
          version: mat.version,
          sizeBytes: mat.sizeBytes,
          releaseNotes: mat.releaseNotes || '',
          previewUrl: this.storage.getSignedFileUrl(
            mat.storageKey,
            mat.storageProvider,
            { expiresSeconds, inline: true },
          ),
          downloadUrl: this.storage.getSignedFileUrl(
            mat.storageKey,
            mat.storageProvider,
            { expiresSeconds, filename: mat.fileName, inline: false },
          ),
          updatedAt: mat.updatedAt.toISOString(),
        };
      }),
    };
  }

  /**
   * 供官网公开 SKU 详情页展示本资料包包含的全部资料清单（严格只读元数据，绝不返回任何 OSS storageKey 或下载链接）。
   */
  async listPublicCatalogItems() {
    const rows = await this.prisma.assistantMaterial.findMany({
      where: { isActive: true },
      orderBy: [{ stage: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        code: true,
        title: true,
        stage: true,
        layer: true,
        contentType: true,
        priority: true,
        tagsJson: true,
        summary: true,
        category: true,
        version: true,
        packageCodesJson: true,
      },
    });
    return rows.map((row) => {
      const layer = normalizeLayer(row.layer);
      const contentType = normalizeContentType(row.contentType);
      return {
        id: row.id,
        code: row.code,
        title: row.title,
        stage: row.stage,
        stageLabel: STAGE_FOLDER_NAMES[row.stage] || `阶段 ${row.stage}`,
        layer,
        layerLabel: LAYER_LABELS[layer] || layer,
        contentType,
        contentTypeLabel: CONTENT_TYPE_LABELS[contentType] || contentType,
        priority: normalizePriority(row.priority),
        tags: parseTags(row.tagsJson),
        summary: row.summary || '',
        category: row.category,
        version: row.version,
        packageCodes: parsePackageCodes(row.packageCodesJson),
      };
    });
  }
}
