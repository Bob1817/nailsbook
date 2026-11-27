/**
 * test-activity-center-login-states.js
 * 验证美甲师活动中心（pages/technician/apply/index）在不同登录与申请状态下的表现：
 * 1. 登录状态下进入活动中心，viewMode 始终保持在 'form'，绝不显示游客引导登录弹窗；
 * 2. 未申请：底部显示美甲师已登录信息一键申请；
 * 3. 申请审核通过：底部显示已获得扶持资格卡片与双周活跃提示，不出现任何登录引导；
 * 4. 申请审核中：底部显示审核中状态与刷新审核进度；
 * 5. 活动已结束：顶部展示活动结束提示横幅，底部展示无法申请原因。
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

// 校验 WXML 模板包含关键结构
const wxmlContent = fs.readFileSync(path.join(__dirname, '../pages/technician/apply/index.wxml'), 'utf8');

// 1. WXML 检查：游客状态卡片必须受 !isLoggedIn 控制
assert(wxmlContent.includes("wx:if=\"{{!isLoggedIn && viewMode === 'status'}}\""), 'WXML 必须确保游客状态机仅在 !isLoggedIn 下呈现');
assert(wxmlContent.includes("wx:elif=\"{{!isLoggedIn && viewMode === 'query'}}\""), 'WXML 必须确保游客查询机仅在 !isLoggedIn 下呈现');

// 2. WXML 检查：顶部活动已结束横幅
assert(wxmlContent.includes('top-ended-notice-banner'), 'WXML 必须在顶部包含 top-ended-notice-banner 横幅');

// 3. WXML 检查：已登录底部分支
assert(wxmlContent.includes("applicationStatus === 'approved'"), 'WXML 底部必须包含 approved 状态分支');
assert(wxmlContent.includes("applicationStatus === 'pending'"), 'WXML 底部必须包含 pending 状态分支');
assert(wxmlContent.includes('超过两周无预约试用记录的将取消官方扶持资格'), 'WXML 必须包含双周无预约取消资格提醒');
assert(wxmlContent.includes('bindtap="goToHome"'), 'WXML 必须提供进入美甲师工作台按钮');

console.log('✓ WXML 模板关键分支与文案校验通过');

// 模拟页面 JS 逻辑环境
let storage = {};
global.wx = {
  getStorageSync: (k) => storage[k] || '',
  setStorageSync: (k, v) => { storage[k] = v; },
  showToast: () => {},
  showModal: () => {},
  showLoading: () => {},
  hideLoading: () => {},
  pageScrollTo: () => {},
  reLaunch: () => {},
  navigateTo: () => {},
  navigateBack: () => {},
};

let pageConfig = null;
global.Page = (cfg) => { pageConfig = cfg; };

// 加载 apply/index.js
require('../pages/technician/apply/index.js');

function createInstance() {
  const instance = Object.assign({}, pageConfig);
  instance.data = JSON.parse(JSON.stringify(pageConfig.data));
  instance.setData = function (patch) {
    Object.assign(this.data, patch);
  };
  return instance;
}

// 模拟 API
const api = require('../services/api');

async function runTests() {
  console.log('--- 测试 1: 已登录美甲师 + 审核已通过 ---');
  storage = {
    role: 'technician',
    technician_token: 'valid_tech_token',
    technician_userInfo: {
      phone: '13800000001',
      name: '测试美甲师',
      city: '杭州',
      shopName: '测试美甲店',
      wechat: 'wx_artist',
    },
  };

  api.auth.getCampaignQuota = async () => ({ remainingQuota: 5, totalQuota: 10, isEnded: false });
  api.auth.getArtistApplicationProgress = async () => ({
    status: 'approved',
    appliedAt: '2026-11-19T10:00:00Z',
    reviewedAt: '2026-11-20T09:00:00Z',
  });

  const inst1 = createInstance();
  inst1.onLoad({});
  await inst1._checkProgressForLoggedInUser('13800000001');

  assert.strictEqual(inst1.data.isLoggedIn, true, '应识别为已登录');
  assert.strictEqual(inst1.data.viewMode, 'form', '已登录用户必须保持 viewMode = form');
  assert.strictEqual(inst1.data.applicationStatus, 'approved', '申请状态应为 approved');
  assert.strictEqual(inst1.data.canApply, false, '已获得资格不可重复申请');
  assert(inst1.data.cannotApplyReason.includes('已获得官方指导配置扶持资格'), '应给出清晰的不可重复申请原因');
  console.log('✓ 已登录美甲师已通过状态正确，viewMode=form');

  console.log('--- 测试 2: 已登录美甲师 + 审核中 ---');
  api.auth.getArtistApplicationProgress = async () => ({
    status: 'pending',
    appliedAt: '2026-11-20T10:00:00Z',
  });

  const inst2 = createInstance();
  inst2.onLoad({});
  await inst2._checkProgressForLoggedInUser('13800000001');

  assert.strictEqual(inst2.data.isLoggedIn, true);
  assert.strictEqual(inst2.data.viewMode, 'form');
  assert.strictEqual(inst2.data.applicationStatus, 'pending');
  assert.strictEqual(inst2.data.canApply, false);
  assert(inst2.data.cannotApplyReason.includes('正在官方审核中'), '应提示正在审核中原因');
  console.log('✓ 已登录美甲师审核中状态正确，viewMode=form');

  console.log('--- 测试 3: 已登录美甲师 + 未申请 ---');
  api.auth.getArtistApplicationProgress = async () => ({
    status: 'none',
  });

  const inst3 = createInstance();
  inst3.onLoad({});
  await inst3._checkProgressForLoggedInUser('13800000001');

  assert.strictEqual(inst3.data.isLoggedIn, true);
  assert.strictEqual(inst3.data.viewMode, 'form');
  assert.strictEqual(inst3.data.applicationStatus, 'none');
  assert.strictEqual(inst3.data.canApply, true);
  assert.strictEqual(inst3.data.name, '测试美甲师');
  assert.strictEqual(inst3.data.phone, '13800000001');
  console.log('✓ 已登录美甲师未申请状态正确，自动带出美甲师信息');

  console.log('--- 测试 4: 活动已结束态 ---');
  api.auth.getCampaignQuota = async () => ({ remainingQuota: 0, totalQuota: 10, isEnded: true });

  const inst4 = createInstance();
  inst4.onLoad({});
  await inst4._loadCampaignQuota();

  assert.strictEqual(inst4.data.isEnded, true, '应标记为已结束');
  assert.strictEqual(inst4.data.canApply, false, '活动结束不可申请');
  assert(inst4.data.cannotApplyReason.includes('活动已圆满结束'), '应提示活动结束原因');
  console.log('✓ 活动已结束态正确识别并展示结束原因');

  console.log('★ 活动中心登录状态与申请卡片交互验证全数通过！');
}

runTests().catch((err) => {
  console.error('测试失败:', err);
  process.exit(1);
});
