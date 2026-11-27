const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');

const root = path.resolve(__dirname, '..');
const { normalizeWork } = require(path.join(root, 'utils/normalize-work'));

function loadPage(relPath, { role = '', token = '', storage = {}, api = {}, launchScene = 1001 } = {}) {
  let definition;
  const routes = [];
  const modals = [];
  const toasts = [];
  const app = {
    globalData: { role, token },
    getTokenExpiresAt: () => 0
  };
  const wx = {
    getStorageSync: (k) => storage[k],
    setStorageSync: (k, v) => { storage[k] = v; },
    removeStorageSync: (k) => { delete storage[k]; },
    navigateTo: (o) => routes.push(o.url),
    redirectTo: (o) => routes.push(o.url),
    reLaunch: (o) => routes.push(o.url),
    showModal: (o) => modals.push(o),
    showToast: (o) => toasts.push(o),
    showLoading() {},
    hideLoading() {},
    showShareMenu() {},
    hideShareMenu() {},
    pageScrollTo() {},
    getLaunchOptionsSync: () => ({ scene: launchScene })
  };
  global.wx = wx;
  global.getApp = () => app;
  const absolute = path.join(root, relPath);
  const local = createRequire(absolute);
  vm.runInNewContext(fs.readFileSync(absolute, 'utf8'), {
    Page: (p) => { definition = p; },
    wx,
    getApp: () => app,
    console,
    getCurrentPages: () => [],
    setTimeout,
    clearTimeout,
    require: (n) => {
      if (n.includes('services/api')) return api;
      if (n.includes('conversion-tracking')) return { trackConversion() {} };
      if (n.includes('wechat-subscription')) return { requestBookingReminder: async () => {} };
      if (n.includes('wechat-auth')) return { silentWechatLogin: async () => ({ wechatSessionToken: 'ws-tok-1' }) };
      if (n.includes('utils/privacy')) return { requireWechatPrivacyAuthorization: async () => {} };
      return local(n);
    }
  });
  return {
    page: {
      ...definition,
      data: JSON.parse(JSON.stringify(definition.data)),
      setData(patch, cb) { Object.assign(this.data, patch); if (cb) cb(); }
    },
    routes,
    modals,
    toasts,
    storage
  };
}

