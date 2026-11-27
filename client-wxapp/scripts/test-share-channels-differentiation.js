const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { parseWorkScene, parseArtistScene, parseShopScene } = require('../utils/work-share-scene');
const copy = require('../utils/share-copy');

// 1. scene 解码检查
assert.deepEqual(parseWorkScene('w123'), { id: '123' });
assert.deepEqual(parseArtistScene('a42'), { id: '42' });
assert.deepEqual(parseShopScene('s7'), { techId: '7', shopIndex: null });
assert.deepEqual(parseShopScene('s7_1'), { techId: '7', shopIndex: 1 });
assert.equal(parseArtistScene('a0'), null);
assert.equal(parseShopScene('s0'), null);

// 2. 微信对话与朋友圈标题/文案区分
const work = { title: '法式碎钻猫眼', priceFen: 29800, technician: { name: '小鹿' } };
assert.notEqual(copy.buildWorkShareTitle(work), copy.buildWorkTimelineTitle(work), '作品对话与朋友圈标题应区分');
assert.ok(copy.buildWorkTimelineTitle(work).includes('¥298'));

const artist = { name: '小鹿', city: '上海', styleTags: ['法式', '猫眼'] };
assert.notEqual(copy.buildArtistShareTitle(artist), copy.buildArtistTimelineTitle(artist), '美甲师对话与朋友圈标题应区分');
assert.ok(copy.buildArtistMomentsCopy(artist).includes('小鹿'));

assert.notEqual(
  copy.buildShopChatTitle('静安工作室', '小鹿', true),
  copy.buildShopTimelineTitle('静安工作室', '南京西路100号', '小鹿', true),
  '店铺对话与朋友圈标题应区分'
);
assert.ok(copy.buildShopMomentsCopy({ name: '静安工作室', address: '南京西路100号' }).includes('南京西路100号'));
assert.ok(copy.buildQuoteChatTitle({ technicianName: '小鹿', totalPriceFen: 32000 }, false).includes('¥320'));

// 3. quote-confirm 隐藏朋友圈且对话卡片有封面图
const quoteJs = fs.readFileSync(path.join(__dirname, '../pages/client/quote-confirm/index.js'), 'utf8');
assert.ok(!quoteJs.includes("shareTimeline"), '报价页不应开放朋友圈分享菜单');
assert.ok(!/onShareTimeline\s*\(/.test(quoteJs), '报价页不应定义 onShareTimeline');
assert.ok(quoteJs.includes('imageUrl: coverImage'), '报价页对话卡片应包含封面图');

let quotePage;
vm.runInNewContext(quoteJs, {
  Page: p => { quotePage = p; },
  require: name => {
    if (name.includes('share-copy')) return copy;
    return {};
  },
  getApp: () => ({ globalData: { apiBaseUrl: 'https://api.lunails.cn' } }),
  console
});
const quoteCtx = {
  ...quotePage,
  token: 'test_token',
  data: {
    quote: {
      technicianName: '贝贝',
      technicianAvatarUrl: 'https://cdn.example.com/beibei.webp',
      totalPriceFen: 19800
    }
  }
};
const quoteShare = quoteCtx.onShareAppMessage();
assert.equal(quoteShare.imageUrl, 'https://cdn.example.com/beibei.webp', '报价分享卡片封面图必须优先使用美甲师头像');
assert.ok(!quoteShare.imageUrl.includes('onlynail-wordmark.jpg'), '报价分享不得展示平台logo占位图');

// 4. client/work-detail 单页模式不调用 redirectTo 并走公开接口
let redirected = false;
let publicLoaded = false;
let workDetailPage;
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../pages/client/work-detail/index.js'), 'utf8'), {
  Page: p => { workDetailPage = p; },
  require: name => {
    if (name.includes('services/api')) {
      return {
        public: { works: { detail: async () => { publicLoaded = true; return { id: 9, title: '单页作品', images: ['https://cdn/1.jpg'] }; } } },
        client: { works: { detail: async () => { throw new Error('单页模式不应调用需登录接口'); } } }
      };
    }
    if (name.includes('normalize-work')) return { normalizeWorkDetail: x => x };
    if (name.includes('share-copy')) return copy;
    return {};
  },
  wx: {
    getLaunchOptionsSync: () => ({ scene: 1154 }),
    redirectTo: () => { redirected = true; },
    hideShareMenu() {},
    showShareMenu() {}
  },
  console
});
const wdCtx = { ...workDetailPage, data: { ...workDetailPage.data }, setData(v) { Object.assign(this.data, v); }, prepareSharePath() {}, loadProductContext() {} };
wdCtx.onLoad({ id: '9', channel: 'wechat_moments' });
assert.equal(redirected, false, '单页模式不应执行 wx.redirectTo');
assert.equal(wdCtx.data.isSinglePageMode, true);
assert.equal(publicLoaded, true, '单页模式应通过公开接口加载作品');

// 5. work-share-poster 支持 artist 与 shop 海报及文案区分
let componentDef;
const shareCodeCalls = [];
const savedFiles = [];
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../components/work-share-poster/index.js'), 'utf8'), {
  Component: def => { componentDef = def; },
  require: name => {
    if (name.includes('services/api')) {
      return {
        public: {
          artists: {
            shareCode: async id => { shareCodeCalls.push(['artist', id]); return { imageBase64: 'AQ==' }; },
            shopShareCode: async (id, idx) => { shareCodeCalls.push(['shop', id, idx]); return { imageBase64: 'AQ==' }; }
          }
        }
      };
    }
    if (name.includes('share-copy')) return copy;
    if (name.includes('conversion-tracking')) return { trackConversion() {} };
    return {};
  },
  wx: {
    env: { USER_DATA_PATH: '/tmp' },
    getFileSystemManager: () => ({
      writeFile: ({ success }) => success(),
      unlink: () => {}
    }),
    getImageInfo: async () => ({ path: '/tmp/img.png', width: 600, height: 600 }),
    createCanvasContext: () => ({
      setFillStyle() {}, fillRect() {}, drawImage() {}, setFontSize() {}, fillText() {},
      measureText: () => ({ width: 50 }), draw: (_, cb) => cb()
    }),
    canvasToTempFilePath: ({ success }) => success({ tempFilePath: '/tmp/poster.png' }),
    saveImageToPhotosAlbum: async ({ filePath }) => savedFiles.push(filePath),
    showToast() {},
    setClipboardData: async () => {}
  },
  console
});

(async () => {
  const mkComp = (props) => {
    const inst = {
      properties: { shareType: 'work', sharePath: '', show: true, work: null, artist: null, shop: null, showXhs: true, chatTitle: '', timelineTitle: '', mode: 'sheet', ...props },
      data: { busy: false, shareToken: '' },
      setData(v) { Object.assign(this.data, v); }
    };
    Object.assign(inst, componentDef.methods);
    inst.syncShareMeta();
    return inst;
  };

  const artistComp = mkComp({ shareType: 'artist', artist: { id: 12, name: '小鹿', city: '上海' } });
  assert.equal(artistComp.data.sheetTitle, '美甲师主页分享');
  await artistComp.savePoster();

  const shopComp = mkComp({ shareType: 'shop', shop: { techId: 12, shopIndex: 0, name: '静安店', address: '南京西路100号' } });
  assert.equal(shopComp.data.sheetTitle, '店铺信息分享');
  await shopComp.savePoster();

  assert.deepEqual(shareCodeCalls, [['artist', 12], ['shop', 12, 0]]);
  assert.equal(savedFiles.length, 2);
  console.log('四个分享场景（作品/美甲师/店铺/报价）对话与朋友圈区分交互及链接视图测试通过');
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
