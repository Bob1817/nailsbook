/**
 * test-accepting-setup-checklist.js
 * 验证美甲师开启接单前置引导配置清单全流程：
 * 1. 步骤 1：服务内容配置与校验（至少 1 项名称与价格）；
 * 2. 步骤 2：服务形式与时间配置（到店美甲店铺名称/地址/营业时间 + 上门美甲范围/路费/上门时间，并综合计算接单时间）；
 * 3. 步骤 3：接单接待能力与每周休息日设置；
 * 4. 保存并开启接单：
 *    - 自动同步创建服务项目；
 *    - 自动创建并同步店铺信息至店铺管理；
 *    - 自动同步上门美甲规则；
 *    - 自动同步综合工作时间至排期工作方案；
 *    - 自动同步接单容量与缓冲时间；
 *    - 正式调用 updateStatus('active') 开启接单状态，并持久化本地缓存；
 * 5. 工作台首页未开启接单引导横幅展示与点击跳转。
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

// 1. 检查 WXML / JSON 静态文件完整性
const wxml = fs.readFileSync(path.join(__dirname, '../pages/technician/accepting-setup/index.wxml'), 'utf8');
const json = JSON.parse(fs.readFileSync(path.join(__dirname, '../pages/technician/accepting-setup/index.json'), 'utf8'));
const appJson = JSON.parse(fs.readFileSync(path.join(__dirname, '../app.json'), 'utf8'));

assert(appJson.subPackages.some(sp => sp.root === 'pages/technician' && sp.pages.includes('accepting-setup/index')), 'app.json 必须注册 accepting-setup/index');
assert(wxml.includes('STEP 1 OF 3') && wxml.includes('设置系统服务项目与价格'), 'WXML 必须包含步骤 1 服务内容设置');
assert(wxml.includes('STEP 2 OF 3') && wxml.includes('选择服务形式并设置服务时间'), 'WXML 必须包含步骤 2 服务形式与时间设置');
assert(wxml.includes('STEP 3 OF 3') && wxml.includes('设置接单能力与每周休息日'), 'WXML 必须包含步骤 3 接单能力与休息日设置');
assert(wxml.includes('综合接单时段预览'), 'WXML 必须包含综合接单时段预览');
assert(wxml.includes('保存配置并开启接单'), 'WXML 必须包含保存配置并开启接单按钮');

assert(wxml.includes('time-range-input-group'), 'WXML 必须使用精修后的时间范围输入框形式');
assert(wxml.includes('form-sheet') && wxml.includes('sheet-header'), 'WXML 必须包含与服务管理一致的抽屉表单交互');
assert(wxml.includes('openAddService') && wxml.includes('openEditService'), 'WXML 必须绑定抽屉添加与编辑服务事件');
assert(wxml.includes('svc-card') && wxml.includes('svc-meta-group'), 'WXML 必须使用服务管理完全一致的卡片风格与两栏数据小灰盒');
assert(wxml.includes('btn-text'), 'WXML 按钮必须使用 btn-text 包裹文字确保垂直居中');

assert(json.usingComponents['nb-switch'] && json.usingComponents['location-field'], '页面必须注册精致开关与地图位置组件');
assert(wxml.includes('setup-fixed-footer'), 'WXML 必须使用统一固定在视口底部的操作栏');
assert(wxml.includes('forms-card') && wxml.includes('nb-switch'), 'WXML 必须使用服务形式一致的卡片风格与精致开关');
assert(wxml.includes('location-field') && wxml.includes('上门出发点'), 'WXML 必须包含上门出发点基准设置');

const homeWxml = fs.readFileSync(path.join(__dirname, '../pages/technician/home/index.wxml'), 'utf8');

assert(homeWxml.includes('wx:if="{{!needsAcceptingSetup}}" class="business-hero"'), '未配置前必须隐藏经营信息');
assert(homeWxml.includes('wx:if="{{!needsAcceptingSetup}}" class="card next-card'), '未配置前必须隐藏行程安排');
assert(homeWxml.includes('onboarding-todo-list'), '未配置前必须展示前置配置待办列表');
assert(homeWxml.includes('navigateToFeatureTodo'), '功能引导待办必须绑定 navigateToFeatureTodo 事件');
assert(homeWxml.includes('works-empty-guide') && homeWxml.includes('立即上传作品'), '热门作品模块必须包含暂无作品立即上传作品引导');

console.log('✓ 静态文件结构与步骤定义校验通过');

// 2. 模拟运行环境
let storage = {};
let navigatedUrl = '';
global.getApp = () => ({ globalData: {} });
global.getCurrentPages = () => [{}];
global.wx = {
  getStorageSync: (k) => storage[k] || '',
  setStorageSync: (k, v) => { storage[k] = v; },
  showToast: () => {},
  showModal: () => {},
  showLoading: () => {},
  hideLoading: () => {},
  reLaunch: ({ url }) => { navigatedUrl = url; },
  navigateTo: ({ url }) => { navigatedUrl = url; },
  navigateBack: () => {},
};

let setupPageConfig = null;
let homePageConfig = null;

global.Page = (cfg) => {
  if (cfg.saveAndActivate) {
    setupPageConfig = cfg;
  } else if (cfg.goToAcceptingSetup) {
    homePageConfig = cfg;
  }
};

const api = require('../services/api');

require('../pages/technician/accepting-setup/index.js');
require('../pages/technician/home/index.js');

assert(setupPageConfig, 'accepting-setup Page 应成功注册');
assert(homePageConfig, 'home Page 应成功注册');

function setPath(obj, path, val) {
  const parts = path.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    if (!cur[p] || typeof cur[p] !== 'object') cur[p] = {};
    cur = cur[p];
  }
  cur[parts[parts.length - 1]] = val;
}

function createInstance(cfg) {
  const inst = Object.assign({}, cfg);
  inst.data = JSON.parse(JSON.stringify(cfg.data));
  inst.setData = function (patch) {
    for (const [k, v] of Object.entries(patch)) {
      if (k.includes('.')) {
        setPath(this.data, k, v);
      } else {
        this.data[k] = v;
      }
    }
  };
  return inst;
}

async function runTests() {
  console.log('--- 测试 1: 首页未开启接单时展示引导卡片与跳转 ---');
  storage = {
    role: 'technician',
    technician_userInfo: { id: 101, name: '林苏', phone: '13800000001', status: 'inactive' },
  };

  const homeInst = createInstance(homePageConfig);
  homeInst.onShow();
  assert.strictEqual(homeInst.data.needsAcceptingSetup, true, '非活跃美甲师首页应显示接单前置引导卡片');

  navigatedUrl = '';
  homeInst.goToAcceptingSetup();
  assert.strictEqual(navigatedUrl, '/pages/technician/accepting-setup/index', '点击引导卡片应跳转至接单配置清单页');

  // 测试待办子项点击直达各配置步骤
  homeInst.goToAcceptingSetupStep({ currentTarget: { dataset: { step: 2 } } });
  assert.strictEqual(navigatedUrl, '/pages/technician/accepting-setup/index?step=2', '点击待办应支持带 step 参数直达对应配置项');

  // 测试功能引导待办点击跳转具体功能页面
  homeInst.navigateToFeatureTodo({ currentTarget: { dataset: { url: '/pages/technician/work-edit/index' } } });
  assert.strictEqual(navigatedUrl, '/pages/technician/work-edit/index', '点击上传作品待办应跳转作品发布页');

  homeInst.navigateToFeatureTodo({ currentTarget: { dataset: { url: '/pages/technician/quick-quote/index' } } });
  assert.strictEqual(navigatedUrl, '/pages/technician/quick-quote/index', '点击报价单待办应跳转快捷报价页');

  homeInst.toggleAllFeatureTodos();
  assert.strictEqual(homeInst.data.showAllFeatureTodos, true, '点击展开应切换展开全部待办状态');
  console.log('✓ 首页引导卡片与功能引导待办交互正常');

  console.log('--- 测试 2: 步骤 1 服务管理同款抽屉交互与时长输入框 ---');
  const setupInst = createInstance(setupPageConfig);
  setupInst.onLoad();

  // 测试打开添加服务抽屉
  setupInst.openAddService();
  assert.strictEqual(setupInst.data.showServiceSheet, true, 'openAddService 应打开抽屉');
  assert.strictEqual(setupInst.data.editingServiceIndex, null, '新加服务 editingServiceIndex 应为 null');

  // 输入服务信息并保存（预计时长为数字输入框形式）
  setupInst.onServiceFormInput({ currentTarget: { dataset: { field: 'name' } }, detail: { value: '法式晕染纯色美甲' } });
  setupInst.onServiceFormInput({ currentTarget: { dataset: { field: 'price' } }, detail: { value: '198' } });
  setupInst.onServiceFormInput({ currentTarget: { dataset: { field: 'durationMinutes' } }, detail: { value: '90' } });
  setupInst.saveServiceForm();

  assert.strictEqual(setupInst.data.showServiceSheet, false, '保存后抽屉应关闭');
  assert(setupInst.data.services.some(s => s.name === '法式晕染纯色美甲' && s.durationMinutes === 90), '保存后列表应包含新服务');

  // 测试编辑服务
  setupInst.openEditService({ currentTarget: { dataset: { index: 0 } } });
  assert.strictEqual(setupInst.data.showServiceSheet, true);
  assert.strictEqual(setupInst.data.editingServiceIndex, 0);
  setupInst.closeServiceSheet();
  assert.strictEqual(setupInst.data.showServiceSheet, false);

  // 清空测试边界校验
  setupInst.setData({ services: [{ name: '', price: '' }] });
  setupInst.nextToStep2();
  assert.strictEqual(setupInst.data.currentStep, 1, '空服务项目不得进入下一步');

  // 填写有效服务项目
  setupInst.setData({
    services: [
      { name: '法式晕染纯色美甲', price: '198', durationMinutes: 90 },
      { name: '本甲修护手部SPA', price: '88', durationMinutes: 45 },
    ],
  });
  setupInst.nextToStep2();
  assert.strictEqual(setupInst.data.currentStep, 2, '填写有效服务后成功进入步骤 2');
  console.log('✓ 步骤 1 服务内容抽屉表单交互、时长输入框与校验正常');

  console.log('--- 测试 3: 步骤 2 服务形式（到店+上门）与时间综合计算 ---');
  // 未选择任何形式应被拦截
  setupInst.setData({ shopEnabled: false, homeEnabled: false });
  setupInst.nextToStep3();
  assert.strictEqual(setupInst.data.currentStep, 2, '未选任何服务形式不得进入步骤 3');

  // 配置到店美甲与上门美甲双轨服务
  setupInst.setData({
    shopEnabled: true,
    shopName: '林苏美甲美睫工作室',
    shopCity: '杭州市',
    shopAddress: '西湖区文三路 100 号 3 幢 201 室',
    shopStartTime: '09:00',
    shopEndTime: '21:00',

    homeEnabled: true,
    homeOrigin: null,
    homeOriginText: '',
    homeRadius: 15,
    homeFee: '30',
    homeStartTime: '10:00',
    homeEndTime: '20:00',
  });
  // 未设置上门出发点时应被拦截
  setupInst.nextToStep3();
  assert.strictEqual(setupInst.data.currentStep, 2, '开启上门美甲但未设出发点基准不得进入步骤 3');

  // 设置出发点
  setupInst.setData({
    homeOrigin: { address: '西湖区文三路 100 号', latitude: 30.2741, longitude: 120.1551 },
    homeOriginText: '西湖区文三路 100 号',
  });
  setupInst._updateServiceTimeSummary();

  assert(setupInst.data.serviceTimeSummary.includes('到店 09:00 - 21:00'), '综合时段应包含到店营业时间');
  assert(setupInst.data.serviceTimeSummary.includes('上门 10:00 - 20:00'), '综合时段应包含上门服务时间');

  setupInst.nextToStep3();
  assert.strictEqual(setupInst.data.currentStep, 3, '成功进入步骤 3');
  console.log('✓ 步骤 2 服务形式、店铺信息、上门规则与综合接单时段计算正常');

  console.log('--- 测试 4: 步骤 3 接单能力与休息日调整 ---');
  setupInst.onConcurrentStepper({ currentTarget: { dataset: { delta: 1 } } }); // 1 -> 2 人
  assert.strictEqual(setupInst.data.concurrentLimit, 2, '同时接待人数调整正常');

  setupInst.onDailyLimitStepper({ currentTarget: { dataset: { delta: 2 } } }); // 6 -> 8 单
  assert.strictEqual(setupInst.data.dailyLimit, 8, '每日上限调整正常');

  setupInst.onBufferSelect({ currentTarget: { dataset: { minutes: 30 } } });
  assert.strictEqual(setupInst.data.bufferMinutes, 30, '缓冲时间调整正常');

  // 测试【更多】自定义间隔时间交互
  setupInst.onBufferMoreSelect();
  assert.strictEqual(setupInst.data.isCustomBuffer, true, '点击更多应激活自定义缓冲状态');
  setupInst.onCustomBufferInput({ detail: { value: '45' } });
  assert.strictEqual(setupInst.data.bufferMinutes, 45, '自定义输入45分钟应生效');

  // 设置周一休息
  setupInst.toggleWeekday({ currentTarget: { dataset: { key: 'mon' } } });
  assert(setupInst.data.restDaysSummary.includes('周一固定休息'), '休息日应显示周一休息');
  console.log('✓ 步骤 3 接单能力与每周休息日设置正常');

  console.log('--- 测试 5: 保存并开启接单与各模块数据同步 ---');
  const syncCalls = {
    servicesCreated: [],
    serviceTypeUpdated: null,
    scheduleUpdated: null,
    capacityUpdated: null,
    statusUpdated: null,
  };

  api.technician = {
    services: {
      create: async (data) => {
        syncCalls.servicesCreated.push(data);
        return { id: 'svc_' + Math.random(), ...data };
      },
    },
    auth: {
      updateServiceType: async (payload) => {
        syncCalls.serviceTypeUpdated = payload;
        return payload;
      },
      updateStatus: async (status, forms) => {
        syncCalls.statusUpdated = { status, forms };
        return { status };
      },
    },
    schedule: {
      update: async (payload) => {
        syncCalls.scheduleUpdated = payload;
        return payload;
      },
    },
    bookingDays: {
      updateCapacity: async (payload) => {
        syncCalls.capacityUpdated = payload;
        return payload;
      },
    },
  };

  await setupInst.saveAndActivate();

  // 验证同步结果
  assert.strictEqual(syncCalls.servicesCreated.length, 2, '应成功同步创建 2 个服务项目');
  assert.strictEqual(syncCalls.servicesCreated[0].name, '法式晕染纯色美甲');
  assert.strictEqual(syncCalls.servicesCreated[0].price, 198);

  // 验证店铺信息同步
  assert(syncCalls.serviceTypeUpdated.shopService === true, '应同步开启到店美甲');
  assert(Array.isArray(syncCalls.serviceTypeUpdated.shopAddresses), '应同步生成店铺地址列表');
  const createdShop = syncCalls.serviceTypeUpdated.shopAddresses[0];
  assert.strictEqual(createdShop.name, '林苏美甲美睫工作室');
  assert.strictEqual(createdShop.businessHours, '09:00 - 21:00');
  assert.strictEqual(createdShop.enabled, true);
  assert.strictEqual(createdShop.bookingSelected, true);

  // 验证上门美甲规则同步
  assert(syncCalls.serviceTypeUpdated.homeService === true, '应同步开启上门美甲');
  const createdHome = syncCalls.serviceTypeUpdated.homeServiceSettings;
  assert.strictEqual(createdHome.tiers[0].maxKm, 15);
  assert.strictEqual(createdHome.tiers[0].feeFen, 3000);
  assert.strictEqual(createdHome.startTime, '10:00');
  assert.strictEqual(createdHome.endTime, '20:00');

  // 验证工作时间与方案同步
  assert.strictEqual(syncCalls.scheduleUpdated.schemes[0].startTime, '09:00');
  assert.strictEqual(syncCalls.scheduleUpdated.schemes[0].endTime, '21:00');
  assert.strictEqual(syncCalls.scheduleUpdated.schemes[0].days.includes('mon'), false, '周一设为休息日，排期方案不应包含周一');

  // 验证接单容量同步
  assert.strictEqual(syncCalls.capacityUpdated.dailyBookingLimit, 8);
  assert.strictEqual(syncCalls.capacityUpdated.appointmentBufferMinutes, 45);

  // 验证开启状态
  assert.strictEqual(syncCalls.statusUpdated.status, 'active', '应调用 updateStatus 切换为 active');
  assert.strictEqual(storage.userInfo.status, 'active', '本地缓存状态应同步更新为 active');

  console.log('✓ 数据全链路同步至服务、店铺、上门、排期、容量及接单状态生效！');

  console.log('--- 测试 6: 待办项动态条件判断（非空消失，删除为空再次显示） ---');
  let mockWorks = [];
  let mockServices = [];
  api.technician.orders = {
    trips: async () => [],
    list: async () => [],
    incomeCalendar: async () => null,
  };
  api.technician.works = { list: async () => mockWorks };
  api.technician.services = { list: async () => mockServices };
  api.technician.customers = { list: async () => [] };
  api.technician.bookingQuotes = { list: async () => [] };
  api.technician.tagTemplates = { list: async () => [] };
  api.technician.actionTasks = { today: async () => [] };
  api.technician.insights = { overview: async () => null };
  api.technician.wechatSubscriptions = { status: async () => null };

  storage.technician_userInfo = { id: 101, status: 'inactive' };
  storage.userInfo = { id: 101, status: 'inactive' };

  const dynamicHome = createInstance(homePageConfig);
  await dynamicHome.loadDashboard();
  let keys = dynamicHome.data.pendingFeatureTodos.map(t => t.key);
  assert(keys.includes('work'), '作品为空时应显示【上传第一个作品】待办');
  assert(keys.includes('service'), '服务为空时应显示【创建第一个服务】待办');

  // 配置了作品与服务（不为空）
  mockWorks = [{ id: 'w1', title: '纯色美甲' }];
  mockServices = [{ id: 's1', name: '法式美甲' }];
  storage.userInfo.shopAddresses = [{ name: '工作室' }];
  storage.userInfo.status = 'active';

  await dynamicHome.loadDashboard();
  keys = dynamicHome.data.pendingFeatureTodos.map(t => t.key);
  assert(!keys.includes('work'), '作品配置不为空时，作品待办应消失');
  assert(!keys.includes('service'), '服务配置不为空时，服务待办应消失');
  assert(!keys.includes('shop'), '店铺配置不为空时，店铺待办应消失');
  assert(!keys.includes('profile'), '主页状态开启时不为空，主页待办应消失');

  // 模拟美甲师删除所有作品（重新变为空）
  mockWorks = [];
  await dynamicHome.loadDashboard();
  keys = dynamicHome.data.pendingFeatureTodos.map(t => t.key);
  assert(keys.includes('work'), '作品删除变为空后，应再次显示【上传第一个作品】待办');
  console.log('✓ 待办动态条件测试通过：非空消失不再提醒，删除变为空则再次显示待办！');
  console.log('★ 开启接单配置清单全流程自动化测试通过！');
}

runTests().catch(err => {
  console.error('测试失败:', err);
  process.exit(1);
});
