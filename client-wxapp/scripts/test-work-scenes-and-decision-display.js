const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const { BUILTIN_SCENES, parseScenes, formatDurationText, matchesSceneCategory } = require(path.join(root, 'utils/work-scenes'));
const { normalizeWork, normalizeWorkDetail } = require(path.join(root, 'utils/normalize-work'));

// 1. 内置场景与工具函数验证
assert.deepEqual(BUILTIN_SCENES, ['日常通勤', '约会', '婚礼/宴会', '聚会/上镜', '度假/出游', '节日/氛围感']);
assert.deepEqual(parseScenes('日常通勤, 约会、日常通勤'), ['日常通勤', '约会']);
assert.equal(formatDurationText(90), '约 90 分钟');
assert.equal(formatDurationText(0), '');
assert.equal(matchesSceneCategory({ suitableScene: '职场' }, '日常通勤'), true, '旧场景词职场应兼容匹配日常通勤');
assert.equal(matchesSceneCategory({ suitableScene: '婚礼' }, '婚礼/宴会'), true, '旧场景词婚礼应兼容匹配婚礼/宴会');
assert.equal(matchesSceneCategory({ suitableScene: '约会' }, '婚礼/宴会'), false);

// 2. normalizeWork / normalizeWorkDetail 透传 4 要素
const listWork = normalizeWork({
  id: 10,
  title: '清透裸粉',
  suitableScene: '日常通勤,约会',
  outfitSuggestion: '搭米白色大衣',
  totalDurationMinutes: 75,
  standardPriceFen: 29800
}, { id: '2', name: 'Luna', avatarUrl: '' });
assert.deepEqual(listWork.scenes, ['日常通勤', '约会']);
assert.equal(listWork.outfitSuggestion, '搭米白色大衣');
assert.equal(listWork.durationText, '约 75 分钟');

const zeroDurationWork = normalizeWork({ id: 11, title: '参考图', totalDurationMinutes: 0 });
assert.equal(zeroDurationWork.durationText, '', '未配置有效时长时不应展示假时长');

const detailWork = normalizeWorkDetail({
  id: 10,
  suitableScene: '婚礼/宴会',
  outfitSuggestion: '搭香槟色礼服',
  totalDurationMinutes: 120,
  standardPriceFen: 39800
});
assert.deepEqual(detailWork.scenes, ['婚礼/宴会']);
assert.equal(detailWork.outfitSuggestion, '搭香槟色礼服');
assert.equal(detailWork.durationText, '约 120 分钟');

// 3. 发布页场景点选与穿搭建议保存/恢复
let editDef;
let editStorage = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'pages/technician/work-edit/index.js'), 'utf8'), {
  Page: (v) => { editDef = v; },
  require: (name) => name.includes('work-scenes')
    ? require(path.join(root, 'utils/work-scenes'))
    : { technician: { tagTemplates: { create: async () => ({}) }, works: {} } },
  wx: {
    getStorageSync: (k) => editStorage[k],
    setStorageSync: (k, v) => { editStorage[k] = v; },
    removeStorageSync: (k) => { delete editStorage[k]; },
    showToast() {}
  },
  setTimeout: () => 0
});
const editPage = {
  ...editDef,
  data: JSON.parse(JSON.stringify(editDef.data)),
  setData(patch, cb) { Object.assign(this.data, patch); if (cb) cb(); }
};
editPage.toggleScene({ currentTarget: { dataset: { scene: '日常通勤' } } });
editPage.toggleScene({ currentTarget: { dataset: { scene: '约会' } } });
assert.equal(editPage.data.suitableScene, '日常通勤,约会');
assert.equal(editPage.data.selectedSceneMap['日常通勤'], true);
editPage.toggleScene({ currentTarget: { dataset: { scene: '日常通勤' } } });
assert.equal(editPage.data.suitableScene, '约会');
editPage.data.outfitSuggestion = '配白衬衫';
editPage._createRequestId = 'work-test-1';
editPage.persistCreateIntent({});
assert.equal(editStorage.technician_work_create_intent.outfitSuggestion, '配白衬衫');

