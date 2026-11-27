const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

// 1. 验证 client/login/index.js 和 login/index.js 中的默认密码提示弹窗逻辑
[
  'pages/client/login/index.js',
  'pages/login/index.js'
].forEach((filePath) => {
  const content = read(filePath);
  assert(
    content.includes('res.isDefaultPassword') && content.includes('res.passwordSetupToken'),
    `${filePath} 必须识别 isDefaultPassword 并检查 passwordSetupToken`
  );
  assert(
    content.includes('建议设置登录密码') || content.includes('设置专属密码'),
    `${filePath} 必须向使用初始密码的客户提示设置专属密码`
  );
  assert(
    content.includes('/pages/setup-password/index'),
    `${filePath} 必须提供跳转至设置密码页的能力`
  );
});

// 2. 模拟 client/login _afterAuth 弹窗行为
{
  const loginSrc = read('pages/client/login/index.js');
  let pageDef;
  const storage = {};
  let modalConfig = null;
  let reLaunchedUrl = '';
  let navigatedUrl = '';

  const mockApp = {
    setLogin: () => {}
  };

  const sandbox = {
    Page: (def) => { pageDef = def; },
    getApp: () => mockApp,
    wx: {
      getStorageSync: (k) => storage[k],
      setStorageSync: (k, v) => { storage[k] = v; },
      removeStorageSync: (k) => { delete storage[k]; },
      showLoading: () => {},
      hideLoading: () => {},
      showToast: () => {},
      showModal: (config) => { modalConfig = config; },
      reLaunch: ({ url }) => { reLaunchedUrl = url; },
      navigateTo: ({ url }) => { navigatedUrl = url; }
    },
    require: (mod) => {
      if (mod.includes('services/api')) return {};
      if (mod.includes('account-navigation')) return {
        postLoginPath: (role, redirect) => redirect || '/pages/client/home/index'
      };
      if (mod.includes('artist-navigation')) return {
        consumePostAuthRedirect: (r) => r
      };
      if (mod.includes('client-profile-completion')) return {
        needsClientProfile: () => false,
        completionUrl: (u) => u
      };
      if (mod.includes('privacy')) return {};
      return {};
    },
    console
  };

  vm.runInNewContext(loginSrc, sandbox);

  // 模拟微信授权快速登录成功，且账号为系统默认随机密码
  const res = {
    role: 'client',
    accessToken: 'test-token',
    client: { id: 101, phone: '13900000001', nickname: 'TestUser' },
    isDefaultPassword: true,
    passwordSetupToken: 'setup-jwt-token-123'
  };

  (async () => {
    await pageDef._afterAuth(res);

    assert.equal(storage.client_default_password, true, '必须将 client_default_password 存入 storage');
    assert.equal(storage.client_password_setup_token, 'setup-jwt-token-123', '必须将 passwordSetupToken 存入 storage');
    assert(modalConfig !== null, '必须唤起设置密码确认弹窗');
    assert(modalConfig.title.includes('密码'), '弹窗标题需提示密码相关');

    // 测试用户点击「去设置」
    modalConfig.success({ confirm: true });
    assert(navigatedUrl.includes('/pages/setup-password/index'), '点击去设置必须跳转 setup-password');
    assert(navigatedUrl.includes('token=setup-jwt-token-123'), '跳转必须附带 setupToken');

    // 测试用户点击「稍后再说」
    modalConfig.success({ confirm: false });
    assert.equal(reLaunchedUrl, '/pages/client/home/index', '点击稍后必须正常进入首页');
  })().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}

// 3. 验证 profile/index.js 中的初始密码 badge 及入口逻辑
{
  const profileSrc = read('pages/client/profile/index.js');
  assert(profileSrc.includes('isDefaultPassword'), 'profile/index.js 必须跟踪 isDefaultPassword');
  assert(profileSrc.includes('client_password_setup_token'), 'profile/index.js 必须读取 client_password_setup_token');

  const profileWxml = read('pages/client/profile/index.wxml');
  assert(profileWxml.includes('isDefaultPassword') && profileWxml.includes('初始密码'), 'profile/index.wxml 必须展示初始密码徽章');
}

// 4. 验证 setup-password/index.js 完成后清除默认密码状态
{
  const setupSrc = read('pages/setup-password/index.js');
  let setupDef;
  const storage = {
    client_default_password: true,
    client_password_setup_token: 'old-token'
  };
  let navigateBackCalled = false;

  const mockApp = {
    setLogin: () => {}
  };

  const sandbox = {
    Page: (def) => { setupDef = def; },
    getApp: () => mockApp,
    wx: {
      getStorageSync: (k) => storage[k],
      setStorageSync: (k, v) => { storage[k] = v; },
      removeStorageSync: (k) => { delete storage[k]; },
      showLoading: () => {},
      hideLoading: () => {},
      showToast: () => {},
      navigateBack: () => { navigateBackCalled = true; },
      reLaunch: () => {}
    },
    require: (mod) => {
      if (mod.includes('services/api')) return {
        auth: { setupPassword: async () => ({
          accessToken: 'new-token',
          client: { id: 101, phone: '13900000001' }
        }) }
      };
      if (mod.includes('artist-navigation')) return { consumePostAuthRedirect: (u) => u };
      if (mod.includes('client-profile-completion')) return {
        needsClientProfile: () => false,
        completionUrl: (u) => u
      };
      return {};
    },
    setTimeout: (fn) => fn(),
    console
  };

  vm.runInNewContext(setupSrc, sandbox);

  setupDef.data = {
    newPassword: 'Password123',
    confirmPassword: 'Password123',
    loading: false
  };
  setupDef.setData = (d) => Object.assign(setupDef.data, d);
  setupDef.onLoad({ token: 'test-token', from: 'profile' });

  (async () => {
    await setupDef.handleSubmit();
    assert.equal(storage.client_default_password, undefined, '密码设置成功后必须清除 client_default_password');
    assert.equal(storage.client_password_setup_token, undefined, '密码设置成功后必须清除 client_password_setup_token');
    assert.equal(navigateBackCalled, true, '从个人中心进入时完成必须返回个人中心');
    console.log('微信授权注册默认随机密码提醒与修改全流程测试 PASS');
  })().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
