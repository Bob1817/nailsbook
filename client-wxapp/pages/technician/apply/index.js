const api = require('../../../services/api');
const privacy = require('../../../utils/privacy');

function maskPhone(phone) {
  if (!phone || phone.length < 11) return phone || '';
  return phone.slice(0, 3) + '****' + phone.slice(7);
}

const showcaseCases = [
  {
    id: 'artist-home',
    tabName: '主页与作品',
    badge: '主页包装 · 精选作品',
    title: '专属主页与精选作品集全套指导配置',
    desc: '官方协助拍摄或整理您的美甲作品，提炼主理人风格标签，精选 3 款主推设计进行视觉包装。客户打开即可大图查看看法式、猫眼等工艺细节，并一键预约同款。',
    images: [
      {
        src: '/static/campaign-cases/case-artist-home.webp',
        label: '美甲师主页（主理人形象、门头、精选主推款）',
      },
      {
        src: '/static/campaign-cases/case-work-detail.webp',
        label: '作品详情（高清细节、明码标价、同款预约）',
      },
    ],
    features: [
      '主推作品精细化视觉包装，提升主理人专业形象',
      '服务时长与标准价格透明展示，减少反复咨询',
      '客户直达一键「预约同款」，成交转化率显著提升',
    ],
  },
  {
    id: 'services-shop',
    tabName: '价目与店铺',
    badge: '规范分类 · 到店指引',
    title: '标准化服务价目与工作室到店导航',
    desc: '专人 1v1 协助将服务项目规范录入后台：从纯色、猫眼、建构延长到各类卸甲修型，时长与阶梯价格清晰明了。同时配置详细工作室环境照与图文到店指引。',
    images: [
      {
        src: '/static/campaign-cases/case-service-list.webp',
        label: '服务管理（清晰分类、服务时长、梯级定价）',
      },
      {
        src: '/static/campaign-cases/case-shop-home.webp',
        label: '店铺主页（真实环境照、营业时间、路线指引）',
      },
    ],
    features: [
      '全套服务品类与价格阶梯一键指导录入，省时省力',
      '支持到店与上门双轨服务形式灵活切换',
      '图文并茂的到店指引，客户不再迷路反复电话问路',
    ],
  },
  {
    id: 'quick-quote',
    tabName: '快捷报价单',
    badge: '成交神器 · 告别扯皮',
    title: '10秒出单：专业透明的微信快捷报价单',
    desc: '在微信与客户沟通时，几秒勾选款式、加固、彩绘、饰品与卸甲，一键生成极具质感的报价长图，微信直发，告别发图算账与口头扯皮。',
    images: [
      {
        src: '/static/campaign-cases/case-quick-quote.webp',
        label: '快捷报价单预览（明细清晰、定金核对、微信直发）',
      },
    ],
    features: [
      '10 秒快速组合计价，省去反复口头解释与计算',
      '生成带美甲师品牌的高清报价卡片长图',
      '客户查阅体验极佳，成交率与信任度翻倍',
    ],
  },
  {
    id: 'schedule-calendar',
    tabName: '预约日历',
    badge: '智能排期 · 杜绝撞单',
    title: '省心排期：自动化预约日历与接单看板',
    desc: '每日排期看板清晰罗列，空闲时段与已约档期一清二楚。新预约微信第一时间提醒，待办确认一目了然，智能锁定时间，彻底解决翻聊天记录撞单。',
    images: [
      {
        src: '/static/campaign-cases/case-schedule-calendar.webp',
        label: '预约日程看板（每日档期时间轴、订单实时跟踪）',
      },
      {
        src: '/static/campaign-cases/case-booking-confirm.webp',
        label: '预约确认与定金核对（双向确认保障、预约不被鸽）',
      },
    ],
    features: [
      '自动识别档期冲突，杜绝同一时段重复预约',
      '临近预约微信自动提醒美甲师与客户双方',
      '支持灵活设置休息日与特定营业时间',
    ],
  },
  {
    id: 'customer-crm',
    tabName: '客户档案',
    badge: '熟客维系 · 终身资产',
    title: '客户资产：档案沉淀与一键代客记单',
    desc: '针对习惯在微信直接约单的老客户，美甲师可直接手机 10 秒代客建单，自动记入系统排期。每次美甲记录指甲偏好、死皮情况、做过的款式，老客维系温暖贴心。',
    images: [
      {
        src: '/static/campaign-cases/case-customer-crm.webp',
        label: '客户管理（到店频次、偏好标签、消费美甲档案）',
      },
    ],
    features: [
      '熟客微信私聊时，美甲师 10 秒代客建单并锁定档期',
      '建立专属客户美甲档案，偏好习惯随手记',
      '客户画像长期沉淀，做美甲师自己的终身资产',
    ],
  },
];

