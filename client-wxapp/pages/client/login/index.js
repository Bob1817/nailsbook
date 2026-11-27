const api = require('../../../services/api');
const { validatePhone } = require('../../../utils/util');
const { silentWechatLogin } = require('../../../utils/wechat-auth');
const { consumePostAuthRedirect } = require('../../../utils/artist-navigation');
const { postLoginPath } = require('../../../utils/account-navigation');
const { needsClientProfile, completionUrl } = require('../../../utils/client-profile-completion');
const privacy = require('../../../utils/privacy');

Page({
  onQuickLoginTap() {
    if (!this.data.privacyAgreed) this.openConsentDialog();
  },
  openConsentDialog() {
    this.setData({ showConsentDialog: true });
  },
  continueConsentLogin() {
    if (!this.data.privacyAgreed || this.data.loading || this.data.wechatLoading) return;
    this.setData({ showConsentDialog: false });
  },
  closeConsentDialog() {
    this.setData({ showConsentDialog: false });
  },
  data: {
    showConsentDialog: false,
    step: 'phone', // 'phone' | 'login'
    phone: '',
    password: '',
    loading: false,
    loginMethod: 'phone',
    wechatReady: false,
    wechatLinked: false,
    wechatChecking: true,
    wechatFeatureVisible: false,
    privacyAgreed: false
  },

  onLoad(options) {
    this.redirect = options && options.redirect ? decodeURIComponent(options.redirect) : '';
    this.inviteCode = options && options.invite ? decodeURIComponent(options.invite) : '';
    this.registrationSource = options && options.source === 'card' ? 'card' : 'invite';
    if (options && options.referral) {
      this.referralToken = options.referral;
      wx.setStorageSync('pending_referral_token', options.referral);
    }
    const params = [];
    if (options) {
      Object.keys(options).forEach((k) => {
        if (options[k] !== undefined && options[k] !== null) {
          params.push(`${k}=${encodeURIComponent(options[k])}`);
        }
      });
    }
    const qs = params.length > 0 ? `?${params.join('&')}` : '';
    wx.reLaunch({ url: `/pages/login/index${qs}` });
  },

  async prepareLoginMethods() {
    const capabilities = await getApp().loadCapabilities();
    if (!capabilities.wechatLogin) {
      this.setData({
        loginMethod: 'phone',
        wechatFeatureVisible: false,
        wechatChecking: false
      });
      return;
    }
    this.setData({ wechatFeatureVisible: true, loginMethod: 'wechat' });
    this.tryWechatLogin();
  },

  async tryWechatLogin() {
    try {
      const res = await silentWechatLogin();
      this.wechatAuthResult = res;
      this.setData({
        wechatLinked: Array.isArray(res.roles) && res.roles.includes('client'),
        wechatReady: !!res.wechatSessionToken,
        wechatChecking: false
      });
    } catch (err) {
      // 微信未配置、无绑定或网络异常时保留手机号密码登录入口。
      console.info('Silent WeChat login unavailable:', err.message || err);
      this.setData({ wechatChecking: false });
    }
  },

  selectLoginMethod(e) {
    this.setData({ loginMethod: e.currentTarget.dataset.method });
  },

  async handleWechatLogin() {
    if (this.data.loading || this.data.wechatChecking) return;
    this.setData({ loading: true });
    wx.showLoading({ title: '登录中...' });
    try {
      const res = await silentWechatLogin('client');
      if (!res.authenticated) throw new Error('该登录方式尚未绑定客户账号');
      await this._afterAuth(res);
    } catch (err) {
      wx.hideLoading();
      this.setData({ loading: false });
      wx.showToast({ title: err.message || '快捷登录失败', icon: 'none' });
    }
  },

  async handleWechatPhone(e) {
    if (!privacy.requireAgreement(this)) return;
    this.setData({ showConsentDialog: false });
    const phoneCode = e.detail && e.detail.code;
    if (!phoneCode || this.data.loading) {
      if (!phoneCode) wx.showToast({ title: '需要授权手机号才能继续', icon: 'none' });
      return;
    }
    const wechatSessionToken = wx.getStorageSync('wechat_session_token');
    if (!wechatSessionToken) {
      await this.tryWechatLogin();
      wx.showToast({ title: '请再次点击手机号快捷登录', icon: 'none' });
      return;
    }
    this.setData({ loading: true });
    wx.showLoading({ title: '登录中...' });
    try {
      await privacy.requireWechatPrivacyAuthorization();
      const res = await api.auth.completeWechatClient({
        wechatSessionToken,
        phoneCode,
        inviteCode: this.inviteCode || undefined,
        source: this.registrationSource
      });
      if (res.needsRegistration) {
        wx.hideLoading();
        this.setData({ loading: false });
        const phone = res.phone || this.data.phone || '';
        wx.showModal({
          title: '尚未注册',
          content: res.message || '该手机号尚未注册，请先完成注册',
          confirmText: '去注册',
          cancelText: '返回',
          success: (modalRes) => {
            if (!modalRes.confirm) return;
            const invite = this.inviteCode ? '&invite=' + encodeURIComponent(this.inviteCode) : '';
            wx.navigateTo({
              url: '/pages/register/index?phone=' + encodeURIComponent(phone) + invite + '&source=' + this.registrationSource
            });
          }
        });
        return;
      }
      await this._afterAuth(res);
    } catch (err) {
      wx.hideLoading();
      this.setData({ loading: false });
      wx.showToast({ title: err.message || '快捷登录失败', icon: 'none' });
    }
  },

  onInput(e) {
    this.setData({ [e.currentTarget.dataset.field]: e.detail.value });
  },

  switchPhase(e) {
    this.setData({ step: e.currentTarget.dataset.step });
  },

  goForgotPassword() {
    wx.navigateTo({ url: '/pages/client/forgot-password/index' });
  },

  goRoleSelect() {
    wx.reLaunch({ url: '/pages/login/index' });
  },

  async handlePhoneNext() {
    if (!privacy.requireAgreement(this)) return;
    const phone = this.data.phone.trim();
    if (!validatePhone(phone)) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '检查中...' });
    try {
      const res = await api.auth.accountStatus(phone);
      wx.hideLoading();
      if (res.exists) {
        if (res.role !== 'client') {
          wx.reLaunch({ url: `/pages/login/index?phone=${phone}` });
          return;
        }
        this.setData({ step: 'login' });
      } else {
        // 跳转到注册页面
        const redirect = this.redirect ? `&redirect=${encodeURIComponent(this.redirect)}` : '';
        const referral = this.referralToken
          ? `&referral=${encodeURIComponent(this.referralToken)}`
          : '';
        const invite = this.inviteCode
          ? `&invite=${encodeURIComponent(this.inviteCode)}`
          : '';
        const source = `&source=${this.registrationSource}`;
        wx.navigateTo({ url: `/pages/register/index?phone=${phone}${redirect}${referral}${invite}${source}` });
      }
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: err.message || '请求失败', icon: 'none' });
    }
  },

  async handleLogin() {
    if (!privacy.requireAgreement(this)) return;
    if (this.data.loading) return;
    const { phone, password } = this.data;
    if (!password) {
      wx.showToast({ title: '请输入密码', icon: 'none' });
      return;
    }

    this.setData({ loading: true });
    wx.showLoading({ title: '登录中...' });
    try {
      const account = await api.auth.accountStatus(phone);
      if (!account.exists) {
        wx.hideLoading();
        this.setData({ loading: false });
        const redirect = this.redirect ? `&redirect=${encodeURIComponent(this.redirect)}` : '';
        const invite = this.inviteCode ? `&invite=${encodeURIComponent(this.inviteCode)}` : '';
        const source = `&source=${this.registrationSource}`;
        wx.navigateTo({ url: `/pages/register/index?phone=${phone}${redirect}${invite}${source}` });
        return;
      }
      const loginRole = account.role || 'client';
      const res = await api.auth.login(phone, password, loginRole);
      await this._afterAuth({ ...res, role: loginRole });
    } catch (err) {
      wx.hideLoading();
      this.setData({ loading: false });

      // 微信注册用户未设置密码 → 引导选择登录方式
      if (err.message && err.message.includes('未设置密码')) {
        wx.showModal({
          title: '账号未设置密码',
          content: '该手机号尚未设置登录密码。您可以使用手机号快捷登录，或通过短信验证设置密码。',
          confirmText: '快捷登录',
          cancelText: '短信设置密码',
          success: (modalRes) => {
            if (modalRes.confirm) {
              this.setData({ loginMethod: 'wechat' });
            } else if (modalRes.cancel) {
              this.goForgotPassword();
            }
          }
        });
        return;
      }

      wx.showToast({ title: err.message || '登录失败', icon: 'none' });
    }
  },

  onPrivacyAgreementChange(e) {
    this.setData({ privacyAgreed: (e.detail.value || []).includes('agree') });
  },

  openUserAgreement() {
    wx.navigateTo({ url: '/pages/client/agreement/index?type=user' });
  },

  openPrivacyPolicy() {
    privacy.openPrivacyContract();
  },

  async _afterAuth(res) {
    const app = getApp();
    const role = res.role || (res.technician && !res.client ? 'technician' : 'client');
    const userInfo = role === 'technician' ? res.technician : (res.client || res.userInfo);
    app.setLogin(role, res.accessToken, userInfo, [role]);
    if (res.refreshToken) {
      wx.setStorageSync(`${role}_refreshToken`, res.refreshToken);
    }
    if (role === 'client') {
      if (res.isDefaultPassword) {
        wx.setStorageSync('client_default_password', true);
        if (res.passwordSetupToken) {
          wx.setStorageSync('client_password_setup_token', res.passwordSetupToken);
        }
      } else {
        wx.removeStorageSync('client_default_password');
        wx.removeStorageSync('client_password_setup_token');
      }
    }
    wx.removeStorageSync('wechat_session_token');
    if (role === 'client' && res.technician) {
      wx.setStorageSync('client_bindings', res.technicians || [res.technician]);
      wx.setStorageSync('defaultTechId', res.technician.id);
    }
    if (role === 'technician') {
      wx.hideLoading();
      wx.reLaunch({ url: postLoginPath(role, this.redirect) });
      return;
    }
    const referralToken = this.referralToken || wx.getStorageSync('pending_referral_token');
    if (referralToken) {
      try {
        await api.client.referrals.claim(referralToken);
        wx.removeStorageSync('pending_referral_token');
      } catch (err) {
        wx.showToast({ title: err.message || '推荐关系暂未记录', icon: 'none' });
      }
    }
    wx.hideLoading();
    const nextPage = postLoginPath(role, consumePostAuthRedirect(this.redirect));
    const targetUrl = needsClientProfile(userInfo) ? completionUrl(nextPage) : nextPage;

    if (role === 'client' && res.isDefaultPassword && res.passwordSetupToken) {
      wx.showModal({
        title: '建议设置登录密码',
        content: '当前账号使用的是系统初始随机密码。设置专属密码后，可使用手机号与密码在其他端直接登录。',
        confirmText: '去设置',
        cancelText: '稍后再说',
        success: (modalRes) => {
          if (modalRes.confirm) {
            wx.navigateTo({
              url: `/pages/setup-password/index?token=${encodeURIComponent(res.passwordSetupToken)}&phone=${encodeURIComponent(userInfo && userInfo.phone || '')}&redirect=${encodeURIComponent(targetUrl)}`
            });
          } else {
            wx.reLaunch({ url: targetUrl });
          }
        }
      });
      return;
    }

    wx.reLaunch({ url: targetUrl });
  },

  handleBack() {
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
    if (pages.length > 1) {
      wx.navigateBack({ fail: () => this.fallbackToTarget() });
      return;
    }
    this.fallbackToTarget();
  },

  fallbackToTarget() {
    if (this.redirect) {
      wx.reLaunch({ url: this.redirect });
      return;
    }
    wx.reLaunch({ url: '/pages/client/home/index' });
  }
});
