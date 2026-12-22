import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { PrismaService } from '../common/prisma/prisma.service';

export const DEMO_SEED_VERSION = '2026-12-22.1';
export const DEMO_FEATURE_FLAG_CODE = 'demo_mode_enabled';

export const SHOWCASE_TECHNICIAN_PHONE = '19900000011';
export const DEMO_TECHNICIAN_PHONE = '19900000012';
export const DEMO_CLIENT_PHONE = '19900000099';

export interface DemoWorkSeed {
  title: string;
  description: string;
  price: number;
  durationMinutes: number;
  styleTag: string;
  coverUrl: string;
  sortOrder: number;
}

export const SHOWCASE_WORKS: DemoWorkSeed[] = [
  {
    title: '月光猫眼极简法式',
    description: '高透裸粉打底配极细白法式边，指尖带细腻玻璃珠猫眼光泽，日常通勤百搭。',
    price: 238,
    durationMinutes: 90,
    styleTag: '法式',
    coverUrl: '/uploads/demo-benchmark/unsplash-photo-1604654894610-df63bc536371.jpg',
    sortOrder: 1,
  },
  {
    title: '日系透色晕染琥珀',
    description: '多层次茶色透胶晕染叠加金箔碎贝壳，显白柔和，适合秋冬叠搭毛衣。',
    price: 268,
    durationMinutes: 105,
    styleTag: '日式',
    coverUrl: '/uploads/demo-benchmark/unsplash-photo-1519014816548-bf5fe059798b.jpg',
    sortOrder: 2,
  },
  {
    title: '清冷冰透碎钻水波纹',
    description: '透明立体水波纹塑形配合细闪碎钻，阳光下折射清透水光感。',
    price: 298,
    durationMinutes: 110,
    styleTag: '冰透',
    coverUrl: '/uploads/demo-benchmark/unsplash-photo-1632345031435-8727f6897d53.jpg',
    sortOrder: 3,
  },
  {
    title: '杏仁甲纯欲腮红渐变',
    description: '原生甲修型或短甲延长皆可，蜜桃腮红中心晕染，温柔减龄。',
    price: 188,
    durationMinutes: 75,
    styleTag: '纯欲',
    coverUrl: '/uploads/demo-benchmark/unsplash-photo-1610992015732-2449b76344bc.jpg',
    sortOrder: 4,
  },
  {
    title: '极简雾面燕麦纯色',
    description: '高级低饱和燕麦色配合绒雾封层与单指微立体银线，耐看克制。',
    price: 158,
    durationMinutes: 60,
    styleTag: '简约',
    coverUrl: '/uploads/demo-benchmark/unsplash-photo-1607779097040-26e80aa78e66.jpg',
    sortOrder: 5,
  },
  {
    title: '美拉德焦糖猫眼跳色',
    description: '深棕焦糖与香槟金猫眼跳色组合，带微粒磁粉光圈，显手白。',
    price: 218,
    durationMinutes: 85,
    styleTag: '猫眼',
    coverUrl: '/uploads/demo-benchmark/unsplash-photo-1522335789203-aabd1fc54bc9.jpg',
    sortOrder: 6,
  },
  {
    title: '新娘珍珠轻奢钻饰款',
    description: '乳白透底搭配施华洛小颗平底钻与异形淡水珍珠，拍照上镜不勾发。',
    price: 388,
    durationMinutes: 135,
    styleTag: '新娘',
    coverUrl: '/uploads/demo-benchmark/unsplash-photo-1515688594390-b649af70d282.jpg',
    sortOrder: 7,
  },
  {
    title: '手绘复古格纹小香风',
    description: '全手绘奶白格纹与细金链点缀，精致名媛气质。',
    price: 328,
    durationMinutes: 120,
    styleTag: '手绘',
    coverUrl: '/uploads/demo-benchmark/unsplash-photo-1522337360788-8b13dee7a37e.jpg',
    sortOrder: 8,
  },
  {
    title: '海盐蓝玻璃纸渐变',
    description: '清透灰蓝底色内嵌极光玻璃纸碎片，清爽通透不挑肤色。',
    price: 248,
    durationMinutes: 95,
    styleTag: '清透',
    coverUrl: '/uploads/demo-benchmark/unsplash-photo-1521590832167-7bcbfaa6381f.jpg',
    sortOrder: 9,
  },
  {
    title: '本甲建构延长+极简银边',
    description: '包含轻薄建构塑形、游离缘矫正与极细镜面银描边，持久度可达 4 周+。',
    price: 428,
    durationMinutes: 150,
    styleTag: '建构',
    coverUrl: '/uploads/demo-benchmark/unsplash-photo-1632345031435-8727f6897d53.jpg',
    sortOrder: 10,
  },
];

export const DEMO_SERVICE_ITEMS = [
  {
    id: 'demo_svc_base_care',
    name: '精致修形与前置护理',
    description: '日式干湿结合去死皮、指缘抛光与基础加固',
    category: 'basic_care',
    price: 68,
    durationMinutes: 30,
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'demo_svc_gel_color',
    name: '纯色 / 渐变 / 猫眼款',
    description: '进口环保甲油胶，含基础建构流平',
    category: 'gel_color',
    price: 158,
    durationMinutes: 60,
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'demo_svc_design',
    name: '手绘晕染与法式设计',
    description: '含 2-4 指复杂手绘、晕染、贝壳或极细法式',
    category: 'design',
    price: 238,
    durationMinutes: 90,
    isActive: true,
    sortOrder: 3,
  },
  {
    id: 'demo_svc_extension',
    name: '全手无痛延长 / 本甲卸除',
    description: '轻薄半贴/纸托延长或温和卸甲养护',
    category: 'extension',
    price: 120,
    durationMinutes: 45,
    isActive: true,
    sortOrder: 4,
  },
];

const DEMO_CLIENTS = [
  {
    name: '小林（演示）',
    phone: '19900000101',
    avatarUrl: '/uploads/demo-benchmark/unsplash-photo-1494790108377-be9c29b29330.jpg',
    tags: JSON.stringify(['短圆甲', '偏好裸色透胶', '指缘偏薄敏感']),
    notes: '【演示档案】左手中指游离缘较短，打磨机需调低转速；偏爱低饱和裸粉色与极细法式。',
  },
  {
    name: '苏苏（演示）',
    phone: '19900000102',
    avatarUrl: '/uploads/demo-benchmark/unsplash-photo-1438761681033-6461ffad8d80.jpg',
    tags: JSON.stringify(['杏仁甲', '猫眼控', '忌重香精护手霜']),
    notes: '【演示档案】喜欢玻璃珠猫眼和清冷冰透款，做完后无需涂抹有香味的指缘油。',
  },
  {
    name: '阿茶（演示）',
    phone: '19900000103',
    avatarUrl: '/uploads/demo-benchmark/unsplash-photo-1534528741775-53994a69daeb.jpg',
    tags: JSON.stringify(['方圆甲', '耐看简约风', '每周六上午偏好']),
    notes: '【演示档案】互联网设计师，工作常敲键盘，甲长建议保留 2mm 以内并加强前缘包边。',
  },
  {
    name: '念念（演示）',
    phone: '19900000104',
    avatarUrl: '/uploads/demo-benchmark/unsplash-photo-1494790108377-be9c29b29330.jpg',
    tags: JSON.stringify(['新娘备婚', '珍珠饰品', '需提前确认时间']),
    notes: '【演示档案】近期试妆需做温柔奶白珍珠款，右拇指易起翘，需使用强力底胶。',
  },
  {
    name: '初夏（演示）',
    phone: '19900000105',
    avatarUrl: '/uploads/demo-benchmark/unsplash-photo-1438761681033-6461ffad8d80.jpg',
    tags: JSON.stringify(['扇形甲矫正', '建构需求']),
    notes: '【演示档案】原生甲略微上翘，需重点做高点建构塑形，偏好日系透色晕染。',
  },
  {
    name: '知意（演示）',
    phone: '19900000106',
    avatarUrl: '/uploads/demo-benchmark/unsplash-photo-1534528741775-53994a69daeb.jpg',
    tags: JSON.stringify(['老客复购', '上门服务偏好']),
    notes: '【演示档案】通常预约工作日晚上，偏好经典法式或焦糖美拉德色系。',
  },
];

