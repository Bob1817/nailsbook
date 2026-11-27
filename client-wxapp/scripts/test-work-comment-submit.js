const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

(async () => {
  // 1. 全量验证作品详情已移除所有评论（UGC）功能
  for (const rel of [
    'components/work-detail-view/index.wxml',
    'components/work-detail-view/index.js',
    'pages/client/work-detail/index.wxml',
    'pages/client/work-detail/index.js',
    'pages/technician/work-detail/index.wxml',
    'pages/technician/work-detail/index.js',
    'pages/client/public-work/index.wxml',
    'pages/client/public-work/index.js'
  ]) {
    const content = read(rel);
    assert.doesNotMatch(
      content,
      /work-comments|comments-section|comment-input|写评论|登录后参与评论|submitComment|addComment|manageComment/,
      `${rel} 不应再保留评论界面或提交逻辑`
    );
  }
  assert.doesNotMatch(read('pages/client/works/index.js'), /label:\s*'评论'/, '作品列表排序栏应移除评论选项');

  // 2. 验证商品详情页上下文工具：对齐店铺（含环境照片）与更多推荐作品过滤
  const ctx = require('../pages/client/utils/work-detail-context');
  const shopInfo = ctx.buildShopInfo(
    {
      artist: {
        id: 7,
        name: '听栖主理人',
        avatarUrl: 'https://cdn.example.com/a.jpg',
        city: '杭州市',
        shopAddresses: [
          {
            name: '一店',
            province: '浙江省',
            city: '杭州市',
            district: '上城区',
            detailAddress: '旧址',
            enabled: true,
            photos: ['https://cdn.example.com/old.jpg']
          },
          {
            name: '听栖美甲工作室',
            province: '浙江省',
            city: '杭州市',
            district: '西湖区',
            detailAddress: '奥莱金街4栋421室',
            enabled: true,
            phone: '13800138000',
            latitude: 30.25,
            longitude: 120.16,
            businessHours: [{ weekday: 1, start: '10:00', end: '21:00', closed: false }],
            guidance: { enabled: true },
            photos: ['https://cdn.example.com/env-1.jpg', 'https://cdn.example.com/env-2.jpg']
          }
        ]
      }
    },
    { brand: { featuredShopKey: '听栖美甲工作室||奥莱金街4栋421室' } }
  );
  assert.equal(shopInfo.shopName, '听栖美甲工作室');
  assert.equal(shopInfo.address, '浙江省 杭州市 西湖区 奥莱金街4栋421室');
  assert.deepEqual(shopInfo.environmentPhotos, ['https://cdn.example.com/env-1.jpg', 'https://cdn.example.com/env-2.jpg']);
  assert.equal(shopInfo.businessHours, '周一 10:00–21:00');
  assert.equal(shopInfo.hasGuidance, true);
  assert.equal(shopInfo.hasNavigation, true);

  const rec = ctx.buildRecommendedWorks(
    [
      { id: 10, title: '当前作品', coverUrl: 'https://cdn.example.com/10.jpg' },
      { id: 11, title: '普通作品', coverUrl: 'https://cdn.example.com/11.jpg', createdAt: '2026-10-01T00:00:00Z' },
      { id: 12, title: '精选主推作品', coverUrl: 'https://cdn.example.com/12.jpg', heroSlot: 1, standardPriceFen: 39800, totalDurationMinutes: 90, suitableScene: '日常通勤', createdAt: '2026-09-01T00:00:00Z' }
    ],
    10,
    { id: '7', name: '听栖主理人', avatarUrl: 'https://cdn.example.com/a.jpg' },
    6,
    shopInfo
  );
  assert.equal(rec.length, 2, '推荐作品应排除当前正在查看的作品');
  assert.equal(rec[0].id, 12, '推荐作品应优先排布主推/精选款式');
  assert.equal(rec[0].priceText, '¥398', '推荐作品应保留完整报价信息');
  assert.equal(rec[0].durationText, '约 90 分钟', '推荐作品应保留完整时长标签');
  assert.equal(rec[0].technicianShopName, '听栖美甲工作室', '推荐作品应补齐店铺名称');

  // 3. 验证 work-detail-view 组件交互：服务明细、店铺环境预览、电话/导航、推荐跳转
  let viewDef;
  let previewed = null;
  let openedLoc = null;
  let dialed = null;
  vm.runInNewContext(read('components/work-detail-view/index.js'), {
    Component: (v) => { viewDef = v; },
    require: (name) => name.includes('work-scenes') ? require(path.join(root, 'utils/work-scenes')) : { supportWechat: '' },
    wx: {
      showToast() {},
      previewImage: (o) => { previewed = o; },
      openLocation: (o) => { openedLoc = o; },
      makePhoneCall: (o) => { dialed = o; }
    },
    console
  });
  const events = [];
  const viewCtx = {
    ...viewDef.methods,
    properties: {
      work: {
        id: 10,
        title: '素雅日式',
        serviceLines: [{ name: '日式单色建构', quantity: 1, durationMinutes: 90, subtotalFen: 29900 }]
      },
      shopInfo,
      recommendedWorks: rec
    },
    data: JSON.parse(JSON.stringify(viewDef.data)),
    setData(patch) { Object.assign(this.data, patch); },
    triggerEvent(name, detail) { events.push({ name, detail }); }
  };
  viewDef.observers.work.call(viewCtx, viewCtx.properties.work);
  viewDef.observers.recommendedWorks.call(viewCtx, rec);
  assert.equal(viewCtx.data.serviceLines.length, 1);
  assert.equal(viewCtx.data.serviceLines[0].priceText, '¥299');
  assert.equal(viewCtx.data.recommendedCols.length, 2, '两张以上推荐作品应分布到两列网格');

  viewCtx.previewShopPhoto({ currentTarget: { dataset: { url: 'https://cdn.example.com/env-2.jpg' } } });
  assert.equal(previewed.current, 'https://cdn.example.com/env-2.jpg');
  assert.equal(previewed.urls.length, 2);
  viewCtx.navigateToShop({});
  assert.equal(openedLoc.name, '听栖美甲工作室');
  viewCtx.callShop();
  assert.equal(dialed.phoneNumber, '13800138000');
  viewCtx.onRecommendTap({ detail: { id: 12 } });
  assert.equal(events[0].name, 'recommendtap');
  assert.equal(events[0].detail.id, 12);

  console.log('作品详情商品化改造：已去除评论（UGC）、店铺环境对齐及推荐作品卡片检查通过');
})().catch((error) => { console.error(error); process.exitCode = 1; });
