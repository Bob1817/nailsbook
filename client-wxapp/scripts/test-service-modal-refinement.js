const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('=== 测试：未输入价格与时长时，直接使用默认值保存 ===');

// 1. 静态结构检查
const servicesWxml = fs.readFileSync(path.join(__dirname, '../pages/technician/services/index.wxml'), 'utf8');
const setupWxml = fs.readFileSync(path.join(__dirname, '../pages/technician/accepting-setup/index.wxml'), 'utf8');

// 校验 WXML 关键结构：必须包含 ¥ 前缀、分钟后缀、placeholder 168 与 60
assert(servicesWxml.includes('input-affix') && servicesWxml.includes('placeholder="168"'), 'services 价格输入框必须包含 ¥ 前缀并显示默认 168');
assert(servicesWxml.includes('input-suffix') && servicesWxml.includes('placeholder="60"'), 'services 时长输入框必须包含分钟后缀并显示默认 60');
assert(!servicesWxml.includes('chip-row'), '已按需求移除输入框下方的额外药丸标签');

assert(setupWxml.includes('input-affix') && setupWxml.includes('placeholder="168"'), 'setup 价格输入框必须包含 ¥ 前缀并显示默认 168');
assert(setupWxml.includes('input-suffix') && setupWxml.includes('placeholder="60"'), 'setup 时长输入框必须包含分钟后缀并显示默认 60');
assert(!setupWxml.includes('chip-row'), '已按需求移除 setup 输入框下方的额外药丸标签');

console.log('✓ 静态 WXML 默认占位与前后缀结构校验通过');

// 2. JS 交互逻辑测试：services/index.js
const servicesPagePath = path.join(__dirname, '../pages/technician/services/index.js');
let servicesPageConfig = null;
global.Page = (cfg) => { servicesPageConfig = cfg; };

let toastMessage = '';
let createdPayload = null;

global.wx = {
  getStorageSync: () => 'technician',
  showToast: (opts) => { toastMessage = opts ? opts.title : ''; },
  showLoading: () => {},
  hideLoading: () => {},
  navigateTo: () => {},
  reLaunch: () => {}
};

// Mock api
const api = require('../services/api');
api.technician = api.technician || {};
api.technician.services = api.technician.services || {};
api.technician.services.create = async (payload) => {
  createdPayload = payload;
  return { id: 'svc_test_123', ...payload };
};
api.technician.services.list = async () => [];

require(servicesPagePath);

function createInstance(cfg) {
  const inst = Object.assign({}, cfg);
  inst.data = JSON.parse(JSON.stringify(cfg.data || {}));
  inst.setData = function(update) {
    for (const key in update) {
      if (key.includes('.')) {
        const parts = key.split('.');
        let target = this.data;
        for (let i = 0; i < parts.length - 1; i++) {
          target = target[parts[i]];
        }
        target[parts[parts.length - 1]] = update[key];
      } else {
        this.data[key] = update[key];
      }
    }
  };
  return inst;
}

const inst = createInstance(servicesPageConfig);
inst.openCreate();

// 用户只输入了服务名称，价格和时长完全留空！
inst.onFormInput({ currentTarget: { dataset: { field: 'name' } }, detail: { value: '精致法式美甲' } });
assert.strictEqual(inst.data.form.price, '', '价格输入框此时为空');
assert.strictEqual(inst.data.form.durationMinutes, '', '时长输入框此时为空');

// 点击保存提交
toastMessage = '';
createdPayload = null;
inst.handleSubmit().then(() => {
  assert.strictEqual(toastMessage, '保存成功', '未输入价格与时长时应直接保存成功，不得报错提示空');
  assert.strictEqual(createdPayload.price, 168, '创建 payload 中价格必须自动使用输入框默认值 168');
  assert.strictEqual(createdPayload.durationMinutes, 60, '创建 payload 中时长必须自动使用输入框默认值 60');
  console.log('✓ services 弹窗未填写价格与时长时直接使用默认 168 元与 60 分钟保存验证通过');

  // 3. 测试 accepting-setup 中的 saveServiceForm
  const setupPagePath = path.join(__dirname, '../pages/technician/accepting-setup/index.js');
  let setupPageConfig = null;
  global.Page = (cfg) => { setupPageConfig = cfg; };
  require(setupPagePath);

  const setupInst = createInstance(setupPageConfig);
  setupInst.openAddService();
  setupInst.onServiceFormInput({ currentTarget: { dataset: { field: 'name' } }, detail: { value: '纯色美甲测试' } });
  assert.strictEqual(setupInst.data.serviceForm.price, '', 'setup 价格输入框此时为空');
  assert.strictEqual(setupInst.data.serviceForm.durationMinutes, '', 'setup 时长输入框此时为空');

  toastMessage = '';
  setupInst.saveServiceForm();
  assert.strictEqual(setupInst.data.showServiceSheet, false, 'setup 应保存成功并关闭抽屉');
  const added = setupInst.data.services.find(s => s.name === '纯色美甲测试');
  assert(added, '新增服务应存在于列表中');
  assert.strictEqual(added.price, '168', 'setup 新增服务价格必须自动使用默认值 168');
  assert.strictEqual(added.durationMinutes, 60, 'setup 新增服务时长必须自动使用默认值 60');

  console.log('✓ setup 弹窗未填写价格与时长时直接使用默认 168 元与 60 分钟保存验证通过');
  console.log('★ 默认价格与默认时间零输入直接保存交互测试 100% 通过！');
}).catch(err => {
  console.error('测试失败:', err);
  process.exit(1);
});
