const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

(async () => {
  // 1. 美甲师首页「下一单」自适应状态与提示校验
  const techCardWxml = read('components/technician-booking-card/index.wxml');
  const techHomeWxml = read('pages/technician/home/index.wxml');
  assert.match(techCardWxml, /order\._heroActionHint/);
  assert.match(techCardWxml, /order\.status === 'pending_quote'[\s\S]*立即报价/);
  assert.match(techCardWxml, /order\.status === 'pending_confirm'[\s\S]*拒绝排期[\s\S]*确认排期/);
  assert.match(techHomeWxml, /variant="hero"[^>]*bind:quote="onTodoQuote"[^>]*bind:confirm="confirmConfirmation"[^>]*bind:refuse="refuseConfirmation"/);

  let techPage;
  const techStorage = { role: 'technician', token: 'tech-jwt', userInfo: { id: 7, name: '听栖' } };
  const futureStart = new Date(Date.now() + 3600_000).toISOString();
  const futureEnd = new Date(Date.now() + 7200_000).toISOString();
  const pendingQuoteOrder = {
    id: 101,
    orderNo: 'NB101',
    status: 'pending_quote',
    startTime: futureStart,
    endTime: futureEnd,
    customerName: '林小姐',
    customerPhone: '13800138000',
    shopName: '听栖美甲',
    serviceType: '到店美甲',
    quoteVersion: 1
  };
  const pendingShopOrder = {
    id: 102,
    orderNo: 'NB102',
    status: 'pending_shop',
    startTime: futureStart,
    endTime: futureEnd,
    customerName: '方人也',
    customerPhone: '13800000000',
    shopName: '听栖美甲',
    serviceType: '到店美甲'
  };
  let mockTrips = [];
  const techWx = {
    getStorageSync: (k) => techStorage[k],
    setStorageSync: (k, v) => { techStorage[k] = v; },
    navigateTo() {},
    reLaunch() {},
    showToast() {},
    showModal() {}
  };
  const techApp = () => ({
    globalData: { role: 'technician', token: 'tech-jwt', userInfo: techStorage.userInfo },
    getIsTourist: () => false
  });
  global.wx = techWx;
  global.getApp = techApp;
  const techRequire = createRequire(path.join(root, 'pages/technician/home/index.js'));
  vm.runInNewContext(read('pages/technician/home/index.js'), {
    Page: (v) => { techPage = v; },
    wx: techWx,
    getApp: techApp,
    require: (name) => {
      if (name.includes('services/api')) {
        return {
          technician: {
            orders: {
              trips: async () => mockTrips,
              list: async () => [pendingQuoteOrder, ...mockTrips],
              incomeCalendar: async () => ({ orders: [] })
            },
            works: { list: async () => [] },
            insights: { overview: async () => null },
            wechatSubscriptions: { status: async () => ({ templates: {} }) },
            actionTasks: { today: async () => [] }
          },
          chat: { technician: { conversations: async () => [] } }
        };
      }
      if (name.includes('booking-realtime')) return { start() {} };
      if (name.includes('wechat-subscription')) {
        return {
          claimFirstSubscriptionPrompt: () => false,
          getBookingReminderResultState: () => 'missing',
          isSubscriptionCategoryMissing: () => false,
          isSubscriptionCategoryUnavailable: () => false,
          prepareBookingReminderStatus: async () => null,
          requestBookingReminder: async () => ({ skipped: true })
        };
      }
      return techRequire(name);
    },
    setTimeout,
    clearTimeout,
    Date,
    console
  });

  const techCtx = { ...techPage, data: JSON.parse(JSON.stringify(techPage.data)), setData(p) { Object.assign(this.data, p); } };
  await techCtx.loadDashboard({ silent: true });
  assert.strictEqual(techCtx.data.nextOrder, null, '待报价或待确认预约不应展示在美甲师首页「下一单」');
  assert.equal(techCtx.data.confirmationTodos.length, 1, '待报价预约应展示在「待处理事项」');
  assert.equal(techCtx.data.confirmationTodos[0].id, 101);

  // 当存在待到店/待上门行程时，「下一单」正确展示该行程
  mockTrips = [pendingShopOrder];
  await techCtx.loadDashboard({ silent: true });
  assert.ok(techCtx.data.nextOrder, '存在待到店行程时应展示在「下一单」');
  assert.equal(techCtx.data.nextOrder.id, 102);
  assert.equal(techCtx.data.nextOrder._heroStatusLabel, '待到店');
  assert.equal(techCtx.data.confirmationTodos.length, 1, '待处理事项中仍保留待报价预约');

  // 当行程完成时，「下一单」撤下
  mockTrips = [{ ...pendingShopOrder, status: 'completed' }];
  await techCtx.loadDashboard({ silent: true });
  assert.strictEqual(techCtx.data.nextOrder, null, '预约完成后应从「下一单」中撤下');

  // hero 变体触发 confirm 应向父页派发 confirm 事件
  let cardDef;
  vm.runInNewContext(read('components/technician-booking-card/index.js'), {
    Component: (v) => { cardDef = v; },
    console
  });
  const emitted = [];
  const cardCtx = {
    ...cardDef.methods,
    data: { variant: 'hero', order: { id: 102 } },
    setData(p) { Object.assign(this.data, p); },
    triggerEvent(name, detail) { emitted.push({ name, detail }); }
  };
  cardCtx.confirm();
  assert.equal(emitted[0].name, 'confirm');
  assert.equal(emitted[0].detail.id, 102);

  // 2. 客户端首页「我的预约」自适应状态、同意报价与我再想想校验
  const clientHomeWxml = read('pages/client/home/index.wxml');
  assert.match(clientHomeWxml, /upcomingOrder\.status === 'pending_agree'[\s\S]*我再想想[\s\S]*同意报价/);

  let clientPage;
  const acceptedCalls = [];
  const rejectedCalls = [];
  let currentOrder = {
    id: 201,
    status: 'pending_agree',
    startTime: futureStart,
    endTime: futureEnd,
    quotePrice: 520,
    quoteVersion: 3,
    technician: { id: 7, name: '听栖', phone: '13800138000' },
    shopName: '听栖美甲',
    address: '西湖区'
  };
  const clientStorage = { role: 'client', token: 'client-jwt', client_token: 'client-jwt', userInfo: { id: 9 } };
  const clientWx = {
    getStorageSync: (k) => clientStorage[k],
    setStorageSync: (k, v) => { clientStorage[k] = v; },
    showModal: (o) => o.success({ confirm: true }),
    showActionSheet: (o) => o.success({ tapIndex: 0 }),
    showLoading() {},
    hideLoading() {},
    showToast() {},
    navigateTo() {}
  };
  const clientApp = () => ({ globalData: { role: 'client', token: 'client-jwt' } });
  global.wx = clientWx;
  global.getApp = clientApp;
  const clientRequire = createRequire(path.join(root, 'pages/client/home/index.js'));
  vm.runInNewContext(read('pages/client/home/index.js'), {
    Page: (v) => { clientPage = v; },
    wx: clientWx,
    getApp: clientApp,
    require: (name) => {
      if (name.includes('services/api')) {
        return {
          client: {
            home: async () => ({ works: [], technician: { id: 7, name: '听栖' }, technicianCount: 1 }),
            orders: {
              list: async () => [currentOrder],
              acceptQuote: async (id, deposit, version) => {
                acceptedCalls.push({ id, deposit, version });
                currentOrder = { ...currentOrder, status: 'pending_confirm' };
                return currentOrder;
              },
              rejectQuote: async (id, reason, version) => {
                rejectedCalls.push({ id, reason, version });
                currentOrder = { ...currentOrder, status: 'pending_quote' };
                return currentOrder;
              }
            },
            likes: { list: async () => [] },
            works: { list: async () => ({ list: [], total: 0 }) },
            wechatSubscriptions: { status: async () => ({ templates: {} }) }
          },
          public: { artists: { detail: async () => ({ shopAddresses: [] }) } }
        };
      }
      if (name.includes('wechat-subscription')) {
        return {
          claimFirstSubscriptionPrompt: () => false,
          getBookingReminderResultState: () => 'missing',
          isSubscriptionCategoryMissing: () => false,
          prepareBookingReminderStatus: async () => null,
          requestBookingReminder: async () => ({ skipped: true })
        };
      }
      return clientRequire(name);
    },
    setTimeout,
    clearTimeout,
    Date,
    console
  });

  const clientCtx = {
    ...clientPage,
    data: JSON.parse(JSON.stringify(clientPage.data)),
    setData(p) { Object.assign(this.data, p); },
    loadMoreWorks() {}
  };
  await clientCtx.loadData();
  assert.equal(clientCtx.data.upcomingOrder.status, 'pending_agree');
  assert.equal(clientCtx.data.upcomingOrder.priceText, '¥520');
  assert.match(clientCtx.data.upcomingOrder.actionHint, /美甲师已发送报价.*¥520/);

  await clientCtx.agreeUpcomingQuote();
  assert.deepEqual(acceptedCalls[0], { id: 201, deposit: 0, version: 3 });
  assert.equal(clientCtx.data.upcomingOrder.status, 'pending_confirm');
  assert.match(clientCtx.data.upcomingOrder.actionHint, /等待美甲师最终确认排期/);

  currentOrder = { ...currentOrder, status: 'pending_agree', quoteVersion: 4 };
  await clientCtx.loadData();
  await clientCtx.rejectUpcomingQuote();
  assert.deepEqual(rejectedCalls[0], { id: 201, reason: '时间还想再调整', version: 4 });
  assert.equal(clientCtx.data.upcomingOrder.status, 'pending_quote');
  assert.match(clientCtx.data.upcomingOrder.actionHint, /等待美甲师为您报价/);

  console.log('美甲师首页下一单与客户首页我的预约自适应状态操作验证通过');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
