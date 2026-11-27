const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const { parseWorkScene } = require('../utils/work-share-scene');
const token = 'ab'.repeat(24);
const pagesRoot = path.join(__dirname, '../pages/client');
assert(!fs.readFileSync(path.join(pagesRoot, 'home/index.wxml'), 'utf8').includes('asset-section'), '首页不再堆叠旧记录和修图入口');
assert(fs.readFileSync(path.join(pagesRoot, 'profile/index.wxml'), 'utf8').includes('navigateToArchive'), '历史记录仍可从我的访问');
let legacyPage, legacyDestination;
vm.runInNewContext(fs.readFileSync(path.join(pagesRoot, 'ai-photo/index.js'), 'utf8'), {
  Page: page => { legacyPage = page; }, wx: { redirectTo: ({ url }) => { legacyDestination = url; } }
});
legacyPage.onLoad({ source: 'https://private.example/photo.jpg' });
assert.equal(legacyDestination, '/pages/client/beauty-archive/index', '旧照片URL不能转成公开分享授权');
assert.deepEqual(parseWorkScene(Buffer.from(token, 'hex').toString('base64url')), { shareToken: token });
assert.deepEqual(parseWorkScene('w123'), { id: '123' });
for (const invalid of ['', '%', 'w0', 'w-1', 'source=http://private']) assert.equal(parseWorkScene(invalid), null);

const file = path.join(__dirname, '../components/work-share-poster/index.js');
const posterSource = fs.readFileSync(file, 'utf8');
const profileSource = fs.readFileSync(path.join(__dirname, '../pages/technician/profile-settings/index.js'), 'utf8');
const profileTemplate = fs.readFileSync(path.join(__dirname, '../pages/technician/profile-settings/index.wxml'), 'utf8');
assert(posterSource.includes("'/static/onlynail-wordmark.jpg'"), '海报必须使用项目品牌标识');
assert(/if \(socialMedia\.wechatQrCodeUrl\)/.test(posterSource), '个人微信二维码必须按配置条件展示');
assert(profileSource.includes('chooseWechatQrCode') && profileTemplate.includes('个人微信二维码'), '个人资料必须提供微信二维码配置入口');
let component, codeFails = false, saveFails = false, saveFailsAuth = false, imageFails = false, saves = 0;
let codeCalls = 0, fileWrites = 0, settingsOpened = 0;
const drawCalls = [];
const labels = [];
const events = [];
let clipboardData = '';
const wx = {
  env: { USER_DATA_PATH: '/test' },
  getImageInfo: async ({ src }) => {
    if (imageFails && src.includes('missing')) throw new Error('图片加载失败');
    if (src.includes('wordmark')) return { path: '/brand-logo', width: 900, height: 320 };
    if (src.includes('wechat-qr')) return { path: '/wechat-qr', width: 800, height: 800 };
    return { path: '/photo', width: 600, height: 800 };
  },
  getFileSystemManager: () => ({ writeFile: o => { fileWrites++; o.success(); }, unlink() {} }),
  createCanvasContext: () => ({ setFillStyle() {}, fillRect() {}, setFontSize() {},
    save() {}, restore() {}, beginPath() {}, moveTo() {}, arcTo() {}, closePath() {}, clip() {}, arc() {}, fill() {},
    drawImage(...args) { drawCalls.push(args); }, measureText: text => ({ width: text.length * 20 }),
    fillText: text => labels.push(text), draw: (_, done) => done() }),
  canvasToTempFilePath: o => o.success({ tempFilePath: '/poster' }),
  saveImageToPhotosAlbum: async () => { if (saveFails) throw new Error(saveFailsAuth ? 'auth deny' : '相册拒绝'); saves++; },
  showModal: async () => ({ confirm: true }),
  openSetting: () => { settingsOpened++; },
  showToast() {},
  setClipboardData: async ({ data }) => { clipboardData = data; },
  showLoading() {},
  hideLoading() {}
};
const api = { public: { works: {
  detail: async () => ({ id: 7, title: '作品', coverUrl: '/cover', technician: { id: 7, name: '美甲师', socialMedia: { wechatQrCodeUrl: '/wechat-qr' } }, shops: [{ name: '工作室' }] }),
  shareCode: async id => { codeCalls++; assert.equal(id, 7); if (codeFails) throw new Error('码失败'); return { imageBase64: 'image' }; }
} } };
vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
  Component: c => { component = c; }, wx, require: name => name.includes('services/api') ? api : name.includes('conversion-tracking') ? { trackConversion: event => events.push(event) } : createRequire(file)(name), console
});
const instance = { ...component.methods, properties: { sharePath: '/pages/client/public-work/index?id=7' },
  data: { busy: false, shareToken: '' }, setData(d) { Object.assign(this.data, d); } };
