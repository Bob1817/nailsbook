const api = require('../../services/api');
const privacy = require('../../utils/privacy');
const { consumePostAuthRedirect } = require('../../utils/artist-navigation');

function validatePassword(value) {
  if (!value || value.length < 8) return '密码至少 8 位';
  if (!/[a-zA-Z]/.test(value) || !/[0-9]/.test(value)) return '密码需同时包含字母和数字';
  return '';
}

function parseActivationKey(input) {
  const raw = String(input || '').trim();
  if (!raw) return { type: 'none', value: '' };
  const normalized = raw.toUpperCase();
  if (/^[A-Z0-9]{16}$/.test(normalized)) return { type: 'activationKey', value: normalized };
  return { type: 'invalid', value: normalized };
}

Page({
  data: {
    phone: '',
    name: '',
    inviteInput: '',
    inviteType: 'none',
    inviteParsedValue: '',
    inviteError: '',
    modeHint: '',
    password: '',
    confirmPassword: '',
    pwdLenOk: false,
    pwdLetterOk: false,
    pwdDigitOk: false,
    showPassword: false,
    privacyAgreed: false,
    loading: false,
    canSubmit: false
  },

  onLoad(options) {
    this.redirect = options.redirect ? decodeURIComponent(options.redirect) : '';
    const registrationSource = options.source === 'card' ? 'card' : 'invite';
    const rawInvite = options.invite || options.code ? decodeURIComponent(options.invite || options.code) : '';

    // 客户仅通过受邀入口（美甲师邀请 / 主页绑定 / 作品同款预约 / 报价单确认预约）进入注册：
    // 若 URL 携带了非 16 位激活密钥的美甲师邀请码，自动转发至客户受邀注册页。
    if (rawInvite && !/^[A-Z0-9]{16}$/i.test(rawInvite.trim())) {
      const params = [
        options.phone ? `phone=${encodeURIComponent(options.phone)}` : '',
        `invite=${encodeURIComponent(rawInvite.trim())}`,
        this.redirect ? `redirect=${encodeURIComponent(this.redirect)}` : '',
        `source=${registrationSource}`
      ].filter(Boolean).join('&');
      wx.redirectTo({ url: `/pages/client/register/index?${params}` });
      return;
    }

    this.setData({ phone: options.phone || '' });
    if (rawInvite) {
      this.onInviteInput({ detail: { value: rawInvite } });
    } else {
      this._updateCanSubmit();
    }
  },

  onPhoneInput(e) {
    this.setData({ phone: String(e.detail.value || '').replace(/\D/g, '').slice(0, 11) });
    this._updateCanSubmit();
  },

  onNameInput(e) {
    const name = String(e.detail.value || '').slice(0, 20);
    this.setData({ name });
    this._updateCanSubmit();
  },

  onInviteInput(e) {
    const raw = String(e.detail.value || '');
    const parsed = parseActivationKey(raw);
    const displayValue = raw.toUpperCase();
    let modeHint = '';
    let inviteError = '';
    if (parsed.type === 'activationKey') {
      modeHint = '已识别 16 位推荐码/激活密钥，将在注册时核验';
    } else if (raw.trim()) {
      inviteError = '推荐码/激活密钥应为 16 位字母数字（选填，可留空直接免费注册）';
    }
    this.setData({
      inviteInput: displayValue,
      inviteType: parsed.type,
      inviteParsedValue: parsed.value,
      inviteError,
      modeHint
    });
    this._updateCanSubmit();
  },

  onPasswordInput(e) {
    const val = e.detail.value || '';
    this.setData({
      password: val,
      pwdLenOk: val.length >= 8,
      pwdLetterOk: /[A-Za-z]/.test(val),
      pwdDigitOk: /\d/.test(val)
    });
    this._updateCanSubmit();
  },

  onConfirmPasswordInput(e) {
    this.setData({ confirmPassword: e.detail.value });
    this._updateCanSubmit();
  },

  togglePassword() {
    this.setData({ showPassword: !this.data.showPassword });
  },

  onPrivacyAgreementChange(e) {
    this.setData({ privacyAgreed: (e.detail.value || []).includes('agree') });
    this._updateCanSubmit();
  },

  openUserAgreement() {
    wx.navigateTo({ url: '/pages/client/agreement/index?type=user' });
  },

  openPrivacyPolicy() {
    privacy.openPrivacyContract();
  },

  _updateCanSubmit() {
    const data = this.data;
    const credentialOk = data.inviteType === 'none' || data.inviteType === 'activationKey';
    const trimmedName = data.name.trim();
    const nameOk = trimmedName.length >= 2 && trimmedName.length <= 20;
    const passwordOk = !validatePassword(data.password) && data.password === data.confirmPassword;
    this.setData({
      canSubmit: /^1[3-9]\d{9}$/.test(data.phone) && credentialOk && nameOk && passwordOk && data.privacyAgreed
    });
  },

  async handleSubmit() {
    if (this.data.loading) return;
    if (this.data.inviteType === 'invalid') {
      this.setData({ inviteError: '推荐码/激活密钥应为 16 位字母数字（选填，可留空直接免费注册）' });
      return;
    }
    if (!privacy.requireAgreement(this) || !this.data.canSubmit) return;
    const { phone, inviteType, inviteParsedValue, name, password } = this.data;
    this.setData({ loading: true });
    wx.showLoading({ title: '注册中...', mask: true });
    try {
      const account = await api.auth.accountStatus(phone);
      if (account.exists) {
        throw new Error('该手机号码已注册，无法再次注册');
      }
      const inviteKey = inviteType === 'activationKey' ? inviteParsedValue : undefined;
      const result = await api.auth.registerTechnician(inviteKey, name.trim(), phone, password);
      await this._afterAuth(result);
    } catch (error) {
      wx.hideLoading();
      this.setData({ loading: false });
      wx.showToast({ title: error.message || '注册失败', icon: 'none' });
    }
  },

  async _afterAuth(result) {
    const app = getApp();
    const token = result.accessToken || result.token;
    const userInfo = result.technician || result.userInfo;
    app.setLogin('technician', token, userInfo, result.roles || ['technician']);
    if (result.refreshToken) wx.setStorageSync('technician_refreshToken', result.refreshToken);
    wx.hideLoading();
    this.setData({ loading: false });
    const home = '/pages/technician/home/index';
    const nextPage = require('../../utils/account-navigation').postLoginPath('technician', consumePostAuthRedirect(this.redirect || home));
    wx.reLaunch({ url: nextPage });
  },

  goBack() {
    wx.navigateBack({ fail: () => wx.reLaunch({ url: '/pages/login/index' }) });
  }
});
