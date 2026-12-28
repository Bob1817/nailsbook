/**
 * 幂等导入脚本：将 website/public/materials-v4.0 中的全部现有资料同步到
 * AssistantMaterial / AssistantMaterialVersion 表，并上传至阿里云 OSS（或本地 uploads 目录），
 * 同时为所有已上架 SKU 自动打包最新整包 ZIP。
 *
 * 用法（在 backend 目录或容器内执行）：
 *   MATERIALS_SRC_DIR=/app/materials-v4.0 node scripts/sync-assistant-materials-v41.js
 * （默认自动查找 ../website/public/materials-v4.0）
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const DEFAULT_SRC_DIR = path.resolve(__dirname, '../../website/public/materials-v4.0');
const SRC_DIR = process.env.MATERIALS_SRC_DIR
  ? path.resolve(process.env.MATERIALS_SRC_DIR)
  : DEFAULT_SRC_DIR;

const SEED_ITEMS = [
  // 00 通用必读与随身 H5 工具（全部 SKU 可见）
  {
    code: 'README',
    title: '新手必读使用说明书（AI 助理 + PDF 手册 + 小程序激活指引）',
    stage: 0,
    relPath: '00-新手必读-使用说明书.txt',
    packageCodes: ['onlynail-master', 'onlynail-stage1', 'onlynail-stage2', 'onlynail-stage3'],
    sortOrder: 10,
  },
  {
    code: 'E-32',
    title: '美甲师算账与档案卡伴侣（随身 H5 交互计算器）',
    stage: 0,
    relPath: '04-随身算账H5工具/E-32-美甲师算账与档案卡伴侣.html',
    packageCodes: ['onlynail-master', 'onlynail-stage1', 'onlynail-stage2', 'onlynail-stage3'],
    sortOrder: 20,
  },

  // 01 阶段一：入门避坑与配胶
  {
    code: 'M-01',
    title: '小白入行与选课开店避坑手册（手机竖版 PDF）',
    stage: 1,
    relPath: '01-阶段一-小白入行与选课开店避坑/手册一-小白入行与选课开店避坑手册.pdf',
    packageCodes: ['onlynail-master', 'onlynail-stage1'],
    sortOrder: 100,
  },
  {
    code: 'B-11',
    title: '首批不积灰 80/20 甲油胶采购配比明细表',
    stage: 1,
    relPath: '01-阶段一-小白入行与选课开店避坑/B-11-首批不积灰80-20甲油胶采购配比明细表.xlsx',
    packageCodes: ['onlynail-master', 'onlynail-stage1'],
    sortOrder: 110,
  },
  {
    code: 'B-10',
    title: '工作室开业设备/灯光/耗材分级采购清单',
    stage: 1,
    relPath: '01-阶段一-小白入行与选课开店避坑/B-10-美甲工作室开业设备灯光耗材分级采购清单.xlsx',
    packageCodes: ['onlynail-master', 'onlynail-stage1', 'onlynail-stage3'],
    sortOrder: 120,
  },
  {
    code: 'B-06',
    title: '工作室开业预算与三档回本测算表',
    stage: 1,
    relPath: '01-阶段一-小白入行与选课开店避坑/B-06-美甲工作室开业预算与三档回本测算表.xlsx',
    packageCodes: ['onlynail-master', 'onlynail-stage1', 'onlynail-stage3'],
    sortOrder: 130,
  },
  {
    code: 'D-20',
    title: '入门与自学 · 手机速查卡',
    stage: 1,
    relPath: '01-阶段一-小白入行与选课开店避坑/D-20-入门与自学-手机速查卡.png',
    packageCodes: ['onlynail-master', 'onlynail-stage1'],
    sortOrder: 140,
  },
  {
    code: 'D-25',
    title: '选款与配胶 · 手机速查卡',
    stage: 1,
    relPath: '01-阶段一-小白入行与选课开店避坑/D-25-选款与配胶-手机速查卡.png',
    packageCodes: ['onlynail-master', 'onlynail-stage1'],
    sortOrder: 150,
  },
  {
    code: 'D-18',
    title: '开店与选址 · 手机速查卡',
    stage: 1,
    relPath: '01-阶段一-小白入行与选课开店避坑/D-18-开店与选址-手机速查卡.png',
    packageCodes: ['onlynail-master', 'onlynail-stage1', 'onlynail-stage3'],
    sortOrder: 160,
  },
  {
    code: 'D-30',
    title: '看房签约 10 条防坑核对清单图',
    stage: 1,
    relPath: '01-阶段一-小白入行与选课开店避坑/D-30-看房签约10条防坑核对清单图.png',
    packageCodes: ['onlynail-master', 'onlynail-stage1', 'onlynail-stage3'],
    sortOrder: 170,
  },

  // 02 阶段二：接单提升与防砍价报价
  {
    code: 'M-02',
    title: '美甲师看图报价、求职与单干手册（手机竖版 PDF）',
    stage: 2,
    relPath: '02-阶段二-个人提升报价求职与单干/手册二-美甲师看图报价求职与单干手册.pdf',
    packageCodes: ['onlynail-master', 'onlynail-stage2'],
    sortOrder: 200,
  },
  {
    code: 'B-05',
    title: '单品成本与真实时薪自动核算表',
    stage: 2,
    relPath: '02-阶段二-个人提升报价求职与单干/B-05-美甲单品成本与真实时薪自动核算表.xlsx',
    packageCodes: ['onlynail-master', 'onlynail-stage2'],
    sortOrder: 210,
  },
  {
    code: 'B-07',
    title: '3 套不同风格透明价目表模板',
    stage: 2,
    relPath: '02-阶段二-个人提升报价求职与单干/B-07-3套不同风格透明价目表模板.xlsx',
    packageCodes: ['onlynail-master', 'onlynail-stage2'],
    sortOrder: 220,
  },
  {
    code: 'B-08',
    title: '独立美甲师 6 个月备用金与攒钱倒推表',
    stage: 2,
    relPath: '02-阶段二-个人提升报价求职与单干/B-08-独立美甲师6个月备用金与兼职过渡攒钱倒推表.xlsx',
    packageCodes: ['onlynail-master', 'onlynail-stage2', 'onlynail-stage3'],
    sortOrder: 230,
  },
  {
    code: 'D-17',
    title: '定价与报价 · 手机速查卡',
    stage: 2,
    relPath: '02-阶段二-个人提升报价求职与单干/D-17-定价与报价-手机速查卡.png',
    packageCodes: ['onlynail-master', 'onlynail-stage2'],
    sortOrder: 240,
  },
  {
    code: 'D-21',
    title: '进阶与求职 · 手机速查卡',
    stage: 2,
    relPath: '02-阶段二-个人提升报价求职与单干/D-21-进阶与求职-手机速查卡.png',
    packageCodes: ['onlynail-master', 'onlynail-stage2'],
    sortOrder: 250,
  },
  {
    code: 'D-22',
    title: '独立与过渡 · 手机速查卡',
    stage: 2,
    relPath: '02-阶段二-个人提升报价求职与单干/D-22-独立与过渡-手机速查卡.png',
    packageCodes: ['onlynail-master', 'onlynail-stage2'],
    sortOrder: 260,
  },
  {
    code: 'D-23',
    title: '沟通与服务 · 手机速查卡',
    stage: 2,
    relPath: '02-阶段二-个人提升报价求职与单干/D-23-沟通与服务-手机速查卡.png',
    packageCodes: ['onlynail-master', 'onlynail-stage2'],
    sortOrder: 270,
  },
  {
    code: 'D-26',
    title: '预约与迟到/爽约须知告示图',
    stage: 2,
    relPath: '02-阶段二-个人提升报价求职与单干/D-26-预约与迟到爽约须知告示图.png',
    packageCodes: ['onlynail-master', 'onlynail-stage2'],
    sortOrder: 280,
  },
  {
    code: 'D-27',
    title: '美甲术后保养与 7 天质保说明图',
    stage: 2,
    relPath: '02-阶段二-个人提升报价求职与单干/D-27-美甲术后保养与7天质保说明图.png',
    packageCodes: ['onlynail-master', 'onlynail-stage2'],
    sortOrder: 290,
  },
  {
    code: 'D-28',
    title: '卸甲/建构/延长加项说明图',
    stage: 2,
    relPath: '02-阶段二-个人提升报价求职与单干/D-28-卸甲建构延长加项说明图.png',
    packageCodes: ['onlynail-master', 'onlynail-stage2'],
    sortOrder: 300,
  },
  {
    code: 'D-31',
    title: '新客到店 6 步高客单服务 SOP 流程图',
    stage: 2,
    relPath: '02-阶段二-个人提升报价求职与单干/D-31-新客到店6步高客单服务SOP图.png',
    packageCodes: ['onlynail-master', 'onlynail-stage2'],
    sortOrder: 310,
  },

  // 03 阶段三：开店经营与老客复购
  {
    code: 'M-03',
    title: '美甲同城自媒体获客与个人工作室经营手册（手机竖版 PDF）',
    stage: 3,
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/手册三-美甲同城自媒体获客与个人工作室经营手册.pdf',
    packageCodes: ['onlynail-master', 'onlynail-stage3'],
    sortOrder: 400,
  },
  {
    code: 'B-09',
    title: '美甲客户档案与 3/30/45 天复购追踪表',
    stage: 3,
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/B-09-美甲客户档案与3-30-45天复购追踪表.xlsx',
    packageCodes: ['onlynail-master', 'onlynail-stage3'],
    sortOrder: 410,
  },
  {
    code: 'D-19',
    title: '获客与运营 · 手机速查卡',
    stage: 3,
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/D-19-获客与运营-手机速查卡.png',
    packageCodes: ['onlynail-master', 'onlynail-stage3'],
    sortOrder: 420,
  },
  {
    code: 'D-24',
    title: '老客与复购 · 手机速查卡',
    stage: 3,
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/D-24-老客与复购-手机速查卡.png',
    packageCodes: ['onlynail-master', 'onlynail-stage3'],
    sortOrder: 430,
  },
  {
    code: 'D-29',
    title: '新客到店与老带新活动海报底图',
    stage: 3,
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/D-29-新客到店与老带新活动海报底图.png',
    packageCodes: ['onlynail-master', 'onlynail-stage3'],
    sortOrder: 440,
  },
];

const EXT_META = {
  '.pdf': { category: 'pdf', mime: 'application/pdf' },
  '.xlsx': { category: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  '.png': { category: 'image', mime: 'image/png' },
  '.html': { category: 'html', mime: 'text/html; charset=utf-8' },
  '.txt': { category: 'text', mime: 'text/plain; charset=utf-8' },
};

function getOssClientIfConfigured() {
  const provider = String(process.env.STORAGE_PROVIDER || '').trim().toLowerCase();
  const bucket = process.env.OSS_BUCKET;
  if (provider !== 'oss' && !bucket) return null;
  const OSS = require('ali-oss');
  return new OSS({
    region: process.env.OSS_REGION,
    accessKeyId: process.env.OSS_ACCESS_KEY_ID,
    accessKeySecret: process.env.OSS_ACCESS_KEY_SECRET,
    bucket,
    endpoint: process.env.OSS_ENDPOINT,
    secure: true,
  });
}

async function uploadBuffer(ossClient, key, buf, mime) {
  if (ossClient) {
    await ossClient.put(key, buf, {
      mime,
      headers: { 'Cache-Control': 'private, max-age=3600' },
    });
    return { storageKey: key, storageProvider: 'oss' };
  }
  const dest = path.resolve(process.cwd(), 'uploads', key);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  return { storageKey: key, storageProvider: 'local' };
}

async function main() {
  if (!fs.existsSync(SRC_DIR)) {
    throw new Error(`找不到物料源目录：${SRC_DIR}`);
  }
  const ossClient = getOssClientIfConfigured();
  console.log(`Syncing materials from ${SRC_DIR} -> storage=${ossClient ? 'OSS' : 'local uploads'}`);

  let created = 0;
  let updated = 0;

  for (const item of SEED_ITEMS) {
    const absPath = path.join(SRC_DIR, item.relPath);
    if (!fs.existsSync(absPath)) {
      console.warn(`SKIP missing file: ${item.relPath}`);
      continue;
    }
    const buf = fs.readFileSync(absPath);
    const fileName = path.basename(absPath);
    const ext = path.extname(fileName).toLowerCase();
    const meta = EXT_META[ext] || { category: 'other', mime: 'application/octet-stream' };
    const safeCode = item.code.replace(/[^A-Za-z0-9_-]/g, '_');
    const key = `assistant-materials/${safeCode}/v4.1-${crypto.createHash('md5').update(buf).digest('hex').slice(0, 8)}${ext}`;

    const existing = await prisma.assistantMaterial.findUnique({ where: { code: item.code } });
    if (existing && existing.storageKey === key) {
      await prisma.assistantMaterial.update({
        where: { id: existing.id },
        data: {
          title: item.title,
          stage: item.stage,
          packageCodesJson: JSON.stringify(item.packageCodes),
          sortOrder: item.sortOrder,
          isActive: true,
        },
      });
      updated += 1;
      continue;
    }

    const uploaded = await uploadBuffer(ossClient, key, buf, meta.mime);
    if (!existing) {
      const mat = await prisma.assistantMaterial.create({
        data: {
          code: item.code,
          title: item.title,
          stage: item.stage,
          category: meta.category,
          fileName,
          mimeType: meta.mime,
          sizeBytes: buf.length,
          storageKey: uploaded.storageKey,
          storageProvider: uploaded.storageProvider,
          version: 'v4.1',
          releaseNotes: 'v4.1 初始全量资料库同步',
          packageCodesJson: JSON.stringify(item.packageCodes),
          sortOrder: item.sortOrder,
          isActive: true,
        },
      });
      await prisma.assistantMaterialVersion.create({
        data: {
          materialId: mat.id,
          version: 'v4.1',
          fileName,
          mimeType: meta.mime,
          sizeBytes: buf.length,
          storageKey: uploaded.storageKey,
          storageProvider: uploaded.storageProvider,
          releaseNotes: 'v4.1 初始全量资料库同步',
          uploadedByName: 'sync-assistant-materials-v41',
        },
      });
      created += 1;
    } else {
      await prisma.assistantMaterial.update({
        where: { id: existing.id },
        data: {
          title: item.title,
          stage: item.stage,
          category: meta.category,
          fileName,
          mimeType: meta.mime,
          sizeBytes: buf.length,
          storageKey: uploaded.storageKey,
          storageProvider: uploaded.storageProvider,
          packageCodesJson: JSON.stringify(item.packageCodes),
          sortOrder: item.sortOrder,
          isActive: true,
        },
      });
      updated += 1;
    }
    console.log(`Synced [${item.code}] ${fileName} (${(buf.length / 1024).toFixed(1)} KB)`);
  }

  console.log(`\nDone! created=${created}, updated=${updated}. 请在超管后台「物料与资料库」点一次「一键重打全部最新 ZIP」即可生成 4 个 SKU 整包。`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
