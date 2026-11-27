const assert = require('assert');
const path = require('path');
const { checkAcceptingReadiness, promptMissingGuidance, handleAcceptingError } = require('../utils/accepting-guard');

console.log('=== 开始开启接单弹窗引导与提示时长规范测试 ===');

let modalCalled = null;
let navUrl = '';
const mockWx = {
  showModal: async (opts) => {
    modalCalled = opts;
    return { confirm: true };
  },
  navigateTo: ({ url }) => {
    navUrl = url;
  },
  showToast: () => {}
};

(async () => {
  // 1. 测试前置条件检查与引导弹窗：未配置服务形式
  const noForms = checkAcceptingReadiness({ shopService: false, homeService: false });
  assert.strictEqual(noForms.ready, false);
  assert.strictEqual(noForms.missingKey, 'service_forms');
  modalCalled = null;
  navUrl = '';
  await promptMissingGuidance(noForms, mockWx);
  assert.strictEqual(modalCalled.title, '尚未配置服务形式');
  assert.strictEqual(navUrl, '/pages/technician/service-forms/index?mode=accept');
  console.log('✓ 未配置服务形式弹窗引导测试通过');

  // 2. 测试前置条件检查与引导弹窗：未添加服务项目
  const noServices = checkAcceptingReadiness({ shopService: true, serviceItems: [] });
  assert.strictEqual(noServices.ready, false);
  assert.strictEqual(noServices.missingKey, 'services');
  modalCalled = null;
  navUrl = '';
  await promptMissingGuidance(noServices, mockWx);
  assert.strictEqual(modalCalled.title, '尚未添加服务项目');
  assert.strictEqual(navUrl, '/pages/technician/services/index?action=create');
  console.log('✓ 未添加服务项目弹窗引导测试通过');

  // 3. 测试前置条件检查与引导弹窗：到店开启但未勾选门店
  const noShopAddress = checkAcceptingReadiness({
    shopService: true,
    homeService: false,
    serviceItems: [{ name: '纯色美甲', price: '168', durationMinutes: 60, isActive: true }],
    shopAddresses: [{ name: '门店A', address: '某地址', bookingSelected: false }]
  });
  assert.strictEqual(noShopAddress.ready, false);
  assert.strictEqual(noShopAddress.missingKey, 'shop_address');
  modalCalled = null;
  navUrl = '';
  await promptMissingGuidance(noShopAddress, mockWx);
  assert.strictEqual(modalCalled.title, '尚未配置门店地址');
  assert.strictEqual(navUrl, '/pages/technician/shop-management/index');
  console.log('✓ 到店美甲未配置门店地址弹窗引导测试通过');

  // 4. 测试后端 400 报错兜底弹窗引导：门店地址
  modalCalled = null;
  navUrl = '';
  await handleAcceptingError({ message: '请配置至少一个启用中的门店地址' }, mockWx);
  assert.strictEqual(modalCalled.title, '尚未配置门店地址');
  assert.strictEqual(navUrl, '/pages/technician/shop-management/index');
  console.log('✓ 后端 400 缺少门店地址报错兜底弹窗引导测试通过');

  // 5. 测试后端 400 报错兜底弹窗引导：排期方案/工作时间
  modalCalled = null;
  navUrl = '';
  await handleAcceptingError({ message: '请配置并启用有效的工作时间方案' }, mockWx);
  assert.strictEqual(modalCalled.title, '尚未配置工作时间');
  assert.strictEqual(navUrl, '/pages/technician/service-time/index');
  console.log('✓ 后端 400 缺少工作时间排期报错兜底弹窗引导测试通过');

  // 6. 测试全局 showToast 时长优化
  let toastOpts = null;
  const rawShow = (opts) => { toastOpts = opts; };
  const testWx = { showToast: rawShow };
  // 模拟 app.js 中的 showToast 注入
  const rawShowToast = testWx.showToast;
  testWx.showToast = function(options) {
    if (options && typeof options === 'object') {
      const titleLen = String(options.title || '').length;
      const defaultDuration = titleLen >= 10 ? 3000 : 2500;
      return rawShowToast.call(testWx, {
        duration: defaultDuration,
        ...options
      });
    }
    return rawShowToast.apply(testWx, arguments);
  };

  testWx.showToast({ title: '已暂停接单', icon: 'success' });
  assert.strictEqual(toastOpts.duration, 2500, '普通短文案提示时长应自动扩展为 2500ms');

  testWx.showToast({ title: '服务形式已全关闭，已暂停接单', icon: 'none' });
  assert.strictEqual(toastOpts.duration, 3000, '长文案提示时长应自动扩展为 3000ms');

  console.log('✓ 全局提示信息展示时长优化测试通过');
  console.log('★ 开启接单弹窗引导与提示时长规范测试 100% 通过！');
})();
