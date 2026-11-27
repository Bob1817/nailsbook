const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
assert.equal(fs.existsSync(path.join(root, 'utils/work-detail-context.js')), false, '详情工具不应占用主包');
assert.equal(
  fs.readFileSync(path.join(root, 'pages/client/utils/work-detail-context.js'), 'utf8'),
  fs.readFileSync(path.join(root, 'pages/technician/utils/work-detail-context.js'), 'utf8'),
  '客户与美甲师分包的详情工具应保持一致'
);
for (const page of ['client/work-detail', 'client/public-work', 'technician/work-detail']) {
  const pagePath = path.join(root, 'pages', page, 'index.js');
  const source = fs.readFileSync(pagePath, 'utf8');
  assert.match(source, /require\('\.\.\/utils\/work-detail-context'\)/);
  assert.ok(require.resolve(path.join(path.dirname(pagePath), '../utils/work-detail-context')));
}
const { formatShopBusinessHours } = require('../pages/client/utils/work-detail-context');
assert.equal(formatShopBusinessHours([{weekday:1,start:'10:00',end:'21:00'}, {weekday:2,start:'12:00',end:'18:00'}]), '周一 10:00–21:00；周二 12:00–18:00');
assert.equal(formatShopBusinessHours(Array.from({length:7}, (_,weekday) => ({weekday,start:'10:00',end:'21:00'}))), '每日 10:00–21:00');
assert.equal(formatShopBusinessHours([{weekday:1,start:'10:00',end:'21:00'}, {weekday:2,closed:true}]), '周一 10:00–21:00');
assert.equal(formatShopBusinessHours([]), '');
let component;
global.Component = (value) => { component = value; };
require('../components/work-detail-view/index');
delete global.Component;
const instance = { data: {...component.data, work:{id:1}}, properties:{}, setData(patch) { Object.assign(this.data, patch); }, ...component.methods };
for (const [minutes, expected] of [[435,'约7小时15分钟'], [60,'约1小时'], [45,'约45分钟'], [0,'']]) {
  instance.syncWorkMeta({totalDurationMinutes:minutes});
  assert.equal(instance.data.displayDuration, expected);
}
global.wx = { getWindowInfo: () => ({ windowHeight: 800, windowWidth: 375 }) };
instance.updateScroll(400);
assert.equal(instance.data.navSolid, true);
instance.updateScroll(0);
assert.equal(instance.data.navSolid, false);
const sampleRecs = [1, 2, 3, 4].map((id) => ({ id, coverWidth: 600, coverHeight: 800 }));
component.observers.recommendedWorks.call(instance, sampleRecs);
assert.equal(instance.data.recommendedCols.length, 2, '375px 宽屏下推荐作品应展示 2 列');
global.wx = { getWindowInfo: () => ({ windowHeight: 880, windowWidth: 710 }) };
component.pageLifetimes.resize.call({ ...instance, properties: { recommendedWorks: sampleRecs } });
assert.equal(instance.data.recommendedCols.length, 3, '710px 折叠屏展开下推荐作品应自适应为 3 列');
delete global.wx;
console.log('PASS work product detail: schedules, duration and scroll restoration');

// 外屏 -> 内屏 -> 超宽窗口 -> 外屏：列数有上限且不丢失作品。
const recommendations = Array.from({ length: 12 }, (_, index) => ({ id: index + 1, coverWidth: 600, coverHeight: 800 }));
instance.properties.recommendedWorks = recommendations;
for (const [width, expected] of [[320, 2], [360, 2], [520, 2], [700, 3], [900, 4], [1120, 5], [1600, 5], [375, 2]]) {
  global.wx = {
    getWindowInfo: () => ({ windowWidth: width, windowHeight: 800 }),
    getMenuButtonBoundingClientRect: () => ({ top: 40, left: width - 100 })
  };
  component.pageLifetimes.resize.call(instance);
  assert.equal(instance.data.recommendedCols.length, expected, `${width}px 推荐列数`);
  assert.deepEqual(instance.data.recommendedCols.flatMap(col => col.items.map(item => item.id)).sort((a,b) => a-b), recommendations.map(item => item.id));
}
// 宽屏阈值不能残留到折叠后的窄屏。
global.wx.getWindowInfo = () => ({ windowWidth: 800, windowHeight: 800 });
instance.updateScroll(100);
assert.equal(instance.data.navSolid, true);
global.wx.getWindowInfo = () => ({ windowWidth: 360, windowHeight: 800 });
component.pageLifetimes.resize.call(instance);
assert.equal(instance.data.navSolid, false);
delete global.wx;
console.log('PASS responsive detail: 320–1600px columns and fold restoration');

// 键盘只改变高度时，不重排推荐列表，不重置轮播；折叠改变宽度时才重排。
instance.data.currentImageIndex = 2;
instance.data.shopEnvIndex = 3;
instance._viewportWidth = 360;
const oldColumns = instance.data.recommendedCols;
global.wx = { getWindowInfo: () => ({ windowWidth: 360, windowHeight: 420 }) };
component.pageLifetimes.resize.call(instance);
assert.equal(instance.data.recommendedCols, oldColumns);
assert.equal(instance.data.currentImageIndex, 2);
assert.equal(instance.data.shopEnvIndex, 3);
global.wx.getWindowInfo = () => ({ windowWidth: 840, windowHeight: 600 });
component.pageLifetimes.resize.call(instance);
assert.equal(instance.data.wideViewport, true);
assert.equal(instance.data.currentImageIndex, 2);
assert.equal(instance.data.shopEnvIndex, 3);
assert.notEqual(instance.data.recommendedCols, oldColumns);
delete global.wx;
console.log('PASS keyboard resize preserves gallery and recommendation state');

// 阅读同一内容卡片时跨断点，使用卡片标识和导航下方偏移恢复，而非旧像素位置。
let rects = [{ dataset: { anchor: 'services' }, top: 70, bottom: 400, height: 330 }];
const scrollCalls = [];
instance.createSelectorQuery = () => ({
  selectAll() { return this; },
  boundingClientRect(callback) { this.callback = callback; return this; },
  exec() { this.callback(rects); }
});
instance._viewportWidth = 375;
instance._readingGeneration = 1;
instance.data.navHeight = 90;
instance._scrollTop = 500;
global.wx = {
  getWindowInfo: () => ({ windowWidth: 375, windowHeight: 800 }),
  pageScrollTo: value => scrollCalls.push(value)
};
instance.captureReadingAnchor();
assert.deepEqual(instance._readingAnchor, { key: 'services', offset: -20 });
rects = [{ dataset: { anchor: 'services' }, top: 210, bottom: 540, height: 330 }];
instance.restoreReadingAnchor(instance._readingAnchor, 1);
assert.deepEqual(scrollCalls[0], { scrollTop: 640, duration: 0 });
instance.restoreReadingAnchor(instance._readingAnchor, 0);
assert.equal(scrollCalls.length, 1, '过期的切屏回调不得覆盖最新位置');
rects = [];
instance.restoreReadingAnchor(instance._readingAnchor, 1);
assert.equal(scrollCalls.length, 1, '内容被移除时不得跳到错误位置');
instance._scrollTop = 0;
instance.captureReadingAnchor();
assert.equal(instance._readingAnchor, null, '首屏保持顶部');
delete global.wx;
console.log('PASS semantic reading anchor and stale callback protection');