export const DEMO_ORDERS_SPEC = [
  {
    suffix: 'ORD01',
    clientIndex: 0,
    title: '月光猫眼极简法式（含卸甲）',
    serviceType: 'shop',
    status: 'pending_quote',
    price: 268,
    durationHours: 1.5,
    dayOffset: 1,
    hour: 11,
    address: '上海市静安区（演示工作室）',
    remark: '演示订单：客户发来参考图，待美甲师发送快捷报价。',
  },
  {
    suffix: 'ORD02',
    clientIndex: 1,
    title: '清冷冰透碎钻水波纹',
    serviceType: 'shop',
    status: 'pending_confirm',
    price: 298,
    durationHours: 2,
    dayOffset: 1,
    hour: 15,
    address: '上海市静安区（演示工作室）',
    remark: '演示订单：已发报价，等待客户确认预约时段。',
  },
  {
    suffix: 'ORD03',
    clientIndex: 2,
    title: '极简雾面燕麦纯色',
    serviceType: 'shop',
    status: 'confirmed',
    price: 158,
    durationHours: 1,
    dayOffset: 2,
    hour: 10,
    address: '上海市静安区（演示工作室）',
    remark: '演示订单：已确认预约，系统自动提示“敲键盘甲长控制在 2mm 内”。',
  },
  {
    suffix: 'ORD04',
    clientIndex: 3,
    title: '新娘珍珠轻奢钻饰款',
    serviceType: 'home',
    status: 'in_progress',
    price: 388,
    durationHours: 2.5,
    dayOffset: 0,
    hour: 14,
    address: '上海市徐汇区（演示上门区域）',
    remark: '演示订单：服务进行中，右拇指使用强力底胶。',
  },
  {
    suffix: 'ORD05',
    clientIndex: 4,
    title: '日系透色晕染琥珀',
    serviceType: 'shop',
    status: 'completed',
    price: 268,
    durationHours: 2,
    dayOffset: -2,
    hour: 13,
    address: '上海市静安区（演示工作室）',
    remark: '演示订单：已完成服务与建构。',
  },
  {
    suffix: 'ORD06',
    clientIndex: 5,
    title: '美拉德焦糖猫眼跳色',
    serviceType: 'home',
    status: 'completed',
    price: 218,
    durationHours: 1.5,
    dayOffset: -5,
    hour: 19,
    address: '上海市黄浦区（演示上门区域）',
    remark: '演示订单：已完成老客复购服务。',
  },
  {
    suffix: 'ORD07',
    clientIndex: 0,
    title: '杏仁甲纯欲腮红渐变',
    serviceType: 'shop',
    status: 'completed',
    price: 188,
    durationHours: 1.5,
    dayOffset: -10,
    hour: 16,
    address: '上海市静安区（演示工作室）',
    remark: '演示订单：已完成。',
  },
  {
    suffix: 'ORD08',
    clientIndex: 2,
    title: '手绘复古格纹小香风',
    serviceType: 'shop',
    status: 'cancelled',
    price: 328,
    durationHours: 2,
    dayOffset: -3,
    hour: 11,
    address: '上海市静安区（演示工作室）',
    remark: '演示订单：客户改期取消示例。',
  },
];

const DEMO_SHOP_DETAIL_ADDRESS = '静安区栖木洋房 302 室（官方演示地址）';
const DEMO_SHOP_FULL_ADDRESS = `上海市${DEMO_SHOP_DETAIL_ADDRESS}`;
const DEMO_SHOP_LAT = 31.2243;
const DEMO_SHOP_LNG = 121.4455;

const DEMO_BOOKING_RULES = [
  '1. 工作室为一对一全预约制，为保证修型与建构细节，请按约定时间准时到店；迟到超过 15 分钟需视当日排期微调款式或改期。',
  '2. 如需改期或取消，请至少提前 12 小时在小程序内告知，方便把时段释放给其他客人。',
  '3. 首次到店若有本甲卸除、指缘敏感或对光照热感/特定胶体过敏，请在备注中提前告知，服务前会为您单独调整底胶与转速。',
  '4. 所有款式均享 7 天内非人为磕碰免费补甲售后，建议 21–28 天回店温和卸除，保护原生甲床健康。',
].join('\n');

interface BenchmarkWorkMeta {
  designIdea: string;
  style: string;
  color: string;
  nailShape: string;
  nailLength: string;
  suitableSkinTones: string[];
  scenes: string[];
  outfitSuggestion: string;
  craftHighlights: string;
  reproductionNotes: string;
  galleryIndexes: number[];
  coverHeight: number;
  serviceIndexes: number[];
  prep?: {
    tools: string;
    materials: string;
    preparation: string;
    steps: string;
    riskNotes: string;
    difficulty: string;
  };
}

