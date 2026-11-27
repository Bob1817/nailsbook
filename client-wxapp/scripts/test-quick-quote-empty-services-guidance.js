/**
 * test-quick-quote-empty-services-guidance.js
 * 验证快捷报价在无系统服务时的空状态引导交互：
 * 1. 弹层不再简单提示“暂无已生效且设置价格的服务”，而是展示结构化引导卡片与“前往新增系统服务”按钮；
 * 2. 点击“前往新增系统服务”关闭弹层并跳转至 /pages/technician/services/index?action=create；
 * 3. 服务管理页面支持识别 action=create 自动打开新增表单；
 * 4. 从服务管理页面添加后返回快捷报价时，onShow 自动拉取最新服务列表并同步更新。
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

// 1. 检查 WXML 文件结构
const wxml = fs.readFileSync(path.join(__dirname, '../pages/technician/quick-quote/index.wxml'), 'utf8');
assert(wxml.includes('sheet-empty-state'), 'WXML 必须包含 sheet-empty-state 引导卡片');
assert(wxml.includes('sheet-empty-btn'), 'WXML 必须包含 sheet-empty-btn 跳转按钮');
assert(wxml.includes('goToServiceSettings'), 'WXML 必须绑定 goToServiceSettings 事件');
assert(wxml.includes('尚未配置系统服务'), 'WXML 必须展示明确的引导标题');
assert(wxml.includes('前往新增系统服务'), 'WXML 必须展示行动号召按钮文案');
assert(!wxml.includes('<text wx:if="{{!services.length}}" class="sheet-empty">暂无已生效且设置价格的服务</text>'), '不得残留旧版冷冰冰的单行文字提示');

const wxss = fs.readFileSync(path.join(__dirname, '../pages/technician/quick-quote/index.wxss'), 'utf8');
assert(wxss.includes('env(safe-area-inset-bottom)'), '弹窗空状态必须适配底部安全区');
assert(/\.sheet-empty-state\s*\{[^}]*padding:[^;]*env\(safe-area-inset-bottom\)/s.test(wxss), '空状态容器底部必须包含安全区留白');
assert(/\.sheet-empty-btn\s*\{[^}]*min-height:\s*88rpx/s.test(wxss), '按钮必须满足44px触控规范');

console.log('✓ WXML 模板引导结构与 WXSS 布局规范校验通过');

// 2. 模拟 JS 运行时环境
let navigatedUrl = '';
global.wx = {
  navigateTo: ({ url }) => { navigatedUrl = url; },
  showToast: () => {},
  showModal: () => {},
};

let quotePageConfig = null;
let servicesPageConfig = null;

global.Page = (cfg) => {
  if (cfg.goToServiceSettings) {
    quotePageConfig = cfg;
  } else if (cfg.openCreate) {
    servicesPageConfig = cfg;
  }
};

const api = require('../services/api');

require('../pages/technician/quick-quote/index.js');
require('../pages/technician/services/index.js');

assert(quotePageConfig, 'quick-quote Page 应已注册');
assert(servicesPageConfig, 'services Page 应已注册');

function createInstance(cfg) {
  const inst = Object.assign({}, cfg);
  inst.data = JSON.parse(JSON.stringify(cfg.data));
  inst.setData = function (patch) {
    Object.assign(this.data, patch);
  };
  return inst;
}

async function runTests() {
  console.log('--- 测试 1: 首次无服务时快捷报价进入与弹窗引导 ---');
  api.technician = {
    auth: { getUserInfo: async () => ({ shopService: true }) },
    services: {
      list: async () => [] // 模拟美甲师尚未设置任何系统服务
    }
  };

  const quoteInst = createInstance(quotePageConfig);
  await quoteInst.onLoad({});

  assert.strictEqual(quoteInst.data.services.length, 0, '服务列表应为空');

  // 打开服务选择器
  quoteInst.openServicePicker();
  assert.strictEqual(quoteInst.data.showServicePicker, true, '选择器弹层已打开');

  // 用户点击“前往新增系统服务”
  navigatedUrl = '';
  quoteInst.goToServiceSettings();
  assert.strictEqual(quoteInst.data.showServicePicker, false, '弹层应自动关闭');
  assert.strictEqual(navigatedUrl, '/pages/technician/services/index?action=create', '应跳转至系统服务设置页面并携带 action=create 参数');
  console.log('✓ 弹窗引导点击正常，跳转至系统服务设置页面并携带 action=create');

  console.log('--- 测试 2: 服务管理页面响应 action=create 自动打开新增表单 ---');
  const servicesInst = createInstance(servicesPageConfig);
  await servicesInst.onLoad({ action: 'create' });

  assert.strictEqual(servicesInst.data.showForm, true, '服务管理页应自动打开新建服务表单');
  assert.strictEqual(servicesInst.data.editingId, null, '应为新建模式');
  console.log('✓ 服务管理页正确识别 action=create 并自动呼起新建表单');

  console.log('--- 测试 3: 新增服务后返回快捷报价自动同步更新 ---');
  // 模拟美甲师添加了服务后，api 返回最新服务
  api.technician.services.list = async () => [
    { id: 'svc-1', name: '精致法式美甲', price: '168.00', durationMinutes: 90, category: 'basic_care', isActive: true, isBookable: true }
  ];

  await quoteInst.onShow();
  assert.strictEqual(quoteInst.data.services.length, 1, '返回后 onShow 应自动拉取最新配置的服务');
  assert.strictEqual(quoteInst.data.services[0].name, '精致法式美甲');
  console.log('✓ 新增后返回快捷报价页面，服务项目无缝同步呈现');

  console.log('★ 快捷报价空系统服务引导交互测试全数通过！');
}

runTests().catch(err => {
  console.error('测试失败:', err);
  process.exit(1);
});