// 4. 发现页使用内置场景筛选
let discoverDef;
vm.runInNewContext(fs.readFileSync(path.join(root, 'pages/client/discover/index.js'), 'utf8'), {
  Page: (v) => { discoverDef = v; },
  require: (name) => name.includes('work-scenes')
    ? require(path.join(root, 'utils/work-scenes'))
    : name.includes('normalize-work')
      ? { normalizeWork }
      : name.includes('waterfall')
        ? { getLayout: () => ({}), buildColumns: (items) => [{ id: 0, items }] }
        : {},
  wx: { getStorageSync: () => '' },
  getApp: () => ({ globalData: {} }),
  setTimeout: () => 0
});
const discoverPage = {
  ...discoverDef,
  data: JSON.parse(JSON.stringify(discoverDef.data)),
  setData(patch) { Object.assign(this.data, patch); }
};
assert.deepEqual(discoverPage.data.categories, ['全部'].concat(BUILTIN_SCENES));
discoverPage.data.works = [
  { id: 1, title: '日常裸色', scenes: ['日常通勤'], tags: [], outfitSuggestion: '白衬衫' },
  { id: 2, title: '新娘钻款', scenes: ['婚礼/宴会'], tags: [], outfitSuggestion: '婚纱' }
];
discoverPage.switchCategory({ currentTarget: { dataset: { cat: '婚礼/宴会' } } });
assert.equal(discoverPage.data.filteredWorks.length, 1);
assert.equal(discoverPage.data.filteredWorks[0].id, 2);

// 5. 客户端全部作品页（works）场景筛选与文案去社交化验证
const worksWxml = fs.readFileSync(path.join(root, 'pages/client/works/index.wxml'), 'utf8');
assert.doesNotMatch(worksWxml, /条动态/);
assert.match(worksWxml, /款作品/);
assert.match(worksWxml, /全部场景/);
const worksJs = fs.readFileSync(path.join(root, 'pages/client/works/index.js'), 'utf8');
assert.match(worksJs, /matchesSceneCategory/);

// 6. work-card & work-detail-view 决策信息与评论弱化折叠验证
const cardWxml = fs.readFileSync(path.join(root, 'components/work-card/index.wxml'), 'utf8');
assert.match(cardWxml, /displayDuration/);
assert.match(cardWxml, /displayScenes/);
assert.match(cardWxml, /displayOutfit/);
assert.match(cardWxml, /预约同款/);

let detailDef;
vm.runInNewContext(fs.readFileSync(path.join(root, 'components/work-detail-view/index.js'), 'utf8'), {
  Component: (v) => { detailDef = v; },
  require: (name) => name.includes('work-scenes') ? require(path.join(root, 'utils/work-scenes')) : { supportWechat: '' }
});
let triggeredEvents = [];
const detailInst = {
  ...detailDef.methods,
  properties: {},
  data: JSON.parse(JSON.stringify(detailDef.data)),
  setData(patch) { Object.assign(this.data, patch); },
  triggerEvent(name, detail) { triggeredEvents.push({ name, detail }); }
};
assert.equal(detailInst.data.commentsExpanded, undefined, '作品商品详情页不再包含评论区状态');
detailDef.observers.work.call(detailInst, { ...detailWork, technicianName: '听栖主理人', technicianAvatarUrl: 'https://example.com/a.jpg' });
assert.equal(detailInst.data.displayDuration, '约2小时');
assert.deepEqual(detailInst.data.displayScenes, ['婚礼/宴会']);
assert.equal(detailInst.data.displayOutfit, '搭香槟色礼服');
assert.equal(detailInst.data.artistName, '听栖主理人');
assert.equal(detailInst.data.artistAvatar, 'https://example.com/a.jpg');
detailInst.emit({ currentTarget: { dataset: { event: 'artist' } } });
assert.equal(triggeredEvents[0].name, 'artist', '点击顶部美甲师信息应派发 artist 跳转事件');
const detailWxml = fs.readFileSync(path.join(root, 'components/work-detail-view/index.wxml'), 'utf8');
assert.match(detailWxml, /class="top-nav-left"[\s\S]*class="top-action top-back[\s\S]*class="top-artist-pill"[^>]*data-event="artist"/);

console.log('场景筛选、穿搭建议、4要素决策展示与商品化详情验证全部通过');
