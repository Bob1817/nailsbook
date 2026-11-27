const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const registerCode = fs.readFileSync(path.join(__dirname, '../pages/register/index.js'), 'utf8');

function mockRegisterPage(options = {}) {
  let pageDef;
  const calls = [];
  const reLaunchUrls = [];
  const redirectUrls = [];

  const context = {
    require: (mod) => {
      if (mod.includes('services/api')) {
        return {
          auth: {
            accountStatus: async (phone) => {
              calls.push({ method: 'accountStatus', phone });
              if (phone === '15557110499') return { exists: true, role: 'technician' };
              if (phone === '13800000001') return { exists: true, role: 'client' };
              return { exists: false };
            },
            registerClient: async (phone, pwd, code) => {
              calls.push({ method: 'registerClient', phone, pwd, code });
              return { accessToken: 'client-token', client: { id: 1, phone } };
            },
            registerTechnician: async (key, name, phone, pwd) => {
              calls.push({ method: 'registerTechnician', key, name, phone, pwd });
              return { accessToken: 'tech-token', technician: { id: 62, name, phone } };
            },
          },
        };
      }
      if (mod.includes('utils/privacy')) {
        return {
          requireAgreement: () => true,
          openPrivacyContract: () => {},
        };
      }
      if (mod.includes('utils/artist-navigation')) {
        return { consumePostAuthRedirect: (p) => p };
      }
      if (mod.includes('utils/account-navigation')) {
        return {
          postLoginPath: (_role, p) => p,
        };
      }
      return {};
    },
    getApp: () => ({
      setLogin: (role, token, user, roles) => {
        calls.push({ method: 'setLogin', role, token, user, roles });
      },
    }),
    Page: (def) => {
      pageDef = def;
    },
    wx: {
      showLoading: () => {},
      hideLoading: () => {},
      showToast: (opts) => {
        calls.push({ method: 'showToast', ...opts });
      },
      setStorageSync: () => {},
      reLaunch: ({ url }) => {
        reLaunchUrls.push(url);
      },
      redirectTo: ({ url }) => {
        redirectUrls.push(url);
      },
      navigateTo: () => {},
      navigateBack: () => {},
    },
    clearTimeout: () => {},
    setTimeout: (fn) => fn(),
  };

  vm.runInNewContext(registerCode, context);

  const instance = {
    ...pageDef,
    data: JSON.parse(JSON.stringify(pageDef.data)),
    setData(update) {
      Object.assign(this.data, update);
    },
  };

  instance.onLoad(options);
  return { instance, calls, reLaunchUrls, redirectUrls };
}

async function testFreeTechnicianRegistrationWithoutKey() {
  const { instance, calls, reLaunchUrls } = mockRegisterPage();
  instance.onNameInput({ detail: { value: '林美甲' } });
  instance.onPhoneInput({ detail: { value: '13912345678' } });
  instance.onPasswordInput({ detail: { value: 'Password123' } });
  instance.onConfirmPasswordInput({ detail: { value: 'Password123' } });
  instance.onPrivacyAgreementChange({ detail: { value: ['agree'] } });
  assert.equal(instance.data.canSubmit, true, '不填密钥时美甲师也应可直接免费注册');

  await instance.handleSubmit();
  assert(calls.some(c => c.method === 'registerTechnician' && c.key === undefined && c.phone === '13912345678'), '留空密钥必须调用美甲师注册接口');
  assert(!calls.some(c => c.method === 'registerClient'), '注册页绝不能调用客户注册接口');
  assert(calls.some(c => c.method === 'setLogin' && c.role === 'technician'), '应以美甲师身份登录');
  assert.equal(reLaunchUrls[0], '/pages/technician/home/index', '应直接进入美甲师工作台');
}

async function testTechnicianRegistrationWithActivationKey() {
  const { instance, calls, reLaunchUrls } = mockRegisterPage();
  instance.onNameInput({ detail: { value: '张美甲' } });
  instance.onPhoneInput({ detail: { value: '13987654321' } });
  instance.onInviteInput({ detail: { value: '1234567890ABCDEF' } });
  instance.onPasswordInput({ detail: { value: 'Password123' } });
  instance.onConfirmPasswordInput({ detail: { value: 'Password123' } });
  instance.onPrivacyAgreementChange({ detail: { value: ['agree'] } });
  assert.equal(instance.data.canSubmit, true);

  await instance.handleSubmit();
  assert(calls.some(c => c.method === 'registerTechnician' && c.key === '1234567890ABCDEF'), '带 16 位密钥应调用美甲师注册接口');
  assert.equal(reLaunchUrls[0], '/pages/technician/home/index');
}

async function testInvitedClientForwardsToClientRegisterPage() {
  const { redirectUrls } = mockRegisterPage({ phone: '13900001111', invite: 'VALID123', source: 'invite' });
  assert.equal(redirectUrls.length, 1, '带美甲师邀请码进入时应转发至客户受邀注册页');
  assert(redirectUrls[0].startsWith('/pages/client/register/index?'), '应跳转至 /pages/client/register/index');
  assert(redirectUrls[0].includes('invite=VALID123'), '应保留邀请码参数');
}

async function run() {
  await testFreeTechnicianRegistrationWithoutKey();
  await testTechnicianRegistrationWithActivationKey();
  await testInvitedClientForwardsToClientRegisterPage();
  console.log('✓ 注册页仅向美甲师开放 & 受邀客户自动转发验证全部通过');
}

run().catch((err) => {
  console.error('测试失败:', err);
  process.exit(1);
});