Page({
  data: {
    viewMode: 'form', // 'form' | 'status' | 'query'
    applicationStatus: 'none', // 'none' | 'pending' | 'approved' | 'rejected'
    applicationDetail: null,
    appliedTimeStr: '',
    canApply: true,
    cannotApplyReason: '',
    isLoggedIn: false,
    loggedInUser: null,
    totalQuota: 10,
    remainingQuota: 10,
    isEnded: false,
    name: '',
    phone: '',
    wechat: '',
    city: '',
    shopName: '',
    experience: '',
    note: '',
    queryPhone: '',
    canQuery: false,
    maskPhone: '',
    privacyAgreed: false,
    loading: false,
    submitted: false,
    canSubmit: false,
    showcaseCases,
    currentCaseIndex: 0,
    activeCase: showcaseCases[0],
    showCaseModal: false,
  },

  onLoad(options) {
    // 1. 读取登录态
    this._checkLoginState();

    // 2. 加载活动名额统计
    this._loadCampaignQuota();

    // 3. 处理外部传入的手机号或模式
    if (options && options.phone) {
      const cleanPhone = String(options.phone).replace(/\D/g, '').slice(0, 11);
      this.setData({ phone: cleanPhone, queryPhone: cleanPhone });
    }

    if (options && options.mode === 'query' && !this.data.isLoggedIn) {
      this.setData({ viewMode: 'query' });
      return;
    }

    // 4. 若已登录美甲师账号，主动以登录手机号拉取申请进度，始终保持主活动流
    if (this.data.isLoggedIn && this.data.phone) {
      this._checkProgressForLoggedInUser(this.data.phone);
    } else {
      // 游客模式下：若本地已有申请记录，自动同步申请状态
      const cachedPhone = this.data.phone || wx.getStorageSync('artist_apply_phone') || '';
      if (cachedPhone && /^1[3-9]\d{9}$/.test(cachedPhone)) {
        this._autoCheckProgress(cachedPhone);
      }
    }

    this._updateCanSubmit();
  },

  onShow() {
    this._checkLoginState();
    this._loadCampaignQuota();
    if (this.data.isLoggedIn && this.data.phone) {
      this._checkProgressForLoggedInUser(this.data.phone);
    }
  },

  _checkLoginState() {
    const role = wx.getStorageSync('role');
    const roleToken = role && wx.getStorageSync(`${role}_token`);
    const token = roleToken || wx.getStorageSync('token');
    const userInfo = (role && wx.getStorageSync(`${role}_userInfo`)) || wx.getStorageSync('userInfo') || null;
    const isTechnician = role === 'technician';
    const isLoggedIn = !!(token && isTechnician && userInfo && (userInfo.phone || userInfo.name));

    if (isLoggedIn) {
      const loggedPhone = userInfo.phone || '';
      const loggedName = userInfo.name || userInfo.nickname || '美甲主理人';
      const loggedCity = userInfo.city || '';
      const loggedShop = userInfo.shopName || (userInfo.shop && userInfo.shop.name) || (loggedName ? `${loggedName}的美甲工作室` : '独立美甲工作室');
      const loggedWechat = userInfo.wechat || '';

      this.setData({
        isLoggedIn: true,
        loggedInUser: userInfo,
        name: loggedName,
        phone: loggedPhone,
        wechat: loggedWechat,
        city: loggedCity,
        shopName: loggedShop,
        maskPhone: maskPhone(loggedPhone),
        privacyAgreed: true,
      });
      this._updateCanApplyStatus();
    } else {
      this.setData({
        isLoggedIn: false,
        loggedInUser: null,
      });
      this._updateCanApplyStatus();
    }
  },

  async _checkProgressForLoggedInUser(phone) {
    try {
      const res = await api.auth.getArtistApplicationProgress(phone, 'model_artist');
      const status = (res && res.status) ? res.status : 'none';
      let appliedTimeStr = '';
      const rawTime = res && (res.reviewedAt || res.appliedAt || res.createdAt);
      if (rawTime) {
        const d = new Date(rawTime);
        if (!isNaN(d.getTime())) {
          appliedTimeStr = `${d.getFullYear()}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getDate().toString().padStart(2, '0')}`;
        }
      }
      this.setData({
        viewMode: 'form', // 登录态下保持主页面流，不展示游客引导登录弹窗
        applicationStatus: status,
        applicationDetail: res || null,
        appliedTimeStr,
      });
      this._updateCanApplyStatus();
    } catch {
      this._updateCanApplyStatus();
    }
  },

  _updateCanApplyStatus() {
    const { isEnded, isLoggedIn, applicationStatus } = this.data;
    let canApply = true;
    let cannotApplyReason = '';

    if (isEnded) {
      canApply = false;
      cannotApplyReason = '本期 10 个官方 1v1 指导配置名额已发放完毕，活动已圆满结束。下一期正在筹备中，敬请期待！';
    } else if (isLoggedIn) {
      if (applicationStatus === 'approved') {
        canApply = false;
        cannotApplyReason = '您已获得官方指导配置扶持资格，无需重复申请。';
      } else if (applicationStatus === 'pending') {
        canApply = false;
        cannotApplyReason = '您的官方指导配置申请已提交，当前正在官方审核中，请耐心等待运营专员与您联系。';
      }
    }
    this.setData({ canApply, cannotApplyReason });
  },

  async _loadCampaignQuota() {
    try {
      const res = await api.auth.getCampaignQuota();
      if (res && typeof res.remainingQuota === 'number') {
        const remaining = Math.max(0, res.remainingQuota);
        this.setData({
          totalQuota: res.totalQuota || 10,
          remainingQuota: remaining,
          isEnded: remaining <= 0 || !!res.isEnded,
        });
        this._updateCanApplyStatus();
      }
    } catch {
      // 容错兜底：接口失败保持默认 10 席，不阻断页面
    }
  },

  async _autoCheckProgress(phone) {
    if (this.data.isLoggedIn) {
      await this._checkProgressForLoggedInUser(phone);
      return;
    }
    try {
      const res = await api.auth.getArtistApplicationProgress(phone, 'model_artist');
      if (res && res.status && res.status !== 'none') {
        this.setData({
          viewMode: 'status',
          applicationStatus: res.status,
          phone,
          maskPhone: maskPhone(phone),
          name: res.name || this.data.name,
          city: res.city || this.data.city,
        });
      }
    } catch {
      // 忽略自动检查异常
    }
  },

  onNameInput(e) {
    this.setData({ name: String(e.detail.value || '').slice(0, 20) });
    this._updateCanSubmit();
  },

  onPhoneInput(e) {
    const cleanPhone = String(e.detail.value || '').replace(/\D/g, '').slice(0, 11);
    this.setData({ phone: cleanPhone });
    this._updateCanSubmit();

    // 当输入完 11 位手机号后，主动校验是否已申请过或已注册过
    if (cleanPhone.length === 11) {
      this._checkPhoneDuplicate(cleanPhone);
    }
  },

  async _checkPhoneDuplicate(phone) {
    if (!/^1[3-9]\d{9}$/.test(phone)) return;
    try {
      // 1. 先检查手机号是否已在 OnlyNail 注册
      const accountRes = await api.auth.checkPhone(phone);
      if (accountRes && accountRes.exists) {
        wx.showModal({
          title: '无法申请试用',
          content: '该手机号码已经注册过OnlyNail，无法申请试用',
          showCancel: false,
          confirmText: '知道了',
        });
        return;
      }

      // 2. 检查是否有审核中或已通过的申请
      const res = await api.auth.getArtistApplicationProgress(phone, 'model_artist');
      if (res && res.status && res.status !== 'none') {
        if (res.status === 'pending') {
          wx.showModal({
            title: '无法重复申请',
            content: `手机号 ${phone} 已提交过官方指导配置申请，目前正在审核中，请耐心等待运营专员与您联系。`,
            confirmText: '查看进度',
            cancelText: '知道了',
            success: (m) => {
              if (m.confirm) {
                this.setData({
                  viewMode: 'status',
                  applicationStatus: 'pending',
                  phone,
                  maskPhone: maskPhone(phone),
                });
              }
            },
          });
        } else if (res.status === 'approved') {
          wx.showModal({
            title: '已审核通过',
            content: `手机号 ${phone} 的申请已审核通过，已拥有工作台权限，无需重复申请。`,
            confirmText: '去登录',
            cancelText: '知道了',
            success: (m) => {
              if (m.confirm) {
                this.goLogin();
              }
            },
          });
        }
      }
    } catch {
      // 忽略预检异常
    }
  },

  onWechatInput(e) {
    this.setData({ wechat: String(e.detail.value || '').trim().slice(0, 50) });
    this._updateCanSubmit();
  },

  onCityInput(e) {
    this.setData({ city: String(e.detail.value || '').slice(0, 30) });
    this._updateCanSubmit();
  },

  onShopNameInput(e) {
    this.setData({ shopName: String(e.detail.value || '').slice(0, 40) });
    this._updateCanSubmit();
  },

  onExpInput(e) {
    this.setData({ experience: String(e.detail.value || '').slice(0, 20) });
  },

  onNoteInput(e) {
    this.setData({ note: String(e.detail.value || '').slice(0, 200) });
  },

  onQueryPhoneInput(e) {
    const cleanPhone = String(e.detail.value || '').replace(/\D/g, '').slice(0, 11);
    this.setData({
      queryPhone: cleanPhone,
      canQuery: /^1[3-9]\d{9}$/.test(cleanPhone),
    });
  },

  onPrivacyAgreementChange(e) {
    const agreed = (e.detail.value || []).includes('agree');
    this.setData({ privacyAgreed: agreed });
    this._updateCanSubmit();
  },

  openUserAgreement() {
    wx.navigateTo({ url: '/pages/client/agreement/index?type=user' });
  },

  openPrivacyPolicy() {
    privacy.openPrivacyContract();
  },

  _updateCanSubmit() {
    if (this.data.isEnded) {
      this.setData({ canSubmit: false });
      return;
    }
    const { name, phone, wechat, city, shopName, privacyAgreed } = this.data;
    const nameOk = !!(name && name.trim().length >= 1);
    const phoneOk = /^1[3-9]\d{9}$/.test(phone);
    const wechatOk = !!(wechat && wechat.trim().length >= 1);
    const cityOk = !!(city && city.trim().length >= 1);
    const shopOk = !!(shopName && shopName.trim().length >= 1);
    this.setData({
      canSubmit: nameOk && phoneOk && wechatOk && cityOk && shopOk && privacyAgreed,
    });
  },

  // 统一申请提交方法（涵盖已登录直接申请与未登录表单提交）
  async handleSubmit() {
    if (this.data.loading) return;

    // 1. 活动结束拦截
    if (this.data.isEnded || this.data.remainingQuota <= 0) {
      wx.showModal({
        title: '本期名额已满',
        content: '非常抱歉，首批 10 个官方 1v1 指导配置名额已全部发放完毕。下一期活动筹备中，敬请期待！',
        showCancel: false,
        confirmText: '知道了',
      });
      return;
    }

    const { name, phone, city, wechat, shopName, experience, note, privacyAgreed, isLoggedIn } = this.data;

    // 2. 表单字段必填校验
    if (!name.trim()) {
      wx.showToast({ title: '请输入称呼或姓名', icon: 'none' });
      return;
    }
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      wx.showToast({ title: '请输入正确的11位手机号码', icon: 'none' });
      return;
    }
    if (!wechat.trim()) {
      wx.showToast({ title: '请输入微信号', icon: 'none' });
      return;
    }
    if (!city.trim()) {
      wx.showToast({ title: '请输入所在城市', icon: 'none' });
      return;
    }
    if (!shopName.trim()) {
      wx.showToast({ title: '请输入工作室/店铺或服务形式', icon: 'none' });
      return;
    }
    if (!privacyAgreed && !isLoggedIn) {
      wx.showToast({ title: '请先阅读并同意用户协议和隐私政策', icon: 'none' });
      return;
    }

    this.setData({ loading: true });
    wx.showLoading({ title: '提交申请中...', mask: true });

    // 3. 提交前进行重复申请与注册校验
    try {
      if (!isLoggedIn) {
        const checkRes = await api.auth.checkPhone(phone.trim());
        if (checkRes && checkRes.exists) {
          wx.hideLoading();
          this.setData({ loading: false });
          wx.showModal({
            title: '无法申请试用',
            content: '该手机号码已经注册过OnlyNail，无法申请试用',
            showCancel: false,
            confirmText: '知道了',
          });
          return;
        }
      }

      const progress = await api.auth.getArtistApplicationProgress(phone.trim(), 'model_artist');
      if (progress && progress.status && progress.status !== 'none') {
        wx.hideLoading();
        this.setData({ loading: false });

        if (progress.status === 'pending') {
          if (this.data.isLoggedIn) {
            await this._checkProgressForLoggedInUser(phone.trim());
            wx.showModal({
              title: '申请审核中',
              content: '您的官方指导配置申请已提交，目前正在审核中，请耐心等待。',
              showCancel: false,
              confirmText: '知道了',
            });
            return;
          }
          wx.showModal({
            title: '无法重复申请',
            content: `手机号 ${phone.trim()} 已提交过官方指导配置申请，目前正在审核中，请耐心等待。`,
            confirmText: '查看进度',
            cancelText: '知道了',
            success: (m) => {
              if (m.confirm) {
                this.setData({
                  viewMode: 'status',
                  applicationStatus: 'pending',
                  phone: phone.trim(),
                  maskPhone: maskPhone(phone.trim()),
                });
              }
            },
          });
          return;
        }

        if (progress.status === 'approved') {
          if (this.data.isLoggedIn) {
            await this._checkProgressForLoggedInUser(phone.trim());
            wx.showModal({
              title: '已通过审核',
              content: '您的官方指导配置申请已审核通过，已拥有工作台权限，无需重复申请。',
              showCancel: false,
              confirmText: '知道了',
            });
            return;
          }
          wx.showModal({
            title: '已审核通过',
            content: `手机号 ${phone.trim()} 的申请已审核通过，已拥有工作台权限，无需重复申请。`,
            confirmText: '去登录',
            cancelText: '知道了',
            success: (m) => {
              if (m.confirm) {
                this.goLogin();
              }
            },
          });
          return;
        }
      }
    } catch {
      // 容错推进
    }

    // 4. 正式提交
    try {
      const noteParts = [
        '【官方指导配置标杆美甲师申请】',
        `店铺/形式：${shopName.trim()}`,
        experience && experience.trim() ? `经验：${experience.trim()}` : '',
        note && note.trim() ? `留言：${note.trim()}` : '',
        isLoggedIn ? '（已登录账号一键申请）' : '',
      ].filter(Boolean);

      const payload = {
        name: name.trim(),
        phone: phone.trim(),
        city: city.trim(),
        wechat: wechat.trim() || undefined,
        serviceMode: 'model_artist',
        note: noteParts.join(' | '),
      };

      await api.auth.submitArtistApplication(payload);
      wx.setStorageSync('artist_apply_phone', phone.trim());
      wx.hideLoading();

      if (this.data.isLoggedIn) {
        this.setData({
          loading: false,
          submitted: true,
          viewMode: 'form',
          applicationStatus: 'pending',
          maskPhone: maskPhone(phone.trim()),
        });
        wx.showToast({ title: '申请已成功提交', icon: 'success' });
        await this._checkProgressForLoggedInUser(phone.trim());
        this._loadCampaignQuota();
        return;
      }

      this.setData({
        loading: false,
        submitted: true,
        viewMode: 'status',
        applicationStatus: 'pending',
        maskPhone: maskPhone(phone.trim()),
      });
      wx.showToast({ title: '申请已成功提交', icon: 'success' });
      this._loadCampaignQuota();
    } catch (err) {
      wx.hideLoading();
      this.setData({ loading: false });

      const errMsg = (err && (err.message || err.errMsg)) || '';
      if (errMsg.includes('已经注册过OnlyNail') || errMsg.includes('无法申请试用')) {
        wx.showModal({
          title: '无法申请试用',
          content: '该手机号码已经注册过OnlyNail，无法申请试用',
          showCancel: false,
          confirmText: '知道了',
        });
        return;
      }
      if (errMsg.includes('已有申请') || errMsg.includes('已存在') || errMsg.includes('重复')) {
        if (this.data.isLoggedIn) {
          await this._checkProgressForLoggedInUser(phone.trim());
          wx.showModal({
            title: '无需重复申请',
            content: '您已提交过活动申请，请查看底部申请状态。',
            showCancel: false,
            confirmText: '知道了',
          });
          return;
        }
        wx.showModal({
          title: '无法重复申请',
          content: `手机号 ${phone.trim()} 已存在申请记录，无需重复提交。`,
          confirmText: '查看进度',
          cancelText: '知道了',
          success: (m) => {
            if (m.confirm) {
              this.setData({
                viewMode: 'status',
                applicationStatus: 'pending',
                phone: phone.trim(),
                maskPhone: maskPhone(phone.trim()),
              });
            }
          },
        });
        return;
      }

      wx.showToast({
        title: errMsg || '提交失败，请稍后重试',
        icon: 'none',
        duration: 2500,
      });
    }
  },

  async refreshStatus() {
    const phone = this.data.phone || wx.getStorageSync('artist_apply_phone');
    if (!phone) {
      if (!this.data.isLoggedIn) {
        this.setData({ viewMode: 'query' });
      }
      return;
    }

    this.setData({ loading: true });
    wx.showLoading({ title: '刷新进度中...' });

    try {
      if (this.data.isLoggedIn) {
        await this._checkProgressForLoggedInUser(phone);
        wx.hideLoading();
        this.setData({ loading: false });
        wx.showToast({ title: '状态已更新', icon: 'success' });
        return;
      }

      const res = await api.auth.getArtistApplicationProgress(phone, 'model_artist');
      wx.hideLoading();
      this.setData({ loading: false });

      if (res && res.status && res.status !== 'none') {
        this.setData({
          applicationStatus: res.status,
          maskPhone: maskPhone(phone),
        });
        wx.showToast({ title: '状态已更新', icon: 'success' });
      } else {
        wx.showToast({ title: '暂未查询到申请记录', icon: 'none' });
      }
    } catch (err) {
      wx.hideLoading();
      this.setData({ loading: false });
      wx.showToast({ title: err.message || '查询失败', icon: 'none' });
    }
  },

  async submitQuery() {
    const phone = this.data.queryPhone.trim();
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      wx.showToast({ title: '请输入正确的11位手机号', icon: 'none' });
      return;
    }

    this.setData({ loading: true });
    wx.showLoading({ title: '查询中...' });

    try {
      const res = await api.auth.getArtistApplicationProgress(phone, 'model_artist');
      wx.hideLoading();
      this.setData({ loading: false });

      if (res && res.status && res.status !== 'none') {
        wx.setStorageSync('artist_apply_phone', phone);
        this.setData({
          viewMode: 'status',
          applicationStatus: res.status,
          phone,
          maskPhone: maskPhone(phone),
          name: res.name || this.data.name,
          city: res.city || this.data.city,
        });
      } else {
        wx.showModal({
          title: '未查询到记录',
          content: `手机号 ${phone} 暂无提交过的申请记录，是否立即申请？`,
          confirmText: '去申请',
          cancelText: '重新输入',
          success: (m) => {
            if (m.confirm) {
              this.setData({ viewMode: 'form', phone });
              this._updateCanSubmit();
            }
          },
        });
      }
    } catch (err) {
      wx.hideLoading();
      this.setData({ loading: false });
      wx.showToast({ title: err.message || '查询失败', icon: 'none' });
    }
  },

  async handleWechatLogin(e) {
    const phoneCode = e.detail && e.detail.code;
    if (!phoneCode) {
      wx.showToast({ title: '请授权手机号以快捷登录', icon: 'none' });
      return;
    }

    this.setData({ loading: true });
    wx.showLoading({ title: '登录中...', mask: true });

    try {
      let wechatSessionToken = wx.getStorageSync('wechat_session_token');
      if (!wechatSessionToken) {
        const loginRes = await new Promise((resolve, reject) => {
          wx.login({
            success: (r) => (r.code ? resolve(r.code) : reject(new Error('微信登录失败'))),
            fail: reject,
          });
        });
        const sessionRes = await api.auth.wechatSession(loginRes);
        wechatSessionToken = sessionRes.wechatSessionToken;
        if (wechatSessionToken) {
          wx.setStorageSync('wechat_session_token', wechatSessionToken);
        }
      }

      await privacy.requireWechatPrivacyAuthorization();
      const res = await api.auth.completeWechatTechnician({
        wechatSessionToken,
        phoneCode,
      });

      wx.hideLoading();
      this.setData({ loading: false });

      const app = getApp();
      app.setLogin('technician', res.accessToken || res.token, res.technician || res.userInfo, res.roles || ['technician']);
      if (res.refreshToken) wx.setStorageSync('technician_refreshToken', res.refreshToken);

      wx.showToast({ title: '登录成功', icon: 'success' });
      setTimeout(() => {
        wx.reLaunch({ url: '/pages/technician/home/index' });
      }, 1000);
    } catch (err) {
      wx.hideLoading();
      this.setData({ loading: false });
      wx.showToast({ title: err.message || '快捷登录失败，请改用账号密码登录', icon: 'none' });
      setTimeout(() => {
        wx.reLaunch({ url: '/pages/login/index?phone=' + encodeURIComponent(this.data.phone) });
      }, 1500);
    }
  },

  openCaseModal() {
    this.setData({ showCaseModal: true });
  },

  openCaseModalWithIndex(e) {
    const idx = Number(e.currentTarget.dataset.index) || 0;
    this.setData({
      showCaseModal: true,
      currentCaseIndex: idx,
      activeCase: this.data.showcaseCases[idx] || this.data.showcaseCases[0],
    });
  },

  closeCaseModal() {
    this.setData({ showCaseModal: false });
  },

  stopBubble() {
    // 阻止点击冒泡
  },

  onApplyFromCase() {
    this.setData({ showCaseModal: false });
    wx.pageScrollTo({
      selector: '.apply-form-section',
      duration: 300,
    });
  },

  switchCaseTab(e) {
    const idx = Number(e.currentTarget.dataset.index);
    if (isNaN(idx) || idx < 0 || idx >= this.data.showcaseCases.length) return;
    this.setData({
      currentCaseIndex: idx,
      activeCase: this.data.showcaseCases[idx],
    });
  },

  previewCaseImage(e) {
    const src = e.currentTarget.dataset.src;
    const activeCase = this.data.activeCase;
    const allUrls = (activeCase && activeCase.images)
      ? activeCase.images.map(img => img.src)
      : [src];
    wx.previewImage({
      current: src,
      urls: allUrls,
    });
  },

  switchFormMode() {
    this.setData({ viewMode: 'form' });
    this._updateCanSubmit();
  },

  switchQueryMode() {
    if (this.data.isLoggedIn) return;
    this.setData({
      viewMode: 'query',
      queryPhone: this.data.phone || '',
      canQuery: /^1[3-9]\d{9}$/.test(this.data.phone || ''),
    });
  },

  switchToManualFill() {
    this.setData({
      isLoggedIn: false,
    });
    this._updateCanSubmit();
  },

  goToHome() {
    wx.reLaunch({ url: '/pages/technician/home/index' });
  },

  resetApplicationForm() {
    this.setData({
      applicationStatus: 'none',
      canApply: !this.data.isEnded,
    });
    this._updateCanApplyStatus();
  },

  goBack() {
    const pages = getCurrentPages();
    if (pages.length > 1) {
      wx.navigateBack();
    } else {
      const target = this.data.isLoggedIn ? '/pages/technician/home/index' : '/pages/login/index';
      wx.reLaunch({ url: target });
    }
  },

  goLogin() {
    wx.reLaunch({ url: '/pages/login/index?phone=' + encodeURIComponent(this.data.phone) });
  },

  goRegister() {
    const phone = this.data.phone ? `?phone=${this.data.phone}` : '';
    wx.navigateTo({ url: `/pages/register/index${phone}` });
  },
});