(async () => {
  // 1. normalizeWork 透传美甲师邀请码
  const workWithInvite = normalizeWork(
    { id: 10, title: '微法式', invitationCode: 'INV88888' },
    { id: '7', name: 'Luna', avatarUrl: '' }
  );
  assert.equal(workWithInvite.invitationCode, 'INV88888');
  assert.equal(workWithInvite.technician.invitationCode, 'INV88888');

  // 2. 报价页：未选时间时拦截并提示；选时间后未登录携带 serviceDate/startTime/quickBookingTechId 跳登录；已登录直接 accept + book 成单
  const guestQuote = loadPage('pages/client/quote-confirm/index.js', { storage: {} });
  guestQuote.page.token = 'a'.repeat(48);
  guestQuote.page.inviteCode = 'INV77777';
  guestQuote.page.data.quote = { id: 1, technicianId: 7, status: 'issued', serviceType: '到店美甲', version: 1, canSchedule: true };
  await guestQuote.page.accept();
  assert.equal(guestQuote.routes.length, 0, '未选预约时间不得直接跳转');
  assert.match(guestQuote.toasts[0].title, /选择预约日期和时间/);

  guestQuote.page.onBookingTimeChange({ detail: { serviceDate: '2026-11-12', startTime: '14:00' } });
  await guestQuote.page.accept();
  assert.equal(guestQuote.routes.length, 1);
  assert.ok(guestQuote.routes[0].includes('quickBookingTechId=7'));
  const decodedRoute = decodeURIComponent(decodeURIComponent(guestQuote.routes[0]));
  assert.ok(decodedRoute.includes('serviceDate=2026-11-12'));
  assert.ok(decodedRoute.includes('startTime=14:00'));

  let acceptedCalls = 0;
  let bookedPayload = null;
  const loggedInQuote = loadPage('pages/client/quote-confirm/index.js', {
    role: 'client',
    token: 'valid-token',
    storage: { role: 'client', client_token: 'valid-token' },
    api: {
      auth: { getUserInfo: async () => ({ technicians: [{ id: 7, status: 'active', isDefault: true }] }) },
      client: {
        bookingQuotes: {
          accept: async () => { acceptedCalls++; return { id: 1, technicianId: 7, status: 'accepted_pending_schedule', serviceType: '到店美甲', version: 2, canSchedule: true }; },
          book: async (_, payload) => { bookedPayload = payload; return { id: 1, status: 'booked' }; },
          detail: async () => ({ id: 1, technicianId: 7, status: 'booked', serviceType: '到店美甲', lines: [], order: { orderNo: 'ON123', startTime: '2026-11-12T14:00:00Z' } })
        }
      },
      public: { artists: { detail: async () => ({ artist: {} }) } }
    }
  });
  loggedInQuote.page.token = 'b'.repeat(48);
  loggedInQuote.page.inviteCode = 'INV77777';
  loggedInQuote.page.data.quote = { id: 1, technicianId: 7, status: 'issued', serviceType: '到店美甲', version: 1, canSchedule: true };
  loggedInQuote.page.onBookingTimeChange({ detail: { serviceDate: '2026-11-12', startTime: '14:00' } });
  await loggedInQuote.page.accept();
  assert.equal(acceptedCalls, 1);
  assert.equal(bookedPayload.serviceDate, '2026-11-12');
  assert.equal(bookedPayload.startTime, '14:00');
  assert.equal(bookedPayload.version, 2);
  assert.equal(loggedInQuote.page.data.booked, true);

  // 3. 报价单时段冲突失败恢复：清空已选时段并刷新可用时间
  let pickerReloaded = 0;
  const conflictQuote = loadPage('pages/client/quote-confirm/index.js', {
    role: 'client',
    token: 'valid-token',
    storage: { role: 'client', client_token: 'valid-token' },
    api: {
      auth: { getUserInfo: async () => ({ technicians: [{ id: 7, status: 'active', isDefault: true }] }) },
      client: {
        bookingQuotes: {
          accept: async () => ({ id: 1, technicianId: 7, status: 'accepted_pending_schedule', serviceType: '到店美甲', version: 2, canSchedule: true }),
          book: async () => { throw new Error('该时段已被预约'); }
        }
      }
    }
  });
  conflictQuote.page.token = 'c'.repeat(48);
  conflictQuote.page.data.quote = { id: 1, technicianId: 7, status: 'issued', serviceType: '到店美甲', version: 1, canSchedule: true };
  conflictQuote.page.selectComponent = (sel) => sel === '#quote-time-picker' ? { retryLoad: () => { pickerReloaded++; } } : null;
  conflictQuote.page.onBookingTimeChange({ detail: { serviceDate: '2026-11-12', startTime: '14:00' } });
  await conflictQuote.page.accept();
  assert.equal(conflictQuote.page.data.startTime, '', '冲突失败应清空失效时段');
  assert.equal(conflictQuote.page.data.timeAttention, true, '冲突失败应高亮选时卡片引导重选');
  assert.equal(pickerReloaded, 1, '冲突失败应刷新最新可用时段');

  // 4. 朋友圈单页模式 (1154) 引导检查 & shop-guidance 朋友圈分享检查
  const momentsWork = loadPage('pages/client/public-work/index.js', { launchScene: 1154 });
  momentsWork.page.data.work = { id: 10, technicianId: 7 };
  await momentsWork.page.bookSameStyle();
  assert.equal(momentsWork.routes.length, 0);
  assert.equal(momentsWork.modals[0].title, '进入小程序预约');

  const momentsArtist = loadPage('pages/client/artist-home/index.js', { launchScene: 1154 });
  momentsArtist.page.data.artistId = '7';
  await momentsArtist.page.bookArtist();
  assert.equal(momentsArtist.routes.length, 0);
  assert.equal(momentsArtist.modals[0].title, '进入小程序预约');

  // 5. create-order 内部作品筛选同步使用场景词 & shop-guidance 支持朋友圈分享
  const createOrderJs = fs.readFileSync(path.join(root, 'pages/client/create-order/index.js'), 'utf8');
  assert.match(createOrderJs, /matchesSceneCategory/);
  const shopGuidanceJs = fs.readFileSync(path.join(root, 'pages/client/shop-guidance/index.js'), 'utf8');
  assert.match(shopGuidanceJs, /onShareTimeline\s*\(/);

  // 6. 预约同款与同类预约页头部/按钮布局防挤压检查
  const createOrderWxss = fs.readFileSync(path.join(root, 'pages/client/create-order/index.wxss'), 'utf8');
  const createOrderWxml = fs.readFileSync(path.join(root, 'pages/client/create-order/index.wxml'), 'utf8');
  assert.match(createOrderWxss, /\.action-btn-sm\.booking-action\s*\{[^}]*width:\s*auto;[^}]*white-space:\s*nowrap;/, '同款重选/删除按钮必须自适应宽度防止挤压标题');
  assert.match(createOrderWxss, /\.selected-work-title-wrap\s*\{[^}]*flex-direction:\s*column;/, '已选同款标题区应纵向排布');
  assert.match(createOrderWxss, /\.work-service-lines-head\s+\.work-service-note\s*\{[^}]*margin-bottom:\s*0;/, '服务组成副标题基线应与左侧对齐');
  assert.match(createOrderWxml, /class="home-retry-btn booking-action"[^>]*bindtap="refreshHomeQuote"/, '创建预约上门费重算按钮应使用明确布局类');

  const quoteBookingWxml = fs.readFileSync(path.join(root, 'pages/client/quote-booking/index.wxml'), 'utf8');
  const quoteBookingWxss = fs.readFileSync(path.join(root, 'pages/client/quote-booking/index.wxss'), 'utf8');
  assert.match(quoteBookingWxml, /class="quote-retry-fee"[^>]*bindtap="refreshHomeQuote"/, '报价预约上门费重算按钮应有明确样式类');
  assert.match(quoteBookingWxss, /\.address-card\s+\.heading\s+\.address-change-btn\s*\{[^}]*margin-top:\s*0;/, '报价预约更换地址按钮不应被默认竖排样式覆盖');

  const quoteConfirmWxss = fs.readFileSync(path.join(root, 'pages/client/quote-confirm/index.wxss'), 'utf8');
  assert.match(quoteConfirmWxss, /\.schedule-head>view\s*\{[^}]*flex:\s*1;\s*min-width:\s*0;/, '报价确认选时头部左侧应允许自适应收缩');
  assert.match(quoteConfirmWxss, /\.quote-retry-fee\s*\{[^}]*width:\s*100%;/, '报价确认重算上门费按钮应全宽对齐');

  const techCreateOrderWxss = fs.readFileSync(path.join(root, 'pages/technician/create-order/index.wxss'), 'utf8');
  assert.match(techCreateOrderWxss, /\.submit-btn\.booking-action\s*\{[^}]*width:\s*auto;[^}]*white-space:\s*nowrap;/, '代客预约底部提交按钮应自适应宽度防止挤压金额区');

  // 7. 公开分享联系美甲师弹窗：左右排版、无微信号改绑定美甲师（微信手机号注册绑定）、继续浏览进入更多作品
  const publicWorkWxml = fs.readFileSync(path.join(root, 'pages/client/public-work/index.wxml'), 'utf8');
  const publicWorkWxss = fs.readFileSync(path.join(root, 'pages/client/public-work/index.wxss'), 'utf8');
  const artistHomeWxss = fs.readFileSync(path.join(root, 'pages/client/artist-home/index.wxss'), 'utf8');
  assert.match(publicWorkWxss, /\.nb-contact-actions\s*\{[^}]*flex-direction:\s*row;/, '联系弹窗底部按钮必须左右并排');
  assert.match(publicWorkWxss, /\.nb-action-primary\s*\{[^}]*color:\s*var\(--nb-inverse\);/, '联系弹窗主按钮文字必须为反白可见色');
  assert.match(artistHomeWxss, /\.nb-contact-actions\s*\{[^}]*flex-direction:\s*row;/, '美甲师主页联系弹窗底部按钮必须左右并排');
  assert.match(artistHomeWxss, /\.nb-action-primary\s*\{[^}]*color:\s*var\(--nb-inverse\);/, '美甲师主页联系弹窗主按钮文字必须为反白可见色');
  assert.match(publicWorkWxml, /catchtap="browseMoreArtistWorks"[\s\S]*继续浏览作品/);
  assert.match(publicWorkWxml, /wx:if="\{\{visitorInfo\.wechat\}\}"[\s\S]*goOnlineChatAfterLogin[\s\S]*<button wx:else[^>]*bindgetphonenumber="bindArtistByWechatPhone"[^>]*>[\s\S]*绑定美甲师/);

  const completeCalls = [];
  const quickBindCalls = [];
  const publicContact = loadPage('pages/client/public-work/index.js', {
    api: {
      auth: {
        completeWechatClient: async (payload) => {
          completeCalls.push(payload);
          return {
            authenticated: true,
            role: 'client',
            accessToken: 'client-jwt',
            client: { id: 88, name: '新客人' },
            technicians: [{ id: 1, techId: 7, bindingStatus: 'active', isDefault: true, technician: { id: 7 } }]
          };
        }
      },
      client: {
        profile: {
          bindQuickBooking: async (techId, inviteCode) => {
            quickBindCalls.push({ techId, inviteCode });
            return { technicians: [{ id: 1, techId, bindingStatus: 'active', isDefault: true, technician: { id: techId } }] };
          }
        }
      }
    }
  });
  publicContact.page._techId = 7;
  publicContact.page.inviteCode = 'INVITE7';
  publicContact.page.data.showContactModal = true;
  await publicContact.page.bindArtistByWechatPhone({ detail: { code: 'phone-code-1' } });
  assert.equal(completeCalls.length, 1);
  assert.equal(completeCalls[0].inviteCode, 'INVITE7');
  assert.equal(completeCalls[0].phoneCode, 'phone-code-1');
  assert.equal(completeCalls[0].quickBookingTechId, 7);
  assert.equal(quickBindCalls.length, 0, '新客注册返回的绑定记录已含该美甲师时无需重复绑定');
  assert.equal(publicContact.page.data.showContactModal, false);
  assert.equal(publicContact.page.data.isLoggedIn, true);

  publicContact.page.data.showContactModal = true;
  publicContact.page.browseMoreArtistWorks();
  assert.equal(publicContact.page.data.showContactModal, false);
  assert.match(publicContact.routes[0], /^\/pages\/client\/artist-home\/index\?id=7/);

  console.log('预约入口与报价直约闭环验证全部通过');
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

// 折叠 resize 只改变提交栏尺寸，不得重置表单或触发提交。
{
  const { page, routes } = loadPage('pages/client/create-order/index.js');
  const draft = {
    serviceDate: '2026-11-20', startTime: '14:30', remark: '保留备注',
    selectedAddressId: 9, selectedAddress: { id: 9, detail: '测试地址' },
    selectedServiceIds: [1, 2], selectedTechId: 7
  };
  Object.assign(page.data, draft);
  let height = 80;
  page.createSelectorQuery = () => ({
    select() { return this; },
    boundingClientRect(callback) { callback({ height }); return this; },
    exec() {}
  });
  for (height of [80, 96, 72, 80]) {
    page.onResize({ size: { windowWidth: height === 96 ? 840 : 375 } });
    for (const key of Object.keys(draft)) assert.deepEqual(page.data[key], draft[key]);
    assert.equal(page.data.submitBarHeight, height);
  }
  assert.deepEqual(routes, []);
  console.log('PASS booking resize preserves date, slot, address and draft');
}
