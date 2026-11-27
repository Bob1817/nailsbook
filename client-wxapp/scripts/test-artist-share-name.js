const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const copy = require('../utils/share-copy');
(async () => {
  let page;
  const api = { public: {
    artists: { detail: async () => ({ artist: { id: 7, name: '新昵称', invitationCode: 'invite7', shopAddresses: [] } }) },
    brands: { works: async () => ({ items: [] }), profile: async () => ({ brand: { name: '历史品牌名', share: { title: '旧昵称的专属美甲主页' } } }), comments: async () => ({ items: [] }) },
    bookingSettings: async () => null,
  } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../pages/client/artist-home/index.js'), 'utf8'), {
    Page: value => { page = value; },
    require: name => name.includes('services/api') ? api : name.includes('share-copy') ? copy : name.includes('waterfall') ? { getLayout: () => ({}), buildColumns: () => [] } : name.includes('conversion-tracking') ? { trackConversion() {} } : {},
    getApp: () => ({ globalData: {} }),
    wx: { getStorageSync() {}, showShareMenu() {}, hideShareMenu() {} }, console,
  });
  const context = { ...page, data: { ...page.data, artistId: 7 }, setData(value) { Object.assign(this.data, value); } };
  await context.loadHome();
  assert.equal(context.data.loadFailed, false);
  assert.equal(context.data.artist.name, '新昵称', '品牌名不能覆盖美甲师当前昵称');
  assert.equal(context.data.artist.initial, '新');
  for (const share of [context.onShareAppMessage(), context.onShareTimeline()]) {
    assert.ok(share.title.startsWith('新昵称｜'), '好友和朋友圈卡片均使用当前昵称');
    assert.ok(!share.title.includes('旧昵称'));
    assert.ok((share.path || share.query).includes('invite=invite7'));
  }
  assert.equal(copy.buildArtistShareTitle({ name: '新昵称' }, '旧昵称的专属美甲主页'), '新昵称｜一对一私人美甲·作品与预约');
  assert.equal(copy.buildArtistShareTitle({ name: '新昵称' }, '新昵称｜春季美甲作品'), '新昵称｜春季美甲作品');
  console.log('分享名称：公开昵称优先、历史品牌及旧标题隔离、好友与朋友圈一致检查通过');
})().catch(error => { console.error(error); process.exitCode = 1; });