const BENCHMARK_WORK_META: Record<number, BenchmarkWorkMeta> = {
  1: {
    designIdea: '以原生甲床粉嫩感为底色，用 0.5mm 极细法式边拉长指型比例，磁粉只在指尖 1/3 处吸出柔雾月光弧。',
    style: '极简法式',
    color: '裸粉透白',
    nailShape: '杏仁甲',
    nailLength: '中短甲',
    suitableSkinTones: ['冷白皮', '自然肤色', '黄一白'],
    scenes: ['日常通勤', '轻熟约会', '重要会议'],
    outfitSuggestion: '适配羊绒针织、真丝衬衫与浅卡其风衣，克制却很有细节感。',
    craftHighlights: '日式干湿前置去死皮 · 轻量建构流平 · 0.5mm 极细手绘法式 · 玻璃珠磁粉吸光',
    reproductionNotes: '短圆甲与中短杏仁甲均可直接复刻；如本甲偏短可微调微笑线弧度，无需额外延长。',
    galleryIndexes: [0, 3, 4],
    coverHeight: 1200,
    serviceIndexes: [2],
    prep: {
      tools: '圆头陶瓷前置磨头、00 号极细拉线笔、双头强力圆柱磁铁',
      materials: '日式高透可卸底胶、透裸粉 #04、极细彩绘白胶、细闪玻璃珠猫眼胶、免洗钢化封层',
      preparation: '先评估游离缘长度与指缘干裂度，低转速修剪后缘口袋并做好甲面去油。',
      steps: '1. 前置护理与轻量建构流平\n2. 薄涂两层透裸粉打底\n3. 玻璃珠猫眼从两侧向指尖推光\n4. 极细法式微笑线收边并包边封层',
      riskNotes: '拉线白胶切忌过厚导致前缘起阶梯，封层前需确认指尖包边顺滑。',
      difficulty: 'medium',
    },
  },
  2: {
    designIdea: '模拟阳光穿过琥珀原石的通透层次，先浅后深三次叠透，保留边缘呼吸感避免发乌显脏。',
    style: '日系透色',
    color: '焦茶琥珀',
    nailShape: '方圆甲',
    nailLength: '短甲',
    suitableSkinTones: ['黄一白', '暖黄皮', '自然肤色'],
    scenes: ['秋冬日常', '咖啡探店', '闺蜜聚会'],
    outfitSuggestion: '与美拉德大衣、燕麦色高领毛衣和金饰叠搭质感极佳。',
    craftHighlights: '三层透胶渐变晕染 · 天然极薄贝壳片内嵌 · 高点建构包裹无凸起',
    reproductionNotes: '短甲与方圆甲做琥珀最显高级，可根据手部肤色微调茶棕深浅比例。',
    galleryIndexes: [1, 5],
    coverHeight: 1125,
    serviceIndexes: [2],
    prep: {
      tools: '日系圆头晕染笔、贝壳压平镊子、精细修型海绵锉',
      materials: '透明晕染液、蜂蜜透黄 #11、焦茶透棕 #18、超薄天然贝壳片、24K 金箔纸',
      preparation: '贝壳片提前筛选超薄碎块，避免贴合后甲面偏厚。',
      steps: '1. 蜂蜜透色全涂打底\n2. 晕染液铺底后点拍焦茶透棕形成云雾层次\n3. 局部点缀金箔与碎贝壳\n4. 建构胶找平后镀晶封层',
      riskNotes: '深棕色边缘一定要用晕染液柔化，避免色块生硬。',
      difficulty: 'medium',
    },
  },
  3: {
    designIdea: '以融冰水面为灵感，只在 4 指做克制的微立体波纹与细闪点缀，其余指面保持高透果冻光泽。',
    style: '清冷冰透',
    color: '冰透银白',
    nailShape: '梯形甲',
    nailLength: '中长甲',
    suitableSkinTones: ['冷白皮', '自然肤色'],
    scenes: ['度假旅行', '派对晚宴', '写真拍摄'],
    outfitSuggestion: '适合银色配饰、冷色调西装或清冷系连衣裙。',
    craftHighlights: '高透果冻底色 · 无气泡造型胶水波纹 · 微粒碎钻镜面折射',
    reproductionNotes: '本甲偏短建议搭配轻量半贴或纸托延长 3mm，更能展现水波纹纵深。',
    galleryIndexes: [2, 8],
    coverHeight: 1350,
    serviceIndexes: [2],
    prep: {
      tools: '立体造型胶取胶棒、细头点钻笔、高亮度 LED 照灯',
      materials: '冰透乳白 #02、清透细闪碎钻胶、免洗高粘造型胶、镀晶封层',
      preparation: '造型胶取胶需缓慢匀速避免带入气泡，影响冰透清澈度。',
      steps: '1. 冰透乳白薄涂一层提亮甲床\n2. 局部轻扫细闪碎钻渐变\n3. 用免洗造型胶拉出自然水波纹\n4. 照干后精细擦拭并加固边角',
      riskNotes: '造型胶照灯会有轻微发热感，需提示敏感客户使用低热模式分次照灯。',
      difficulty: 'hard',
    },
  },
  4: {
    designIdea: '弱化边缘边界感，让色块集中在甲床黄金中轴，视觉上让手指更纤长柔美。',
    style: '纯欲温柔',
    color: '蜜桃裸粉',
    nailShape: '杏仁甲',
    nailLength: '短甲',
    suitableSkinTones: ['冷白皮', '黄一白', '自然肤色'],
    scenes: ['日常通勤', '初见约会', '校园清新'],
    outfitSuggestion: '几乎不挑穿搭，白衬衫、浅色针织与碎花裙都很出片。',
    craftHighlights: '三遍轻拍无痕腮红晕染 · 自然高点弧度建构 · 裸透过渡无长出尴尬期',
    reproductionNotes: '原生短甲可直接做；敲键盘较多的客人建议修成短圆杏仁型。',
    galleryIndexes: [3, 0],
    coverHeight: 1160,
    serviceIndexes: [1],
    prep: {
      tools: '高密度拍拍海绵、圆头腮红刷、日式流平建构笔',
      materials: '乳透裸粉打底胶、蜜桃腮红拍拍胶 #08、高透建构胶',
      preparation: '打底后先擦去浮胶再进行拍拍渐变，可让过渡更柔和无颗粒感。',
      steps: '1. 乳透裸粉薄涂均匀甲色\n2. 中心三层轻拍蜜桃腮红渐变\n3. 轻量流平建构增强玻璃水光感\n4. 免洗封层照干',
      riskNotes: '中心腮红面积不宜超过甲面 60%，留白才能显清透。',
      difficulty: 'easy',
    },
  },
  5: {
    designIdea: '去掉多余装饰，用丝绒磨砂触感与镜面银线形成哑光与高亮的材质对比。',
    style: '极简克制',
    color: '燕麦奶咖',
    nailShape: '短方圆甲',
    nailLength: '短甲',
    suitableSkinTones: ['冷白皮', '自然肤色', '暖黄皮'],
    scenes: ['日常通勤', '职场办公', '极简穿搭'],
    outfitSuggestion: '绝配黑白灰极简风、西装外套与质感皮具。',
    craftHighlights: '进口高显色燕麦色胶 · 抗脏丝绒磨砂封层 · 手绘极细镜面银线',
    reproductionNotes: '非常耐脏且持久，打字频繁或不喜欢立体饰品的客人首选。',
    galleryIndexes: [4, 7],
    coverHeight: 1125,
    serviceIndexes: [1],
    prep: {
      tools: '平头色胶刷、000 号极细拉线笔',
      materials: '燕麦奶咖色胶 #21、抗污天鹅绒磨砂封层、镜面金属银彩绘胶',
      preparation: '磨砂封层极其考验甲面平整度，建构流平需在侧光下确认灯线笔直。',
      steps: '1. 前置护理与高平整度流平建构\n2. 两层燕麦色胶均匀上色\n3. 全手涂刷丝绒磨砂封层\n4. 无名指手绘极细镜面银线局部封层',
      riskNotes: '磨砂封层照灯时间需足 60 秒，避免刚做完触碰深色牛仔染色。',
      difficulty: 'easy',
    },
  },
  6: {
    designIdea: '用深浅两档美拉德色系形成节奏感，3 指玻璃珠宽猫眼 + 2 指透焦糖纯色，丰富却不繁杂。',
    style: '复古显白',
    color: '焦糖香槟',
    nailShape: '方圆甲',
    nailLength: '中短甲',
    suitableSkinTones: ['黄一白', '暖黄皮', '自然肤色'],
    scenes: ['秋冬约会', '节日聚餐', '日常显白'],
    outfitSuggestion: '适配棕咖系大衣、格纹围巾与复古皮靴。',
    craftHighlights: '微粒香槟金瓷白猫眼 · 双色美拉德跳色配比 · 持久防起翘加固',
    reproductionNotes: '长短甲都出效果，喜欢更低调可将跳色替换为全手焦糖猫眼。',
    galleryIndexes: [5, 1],
    coverHeight: 1260,
    serviceIndexes: [1],
    prep: {
      tools: '强磁宽猫眼磁铁、平头色胶笔',
      materials: '焦糖透棕 #26、香槟微粒磁粉猫眼胶、钢化免洗封层',
      preparation: '猫眼胶使用前轻滚瓶身使磁粉均匀分布。',
      steps: '1. 前置护理与基础建构\n2. 跳色指涂刷焦糖透棕两层\n3. 猫眼指薄涂并四面收光推出立体光圈\n4. 高亮封层加固前缘',
      riskNotes: '深色胶涂刷时注意后缘留出 0.3mm 呼吸线，避免溢胶起翘。',
      difficulty: 'easy',
    },
  },
  7: {
    designIdea: '围绕婚纱蕾丝与真丝缎面光泽设计，用小尺寸异形珍珠做主视觉，兼顾仪式感与婚后日常佩戴。',
    style: '新娘轻奢',
    color: '奶白珍珠',
    nailShape: '杏仁甲',
    nailLength: '中长甲',
    suitableSkinTones: ['冷白皮', '自然肤色', '黄一白'],
    scenes: ['婚礼仪式', '订婚宴', '重要晚宴'],
    outfitSuggestion: '适配缎面主纱、敬酒礼服与轻法式白裙。',
    craftHighlights: '透白渐变打底 · 天然淡水异形珍珠 · 全包边粘钻不勾头发',
    reproductionNotes: '备婚客人建议在婚礼前 2–3 天预约，可携带婚纱照片现场微调饰品密度。',
    galleryIndexes: [6, 0],
    coverHeight: 1200,
    serviceIndexes: [2, 3],
  },
  8: {
    designIdea: '用深浅三色细线交错叠画还原粗花呢编织纹理，搭配低饱和奶白底色更显轻盈。',
    style: '复古小香风',
    color: '奶白浅金',
    nailShape: '方圆甲',
    nailLength: '中短甲',
    suitableSkinTones: ['冷白皮', '自然肤色', '黄一白'],
    scenes: ['下午茶', '年会派对', '秋冬穿搭'],
    outfitSuggestion: '与粗花呢外套、珍珠耳饰及链条包天然契合。',
    craftHighlights: '全手绘粗花呢肌理 · 细金链与微珠点缀 · 局部哑光叠加高亮对比',
    reproductionNotes: '支持更换为粉白或黑白经典配色，手绘耗时较长请预留充足时间。',
    galleryIndexes: [7],
    coverHeight: 1180,
    serviceIndexes: [2],
  },
  9: {
    designIdea: '把冷调灰蓝调低饱和度并加入透感，既保留夏日海盐清爽又不显手黑。',
    style: '夏日清透',
    color: '海盐灰蓝',
    nailShape: '圆润甲',
    nailLength: '短甲',
    suitableSkinTones: ['冷白皮', '自然肤色'],
    scenes: ['海岛度假', '春夏日常', '户外旅行'],
    outfitSuggestion: '清爽白 T、亚麻衬衫与浅蓝牛仔皆可轻松驾驭。',
    craftHighlights: '低饱和海盐透蓝 · 极光玻璃纸内嵌 · 透明果冻包边流平',
    reproductionNotes: '短甲做玻璃纸渐变非常灵动，玻璃纸完全包埋在建构层内平滑不刮手。',
    galleryIndexes: [8],
    coverHeight: 1140,
    serviceIndexes: [2],
  },
  10: {
    designIdea: '针对原生甲床偏短或易断的客人，通过轻薄建构重塑修长甲型，再以极细金属银边收尾。',
    style: '建构塑形',
    color: '冰裸银边',
    nailShape: '芭蕾甲',
    nailLength: '长甲',
    suitableSkinTones: ['冷白皮', '自然肤色', '黄一白', '暖黄皮'],
    scenes: ['甲型矫正', '高级通勤', '时尚拍摄'],
    outfitSuggestion: '干练西装、极简针织或金属配饰造型都能大幅提升精致度。',
    craftHighlights: '无痛轻薄纸托延长 · C 弧与高点力学建构 · 镜面魔镜粉银边',
    reproductionNotes: '适合想改善扁平甲、扇形甲或经常断甲的客人，延长长度可现场定制。',
    galleryIndexes: [9],
    coverHeight: 1280,
    serviceIndexes: [2, 3],
  },
};