(async () => {
  await instance.savePoster();
  assert.equal(saves, 1);
  assert.equal(drawCalls.length, 4, '必须包含品牌标识、作品、小程序码与已配置的个人微信二维码');
  assert(drawCalls.some(args => args[0] === '/brand-logo'), '海报必须绘制项目品牌标识');
  assert(drawCalls.some(args => args[0] === '/wechat-qr'), '配置个人微信二维码时必须绘制');
  const photoDraw = drawCalls.find(args => args.length === 9);
  assert(photoDraw, '作品图必须使用源区域裁切，不能直接拉伸到固定尺寸');
  assert.equal(photoDraw[5], 40);
  assert.equal(photoDraw[6], 76);
  assert.equal(photoDraw[7], 520);
  assert.equal(photoDraw[8], 420);
  assert(Math.abs((photoDraw[3] / photoDraw[4]) - (520 / 420)) < 0.0001, '源裁切区域与海报图片区域必须保持相同比例');
  assert(labels.includes('美甲师') && labels.includes('工作室'));
  codeFails = true;
  await instance.savePoster();
  assert.equal(saves, 1, '小程序码失败不能保存无效海报');
  assert.equal(events.length, 2, '分别记录生成和保存成功');
  assert.equal(events[0].eventType, 'poster_generated');
  assert.equal(events[1].eventType, 'poster_saved');
  assert.equal(instance.data.busy, false);
  codeFails = false;
  saveFails = true;
  await instance.savePoster();
  assert.equal(saves, 1, '相册拒绝不视为保存成功');
  assert.equal(events.length, 3);
  assert.equal(events[2].eventType, 'poster_generated', '相册拒绝仍保留实际生成事件');
  assert.equal(instance.data.busy, false, '保存失败后允许重试');
  instance.data.busy = true;
  await instance.savePoster();
  assert.equal(saves, 1, '防止重复生成');

  // 测试朋友圈文案复制
  instance.data.busy = false;
  await instance.copyCaption();
  assert(clipboardData.includes('美甲师') && clipboardData.includes('作品'), '朋友圈文案应包含作品与美甲师');

  // 测试小红书种草文案复制
  await instance.copyXhsNote();
  assert(clipboardData.includes('#美甲') && clipboardData.includes('美甲师'), '小红书文案应包含美甲灵感标签与美甲师');
  assert(events.some(e => e.channel === 'xiaohongshu' && e.eventType === 'work_share_intent'), '记录小红书分享意向事件');

  // 测试小红书原图保存
  const initialSaves = saves;
  saveFails = false;
  await instance.saveWorkImages();
  assert(saves > initialSaves, '原图应保存到相册');
  assert(events.some(e => e.channel === 'xiaohongshu_export_images'), '记录小红书原图导出事件');

  // 四类无码海报只能使用公开白名单，不取码、不写码文件、不绘制交互内容。
  const codeCallsBeforeClean = codeCalls;
  const writesBeforeClean = fileWrites;
  const forbiddenLabels = ['更多推荐作品', '查看全部', '进入主页', '预约同款', '导航到店', '确认预约', '分享'];
  const assertCleanLabels = start => {
    const current = labels.slice(start).join('|');
    forbiddenLabels.forEach(text => assert(!current.includes(text), `无码海报不得包含交互文案：${text}`));
  };

  instance.properties = {
    shareType: 'work',
    work: {
      id: 7,
      title: '极简法式作品',
      description: '公开作品介绍'.repeat(80),
      designIdea: '公开设计思路',
      outfitSuggestion: '适合日常穿搭',
      tags: ['法式', '极简'],
      standardPriceFen: 19900,
      totalDurationMinutes: 90,
      technician: { id: 7, name: '公开美甲师', avatarUrl: '/avatar' },
      serviceLines: [{ name: '手部护理', subtotalFen: 9900, durationMinutes: 30 }],
      preparation: { tools: '内部工具不得导出' },
      recommendedWorks: [{ title: '更多推荐作品', coverUrl: '/recommend' }]
    },
    imageUrls: ['/work-cover'],
    shopInfo: { name: '公开工作室', address: '公开地址', hoursSummary: '每天 10:00–21:00' }
  };
  instance.data.busy = false;
  const cleanWork = await instance.buildCleanPosterData();
  const cleanWorkJson = JSON.stringify(cleanWork);
  assert(!cleanWorkJson.includes('内部工具不得导出') && !cleanWorkJson.includes('更多推荐作品'), '作品内部方案和推荐作品不得进入海报模型');
  let labelStart = labels.length;
  await instance.openCleanExport();
  assert.equal(instance.data.showCleanPreview, true, '生成后先展示预览');
  assert.equal(instance.data.cleanPosterPath, '/poster');
  assertCleanLabels(labelStart);

  saveFails = false;
  const cleanSaves = saves;
  await instance.saveCleanPoster();
  assert.equal(saves, cleanSaves + 1, '确认后保存无码海报');
  saveFails = true;
  saveFailsAuth = true;
  await instance.saveCleanPoster();
  assert.equal(settingsOpened, 1, '相册授权拒绝后允许去设置');
  assert.equal(instance.data.busy, false, '授权失败后允许重试');
  saveFails = false;
  saveFailsAuth = false;

  instance.properties = {
    shareType: 'artist',
    artist: { id: 7, name: '主页美甲师', avatarUrl: '/artist-avatar', city: '上海', experienceYears: 8, bio: '公开品牌简介', phone: '私人电话', socialMedia: { wechatQrCodeUrl: '/private-qr' } },
    works: [1, 2, 3, 4].map(id => ({ title: `代表作${id}`, coverUrl: `/work-${id}` })),
    coverUrl: '/artist-cover',
    brandIntroduction: '公开品牌简介'
  };
  const cleanArtist = await instance.buildCleanPosterData();
  assert.equal(cleanArtist.works.length, 3, '主页海报最多展示三个代表作品');
  assert(!JSON.stringify(cleanArtist).includes('私人电话') && !JSON.stringify(cleanArtist).includes('private-qr'), '主页海报不得包含私人联系方式');
  labelStart = labels.length;
  await instance.generateCleanPoster();
  assertCleanLabels(labelStart);

  instance.properties = {
    shareType: 'shop',
    shop: { techId: 7, name: '公开店铺', address: '公开店铺地址', hoursSummary: '每天 10:00–21:00', coverUrl: '/shop-cover', technicianName: '店铺美甲师', technicianAvatar: '/shop-avatar', technicianBio: '公开店铺简介', phone: '店铺私人电话' }
  };
  assert(!JSON.stringify(await instance.buildCleanPosterData()).includes('店铺私人电话'), '店铺海报不得包含电话');
  labelStart = labels.length;
  await instance.generateCleanPoster();
  assertCleanLabels(labelStart);

  instance.properties = {
    shareType: 'quote',
    coverUrl: '/missing-cover',
    quote: {
      technicianId: 7,
      technicianName: '报价美甲师',
      technicianAvatarUrl: '/missing-avatar',
      shopName: '报价工作室',
      finalPriceFen: 12800,
      totalDurationMinutes: 120,
      requirement: '客户需求备注不得导出',
      clientName: '客户姓名不得导出',
      clientPhone: '13800000000',
      publicToken: '报价token不得导出',
      order: { orderNo: '订单号不得导出' },
      lines: Array.from({ length: 6 }, (_, index) => ({ nameSnapshot: `服务${index + 1}`, quantity: 1, subtotalFen: 2800 }))
    }
  };
  const cleanQuote = await instance.buildCleanPosterData();
  const cleanQuoteJson = JSON.stringify(cleanQuote);
  assert.equal(cleanQuote.lines.length, 4);
  assert.equal(cleanQuote.remainingCount, 2, '过多报价项目应汇总剩余项');
  ['客户需求备注不得导出', '客户姓名不得导出', '13800000000', '报价token不得导出', '订单号不得导出'].forEach(text => assert(!cleanQuoteJson.includes(text), `报价隐私不得导出：${text}`));
  imageFails = true;
  labelStart = labels.length;
  await instance.generateCleanPoster();
  imageFails = false;
  assertCleanLabels(labelStart);

  assert.equal(codeCalls, codeCallsBeforeClean, '无码流程不得调用取码接口');
  assert.equal(fileWrites, writesBeforeClean, '无码流程不得写入码图片文件');
  assert(events.filter(event => event.channel === 'clean_poster').every(event => !event.shareToken), '无码埋点不得携带分享 token');
  const cleanEvents = events.length;
  instance.data.busy = true;
  await instance.openCleanExport();
  assert.equal(events.length, cleanEvents, '无码海报防止重复并发生成');

  console.log('分享scene解码、带码海报回归、四类无码海报、隐私、防重及小红书分发助手测试通过');
})().catch(err => { console.error(err); process.exitCode = 1; });
