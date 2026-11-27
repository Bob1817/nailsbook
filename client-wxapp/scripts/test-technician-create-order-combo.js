const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const wxml = fs.readFileSync(path.join(root, 'pages/technician/create-order/index.wxml'), 'utf8');
const wxss = fs.readFileSync(path.join(root, 'pages/technician/create-order/index.wxss'), 'utf8');
const json = JSON.parse(fs.readFileSync(path.join(root, 'pages/technician/create-order/index.json'), 'utf8'));
const jsFile = path.join(root, 'pages/technician/create-order/index.js');
const js = fs.readFileSync(jsFile, 'utf8');

// 1. 模板结构与组件注册契约：统一遵循快捷报价模块标准
assert(json.usingComponents['service-picker-sheet'], 'create-order 必须注册 service-picker-sheet 组件');
assert(json.usingComponents['selected-service-list'], 'create-order 必须注册 selected-service-list 组件');
assert(json.usingComponents['quote-adjust-card'], 'create-order 必须注册 quote-adjust-card 组件');

assert(wxml.includes('<selected-service-list'), 'create-order/index.wxml 必须渲染 selected-service-list 已选服务清单');
assert(wxml.includes('<service-picker-sheet'), 'create-order/index.wxml 必须包含 service-picker-sheet 搜索选择抽屉');
assert(wxml.includes('<quote-adjust-card'), 'create-order/index.wxml 必须包含 quote-adjust-card 最终报价调整卡片');
assert(wxml.includes('bindpricechange="onServicePriceChange"'), '必须支持单项服务价格修改');
assert(wxml.includes('bindremove="onRemoveSelectedService"'), '必须支持单项服务移除');
assert(wxml.includes('bindadd="openServicePicker"'), '必须支持搜索添加系统服务');

// 2. 样式契约：吸底操作栏防错版与触控尺寸规范
assert(wxss.includes('.submit-bar'), '必须包含 .submit-bar 吸底操作栏样式');
assert(wxss.includes('.submit-action-row'), '必须包含 .submit-action-row 操作行');
assert(/\.submit-quote-summary\s*\{[^}]*flex-shrink:\s*0;/s.test(wxss), '金额摘要区不得被挤压缩成竖排');
assert(/\.quote-label\s*\{[^}]*white-space:\s*nowrap;/s.test(wxss), '报价合计标签不得纵向拆字换行');
assert(/\.quote-price-wrap\s*\{[^}]*white-space:\s*nowrap;/s.test(wxss), '价格展示区不得换行错版');
assert(/\.submit-btn\.booking-action\s*\{[^}]*min-height:\s*44px;/s.test(wxss), '提交按钮必须满足 44px 移动端触控标准');
assert(/\.submit-btn\.booking-action\s*\{[^}]*white-space:\s*nowrap;/s.test(wxss), '提交按钮文字不得折行');

// 3. 业务逻辑契约：获取美甲师服务、搜索添加、单项改价、组合累加原价、最终报价自动联动与可覆盖
let pageDef;
vm.runInNewContext(js, {
  Page: (def) => { pageDef = def; },
  require: () => ({
    technician: {
      auth: { getUserInfo: async () => ({}) },
      services: { list: async () => [] },
      customers: { list: async () => ({ data: [] }) },
      orders: { create: async () => ({ id: 1 }) }
    },
    upload: {}
  }),
  getApp: () => ({ globalData: { token: 'mock', role: 'technician' } }),
  wx: { redirectTo: () => {}, showToast: () => {} },
  console
});

const instance = {
  ...pageDef,
  data: JSON.parse(JSON.stringify(pageDef.data)),
  setData(update) {
    Object.assign(this.data, update);
  }
};

// 注入美甲师制定的服务内容和价格
instance.data.services = [
  { id: 1, name: '基础护理与修形', durationMinutes: 60, price: '198.00' },
  { id: 2, name: '色彩与款式制作', durationMinutes: 240, price: '498.00' },
  { id: 3, name: '卸甲服务', durationMinutes: 45, price: '98.00' }
];

// 打开选择器抽屉
pageDef.openServicePicker.call(instance);
assert.equal(instance.data.showServicePicker, true, '点击添加入口应打开服务选择抽屉');

// 确认选择服务 1
pageDef.onServicePickerConfirm.call(instance, { detail: { selectedIds: ['1'] } });
assert.equal(instance.data.selectedServicesCount, 1, '应成功添加 1 项服务');
assert.equal(instance.data.duration, 60, '预估时长应带出服务默认时长');
assert.equal(instance.data.subtotalText, '198.00', '组合累加原始价格应为 198.00');
assert.equal(instance.data.price, '198.00', '最终报价默认自动联动为组合累加原始价格');
assert.equal(instance.data.serviceNames, '基础护理与修形');
assert.equal(instance.data.selectedServices[0].customPrice, '198', '默认显示服务的制定价格');

// 组合添加服务 2（包含服务 1 和服务 2）
pageDef.onServicePickerConfirm.call(instance, { detail: { selectedIds: ['1', '2'] } });
assert.equal(instance.data.selectedServicesCount, 2, '组合选择 2 项服务');
assert.equal(instance.data.duration, 300, '预估时长应累加为 300 分钟');
assert.equal(instance.data.subtotalText, '696.00', '组合累加原始价格为 198 + 498 = 696.00');
assert.equal(instance.data.price, '696.00', '最终报价默认联动为 696.00');
assert.equal(instance.data.serviceNames, '基础护理与修形 + 色彩与款式制作');

// 美甲师修改单项服务价格（例如将服务 1 修改为 250 元）
pageDef.onServicePriceChange.call(instance, { detail: { id: '1', value: '250' } });
assert.equal(instance.data.selectedServices[0].customPrice, '250', '已选服务应保留美甲师修改的价格');
assert.equal(instance.data.subtotalText, '748.00', '组合累加原始价格实时重新计算为 250 + 498 = 748.00');
assert.equal(instance.data.price, '748.00', '最终报价联动更新为最新累加价格');

// 美甲师手动在最终报价输入框填写折扣最终报价（例如 700 元）
pageDef.onPriceAdjustInput.call(instance, { detail: { value: '700' } });
assert.equal(instance.data.price, '700', '美甲师填写的最终报价应被保留');

// 移除服务 2
pageDef.onRemoveSelectedService.call(instance, { detail: { id: '2' } });
assert.equal(instance.data.selectedServicesCount, 1, '移除后剩余 1 项服务');
assert.equal(instance.data.duration, 60, '时长恢复为 60 分钟');
assert.equal(instance.data.subtotalText, '250.00', '累加原价更新为 250.00');
assert.equal(instance.data.serviceNames, '基础护理与修形');

// 清空已选服务
pageDef.clearSelectedServices.call(instance);
assert.equal(instance.data.selectedServicesCount, 0, '清空后已选服务数归零');
assert.equal(instance.data.subtotalText, '0.00');
assert.equal(instance.data.price, '');
assert.equal(instance.data.serviceNames, '');

console.log('美甲师端代客预约统一报价模块交互与防错版视觉规范检查全部通过');
