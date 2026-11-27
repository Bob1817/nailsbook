const { consumePostAuthRedirect, rememberPostAuthRedirect, normalizeInternalPath } = require('../../utils/artist-navigation');
const { needsClientProfile, completionUrl } = require('../../utils/client-profile-completion');
/**
 * OnlyNail 统一登录页
 * 流程：快捷登录（默认）→ 手机号 + 密码登录
 */
const api = require('../../services/api');
const privacy = require('../../utils/privacy');

Page({
  data: {
    step: 'wechat',        // 'wechat' | 'phone'
    phone: '',
    password: '',
    phoneValid: false,
    phoneLoading: false,
    wechatAvailable: false,
    wechatLoading: false,
    wechatChecking: true,
    showPassword: false,
    canLogin: false,
    privacyAgreed: false,
    invitationRegistration: false,
    canGoBack: false
  },

  onLoad(options) {
    if (options.sessionExpired === '1') {
      wx.showModal({ title: '登录已过期', content: '长时间未登录已退出账号，请重新登录', showCancel: false, confirmText: '知道了' });
    }
    this.redirect = normalizeInternalPath(options.redirect ? decodeURIComponent(options.redirect) : '');
    const phone = String(options.phone || '').replace(/\s/g, '');
    if (/^1[3-9]\d{9}$/.test(phone)) {
      this.setData({ phone, phoneValid: true });
    }
    if (this.redirect) rememberPostAuthRedirect(this.redirect);
    this.inviteCode = options.invite ? decodeURIComponent(options.invite) : '';
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
    this.setData({
      invitationRegistration: !!this.inviteCode,
      canGoBack: !!(this.redirect || pages.length > 1)
    });
    this.registrationSource = options.source === 'card' ? 'card' : 'invite';
    this.quickBookingTechId = options.quickBookingTechId ? Number(options.quickBookingTechId) : undefined;
    // 作品详情页跳转登录时携带的美甲师ID和操作类型
    this.autoBindTechId = options.techId ? Number(options.techId) : undefined;
    this.postLoginAction = options.action || ''; // 'chat' | 'works' | ''
    if (options.referral) {
      this.referralToken = options.referral;
      wx.setStorageSync('pending_referral_token', options.referral);
    }
    this._prepareLogin();
  },

  onShow() {
    this._authForwarding = false;
  },

  async enterDemoWorkspace() {
    if (this._enteringDemo) return;
    this._enteringDemo = true;
    wx.showLoading({ title: '正在进入 Demo...', mask: true });
    try {
      const res = await api.demo.enter('technician');
      const app = getApp();
      wx.setStorageSync('is_demo_mode', true);
      app.setLogin('technician', res.accessToken, res.user, ['technician']);
      wx.hideLoading();
      wx.reLaunch({ url: '/pages/technician/home/index' });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: err?.message || '演示环境暂不可用', icon: 'none' });
    } finally {
      this._enteringDemo = false;
    }
  },

  onUnload() {
    if (!this._authCompleted && !this._authForwarding) require('../../utils/share-auth-flow').cancelLogin(this.redirect);
  },

  // ========== 初始化 ==========

  async _prepareLogin() {
    const app = getApp();
    const capabilities = await app.loadCapabilities();

    if (capabilities.wechatLogin) {
      this.setData({ wechatAvailable: true, wechatChecking: false });
    } else {
      // 微信不可用 → 直接显示手机号登录
      this.setData({
        wechatAvailable: false,
        wechatChecking: false,
        step: 'phone'
      });
    }
  },

  // ========== WeChat 登录 ==========

  async onWechatPhone(e) {
    if (!privacy.requireAgreement(this)) return;
    const phoneCode = e.detail && e.detail.code;
    if (!phoneCode) {
      wx.showToast({ title: '需要授权手机号才能继续', icon: 'none' });
      return;
    }

    this.setData({ wechatLoading: true });
    wx.showLoading({ title: '登录中...', mask: true });

    try {
      await privacy.requireWechatPrivacyAuthorization();
      // 先获取微信 session
      const wxSession = await this._getWechatSession();
      if (!wxSession) throw new Error('快捷登录验证失败');

      const isClientTarget = Boolean(
        this.inviteCode ||
        this.quickBookingTechId
      );

      // 完成微信登录
      let res = await api.auth.completeWechatClient({
        wechatSessionToken: wxSession,
        phoneCode,
        inviteCode: this.inviteCode || undefined,
        source: this.registrationSource,
        quickBookingTechId: this.quickBookingTechId,
        targetRole: isClientTarget ? 'client' : undefined
      });

      if (res && res.needsTechnicianConversion) {
        wx.hideLoading();
        this.setData({ wechatLoading: false });
        const confirmed = await require('../../utils/share-auth-flow').confirmTechnicianToClientModal();
        if (!confirmed) return;
        this.setData({ wechatLoading: true });
        wx.showLoading({ title: '正在转换账号...', mask: true });
        res = await api.auth.completeWechatClient({
          wechatSessionToken: wxSession,
          conversionToken: res.conversionToken,
          inviteCode: this.inviteCode || undefined,
          source: this.registrationSource,
          quickBookingTechId: this.quickBookingTechId,
          targetRole: 'client',
          confirmTechnicianConversion: true
        });
      }

      // ★ 手机号未注册 → 直接引导完成注册（免二次弹窗打断）
      if (res.needsRegistration) {
        wx.hideLoading();
        this.setData({ wechatLoading: false });
        const phone = res.phone || '';
        const invite = this.inviteCode ? '&invite=' + encodeURIComponent(this.inviteCode) : '';
        const redirect = this.redirect ? '&redirect=' + encodeURIComponent(this.redirect) : '';
        wx.navigateTo({
          url: '/pages/register/index?phone=' + encodeURIComponent(phone) + invite + redirect +
               '&source=' + this.registrationSource
        });
        return;
      }

      // ★ 需要设置密码 → 跳转设置密码页
      if (res.needsSetupPassword) {
        wx.hideLoading();
        this.setData({ wechatLoading: false });
        wx.redirectTo({
          url: '/pages/setup-password/index?token=' + encodeURIComponent(res.passwordSetupToken) +
               '&phone=' + encodeURIComponent(res.phone || '')
        });
        return;
      }

      await this._afterAuth(res, res.role);
    } catch (err) {
      wx.hideLoading();
      this.setData({ wechatLoading: false });
      wx.showToast({ title: err.message || '快捷登录失败', icon: 'none' });
    }
  },

  async _getWechatSession() {
    return new Promise((resolve) => {
      wx.login({
        success: async (loginRes) => {
          if (!loginRes.code) { resolve(null); return; }
          try {
            const sessionRes = await api.auth.wechatSession(loginRes.code);
            resolve(sessionRes.wechatSessionToken || null);
          } catch {
            resolve(null);
          }
        },
        fail: () => resolve(null)
      });
    });
  },

  // ========== 手机号 + 密码登录 ==========

  onLoginBack() {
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
  },

  openOfficialSite() {
    wx.navigateTo({
      url: '/pages/webview/index?url=' + encodeURIComponent('https://lunails.cn') + '&title=' + encodeURIComponent('OnlyNail 官网')
    });
  },

  skipToGuestExplore() {
    const target = this.redirect || '/pages/client/home/index';
    const browsePath = require('../../utils/share-auth-flow').browsingPath(target);
    wx.removeStorageSync('post_auth_redirect');
    wx.reLaunch({ url: browsePath });
  },

  goPhoneLogin() {
    this.setData({ step: 'phone', phone: '', password: '', phoneValid: false, showPassword: false });
  },

  goBackToWechat() {
    this.setData({ step: 'wechat', password: '', showPassword: false });
  },

  onPhoneInput(e) {
    const phone = e.detail.value.replace(/\s/g, '');
    const phoneValid = /^1[3-9]\d{9}$/.test(phone);
    const canLogin = phoneValid && this.data.password && this.data.password.length >= 6;
    this.setData({ phone, phoneValid, canLogin });
  },

  onPasswordInput(e) {
    const password = e.detail.value;
    const canLogin = this.data.phoneValid && password && password.length >= 6;
    this.setData({ password, canLogin });
  },

  togglePassword() {
    this.setData({ showPassword: !this.data.showPassword });
  },

  /** 忘记密码 — 按账号角色跳转对应分包的找回密码页（验证码按角色隔离） */
  async goForgotPassword() {
    const phone = this.data.phoneValid ? this.data.phone : '';
    if (!phone) {
      wx.navigateTo({ url: '/pages/client/forgot-password/index' });
      return;
    }
    let role = 'client';
    try {
      const account = await api.auth.accountStatus(phone);
      role = account.role || 'client';
    } catch (e) {
      // 识别失败时按客户处理，与手机号登录的默认角色一致
    }
    wx.navigateTo({ url: `/pages/${role}/forgot-password/index?phone=${phone}` });
  },

  /** 注册账号 — 跳转到注册页 */
  goRegister() {
    this._authForwarding = true;
    const invite = this.inviteCode ? '&invite=' + encodeURIComponent(this.inviteCode) : '';
    const redirect = this.redirect ? '&redirect=' + encodeURIComponent(this.redirect) : '';
    const source = '&source=' + this.registrationSource;
    wx.navigateTo({
      url: '/pages/register/index?phone=' + (this.data.phoneValid ? this.data.phone : '') + invite + redirect + source
    });
  },

  /** 手机号 + 密码登录：先识别账号角色，避免用 401 作为正常的角色探测机制。 */
  async doLogin() {
    if (!privacy.requireAgreement(this)) return;
    const { phone, phoneValid, password, phoneLoading } = this.data;
    if (!phoneValid || !password || password.length < 6 || phoneLoading) return;

    this.setData({ phoneLoading: true });
    wx.showLoading({ title: '登录中...', mask: true });

    try {
      const account = await api.auth.accountStatus(phone);
      if (!account.exists) {
        wx.hideLoading();
        this.setData({ phoneLoading: false });
        this.goRegister();
        return;
      }
      const loginRole = account.role;
      const res = await api.auth.login(phone, password, loginRole);

      // 2. 使用实际完成登录的角色。roles 仅表示账号能力，不能改变本次 JWT 的类型。
      const roles = res.roles || [loginRole];
      await this._afterAuth({ ...res, roles }, loginRole);
    } catch (err) {
      wx.hideLoading();
      this.setData({ phoneLoading: false });

      // 微信注册用户未设置密码 → 引导选择登录方式
      if (err.message && err.message.includes('未设置密码')) {
        wx.showModal({
          title: '账号未设置密码',
          content: '该手机号尚未设置登录密码。您可以使用快捷登录，或验证手机号后设置密码。',
          confirmText: '快捷登录',
          cancelText: '设置密码',
          success: (modalRes) => {
            if (modalRes.confirm) {
              this.goBackToWechat();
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

  // ========== 登录后处理 ==========

  async _afterAuth(res, role) {
    const app = getApp();
    const roles = res.roles || [role || 'client'];
    // 使用后端实际签发令牌的角色，不推测或切换身份。
    const activeRole = res.role || role || (res.technician && !res.client ? 'technician' : 'client');
    if (!['client', 'technician'].includes(activeRole)) throw new Error('登录身份无效，请重试');

    // 根据角色选择对应的 token 和 userInfo
    const token = res.accessToken || res.token;
    const userInfo = activeRole === 'technician' ? (res.technician || res.userInfo) : (res.client || res.userInfo);

    app.setLogin(activeRole, token, userInfo, roles);

    // 存储对应角色的 refreshToken
    if (res.refreshToken) {
      wx.setStorageSync(activeRole + '_refreshToken', res.refreshToken);
    }

    if (activeRole === 'client') {
      require('../../utils/share-auth-flow').cacheBindings(res);
    }

    // 处理推荐关系
    const referralToken = this.referralToken || wx.getStorageSync('pending_referral_token');
    if (referralToken) {
      try {
        await api.client.referrals.claim(referralToken);
        wx.removeStorageSync('pending_referral_token');
      } catch {
        // 推荐关系非关键路径
      }
    }

    wx.hideLoading();
    this.setData({ phoneLoading: false });

    // 根据角色跳转到对应首页
    const homePage = activeRole === 'technician'
      ? '/pages/technician/home/index'
      : '/pages/client/home/index';
    const nextPage = require('../../utils/account-navigation').postLoginPath(activeRole, consumePostAuthRedirect(this.redirect || homePage));
    const isDirectBookingFlow = nextPage.includes('quote-') || nextPage.includes('workId=');
    wx.reLaunch({
      url: activeRole === 'client' && needsClientProfile(userInfo) && !isDirectBookingFlow
        ? completionUrl(nextPage)
        : nextPage
    });
  }
});
