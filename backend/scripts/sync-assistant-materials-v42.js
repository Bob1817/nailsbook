#!/usr/bin/env node
/**
 * OnlyNail 美甲师全周期资料库 v4.2 同步脚本（共 52 份资料：27 份既有 + 25 份三阶段新增）
 * 用途：
 *  1) 扫描 website/public/materials-v4.0 下全部 52 份资料并上传至阿里云 OSS（或本地存储兜底）
 *  2) 写入/更新 AssistantMaterial 表（含 stage / layer / contentType / priority / tagsJson / summary）
 *  3) 自动触发一键重打 4 个 SKU 最新整包 ZIP（如果传 --rebuild-zips）
 *
 * 服务器执行示例：
 *   docker exec -i nailbook-backend node scripts/sync-assistant-materials-v42.js
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

let OSS = null;
try {
  OSS = require('ali-oss');
} catch {
  OSS = null;
}

const VERSION = 'v4.2';
const DEFAULT_BASE_DIRS = [
  process.env.MATERIALS_DIR,
  path.resolve(__dirname, '../../website/public/materials-v4.0'),
  '/app/materials-v4.0',
  '/app/public/materials-v4.0',
].filter(Boolean);

const BASE_DIR = DEFAULT_BASE_DIRS.find((d) => fs.existsSync(d));
if (!BASE_DIR) {
  console.error('❌ 未找到物料目录，请通过 MATERIALS_DIR 指定路径');
  process.exit(1);
}

const MIME_MAP = {
  '.pdf': { category: 'pdf', mime: 'application/pdf' },
  '.xlsx': { category: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  '.png': { category: 'image', mime: 'image/png' },
  '.jpg': { category: 'image', mime: 'image/jpeg' },
  '.html': { category: 'html', mime: 'text/html; charset=utf-8' },
  '.txt': { category: 'text', mime: 'text/plain; charset=utf-8' },
};

const ALL_SKUS = ['onlynail-master', 'onlynail-stage1', 'onlynail-stage2', 'onlynail-stage3'];
const S1 = ['onlynail-master', 'onlynail-stage1'];
const S2 = ['onlynail-master', 'onlynail-stage2'];
const S3 = ['onlynail-master', 'onlynail-stage3'];
const S1_S3 = ['onlynail-master', 'onlynail-stage1', 'onlynail-stage3'];

// 52 份美甲师全周期资料完整清单（100% 专注美甲师，含三层面、内容类型、重要性 P0/P1/P2、场景标签、官网公开摘要）
const MATERIALS = [
  // ==================== 00 通用必读与随身工具 (2) ====================
  {
    code: 'README',
    title: '新手必读使用说明书（AI 助理 + 资料库 + 小程序激活指引）',
    stage: 0,
    layer: 'practice',
    contentType: 'handbook',
    priority: 'P0',
    tags: ['使用指引', 'AI联动', '小程序激活'],
    summary: '拿到资料包先看这一份：3 分钟看懂三阶段资料使用顺序、OnlyNail 超级助理提问模板，以及赠品 1 年最高版小程序会员的激活步骤。',
    relPath: '00-新手必读-使用说明书.txt',
    packageCodes: ALL_SKUS,
    sortOrder: 10,
  },
  {
    code: 'E-32',
    title: '美甲师算账与档案卡伴侣（随身 H5 交互计算器）',
    stage: 0,
    layer: 'practice',
    contentType: 'tool',
    priority: 'P0',
    tags: ['真实时薪', '房租红线', '手机即开即用'],
    summary: '手机浏览器直接打开的离线 H5 工具：内置单品净时薪计算器、开店房租红线审计器、4 行个人档案卡，填完一键复制喂给 AI 助理出方案。',
    relPath: '04-随身算账H5工具/E-32-美甲师算账与档案卡伴侣.html',
    packageCodes: ALL_SKUS,
    sortOrder: 20,
  },

  // ==================== 01 阶段一：小白入行与选课避坑 (15) ====================
  {
    code: 'R-01',
    title: '全国及分线级城市美甲行业前景、就业与收入调研报告',
    stage: 1,
    layer: 'industry',
    contentType: 'report',
    priority: 'P0',
    tags: ['行业前景', '分城市收入', '入行决策'],
    summary: '拆解 2025–2026 美甲行业大盘、一线至四五线四档城市学徒/成手/资深/单干真实收入与客单区间、薪酬结构与入行前 60 秒自测清单。',
    relPath: '01-阶段一-小白入行与选课开店避坑/R-01-全国及分线级城市美甲行业前景就业与收入调研报告.pdf',
    packageCodes: S1,
    sortOrder: 100,
  },
  {
    code: 'M-01',
    title: '小白入行与选课避坑总手册（手机竖版 PDF）',
    stage: 1,
    layer: 'practice',
    contentType: 'handbook',
    priority: 'P0',
    tags: ['入门总纲', '选课避坑', '手机竖版'],
    summary: '从零基础认知到上岗接单的系统实战手册，涵盖学习顺序、防机构套盒陷阱、基础耗材逻辑与早期起步规划。',
    relPath: '01-阶段一-小白入行与选课开店避坑/手册一-小白入行与选课开店避坑手册.pdf',
    packageCodes: S1,
    sortOrder: 105,
  },
  {
    code: 'B-18',
    title: '入行资金与时间投入测算表（自学/学徒/拜师/培训班 4 路线对比）',
    stage: 1,
    layer: 'practice',
    contentType: 'calculator',
    priority: 'P0',
    tags: ['入行预算', '路线决策', '回本测算'],
    summary: '自动公式对比纯自学、进店学徒、找个人老师 1对1 拜师、报培训学校 4 条路线的总投入、独立接客周期与回本月数，附条件匹配决策卡。',
    relPath: '01-阶段一-小白入行与选课开店避坑/B-18-入行资金与时间投入测算表-4路线成本与回本对比.xlsx',
    packageCodes: S1,
    sortOrder: 110,
  },
  {
    code: 'B-13',
    title: '培训学校试听 15 项防坑打分表 & 找店/个人拜师谈判清单',
    stage: 1,
    layer: 'practice',
    contentType: 'calculator',
    priority: 'P0',
    tags: ['选学校', '防套盒诈骗', '学徒谈判'],
    summary: '带去实地试听的 15 项打分表（含强制套盒/不签合同/教育贷一票否决红牌自动判定），另附找店做学徒与找个人老师拜师的 7 条谈判底线。',
    relPath: '01-阶段一-小白入行与选课开店避坑/B-13-培训学校试听15项防坑打分表与找店拜师谈判清单.xlsx',
    packageCodes: S1,
    sortOrder: 115,
  },
  {
    code: 'B-12',
    title: '零基础 4 周美甲自学训练打卡表 + 手模招募文案与记录表',
    stage: 1,
    layer: 'practice',
    contentType: 'calculator',
    priority: 'P0',
    tags: ['4周训练', '招手模', '进度打卡'],
    summary: '28 天分周刻意练习打卡表（甲型→俄式前置→纯色后缘→流平建构→爆款出片）自动算进度，内置手模台账与 2 套防放鸽子招募文案。',
    relPath: '01-阶段一-小白入行与选课开店避坑/B-12-零基础4周美甲自学训练打卡表与手模招募记录表.xlsx',
    packageCodes: S1,
    sortOrder: 120,
  },
  {
    code: 'G-01',
    title: '新手甲油胶/功能胶/笔刷红黑榜与三档预算采买指南',
    stage: 1,
    layer: 'selection',
    contentType: 'handbook',
    priority: 'P0',
    tags: ['甲油胶推荐', '选品避坑', '三档预算'],
    summary: '客观无广拆解国产入门线、沙龙主力线与日系进口线定位，列出 5 大买胶黑榜、4 支核心笔刷护笔法及 ¥500/¥1,200/¥2,500 三档购物车方案。',
    relPath: '01-阶段一-小白入行与选课开店避坑/G-01-新手甲油胶功能胶笔刷红黑榜与三档预算采买指南.pdf',
    packageCodes: S1,
    sortOrder: 125,
  },
  {
    code: 'B-11',
    title: '首批不积灰 80/20 甲油胶采购配比明细表',
    stage: 1,
    layer: 'selection',
    contentType: 'calculator',
    priority: 'P0',
    tags: ['80/20配胶', '不囤积灰', '自动算预算'],
    summary: '不到 ¥1,200 配齐 24 件黄金色盘（功能胶底座+冰透裸色+显白红棕+玻璃珠猫眼），覆盖 85% 日常点单需求，告别买 200 瓶积灰。',
    relPath: '01-阶段一-小白入行与选课开店避坑/B-11-首批不积灰80-20甲油胶采购配比明细表.xlsx',
    packageCodes: S1_S3,
    sortOrder: 130,
  },
  {
    code: 'D-32',
    title: '新手 6 大高频翻车排障速查卡（起翘/溢胶/缩胶/出血）',
    stage: 1,
    layer: 'practice',
    contentType: 'card',
    priority: 'P0',
    tags: ['起翘排障', '实操急救', '手机速查卡'],
    summary: '存手机相册实操随时对照：针对 3 天起翘、后缘溢胶、照灯缩胶、甲面起泡、建构不平、剪死皮出血给出直接原因与根治手法。',
    relPath: '01-阶段一-小白入行与选课开店避坑/D-32-新手高频翻车排障速查卡.png',
    packageCodes: S1,
    sortOrder: 135,
  },
  {
    code: 'T-03',
    title: '美甲师考证真相与避坑说明（人社等级证 vs 野鸡国际证）',
    stage: 1,
    layer: 'industry',
    contentType: 'script',
    priority: 'P1',
    tags: ['考证避坑', '技能补贴', '防骗指南'],
    summary: '讲清“找工作和开店到底要不要美甲师证”、人社备案职业技能等级证与商业野鸡证的区别，以及 2025 严打免考发证背景下的防骗 5 条铁律。',
    relPath: '01-阶段一-小白入行与选课开店避坑/T-03-美甲师考证真相与避坑说明.txt',
    packageCodes: S1,
    sortOrder: 140,
  },
  {
    code: 'D-20',
    title: '入门与自学 · 零基础防割韭菜速查卡',
    stage: 1,
    layer: 'practice',
    contentType: 'card',
    priority: 'P1',
    tags: ['4周节奏', '防割韭菜', '手机速查卡'],
    summary: '浓缩零基础 4 周练习核心顺序与报班红牌预警，一图防住低价引流与贴牌套盒套路。',
    relPath: '01-阶段一-小白入行与选课开店避坑/D-20-入门与自学-手机速查卡.png',
    packageCodes: S1,
    sortOrder: 145,
  },
  {
    code: 'D-25',
    title: '选款与配胶 · 5 大万能缺色平替调色公式卡',
    stage: 1,
    layer: 'selection',
    contentType: 'card',
    priority: 'P1',
    tags: ['调色公式', '平替配胶', '手机速查卡'],
    summary: '客人要冰透樱花粉、乌龙奶咖、安可拉红、纯欲腮红却刚好缺色？照着 5 个万能调色比例现场 10 秒调出。',
    relPath: '01-阶段一-小白入行与选课开店避坑/D-25-选款与配胶-手机速查卡.png',
    packageCodes: S1_S3,
    sortOrder: 150,
  },
  {
    code: 'B-10',
    title: '美甲工作室开业设备 / 灯光 / 耗材分级采购清单',
    stage: 1,
    layer: 'selection',
    contentType: 'calculator',
    priority: 'P0',
    tags: ['设备清单', '开业采购', '自动汇总'],
    summary: '按必买/进阶分级列清光疗灯、打磨机、吸尘器、消毒柜、Ra≥95 台灯及桌椅软装的合理单价与避坑要点，自动汇总预算。',
    relPath: '01-阶段一-小白入行与选课开店避坑/B-10-美甲工作室开业设备灯光耗材分级采购清单.xlsx',
    packageCodes: S1_S3,
    sortOrder: 155,
  },
  {
    code: 'B-06',
    title: '美甲工作室开业预算与三档回本测算表',
    stage: 1,
    layer: 'practice',
    contentType: 'calculator',
    priority: 'P0',
    tags: ['开业预算', '三档回本', '房租红线'],
    summary: '输入房租、日均单量与客单价，自动算出保底档/常态档/旺季档月净利、预计回本周期，并自动触发房租占比 >25% 红牌预警。',
    relPath: '01-阶段一-小白入行与选课开店避坑/B-06-美甲工作室开业预算与三档回本测算表.xlsx',
    packageCodes: S1_S3,
    sortOrder: 160,
  },
  {
    code: 'D-18',
    title: '开店与选址 · 四线城市安全房租红线速查卡',
    stage: 1,
    layer: 'industry',
    contentType: 'card',
    priority: 'P1',
    tags: ['选址红线', '城市月租', '手机速查卡'],
    summary: '一图对照一线至四五线 20–45㎡ 工作室安全月租带与纯色客单区间，签房租前守住 25% 生死线。',
    relPath: '01-阶段一-小白入行与选课开店避坑/D-18-开店与选址-手机速查卡.png',
    packageCodes: S1_S3,
    sortOrder: 165,
  },
  {
    code: 'D-30',
    title: '看房签约 10 条硬核防坑打卡核对图',
    stage: 1,
    layer: 'practice',
    contentType: 'card',
    priority: 'P0',
    tags: ['看房清单', '签约防坑', '现场打卡'],
    summary: '去现场看房带着手机逐条核对产权办照、上下水、电力负荷、商水商电、免租期与转租条款，少踩 2 万元签约大坑。',
    relPath: '01-阶段一-小白入行与选课开店避坑/D-30-看房签约10条防坑核对清单图.png',
    packageCodes: S1_S3,
    sortOrder: 170,
  },

  // ==================== 02 阶段二：个人提升、报价求职与单干过渡 (19) ====================
  {
    code: 'R-02',
    title: '分城市线级美甲客单价、门店薪资提成与独立单干真实时薪调研表',
    stage: 2,
    layer: 'industry',
    contentType: 'calculator',
    priority: 'P0',
    tags: ['薪资调研', '单干对比', '跳槽核算'],
    summary: '四档城市门店打工 vs 独立单干真实净时薪自动对比表，内置跳槽涨薪核算器，帮你拆穿“高保底/扣耗材”假象。',
    relPath: '02-阶段二-个人提升报价求职与单干/R-02-分城市线级美甲客单价门店薪资提成与独立单干真实时薪调研表.xlsx',
    packageCodes: S2,
    sortOrder: 200,
  },
  {
    code: 'M-02',
    title: '美甲师看图报价、求职与单干过渡总手册（手机竖版 PDF）',
    stage: 2,
    layer: 'practice',
    contentType: 'handbook',
    priority: 'P0',
    tags: ['看图报价', '求职面试', '单干过渡'],
    summary: '覆盖进阶期核心痛点：看图拆解隐形工时与报价方法、高端店求职作品集标准、兼职攒客过渡单干完整路线。',
    relPath: '02-阶段二-个人提升报价求职与单干/手册二-美甲师看图报价求职与单干手册.pdf',
    packageCodes: S2,
    sortOrder: 205,
  },
  {
    code: 'T-01',
    title: '美甲师高频微信沟通与防砍价 / 客诉止损话术库（50 条）',
    stage: 2,
    layer: 'practice',
    contentType: 'script',
    priority: 'P0',
    tags: ['防砍价话术', '客诉急救', '直接复制'],
    summary: '50 条拿来就发的微信高情商话术：覆盖透明报价防嫌贵、锁档防放鸽子、加项确认、7 天起翘/掉钻止损、拒绝甲沟炎与老客自然唤醒。',
    relPath: '02-阶段二-个人提升报价求职与单干/T-01-美甲师高频微信沟通与防砍价客诉止损话术库50条.txt',
    packageCodes: S2,
    sortOrder: 210,
  },
  {
    code: 'B-05',
    title: '美甲单品成本与真实时薪自动核算表',
    stage: 2,
    layer: 'practice',
    contentType: 'calculator',
    priority: 'P0',
    tags: ['单品成本', '真实时薪', '红牌预警'],
    summary: '录入报价、耗材和总耗时，自动算出每款美甲的真实净时薪，一眼揪出 <¥20/时的倒贴亏本款。',
    relPath: '02-阶段二-个人提升报价求职与单干/B-05-美甲单品成本与真实时薪自动核算表.xlsx',
    packageCodes: S2,
    sortOrder: 215,
  },
  {
    code: 'B-07',
    title: '旗舰版美甲互动报价单（自动算总价+全细项加价表+3套风格价目表）',
    stage: 2,
    layer: 'practice',
    contentType: 'calculator',
    priority: 'P0',
    tags: ['自动报价单', '透明价目表', '加项防扯皮', '全SKU标配'],
    summary: '全 4 个 SKU 通用标配！5 张工作表一站配齐：客选填数量自动算总价与总耗时的互动报价单、卸甲/建构/延长/手绘/钻饰全品类细项加价表，以及轻奢/日系/社区 3 套透明价目表模板。',
    relPath: '02-阶段二-个人提升报价求职与单干/B-07-3套不同风格透明价目表模板.xlsx',
    packageCodes: ALL_SKUS,
    sortOrder: 220,
  },
  {
    code: 'B-14',
    title: '高端店面试 9 图作品集清单与试工谈薪 12 问避坑表',
    stage: 2,
    layer: 'practice',
    contentType: 'calculator',
    priority: 'P0',
    tags: ['高端店面试', '9图作品集', '防白嫖试工'],
    summary: '跳槽客单 ¥200+ 高端店的 9 组必拍作品进度自查表 + 面试防白嫖试工、核查无责底薪与实收提成的 12 个必问问题。',
    relPath: '02-阶段二-个人提升报价求职与单干/B-14-高端店面试9图作品集清单与试工谈薪避坑表.xlsx',
    packageCodes: S2,
    sortOrder: 225,
  },
  {
    code: 'B-08',
    title: '独立美甲师 6 个月备用金与兼职过渡攒钱倒推表',
    stage: 2,
    layer: 'practice',
    contentType: 'calculator',
    priority: 'P0',
    tags: ['6个月备用金', '安全单干', '攒钱倒推'],
    summary: '输入当前存款与每月可净存额，自动算清安全单干最低资金门槛与稳妥过渡月数，杜绝盲目裸辞断流。',
    relPath: '02-阶段二-个人提升报价求职与单干/B-08-独立美甲师6个月备用金与兼职过渡攒钱倒推表.xlsx',
    packageCodes: S2,
    sortOrder: 230,
  },
  {
    code: 'G-04',
    title: '手机拍美甲客片：打光构图、显白修图参数与作品集排版指南',
    stage: 2,
    layer: 'selection',
    contentType: 'handbook',
    priority: 'P0',
    tags: ['拍客片', '一字光圈', '显白修图'],
    summary: '彻底告别“做得美拍得土”：窗边自然光与 Ra≥95 台灯打光角度、6 个高级摆拍姿势、2x 焦段克制修图参数与 9 宫格排版规范。',
    relPath: '02-阶段二-个人提升报价求职与单干/G-04-手机拍美甲客片打光构图显白修图参数与作品集排版指南.pdf',
    packageCodes: S2,
    sortOrder: 235,
  },
  {
    code: 'G-02',
    title: '进阶核心设备选品避坑指南（打磨机 / 光疗灯 / Ra≥95 台灯 / 吸尘消毒）',
    stage: 2,
    layer: 'selection',
    contentType: 'handbook',
    priority: 'P0',
    tags: ['打磨机推荐', '光疗灯避坑', 'Ra95台灯'],
    summary: '拆穿“300W 虚标光疗灯”智商税，讲清无刷打磨机与磨头色标、真 365+405nm 双光源灯、Ra≥95 护眼台灯与静音吸尘消毒配置标准。',
    relPath: '02-阶段二-个人提升报价求职与单干/G-02-进阶核心设备选品避坑指南-打磨机美甲灯拍片台灯.pdf',
    packageCodes: S2,
    sortOrder: 240,
  },
  {
    code: 'D-33',
    title: '手型 / 甲型适配与显白配色速查卡',
    stage: 2,
    layer: 'practice',
    contentType: 'card',
    priority: 'P1',
    tags: ['甲型适配', '黄皮显白', '手机速查卡'],
    summary: '6 种高频手型/甲床（短宽/肉手/扇形/薄软等）最佳与避雷甲型对照 + 4 种肤色绝对显白与避雷色系速查。',
    relPath: '02-阶段二-个人提升报价求职与单干/D-33-10种手型甲型适配与显白配色速查卡.png',
    packageCodes: S2,
    sortOrder: 245,
  },
  {
    code: 'D-35',
    title: '美甲师职业健康防护速查卡（防粉尘 / 防过敏 / 护颈椎视力）',
    stage: 2,
    layer: 'selection',
    contentType: 'card',
    priority: 'P1',
    tags: ['职业健康', '防粉尘过敏', '颈椎拉伸'],
    summary: '针对长期卸甲粉尘、HEMA 接触性皮炎、颈椎腰椎劳损和用眼疲劳的 4 大防护底线与 3 分钟工间拉伸法。',
    relPath: '02-阶段二-个人提升报价求职与单干/D-35-美甲师职业健康防护速查卡.png',
    packageCodes: S2,
    sortOrder: 250,
  },
  {
    code: 'D-17',
    title: '定价与报价 · 看图报价不漏算速查卡',
    stage: 2,
    layer: 'practice',
    contentType: 'card',
    priority: 'P1',
    tags: ['看图报价', '隐形工时', '手机速查卡'],
    summary: '10 秒核对网图最易漏算的 4 大隐形工时（流平建构/他店卸甲/大钻包边/遮挡指尖），守住 ¥50+/时 健康利润。',
    relPath: '02-阶段二-个人提升报价求职与单干/D-17-定价与报价-手机速查卡.png',
    packageCodes: S2,
    sortOrder: 255,
  },
  {
    code: 'D-21',
    title: '进阶与求职 · 招手模与高端店面试速查卡',
    stage: 2,
    layer: 'practice',
    contentType: 'card',
    priority: 'P1',
    tags: ['招手模', '面试降维打击', '手机速查卡'],
    summary: '0 成本招手模 3 要点 + 面试高端店亮出小程序 9 图作品集的核心动作。',
    relPath: '02-阶段二-个人提升报价求职与单干/D-21-进阶与求职-手机速查卡.png',
    packageCodes: S2,
    sortOrder: 260,
  },
  {
    code: 'D-22',
    title: '独立与过渡 · 兼职单干 6 个月安全垫速查卡',
    stage: 2,
    layer: 'practice',
    contentType: 'card',
    priority: 'P1',
    tags: ['兼职过渡', '安全垫红线', '手机速查卡'],
    summary: '稳妥单干 3 条达标线（资金线 / 15+ 熟客线 / 75 分钟效率线），未达标前严防盲目裸辞。',
    relPath: '02-阶段二-个人提升报价求职与单干/D-22-独立与过渡-手机速查卡.png',
    packageCodes: S2,
    sortOrder: 265,
  },
  {
    code: 'D-23',
    title: '沟通与服务 · 防砍价与客诉急救速查卡',
    stage: 2,
    layer: 'practice',
    contentType: 'card',
    priority: 'P1',
    tags: ['防砍价', '客诉止损', '手机速查卡'],
    summary: '客人嫌贵、7 天内起翘、迟到超 15 分钟三大高频棘手场景秒回公式。',
    relPath: '02-阶段二-个人提升报价求职与单干/D-23-沟通与服务-手机速查卡.png',
    packageCodes: S2,
    sortOrder: 270,
  },
  {
    code: 'D-26',
    title: '预约与迟到 / 爽约须知店面告示图（可直接发客 / 摆台）',
    stage: 2,
    layer: 'practice',
    contentType: 'card',
    priority: 'P0',
    tags: ['预约须知', '防放鸽子', '客发海报'],
    summary: '可直接存手机发客人、设朋友圈背景或打印摆台，优雅讲明预约制、迟到 15 分钟规则与透明消费承诺。',
    relPath: '02-阶段二-个人提升报价求职与单干/D-26-预约与迟到爽约须知告示图.png',
    packageCodes: S2,
    sortOrder: 275,
  },
  {
    code: 'D-27',
    title: '美甲术后保养与 7 天质保说明图（客发售后图）',
    stage: 2,
    layer: 'practice',
    contentType: 'card',
    priority: 'P0',
    tags: ['术后保养', '7天质保', '客发海报'],
    summary: '客人离店时随原图发送，用 4 个日常护甲习惯+清晰 7 天质保界限提前消除 80% 售后纠纷。',
    relPath: '02-阶段二-个人提升报价求职与单干/D-27-美甲术后保养与7天质保说明图.png',
    packageCodes: S2,
    sortOrder: 280,
  },
  {
    code: 'D-28',
    title: '卸甲 / 建构 / 延长加项透明说明图（防扯皮价目附页）',
    stage: 2,
    layer: 'practice',
    contentType: 'card',
    priority: 'P0',
    tags: ['加项说明', '透明消费', '客发海报'],
    summary: '清楚解释流平建构、他店卸甲、无痕延长与大钻包边为何单独计费，动手前展示彻底告别价格扯皮。',
    relPath: '02-阶段二-个人提升报价求职与单干/D-28-卸甲建构延长加项说明图.png',
    packageCodes: S2,
    sortOrder: 285,
  },
  {
    code: 'D-31',
    title: '新客到店 6 步高客单服务 SOP 流程图',
    stage: 2,
    layer: 'practice',
    contentType: 'card',
    priority: 'P1',
    tags: ['服务SOP', '高客单体验', '复购闭环'],
    summary: '迎客亮消毒包 → 当面确诊报价 → 精致前置建构 → 自然光出片 → 养护建档 → 3/30 天复购 6 步标准化闭环。',
    relPath: '02-阶段二-个人提升报价求职与单干/D-31-新客到店6步高客单服务SOP图.png',
    packageCodes: S2,
    sortOrder: 290,
  },

  // ==================== 03 阶段三：同城获客与个人工作室经营 (16) ====================
  {
    code: 'R-03',
    title: '重点省市美甲工作室开店成本、房租红线与闭店死因调研报告',
    stage: 3,
    layer: 'industry',
    contentType: 'report',
    priority: 'P0',
    tags: ['开店成本', '闭店死因', '选址调研'],
    summary: '四档城市商住公寓 vs 临街底商启动资金区间、三条经营生死线（房租/耗材/备用金）与 90% 小店 1 年内闭店的 5 大真实死因。',
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/R-03-重点省市美甲工作室开店成本房租红线与闭店死因调研报告.pdf',
    packageCodes: S3,
    sortOrder: 300,
  },
  {
    code: 'M-03',
    title: '美甲同城自媒体获客与个人工作室经营总手册（手机竖版 PDF）',
    stage: 3,
    layer: 'practice',
    contentType: 'handbook',
    priority: 'P0',
    tags: ['工作室经营', '同城获客', '老客复购'],
    summary: '系统拆解个人美甲工作室从同城内容获客、平台团购转化到私域沉淀与高复购留存的完整经营打法。',
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/手册三-美甲同城自媒体获客与个人工作室经营手册.pdf',
    packageCodes: S3,
    sortOrder: 305,
  },
  {
    code: 'T-04',
    title: '个人美甲工作室办证合规全流程（营业执照 / 卫生许可 / 消防 / 税务）',
    stage: 3,
    layer: 'practice',
    contentType: 'handbook',
    priority: 'P0',
    tags: ['营业执照', '商住办照', '合规经营'],
    summary: '个体户营业执照 0 元自办流程、商住公寓与纯住宅“住改商”产权红线、健康证/卫生许可核实口径、消防与季报年报全指引。',
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/T-04-个人美甲工作室办证合规全流程-营业执照卫生许可消防.pdf',
    packageCodes: S3,
    sortOrder: 310,
  },
  {
    code: 'G-03',
    title: '美甲工作室桌面尺寸、水电通风吸尘与低预算装修避坑手册',
    stage: 3,
    layer: 'selection',
    contentType: 'handbook',
    priority: 'P0',
    tags: ['美甲桌尺寸', '低预算装修', '灯光布景'],
    summary: '美甲桌椅人体工学黄金尺寸、6 孔独立排插与通风动线、¥8,000 轻硬装重软装奶油风落地清单，避开 4 大烧钱装修智商税。',
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/G-03-美甲工作室桌面尺寸水电通风吸尘与低预算装修避坑手册.pdf',
    packageCodes: S3,
    sortOrder: 315,
  },
  {
    code: 'P-01',
    title: '美团 / 大众点评入驻开通、门店装修、好评运营与差评处理实操手册',
    stage: 3,
    layer: 'practice',
    contentType: 'handbook',
    priority: 'P0',
    tags: ['美团开通', '大众点评', '差评处理'],
    summary: '美团开店宝入驻 4 步、新店避坑高价推广通年费策略、高点击头图与透明价目装修、健康团购设计、合规邀好评与差评 2 小时急救。',
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/P-01-美团大众点评入驻开通门店装修好评运营与差评处理实操手册.pdf',
    packageCodes: S3,
    sortOrder: 320,
  },
  {
    code: 'B-16',
    title: '美团 / 大众 / 抖音团购品项设计与抽佣净到手测算表',
    stage: 3,
    layer: 'practice',
    contentType: 'spreadsheet',
    priority: 'P0',
    tags: ['团购抽佣', '防亏测算', '品项设计'],
    summary: '自动扣除平台抽佣、达人分佣与单客耗材，算出真实净到手与净时薪并亮红牌预警，附 4 款引流不亏钱健康团购结构。',
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/B-16-美团大众抖音团购品项设计与抽佣净到手测算表.xlsx',
    packageCodes: S3,
    sortOrder: 325,
  },
  {
    code: 'T-02',
    title: '同城小红书 30 天爆款选题库、客片文案模板与合规引流红线',
    stage: 3,
    layer: 'practice',
    contentType: 'scripts',
    priority: 'P0',
    tags: ['小红书运营', '30天选题', '合规引流'],
    summary: '30 天免露脸同城日更选题表 + 3 套高收藏填空文案模板（客片/素甲蜕变/透明防坑）+ 严防限流封号的私信与违禁词合规红线。',
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/T-02-同城小红书30天爆款选题库客片文案模板与合规引流红线.txt',
    packageCodes: S3,
    sortOrder: 330,
  },
  {
    code: 'P-02',
    title: '抖音来客开通、团购上架、同城短视频模板与达人探店防亏指南',
    stage: 3,
    layer: 'practice',
    contentType: 'handbook',
    priority: 'P1',
    tags: ['抖音来客', '同城短视频', '达人探店'],
    summary: '抖音来客入驻上架步骤、应对抖音 50% 低核销率策略、3 套免露脸 15 秒高完播分镜脚本与严拒坑位费的探店达人防亏 4 铁律。',
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/P-02-抖音来客开通团购上架同城短视频模板与达人探店防亏指南.pdf',
    packageCodes: S3,
    sortOrder: 335,
  },
  {
    code: 'B-15',
    title: '工作室月度收支、耗材占比与净利润复盘表（全年 12 个月）',
    stage: 3,
    layer: 'practice',
    contentType: 'spreadsheet',
    priority: 'P0',
    tags: ['月度复盘', '净利润台账', '耗材占比'],
    summary: '全年 12 个月自动统计私域与团购实收、固定房租水电、胶水耗材与真实净利润，自动预警房租 >25% 或耗材 >16% 风险。',
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/B-15-工作室月度收支耗材占比与净利润复盘表.xlsx',
    packageCodes: S3,
    sortOrder: 340,
  },
  {
    code: 'B-17',
    title: '储值卡 / 次卡 / 节假日大促防亏测算与 5 套高复购活动方案表',
    stage: 3,
    layer: 'practice',
    contentType: 'spreadsheet',
    priority: 'P1',
    tags: ['储值卡防亏', '节日活动', '高复购方案'],
    summary: '自动算清“充送活动”真实折算折扣与折后净时薪，防过度打折做一单亏一单；附 5 套不硬推办卡的高复购活动方案。',
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/B-17-储值卡次卡节假日大促防亏测算与活动方案表.xlsx',
    packageCodes: S3,
    sortOrder: 345,
  },
  {
    code: 'B-09',
    title: '美甲客户档案与 3 / 30 / 45 天复购追踪表',
    stage: 3,
    layer: 'practice',
    contentType: 'spreadsheet',
    priority: 'P0',
    tags: ['客户档案', '复购追踪', '老客留存'],
    summary: '电脑备份版老客档案台账，记录甲型、色号、怕烫禁忌及 Day3/Day30/Day45 自动提醒节点（日常可同步录入 OnlyNail 小程序）。',
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/B-09-美甲客户档案与3-30-45天复购追踪表.xlsx',
    packageCodes: S3,
    sortOrder: 350,
  },
  {
    code: 'D-34',
    title: '工作室一客一消毒 SOP & 单人/上门接单安全核验卡',
    stage: 3,
    layer: 'practice',
    contentType: 'card',
    priority: 'P1',
    tags: ['卫生消毒SOP', '单人安全', '上门接单'],
    summary: '一客一消毒 5 步标准化流程（可拍小红书加分）+ 保护独立女美甲师单人工作室/居家/上门接单的人身安全 6 条底线。',
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/D-34-工作室卫生消毒SOP与居家上门接单安全核验卡.png',
    packageCodes: S3,
    sortOrder: 355,
  },
  {
    code: 'R-04',
    title: '美甲行业权威赛事盘点、参赛拿奖避野鸡坑攻略 & 穿戴甲/带徒副业边界指南',
    stage: 3,
    layer: 'industry',
    contentType: 'report',
    priority: 'P1',
    tags: ['权威赛事', '避野鸡赛坑', '穿戴甲与带徒'],
    summary: '盘点人社职业技能竞赛、Nailympia 等正规赛事体系，揭穿“交钱发金奖”野鸡赛 5 大特征，划清手工穿戴甲与 1对1 带徒的变现边界。',
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/R-04-美甲行业权威赛事盘点参赛拿奖避野鸡坑攻略与副业边界指南.pdf',
    packageCodes: S3,
    sortOrder: 360,
  },
  {
    code: 'D-19',
    title: '获客与运营 · 团购防亏与免露脸起号速查卡',
    stage: 3,
    layer: 'practice',
    contentType: 'card',
    priority: 'P1',
    tags: ['团购防亏', '免露脸起号', '手机速查卡'],
    summary: '团购防亏 3 铁律（限闲时/标明不含加项/60分钟控时）与小红书自然光免露脸起号核心公式。',
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/D-19-获客与运营-手机速查卡.png',
    packageCodes: S3,
    sortOrder: 365,
  },
  {
    code: 'D-24',
    title: '老客与复购 · 3 / 30 / 45 天零推销唤醒速查卡',
    stage: 3,
    layer: 'practice',
    contentType: 'card',
    priority: 'P1',
    tags: ['老客唤醒', '零推销复购', '手机速查卡'],
    summary: '拒绝群发广告被拉黑！掌握 Day3 关怀、Day30 护甲、Day45 精准试色 3 个自然唤醒黄金节点。',
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/D-24-老客与复购-手机速查卡.png',
    packageCodes: S3,
    sortOrder: 370,
  },
  {
    code: 'D-29',
    title: '新客到店与老带新闺蜜同行活动海报底图',
    stage: 3,
    layer: 'practice',
    contentType: 'card',
    priority: 'P1',
    tags: ['老带新海报', '闺蜜同行', '直接发圈'],
    summary: '高清可直接使用的新客初见礼遇 + 老带新闺蜜双享立减海报，可直接发朋友圈或配小红书同城笔记。',
    relPath: '03-阶段三-同城自媒体获客与个人工作室经营/D-29-新客到店与老带新活动海报底图.png',
    packageCodes: S3,
    sortOrder: 375,
  },
];

function createOssClient() {
  if (!OSS) return null;
  const bucket = process.env.OSS_BUCKET;
  const region = process.env.OSS_REGION;
  const accessKeyId = process.env.OSS_ACCESS_KEY_ID;
  const accessKeySecret = process.env.OSS_ACCESS_KEY_SECRET;
  if (!bucket || !region || !accessKeyId || !accessKeySecret) return null;
  return new OSS({
    bucket,
    region,
    accessKeyId,
    accessKeySecret,
    endpoint: process.env.OSS_ENDPOINT || undefined,
    secure: true,
  });
}

async function uploadBuffer(ossClient, storageKey, buf, mimeType) {
  if (ossClient) {
    await ossClient.put(storageKey, buf, {
      headers: { 'Content-Type': mimeType },
    });
    return { storageProvider: 'oss', storageKey };
  }
  const localRoot = process.env.LOCAL_STORAGE_DIR || path.resolve(__dirname, '../uploads');
  const dest = path.join(localRoot, storageKey);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  return { storageProvider: 'local', storageKey };
}

async function main() {
  console.log(`🚀 开始同步 OnlyNail 美甲师全周期资料库 ${VERSION}（共 ${MATERIALS.length} 份）...`);
  console.log(`📂 物料源目录：${BASE_DIR}`);
  const ossClient = createOssClient();
  console.log(`☁️  存储方式：${ossClient ? '阿里云 OSS' : '本地文件存储'}`);

  let created = 0;
  let updated = 0;
  let missing = 0;

  for (const item of MATERIALS) {
    const absPath = path.join(BASE_DIR, item.relPath);
    if (!fs.existsSync(absPath)) {
      console.warn(`⚠️  文件缺失，跳过 [${item.code}]：${absPath}`);
      missing += 1;
      continue;
    }

    const buf = fs.readFileSync(absPath);
    const fileName = path.basename(absPath);
    const ext = path.extname(fileName).toLowerCase();
    const meta = MIME_MAP[ext] || { category: 'other', mime: 'application/octet-stream' };
    const safeCode = item.code.replace(/[^A-Za-z0-9_-]/g, '_');
    const storageKey = `assistant-materials/${safeCode}/${VERSION}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}${ext}`;
    const uploaded = await uploadBuffer(ossClient, storageKey, buf, meta.mime);

    const existing = await prisma.assistantMaterial.findUnique({
      where: { code: item.code },
    });

    const commonData = {
      title: item.title,
      stage: item.stage,
      layer: item.layer,
      contentType: item.contentType,
      priority: item.priority,
      tagsJson: JSON.stringify(item.tags || []),
      summary: item.summary,
      category: meta.category,
      fileName,
      mimeType: meta.mime,
      sizeBytes: buf.length,
      storageKey: uploaded.storageKey,
      storageProvider: uploaded.storageProvider,
      version: VERSION,
      releaseNotes: `${VERSION} 美甲师三阶段完整资料库同步（含分类标签与内容摘要）`,
      packageCodesJson: JSON.stringify(item.packageCodes),
      sortOrder: item.sortOrder,
      isActive: true,
    };

    if (!existing) {
      const mat = await prisma.assistantMaterial.create({
        data: { code: item.code, ...commonData },
      });
      await prisma.assistantMaterialVersion.create({
        data: {
          materialId: mat.id,
          version: VERSION,
          fileName,
          mimeType: meta.mime,
          sizeBytes: buf.length,
          storageKey: uploaded.storageKey,
          storageProvider: uploaded.storageProvider,
          releaseNotes: commonData.releaseNotes,
          uploadedByName: 'v4.2 同步脚本',
        },
      });
      created += 1;
      console.log(`  ✅ [新增] ${item.code} - ${item.title}`);
    } else {
      await prisma.assistantMaterial.update({
        where: { id: existing.id },
        data: commonData,
      });
      await prisma.assistantMaterialVersion.create({
        data: {
          materialId: existing.id,
          version: VERSION,
          fileName,
          mimeType: meta.mime,
          sizeBytes: buf.length,
          storageKey: uploaded.storageKey,
          storageProvider: uploaded.storageProvider,
          releaseNotes: commonData.releaseNotes,
          uploadedByName: 'v4.2 同步脚本',
        },
      });
      updated += 1;
      console.log(`  🔄 [更新] ${item.code} - ${item.title}`);
    }
  }

  console.log(`\n🎉 同步完成！新增 ${created} 份｜更新 ${updated} 份｜缺失 ${missing} 份（总计 ${created + updated} / ${MATERIALS.length} 份）`);
  console.log('💡 下一步：请登录超管后台「美甲师助手 → 物料与资料库」，点击「一键重打全部最新 ZIP」同步各 SKU 整包下载。');
}

main()
  .catch((err) => {
    console.error('❌ 同步失败：', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