function buildBusinessHours() {
  return [1, 2, 3, 4, 5, 6, 0].map((weekday) => ({
    weekday,
    start: '10:00',
    end: '21:00',
    closed: false,
  }));
}

function buildDemoQuotePublicToken(seedKey: string): string {
  return crypto
    .createHash('sha256')
    .update(`onlynail_demo_quote_${seedKey}`)
    .digest('hex')
    .slice(0, 48);
}

function buildDemoSocialMedia() {
  return JSON.stringify({
    wechat: 'OnlyNail_Luna',
    protectWechat: false,
    xiaohongshu: {
      name: '林栖Luna·指尖美学',
      account: 'OnlyNail_Luna',
    },
    douyin: {
      name: '林栖Luna美甲手艺人',
      account: 'Luna_NailArt',
    },
    weibo: {
      name: '栖木美甲工作室',
      account: '@林栖Luna美甲',
    },
  });
}

function buildDemoShopGuidance(studioPhotos: string[]) {
  return {
    enabled: true,
    metro: {
      text: '地铁 2 号线 / 7 号线 / 14 号线静安寺站 1 号口出站，步行约 5 分钟至洋房院落入口，进院后乘电梯上 3 楼 302 室即达（官方演示指引）。',
      images: [studioPhotos[1]],
      blocks: [
        {
          id: 'metro_step_1',
          type: 'text',
          content: '① 地铁 2/7/14 号线静安寺站 1 号口出站，沿主路步行约 380 米。',
        },
        {
          id: 'metro_step_2',
          type: 'image',
          url: studioPhotos[1],
        },
        {
          id: 'metro_step_3',
          type: 'text',
          content: '② 进入洋房院落后右手边白色单元门乘电梯至 3 楼 302 室，按门铃即可。',
        },
      ],
    },
    bus: {
      text: '可乘坐 20 路、37 路至静安寺周边站点下车，步行约 2 分钟即达院落入口。',
      images: [],
      blocks: [
        {
          id: 'bus_step_1',
          type: 'text',
          content: '乘坐 20 路 / 37 路公交至静安寺站下车，过马路向西步行约 2 分钟即到。',
        },
      ],
    },
    driving: {
      text: '导航搜索静安寺周边商业地下停车场，停车后步行约 3 分钟可达工作室（官方演示地址，非真实营业点）。',
      images: [studioPhotos[0]],
      blocks: [
        {
          id: 'drive_step_1',
          type: 'text',
          content: '自驾可停至周边商业地下车库，步行约 3 分钟到达工作室。到店前 10 分钟可微信告知，为您提前备好茶饮。',
        },
        {
          id: 'drive_step_2',
          type: 'image',
          url: studioPhotos[0],
        },
      ],
    },
  };
}

