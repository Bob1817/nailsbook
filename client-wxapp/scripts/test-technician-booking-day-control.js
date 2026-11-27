const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const wxml = fs.readFileSync(path.join(root, 'pages/technician/orders/index.wxml'), 'utf8');
const wxss = fs.readFileSync(path.join(root, 'pages/technician/orders/index.wxss'), 'utf8');
const js = fs.readFileSync(path.join(root, 'pages/technician/orders/index.js'), 'utf8');

assert(wxml.includes('role="switch"'), '当日接单设置应使用开关语义');
assert(wxml.includes('aria-checked="{{dayAccepting}}"'), '开关应暴露当前接单状态');
assert(wxml.includes('booking-day-description'), '设置应解释当前状态的实际影响');
assert(wxml.includes('booking-day-switch-knob'), '设置应提供明确的开关视觉');
assert(!wxml.includes('class="booking-day-button"'), '不应继续使用状态与按钮混排样式');
assert(/\.booking-day-control\s*\{[^}]*min-height:\s*120rpx/s.test(wxss), '整块设置应提供充足触控区域');
assert(/\.booking-day-switch\s*\{[^}]*width:\s*76rpx;\s*height:\s*44rpx/s.test(wxss), '开关尺寸应清晰且与文字匹配');
assert(/\.booking-day-switch-on\s*\{[^}]*background:\s*var\(--nb-success\)/s.test(wxss), '开启状态开关应使用成功绿色');
assert(/\.booking-day-status\s*\{[^}]*background:\s*var\(--nb-success-surface\)[^}]*color:\s*var\(--nb-success\)/s.test(wxss), '已开放标签应使用浅绿底和绿色文字');
assert(/\.booking-day-control-paused \.booking-day-status\s*\{[^}]*color:\s*var\(--nb-muted\)/s.test(wxss), '关闭状态标签应恢复为中性灰色');
assert(js.includes('await wx.showModal'), '关闭或重开接单前应保留确认步骤');
assert(js.includes('hasAcceptingCapability'), '必须引入美甲师账号接单能力联动状态');
assert(js.includes('/pages/technician/accepting-setup/index'), '未开启接单能力时应引导至接单配置页面');
assert(wxml.includes('未开启接单') || wxml.includes('未开启接单能力'), '接单能力未开启时当日接单状态应呈现明确提示');

// ---------- 行为逻辑验证 ----------
(async () => {
  let registeredPageOptions = null;
  const mockWx = {
    getStorageSync: (k) => {
      if (k === 'role') return 'technician';
      if (k === 'userInfo') return mockWx._userInfo || {};
      return null;
    },
    setStorageSync: () => {},
    navigateTo: (opts) => { mockWx._navigated = opts.url; },
    showModal: async (opts) => {
      mockWx._modal = opts;
      return { confirm: true, cancel: false };
    },
    showToast: () => {}
  };

  const originalWx = global.wx;
  const originalPage = global.Page;
  global.wx = mockWx;
  global.Page = (opts) => { registeredPageOptions = opts; };

  // 清除 require 缓存重新加载 orders/index
  const ordersJsPath = path.join(root, 'pages/technician/orders/index.js');
  delete require.cache[require.resolve(ordersJsPath)];
  require(ordersJsPath);

  // 1. 测试未具备接单能力时的行为
  const pageInstanceInactive = Object.assign({}, registeredPageOptions, {
    data: { ...registeredPageOptions.data, hasAcceptingCapability: false, bookingDayReady: true, activeKey: '2026-11-20', todayKey: '2026-11-20' },
    setData(patch) { Object.assign(this.data, patch); }
  });
  mockWx._modal = null;
  mockWx._navigated = null;
  await pageInstanceInactive.toggleBookingDay();
  assert(mockWx._modal && mockWx._modal.title.includes('尚未开启接单能力'), '未开启能力时点击开关应拦截并弹窗提示');
  assert.strictEqual(mockWx._navigated, '/pages/technician/accepting-setup/index', '点击确认应引导前往接单配置页面');

  // 2. 测试具备接单能力时的单日接单逻辑
  let updateCalledWith = null;
  const api = require(path.join(root, 'services/api'));
  api.technician = api.technician || {};
  api.technician.bookingDays = {
    list: async () => ({ days: [{ serviceDate: '2026-11-20', accepting: false, version: 1 }] }),
    update: async (date, payload) => {
      updateCalledWith = { date, payload };
      return { ok: true };
    }
  };

  const pageInstanceActive = Object.assign({}, registeredPageOptions, {
    data: { ...registeredPageOptions.data, hasAcceptingCapability: true, bookingDayReady: true, dayAccepting: false, activeKey: '2026-11-20', todayKey: '2026-11-20' },
    _bookingDays: [{ serviceDate: '2026-11-20', accepting: false, version: 1 }],
    setData(patch) { Object.assign(this.data, patch); },
    loadBookingDays: async function() { this.data.dayAccepting = true; }
  });

  mockWx._modal = null;
  await pageInstanceActive.toggleBookingDay();
  assert(mockWx._modal && mockWx._modal.title.includes('开放当日接单'), '具备接单能力时弹窗应为开放/停止接单');
  assert(updateCalledWith && updateCalledWith.date === '2026-11-20', '调用更新应严格限定在当前选中的日期');
  assert.strictEqual(updateCalledWith.payload.accepting, true, '切换应更新该日的 accepting 状态');

  // 恢复环境
  global.wx = originalWx;
  global.Page = originalPage;

  console.log('美甲师当日接单设置及接单能力联动逻辑全部测试通过');
})();
