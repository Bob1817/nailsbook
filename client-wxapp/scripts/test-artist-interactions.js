const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
let page;
let role = 'technician';
let userId = 55;
const navigations = [];
const context = {
  require: () => ({}),
  Page: value => { page = value; },
  getApp: () => ({ globalData: { role, token: 'test' } }),
  wx: { getStorageSync: key => key === 'role' ? role : { id: userId }, navigateTo: value => navigations.push(value.url), showToast: () => {} },
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../pages/client/artist-home/index.js'), 'utf8'), context);
page.data.artistId = '55';
page.setData = () => { throw new Error('Owner interaction must not mutate state'); };
for (const [handler, type] of [['toggleLike', 'like'], ['toggleFavorite', 'favorite'], ['openComments', 'comment']]) {
  page[handler]();
  assert.equal(navigations.pop(), '/pages/technician/artist-interactions/index?type=' + type);
}
role = 'client';
assert.equal(page.openOwnInteractions('follow'), false);
role = 'technician'; userId = 99;
assert.equal(page.openOwnInteractions('like'), false);
assert.equal(navigations.length, 0);

const artistHomeWxml = fs.readFileSync(path.join(__dirname, '../pages/client/artist-home/index.wxml'), 'utf8');
assert(
  /<button[^>]*wx:if="\{\{artist\.wechat\}\}"[^>]*bindtap="contactArtist"[^>]*>[\s\S]*?微信咨询[\s\S]*?<\/button>/.test(artistHomeWxml) ||
  (artistHomeWxml.includes('shop-info-card') && artistHomeWxml.includes('show-wechat="{{!!artist.wechat}}"')),
  'artist-home shop card should only show 微信咨询 when artist.wechat is present'
);
const artistHomeWxss = fs.readFileSync(path.join(__dirname, '../pages/client/artist-home/index.wxss'), 'utf8');
const actionBtnMatch = artistHomeWxss.match(/\.action-btn\s*\{([^}]*)\}/);
assert(actionBtnMatch, 'artist-home .action-btn rule should exist');
assert(actionBtnMatch[1].includes('white-space: nowrap;'), '.action-btn should keep label on a single line');
assert(actionBtnMatch[1].includes('padding: 0 12rpx;'), '.action-btn should use compact horizontal padding');
assert(actionBtnMatch[1].includes('font-size: var(--font-sm);'), '.action-btn should use var(--font-sm)');

const careerRowMatch = artistHomeWxss.match(/\.career-summary-row\s*\{([^}]*)\}/);
assert(careerRowMatch, 'artist-home .career-summary-row rule should exist');
assert(!careerRowMatch[1].includes('min-height:'), '.career-summary-row should not force min-height that creates bottom whitespace');
assert(artistHomeWxss.includes('.career-summary-row:first-child { padding-top:0; }'), '.career-summary-row:first-child should remove extra top padding');
assert(artistHomeWxss.includes('.career-summary-row:last-child { padding-bottom:0; }'), '.career-summary-row:last-child should remove extra bottom padding');

console.log('本人主页三类记录跳转、无互动写入、其他身份隔离及店铺/履历卡片检查通过');