export async function seedDemoTenant(
  prisma: PrismaService,
  options: {
    phone: string;
    name: string;
    shopName: string;
    invitationCode: string;
    prefix: string;
    demoClientId?: number;
  },
) {
  const passwordHash = await bcrypt.hash('OnlyNailDemo#2026', 10);
  const artistAvatarUrl = DEMO_CLIENTS[2].avatarUrl;
  const heroCoverUrl = '/uploads/demo-benchmark/hero-qimu-studio.jpg';
  const studioPhotos = [
    '/uploads/demo-benchmark/studio-table.jpg',
    '/uploads/demo-benchmark/studio-corner.jpg',
    '/uploads/demo-benchmark/hero-qimu-studio.jpg',
  ];
  const businessHours = buildBusinessHours();
  const serviceSchedule = JSON.stringify({
    businessHours,
  });
  const shopAddresses = JSON.stringify([
    {
      id: `${options.prefix}_shop_1`,
      name: options.shopName,
      province: '上海市',
      city: '上海市',
      district: '静安区',
      detailAddress: DEMO_SHOP_DETAIL_ADDRESS,
      address: DEMO_SHOP_FULL_ADDRESS,
      phone: options.phone,
      latitude: DEMO_SHOP_LAT,
      longitude: DEMO_SHOP_LNG,
      businessHours,
      photos: studioPhotos,
      qualifications: [
        { name: '日式一客一消毒操作规范认证', imageUrl: studioPhotos[2] },
        { name: 'OnlyNail 官方认证独立工作室', imageUrl: studioPhotos[0] },
      ],
      guidance: buildDemoShopGuidance(studioPhotos),
      enabled: true,
      bookingSelected: true,
      isDefault: true,
    },
  ]);

  const normalizedPhone = options.phone.startsWith('+86')
    ? options.phone.slice(3)
    : options.phone;
  await prisma.clientUser.updateMany({
    where: {
      phone: { in: [normalizedPhone, `+86${normalizedPhone}`] },
      status: { not: 'deleted' },
    },
    data: { status: 'deleted' },
  });

  const techByPhone = await prisma.technician.findUnique({
    where: { phone: options.phone },
  });
  const techByCode = await prisma.technician.findUnique({
    where: { invitationCode: options.invitationCode },
  });
  if (techByPhone && techByCode && techByCode.id !== techByPhone.id) {
    await prisma.technician.update({
      where: { id: techByCode.id },
      data: { invitationCode: null },
    });
  }
  let tech = techByPhone ?? techByCode;

  const techData = {
    name: options.name,
    phone: options.phone,
    passwordHash,
    status: 'active',
    isDemo: true,
    isVerified: true,
    verifiedAt: new Date('2026-11-01T00:00:00Z'),
    invitationCode: options.invitationCode,
    avatarUrl: artistAvatarUrl,
    coverImageUrl: heroCoverUrl,
    city: '上海',
    province: '上海',
    serviceArea: '静安区 / 徐汇区',
    bio: '6 年独立美甲主理人，擅长日系透色晕染、极简法式与本甲轻薄建构。坚持一对一预约制与不推销办卡，用专属甲型档案记住每一位客人的手感与喜好。',
    servicePhilosophy: '好美甲不是堆满饰品，而是让每一寸弧度贴合原生甲型，既耐看又保护本甲健康。',
    bookingNotes: DEMO_BOOKING_RULES,
    styleTags: JSON.stringify(['极简法式', '日系透色', '玻璃珠猫眼', '本甲建构']),
    socialMedia: buildDemoSocialMedia(),
    homeService: false,
    shopService: true,
    shopAddresses,
    serviceItems: JSON.stringify(DEMO_SERVICE_ITEMS),
    homeServiceRadius: 8,
    homeServicePricing: JSON.stringify([
      { minKm: 0, maxKm: 3, price: 30 },
      { minKm: 3, maxKm: 8, price: 60 },
    ]),
    serviceSchedule,
    dailyBookingLimit: 4,
    appointmentBufferMinutes: 30,
    concurrentSlotCapacity: 2,
    depositMode: 'none',
    depositValue: 0,
    quickBookingEnabled: true,
  };

  if (tech) {
    tech = await prisma.technician.update({
      where: { id: tech.id },
      data: {
        ...techData,
        tokenVersion: { increment: 1 },
      },
    });
  } else {
    tech = await prisma.technician.create({ data: techData });
  }

  // Clean existing tenant child records before re-seeding (respecting Restrict FK constraints)
  await prisma.message.deleteMany({ where: { conversation: { techId: tech.id } } });
  await prisma.conversation.deleteMany({ where: { techId: tech.id } });
  await prisma.bookingQuoteLine.deleteMany({ where: { bookingQuote: { technicianId: tech.id } } });
  await prisma.bookingQuote.deleteMany({ where: { technicianId: tech.id } });
  const existingReviews = await prisma.serviceReview.findMany({
    where: { technicianId: tech.id },
    select: { id: true },
  });
  if (existingReviews.length) {
    const reviewIds = existingReviews.map((r) => r.id);
    await prisma.publicationConsent.deleteMany({
      where: {
        OR: [
          { reviewId: { in: reviewIds } },
          { contentType: 'review_publication', contentId: { in: reviewIds } },
        ],
      },
    });
  }
  await prisma.technicianFeaturedComment.deleteMany({ where: { technicianId: tech.id } });
  await prisma.artistHomepageLike.deleteMany({ where: { technicianId: tech.id } });
  await prisma.artistHomepageFavorite.deleteMany({ where: { technicianId: tech.id } });
  await prisma.artistHomepageComment.deleteMany({ where: { technicianId: tech.id } });
  await prisma.technicianFollow.deleteMany({ where: { technicianId: tech.id } });
  await prisma.serviceReview.deleteMany({ where: { technicianId: tech.id } });
  await prisma.customerFollowUp.deleteMany({ where: { technicianId: tech.id } });
  await prisma.blockedTimeSlot.deleteMany({ where: { techId: tech.id } });
  await prisma.technicianNotice.deleteMany({ where: { technicianId: tech.id } });
  await prisma.technicianActivityBooking.deleteMany({ where: { technicianId: tech.id } });
  await prisma.technicianActivity.deleteMany({ where: { technicianId: tech.id } });
  await prisma.technicianQualification.deleteMany({ where: { technicianId: tech.id } });
  await prisma.brandProfile.deleteMany({ where: { technicianId: tech.id } });
  await prisma.serviceRecord.deleteMany({ where: { technicianId: tech.id } });
  await prisma.reviewInvitation.deleteMany({ where: { technicianId: tech.id } });
  await prisma.referralQualification.deleteMany({ where: { order: { technicianId: tech.id } } });
  await prisma.paymentOrder.deleteMany({
    where: {
      OR: [{ technicianId: tech.id }, { order: { technicianId: tech.id } }],
    },
  });
  await prisma.bookingTradeOrder.deleteMany({
    where: {
      OR: [{ technicianId: tech.id }, { booking: { technicianId: tech.id } }],
    },
  });
  await prisma.orderIntentWork.deleteMany({ where: { order: { technicianId: tech.id } } });
  await prisma.orderServiceLine.deleteMany({ where: { order: { technicianId: tech.id } } });
  await prisma.revenue.deleteMany({ where: { technicianId: tech.id } });
  await prisma.nailWork.updateMany({
    where: { techId: tech.id, sourceOrderId: { not: null } },
    data: { sourceOrderId: null },
  });
  await prisma.order.deleteMany({ where: { technicianId: tech.id } });
  await prisma.workPreparation.deleteMany({ where: { work: { techId: tech.id } } });
  await prisma.nailWorkServiceLine.deleteMany({ where: { work: { techId: tech.id } } });
  await prisma.nailWork.deleteMany({ where: { techId: tech.id } });
  await prisma.service.deleteMany({ where: { technicianId: tech.id } });
  await prisma.customer.deleteMany({ where: { technicianId: tech.id } });

  // 0. Ensure Demo unlimited subscription so visitors never hit free-tier quota limits
  const demoPlan = await prisma.subscriptionPlan.upsert({
    where: { code: 'demo_unlimited' },
    create: {
      code: 'demo_unlimited',
      name: '高级美甲师（演示版）',
      price: 0,
      billingCycle: 'free',
      maxCustomers: 999,
      maxMonthlyBookings: 999,
      maxWorks: 999,
      maxStorageBytes: 500 * 1024 * 1024,
      maxMarketingExports: 999,
      maxMonthlySms: 0,
      maxEmployees: 1,
      maxBookingPages: 5,
      targetStage: 'Demo 专用',
      description: '仅用于共享演示租户，不对外售卖',
      features: JSON.stringify([
        'customer_management',
        'booking',
        'works',
        'basic_insights',
        'branding',
        'repurchase_reminder',
      ]),
      status: 'inactive',
    },
    update: {},
  });
  await prisma.technicianSubscription.upsert({
    where: { technicianId: tech.id },
    create: {
      technicianId: tech.id,
      planId: demoPlan.id,
      status: 'active',
      startedAt: new Date('2026-11-01T00:00:00Z'),
    },
    update: {
      planId: demoPlan.id,
      status: 'active',
    },
  });

  // 1. Seed Service table rows matching DEMO_SERVICE_ITEMS
  const createdServices: Array<{ id: number; publicId: string; name: string; price: number; durationMinutes: number }> = [];
  for (const item of DEMO_SERVICE_ITEMS) {
    const svc = await prisma.service.create({
      data: {
        publicId: item.id,
        technicianId: tech.id,
        name: item.name,
        description: item.description,
        category: item.category,
        durationMinutes: item.durationMinutes,
        priceType: 'fixed',
        priceMinFen: item.price * 100,
        priceMaxFen: item.price * 100,
        isBookable: true,
        sortOrder: item.sortOrder,
      },
    });
    createdServices.push({
      id: svc.id,
      publicId: svc.publicId,
      name: svc.name,
      price: item.price,
      durationMinutes: item.durationMinutes,
    });
  }

  // 2. Seed 10 benchmark NailWorks with full public visibility, gallery, craft metadata & service lines
  const now = new Date();
  const createdWorks: Array<{ id: number; title: string }> = [];
  for (const work of SHOWCASE_WORKS) {
    const meta = BENCHMARK_WORK_META[work.sortOrder];
    const galleryUrls = (meta?.galleryIndexes || [work.sortOrder - 1])
      .map((idx) => SHOWCASE_WORKS[idx]?.coverUrl)
      .filter((url): url is string => Boolean(url));
    const serviceIndexes = meta?.serviceIndexes || [1];
    const primarySvc = createdServices[serviceIndexes[0]] || createdServices[0];
    const workServiceLines = serviceIndexes.map((idx, lineIdx) => {
      const svc = createdServices[idx] || createdServices[0];
      return {
        serviceId: svc.id,
        servicePublicIdSnapshot: svc.publicId,
        nameSnapshot: svc.name,
        unitPriceFen: svc.price * 100,
        durationMinutes: svc.durationMinutes,
        quantity: 1,
        subtotalFen: svc.price * 100,
        sortOrder: lineIdx + 1,
      };
    });
    const serviceSubtotalFen = workServiceLines.reduce((sum, l) => sum + l.subtotalFen, 0);
    const standardPriceFen = work.price * 100;
    const isFeatured = work.sortOrder <= 6;

    const w = await prisma.nailWork.create({
      data: {
        techId: tech.id,
        serviceId: primarySvc?.id,
        title: work.title,
        description: work.description,
        designIdea: meta?.designIdea || `预计耗时 ${work.durationMinutes} 分钟`,
        suitableScene: meta ? meta.scenes.join(' / ') : undefined,
        outfitSuggestion: meta?.outfitSuggestion,
        recommendationScore: 5,
        price: work.price,
        tags: JSON.stringify(
          meta ? [work.styleTag, meta.nailShape, meta.color] : [work.styleTag],
        ),
        images: JSON.stringify(galleryUrls.length ? galleryUrls : [work.coverUrl]),
        coverUrl: work.coverUrl,
        coverWidth: 900,
        coverHeight: meta?.coverHeight || 1200,
        visibilityScope: 'public',
        publicationStatus: 'approved',
        publishedAt: now,
        assetStatus: 'public',
        publicAuthorizationStatus: 'authorized',
        publicSortOrder: work.sortOrder,
        isVisible: true,
        isFeatured,
        isHomepageFeatured: isFeatured,
        heroSlot: work.sortOrder <= 3 ? work.sortOrder : null,
        sortOrder: work.sortOrder,
        viewCount: 120 + (11 - work.sortOrder) * 28,
        style: meta?.style || work.styleTag,
        color: meta?.color,
        nailShape: meta?.nailShape,
        nailLength: meta?.nailLength,
        suitableSkinTones: meta ? JSON.stringify(meta.suitableSkinTones) : undefined,
        scenes: meta ? JSON.stringify(meta.scenes) : undefined,
        productionMinutes: work.durationMinutes,
        craftHighlights: meta?.craftHighlights,
        priceDisplayPolicy: 'exact',
        referencePriceMinFen: standardPriceFen,
        referencePriceMaxFen: standardPriceFen,
        serviceSubtotalFen,
        standardPriceFen,
        totalDurationMinutes: work.durationMinutes,
        isReproducible: true,
        reproductionNotes: meta?.reproductionNotes,
        serviceLines: {
          create: workServiceLines,
        },
        ...(meta?.prep
          ? {
              preparation: {
                create: {
                  tools: meta.prep.tools,
                  materials: meta.prep.materials,
                  preparation: meta.prep.preparation,
                  steps: meta.prep.steps,
                  riskNotes: meta.prep.riskNotes,
                  estimatedMinutes: work.durationMinutes,
                  nailShape: meta.nailShape,
                  nailLength: meta.nailLength,
                  baseCondition: '健康本甲或轻度偏薄甲均可，敏感指缘需降速护理',
                  difficulty: meta.prep.difficulty,
                },
              },
            }
          : {}),
      },
    });
    createdWorks.push({ id: w.id, title: work.title });
  }

  // 3. Seed 6 fictional customers
  const createdCustomers: Array<{ id: number; name: string }> = [];
  for (const c of DEMO_CLIENTS) {
    const created = await prisma.customer.create({
      data: {
        technicianId: tech.id,
        name: c.name,
        phone: `${options.prefix}_${c.phone}`,
        avatarUrl: c.avatarUrl,
        tags: c.tags,
        notes: c.notes,
        completedServiceCount: 3,
        lifetimePaidAmount: 680,
      },
    });
    createdCustomers.push({ id: created.id, name: created.name });
  }

  // 4. Seed 8 orders across statuses + matching completed revenues
  const createdOrders: Array<{ id: number; status: string; title: string; customerId: number }> = [];
  for (const spec of DEMO_ORDERS_SPEC) {
    const start = new Date(now);
    start.setDate(start.getDate() + spec.dayOffset);
    start.setHours(spec.hour, 0, 0, 0);
    const end = new Date(start.getTime() + spec.durationHours * 3600 * 1000);
    const customer = createdCustomers[spec.clientIndex];
    const orderNo = `${options.prefix}_${spec.suffix}`;

    const order = await prisma.order.create({
      data: {
        orderNo,
        technicianId: tech.id,
        customerId: customer.id,
        clientUserId: spec.clientIndex === 0 ? options.demoClientId : undefined,
        customTitle: spec.title,
        customDescription: spec.remark,
        serviceType: spec.serviceType,
        status: spec.status,
        quotePrice: spec.price,
        depositAmount: 0,
        startTime: start,
        endTime: end,
        address: spec.serviceType === 'shop' ? DEMO_SHOP_FULL_ADDRESS : spec.address,
        remark: spec.remark,
      },
    });
    createdOrders.push({ id: order.id, status: spec.status, title: spec.title, customerId: customer.id });

    if (spec.status === 'completed') {
      await prisma.revenue.create({
        data: {
          revenueNo: `REV_${orderNo}`,
          technicianId: tech.id,
          customerId: customer.id,
          orderId: order.id,
          amount: spec.price,
          status: 'confirmed',
          recognizedAt: end,
        },
      });
    }
  }

  // 5. Seed 3 benchmark BookingQuotes (快捷报价记录) with 48-char hex publicTokens, rules & reference images
  const quoteExpiresAt = new Date(now.getTime() + 48 * 3600 * 1000);
  const confirmedOrderForQuote = createdOrders.find((o) => o.status === 'confirmed');
  const quoteSpecs = [
    {
      suffix: 'Q01',
      status: 'issued',
      clientName: '小林（演示）',
      requirement: '想要「月光猫眼极简法式」，左手有旧胶需要温和本甲卸除，偏好短圆杏仁甲。',
      referenceImages: [SHOWCASE_WORKS[0].coverUrl, SHOWCASE_WORKS[3].coverUrl],
      serviceIndexes: [2, 0],
      discountAmountFen: 2000,
      customerId: createdCustomers[0]?.id,
      orderId: undefined as number | undefined,
    },
    {
      suffix: 'Q02',
      status: 'accepted_pending_schedule',
      clientName: '苏苏（演示）',
      requirement: '「清冷冰透碎钻水波纹」搭配全手轻量延长，周六下午到店。',
      referenceImages: [SHOWCASE_WORKS[2].coverUrl],
      serviceIndexes: [2, 3],
      discountAmountFen: 0,
      customerId: createdCustomers[1]?.id,
      orderId: undefined as number | undefined,
    },
    {
      suffix: 'Q03',
      status: 'booked',
      clientName: '阿茶（演示）',
      requirement: '「极简雾面燕麦纯色」+ 前置修型护理，工作常敲键盘保留 2mm 短甲。',
      referenceImages: [SHOWCASE_WORKS[4].coverUrl],
      serviceIndexes: [1, 0],
      discountAmountFen: 0,
      customerId: createdCustomers[2]?.id,
      orderId: confirmedOrderForQuote?.id,
    },
  ];
  for (const q of quoteSpecs) {
    const lines = q.serviceIndexes.map((idx, i) => {
      const svc = createdServices[idx] || createdServices[0];
      return {
        lineType: 'service',
        serviceId: svc.id,
        servicePublicIdSnapshot: svc.publicId,
        nameSnapshot: svc.name,
        unitPriceFen: svc.price * 100,
        durationMinutes: svc.durationMinutes,
        quantity: 1,
        subtotalFen: svc.price * 100,
        sortOrder: i + 1,
      };
    });
    const subtotalFen = lines.reduce((sum, l) => sum + l.subtotalFen, 0);
    const discountFen = Math.min(q.discountAmountFen, subtotalFen);
    const finalPriceFen = subtotalFen - discountFen;
    const totalMins = lines.reduce((sum, l) => sum + l.durationMinutes, 0);
    await prisma.bookingQuote.create({
      data: {
        quoteNo: `${options.prefix}_${q.suffix}`,
        publicToken: buildDemoQuotePublicToken(`${options.prefix}_${q.suffix}`),
        technicianId: tech.id,
        clientUserId: options.demoClientId,
        customerId: q.customerId,
        orderId: q.orderId,
        status: q.status,
        clientName: q.clientName,
        requirement: q.requirement,
        referenceImages: JSON.stringify(q.referenceImages),
        serviceType: '到店美甲',
        technicianNameSnapshot: options.name,
        technicianAvatarSnapshot: artistAvatarUrl,
        invitationCodeSnapshot: options.invitationCode,
        shopNameSnapshot: options.shopName,
        shopAddressSnapshot: DEMO_SHOP_FULL_ADDRESS,
        shopLatitudeSnapshot: DEMO_SHOP_LAT,
        shopLongitudeSnapshot: DEMO_SHOP_LNG,
        bookingRulesSnapshot: DEMO_BOOKING_RULES,
        serviceSubtotalFen: subtotalFen,
        surchargeSubtotalFen: 0,
        discountAmountFen: discountFen,
        finalPriceFen,
        totalDurationMinutes: totalMins,
        expiresAt: quoteExpiresAt,
        viewedAt: now,
        acceptedAt: q.status !== 'issued' ? now : null,
        bookedAt: q.status === 'booked' ? now : null,
        lines: { create: lines },
      },
    });
  }

  // 6. Seed CustomerFollowUp (客户跟进与做甲档案记录)
  for (let i = 0; i < 3; i++) {
    const cust = createdCustomers[i];
    if (!cust) continue;
    await prisma.customerFollowUp.create({
      data: {
        customerId: cust.id,
        technicianId: tech.id,
        content:
          i === 0
            ? '【演示档案】左手中指游离缘偏短，本次已做好轻薄建构，建议 21 天后回店卸除重做。'
            : i === 1
              ? '【演示档案】客户反馈玻璃珠猫眼光泽持久度很好，下次可推荐新色号。'
              : '【演示档案】指缘偏干燥，服务后涂抹无香型指缘油，客户体验满意。',
        plannedAt: new Date(now.getTime() + (i + 7) * 24 * 3600 * 1000),
        status: i === 2 ? 'completed' : 'pending',
        completedAt: i === 2 ? now : null,
        relatedOrderId: createdOrders[i]?.id,
        relatedWorkId: createdWorks[i]?.id,
        nailProjects: SHOWCASE_WORKS[i]?.title,
        materials: '日式高透底胶 · 环保可卸色胶',
        tools: '前置护理圆头磨头（低转速）',
      },
    });
  }

  // 7. Seed ServiceReview + TechnicianFeaturedComment + PublicationConsent + Homepage Interactions
  const featuredReviewIds: number[] = [];
  if (options.demoClientId) {
    const completedOrders = createdOrders.filter((o) => o.status === 'completed').slice(0, 3);
    const reviewContents = [
      '修型非常细致，前置去死皮完全没有不适感，本甲建构弧度自然通透，已经坚持三周零起翘！',
      '玻璃珠猫眼吸光特别温柔显白，全程一对一安静不推销，工作室采光也很舒服，下次还会约～',
      '发参考图后十秒就收到了明细报价单，到店实做还原度超高，连我上次指缘敏感的习惯都记得！',
    ];
    const replyContents = [
      '谢谢认可，下次回来提前告诉我，继续给你留好低敏底胶与专属弧度～',
      '喜欢就好！下个月秋冬季新色到店再发你试色图参考～',
      '专属档案就是为了让你每次来都省心，祝这周工作顺利呀～',
    ];
    for (let i = 0; i < completedOrders.length; i++) {
      const review = await prisma.serviceReview.create({
        data: {
          orderId: completedOrders[i].id,
          clientUserId: options.demoClientId,
          technicianId: tech.id,
          rating: 5,
          content: reviewContents[i],
          verificationSource: 'completed_order',
          moderationStatus: 'approved',
          publicationStatus: 'public',
          technicianReply: replyContents[i],
          repliedAt: now,
        },
      });
      featuredReviewIds.push(review.id);

      await prisma.technicianFeaturedComment.create({
        data: {
          technicianId: tech.id,
          commentId: review.id,
          sortOrder: i + 1,
        },
      });

      await prisma.publicationConsent.create({
        data: {
          clientUserId: options.demoClientId,
          customerId: completedOrders[i].customerId,
          contentType: 'review_publication',
          contentId: review.id,
          reviewId: review.id,
          displayIdentity: 'nickname',
          displayName: '小林',
          acquisitionMethod: 'order_review',
          grantedAt: now,
        },
      });
    }

    await prisma.artistHomepageLike.create({
      data: { clientUserId: options.demoClientId, technicianId: tech.id },
    });
    await prisma.artistHomepageFavorite.create({
      data: { clientUserId: options.demoClientId, technicianId: tech.id },
    });
    await prisma.artistHomepageComment.create({
      data: {
        clientUserId: options.demoClientId,
        technicianId: tech.id,
        content: '月光猫眼极简法式实拍比样图还清透，已经推荐给闺蜜一起预约啦！',
        isPinned: true,
      },
    });
    await prisma.technicianFollow.create({
      data: { clientUserId: options.demoClientId, technicianId: tech.id },
    });

    // 8. Seed Conversation & Messages (模拟沟通消息)
    const conv = await prisma.conversation.create({
      data: {
        clientId: options.demoClientId,
        techId: tech.id,
        lastMessage: '好的，已经帮您标注“左手中指敏感、不涂有香护手霜”，周六见！',
        lastMessageAt: now,
      },
    });
    await prisma.message.createMany({
      data: [
        {
          conversationId: conv.id,
          senderType: 'client',
          senderId: options.demoClientId,
          receiverType: 'technician',
          receiverId: tech.id,
          messageType: 'text',
          content: 'Luna 老师，想约这周六下午做“月光猫眼极简法式”，请问需要卸甲大概一共多久？',
          isRead: true,
        },
        {
          conversationId: conv.id,
          senderType: 'technician',
          senderId: tech.id,
          receiverType: 'client',
          receiverId: options.demoClientId,
          messageType: 'text',
          content: '含温和本甲卸除+前置修型一共约 120 分钟，已发一份明细报价单给您确认～',
          isRead: true,
        },
        {
          conversationId: conv.id,
          senderType: 'technician',
          senderId: tech.id,
          receiverType: 'client',
          receiverId: options.demoClientId,
          messageType: 'text',
          content: '好的，已经帮您标注“左手中指敏感、不涂有香护手霜”，周六见！',
          isRead: false,
        },
      ],
    });
  }

  // 9. Seed TechnicianNotice & TechnicianActivity (主页公告与活动)
  await prisma.technicianNotice.createMany({
    data: [
      {
        technicianId: tech.id,
        title: '本月预约开放说明（演示公告）',
        content: '工作室采用一对一全预约制，每天最多接待 4 位客人，保证每双手都有充足修型与建构时间。',
        status: 'published',
        publishedAt: now,
        coveredCount: 6,
      },
      {
        technicianId: tech.id,
        title: '秋冬季新品胶色已上新（演示公告）',
        content: '新增 12 支日系低饱和透色与玻璃珠猫眼，欢迎在作品集挑选参考图发我秒级报价。',
        status: 'published',
        publishedAt: now,
        coveredCount: 6,
      },
    ],
  });
  await prisma.technicianActivity.create({
    data: {
      technicianId: tech.id,
      activityType: 'promo',
      title: '新客首次体验 · 免费升级本甲轻量建构（演示活动）',
      coverUrl: heroCoverUrl,
      recommendToHero: true,
      contentBlocks: JSON.stringify([
        { type: 'text', title: '活动福利', content: '首次预约任意纯色或设计款，免费升级日式轻薄建构塑形，提升持久度与指尖光泽。' },
        { type: 'image', url: SHOWCASE_WORKS[0].coverUrl, caption: '月光猫眼极简法式实拍效果' },
      ]),
      status: 'active',
      startTime: new Date(now.getTime() - 3 * 24 * 3600 * 1000),
      endTime: new Date(now.getTime() + 30 * 24 * 3600 * 1000),
      publishedAt: now,
      viewCount: 86,
    },
  });

  const handModelActivity = await prisma.technicianActivity.create({
    data: {
      technicianId: tech.id,
      activityType: 'hand_model',
      modelConfig: JSON.stringify({
        feeType: 'material',
        materialFee: 69,
        quota: 5,
        durationMinutes: 120,
        requirements: '本甲健康无破损、甲床修长优先，可配合自然光拍图留底（演示招募）',
        requireHandPhoto: true,
      }),
      title: '冬日极简法式与玻璃珠猫眼 · 限量手模特邀（演示）',
      coverUrl: SHOWCASE_WORKS[0].coverUrl,
      recommendToHero: true,
      contentBlocks: JSON.stringify([
        { type: 'text', title: '招募说明', content: '用于本季新作样片拍摄，款式将在「月光猫眼极简法式」「日系透色晕染琥珀」中结合手型现场定制，仅收基础材料费 ¥69。' },
        { type: 'image', url: SHOWCASE_WORKS[1].coverUrl, caption: '日系透色晕染琥珀参考样片' },
      ]),
      status: 'active',
      startTime: new Date(now.getTime() - 2 * 24 * 3600 * 1000),
      endTime: new Date(now.getTime() + 21 * 24 * 3600 * 1000),
      publishedAt: now,
      viewCount: 142,
    },
  });

  const formatDay = (offset: number) => {
    const d = new Date(now.getTime() + offset * 24 * 3600 * 1000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  await prisma.technicianActivityBooking.createMany({
    data: [
      {
        activityId: handModelActivity.id,
        technicianId: tech.id,
        clientName: '林小鹿（演示）',
        clientPhone: `${options.prefix}_19900000201`,
        preferredDate: formatDay(2),
        note: `微信号：xiaolu_nail\n本甲修长无卸甲需求，周末全天方便配合拍图\n[[HAND_PHOTOS:${JSON.stringify([SHOWCASE_WORKS[3].coverUrl, SHOWCASE_WORKS[0].coverUrl])}]]`,
        status: 'pending',
      },
      {
        activityId: handModelActivity.id,
        technicianId: tech.id,
        clientName: '周温言（演示）',
        clientPhone: `${options.prefix}_19900000202`,
        preferredDate: formatDay(3),
        note: `微信号：wenyan_09\n偏爱清冷裸透风，已入选待约具体到店时段\n[[HAND_PHOTOS:${JSON.stringify([SHOWCASE_WORKS[2].coverUrl])}]]`,
        status: 'confirmed',
      },
      {
        activityId: handModelActivity.id,
        technicianId: tech.id,
        clientName: '沈安安（演示）',
        clientPhone: `${options.prefix}_19900000203`,
        preferredDate: formatDay(4),
        note: `微信号：anan_hz\n自然本甲、肤色偏白，工作日晚上可约\n[[HAND_PHOTOS:${JSON.stringify([SHOWCASE_WORKS[1].coverUrl])}]]`,
        status: 'pending',
      },
    ],
  });

  await prisma.technicianActivity.create({
    data: {
      technicianId: tech.id,
      activityType: 'promo',
      title: '春节美甲早鸟档期预热（草稿示例）',
      coverUrl: SHOWCASE_WORKS[6].coverUrl,
      recommendToHero: false,
      contentBlocks: JSON.stringify([
        { type: 'text', title: '早鸟说明', content: '提前锁定节前黄金时段，赠送精致指缘养护一次。' },
      ]),
      status: 'draft',
      startTime: new Date(now.getTime() + 7 * 24 * 3600 * 1000),
      endTime: new Date(now.getTime() + 40 * 24 * 3600 * 1000),
      viewCount: 0,
    },
  });

  // 10. Seed BlockedTimeSlot (日程锁定时段)
  const blockStart = new Date(now);
  blockStart.setDate(blockStart.getDate() + 2);
  blockStart.setHours(13, 0, 0, 0);
  const blockEnd = new Date(blockStart.getTime() + 90 * 60 * 1000);
  await prisma.blockedTimeSlot.create({
    data: {
      techId: tech.id,
      startTime: blockStart,
      endTime: blockEnd,
      reason: '午休与器材消毒保留时段（演示锁定）',
    },
  });

  // 11. Seed official BrandProfile, Qualifications, Environment Photos & FAQs for Artist Homepage
  await prisma.technicianQualification.createMany({
    data: [
      {
        technicianId: tech.id,
        type: 'certification',
        title: 'OnlyNail 高级美甲师认证',
        detail: '完成日系前置护理、本甲建构及一对一私域服务流程认证',
        organization: 'OnlyNail 独立手艺人认证体系',
        year: 2026,
        isVerified: true,
        sortOrder: 1,
      },
      {
        technicianId: tech.id,
        type: 'certificate',
        title: '日本 JNEC / 日系凝胶美甲专业技能认证',
        detail: '专注自然本甲养护、轻薄建构塑形与低饱和晕染工艺',
        organization: '日系美甲专业技能认证中心',
        year: 2024,
        isVerified: true,
        sortOrder: 2,
      },
      {
        technicianId: tech.id,
        type: 'award',
        title: '亚洲极简美学美甲设计精选作品奖',
        detail: '以低饱和透色法式与原生甲床建构获得评审团推荐',
        organization: '上海独立美甲艺术展',
        year: 2023,
        isVerified: true,
        sortOrder: 3,
      },
    ],
  });

  await prisma.brandProfile.create({
    data: {
      technicianId: tech.id,
      brandName: options.shopName,
      tagline: '专注一对一安静预约制 · 用专属甲型档案记住每一双手的质感',
      heroImageUrl: heroCoverUrl,
      experienceYears: 6,
      specialties: JSON.stringify(['极简法式', '日系透色', '玻璃珠猫眼', '本甲建构']),
      certificationTitle: '高级美甲师',
      featuredReviewIds: JSON.stringify(featuredReviewIds),
      featuredServiceIds: JSON.stringify(createdServices.map((s) => s.publicId)),
      city: '上海',
      publicServiceArea: '静安区 / 徐汇区',
      artistIntroduction:
        '6 年独立美甲主理人，坚持一对一预约制、不推销办卡、不拼桌赶工。每次服务前都会根据客人的甲床比例、指缘状态与日常用甲习惯定制款式与建构方案，并沉淀进专属客户档案。',
      aestheticPhilosophy:
        '好美甲不是把甲面堆满饰品，而是让每一寸弧度贴合原生甲型，既耐看又保护本甲健康。',
      transportationNotes: '地铁 2 / 7 / 14 号线静安寺站 1 号口步行约 5 分钟',
      hygieneStandards: '一客一换一次性护理工具，金属推剪经高温高压与紫外线双重消毒。',
      materialStandards: '全线采用日本及韩国进口环保可卸底胶与色胶，低敏无刺鼻气味。',
      allergyNotice: '若对光照热感、含酸底胶或香精护手霜敏感，预约时可在档案中提前标注避坑。',
      latePolicy: '为保证每位客人的完整操作时长，迟到 15 分钟以上请提前沟通改期。',
      cancellationPolicy: '预约确认后如需改期，请至少提前 12 小时在小程序内告知。',
      aftercarePolicy: '提供 7 天内非人为磕碰免费补甲，并附 21 天科学卸甲提醒。',
      timeline: JSON.stringify([
        { year: '2026', description: '入驻 OnlyNail 独立美甲师工作台，推行数字化客户档案与 10 秒透明报价' },
        { year: '2023', description: '主理静安洋房一对一预约制工作室，专注日系透色与本甲建构护理' },
        { year: '2020', description: '系统进修日式前置护理、手绘极细法式与甲型力学塑形' },
      ]),
      exclusiveServiceNote: '全预约制一对一安静空间，全程无推销，支持发图 10 秒透明核价。',
      privacyNote: '您的甲型偏好与忌口注意事项仅用于专属服务档案，严格保密。',
      serviceProcess: JSON.stringify([
        { step: 1, title: '发图询价', description: '发送心仪款式图，10 秒收到明细报价与耗时预估' },
        { step: 2, title: '档案避坑', description: '系统自动提示您的甲型偏好、敏感部位与历史用胶' },
        { step: 3, title: '一对一精修', description: '温和前置去死皮 + 本甲轻量建构 + 精致上色' },
        { step: 4, title: '美甲沉淀', description: '完成后记录本次配方与复购养护周期，下次直接复刻' },
      ]),
      featuredShopKey: `${options.shopName}||${DEMO_SHOP_DETAIL_ADDRESS}`,
      shareTitle: `${options.name} · 专属作品橱窗与透明报价`,
      shareDescription: '查看精选原创作品、透明明细报价与一对一预约档期',
      shareCoverUrl: heroCoverUrl,
      publicationStatus: 'published',
      publishedAt: now,
      environmentPhotos: {
        create: [
          {
            imageUrl: studioPhotos[0],
            caption: '一对一独立操作台与自然采光窗景',
            sceneTag: '工作室',
            sortOrder: 1,
          },
          {
            imageUrl: studioPhotos[1],
            caption: '日系色板陈列与紫外线消毒护理区',
            sceneTag: '色板消毒区',
            sortOrder: 2,
          },
          {
            imageUrl: studioPhotos[2],
            caption: '栖木美甲工作室品牌空间墙',
            sceneTag: '品牌墙',
            sortOrder: 3,
          },
        ],
      },
      faqs: {
        create: [
          {
            question: '做一次美甲大概需要预留多久？',
            answer: '纯色及基础款约 60–75 分钟，含卸甲或复杂手绘设计款约 90–135 分钟，具体会在报价单中写明。',
            sortOrder: 1,
          },
          {
            question: '没有想好具体款式可以先预约吗？',
            answer: '可以的，可以先发几张喜欢的风格参考图，我会在报价单里帮您搭配好色系与预算范围。',
            sortOrder: 2,
          },
          {
            question: '本甲偏薄或经常敲键盘适合做什么款式？',
            answer: '推荐短方圆或短杏仁甲型搭配轻薄建构流平，既能保护原生甲不易折断，又不会影响日常打字。',
            sortOrder: 3,
          },
        ],
      },
    },
  });

  if (options.demoClientId) {
    await prisma.clientTechBinding.upsert({
      where: {
        clientId_techId: {
          clientId: options.demoClientId,
          techId: tech.id,
        },
      },
      create: {
        clientId: options.demoClientId,
        techId: tech.id,
        inviteCode: options.invitationCode,
        bindSource: 'demo',
        isDefault: options.prefix === 'DEMO',
        status: 'active',
      },
      update: {
        inviteCode: options.invitationCode,
        status: 'active',
        ...(options.prefix === 'DEMO' ? { isDefault: true } : {}),
      },
    });
  }

  return tech;
}

export async function ensureDemoClientUser(prisma: PrismaService) {
  const normalizedClientPhone = DEMO_CLIENT_PHONE.startsWith('+86')
    ? DEMO_CLIENT_PHONE.slice(3)
    : DEMO_CLIENT_PHONE;
  await prisma.technician.updateMany({
    where: {
      phone: { in: [normalizedClientPhone, `+86${normalizedClientPhone}`] },
      status: { not: 'deleted' },
    },
    data: { status: 'deleted' },
  });
  const passwordHash = await bcrypt.hash('OnlyNailDemoClient#2026', 10);
  const existing = await prisma.clientUser.findUnique({
    where: { phone: DEMO_CLIENT_PHONE },
  });
  if (existing) {
    return prisma.clientUser.update({
      where: { id: existing.id },
      data: {
        nickname: '小林（演示访客）',
        isDemo: true,
        status: 'active',
        avatarUrl: DEMO_CLIENTS[0].avatarUrl,
        city: '上海',
      },
    });
  }
  return prisma.clientUser.create({
    data: {
      phone: DEMO_CLIENT_PHONE,
      nickname: '小林（演示访客）',
      passwordHash,
      isDemo: true,
      status: 'active',
      avatarUrl: DEMO_CLIENTS[0].avatarUrl,
      city: '上海',
    },
  });
}
