const api = require('../../../services/api');

const showcaseCases = [
  {
    id: 'artist-home',
    tabName: '主页与作品',
    badge: '主页包装 · 精选作品',
    title: '专属主页与精选作品集全套代录',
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
      '全套服务品类与价格阶梯一键代录，省时省力',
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
    submitted: false,
    name: '',
    phone: '',
    wechat: '',
    city: '',
    shopName: '',
    experience: '',
    note: '',
    loading: false,
    showcaseCases,
    currentCaseIndex: 0,
    activeCase: showcaseCases[0],
    showCaseModal: false,
  },

  onLoad(options) {
    const query = options ? Object.keys(options).map(k => `${k}=${encodeURIComponent(options[k])}`).join('&') : '';
    const target = query ? `/pages/technician/apply/index?${query}` : '/pages/technician/apply/index';
    wx.redirectTo({ url: target });
  },

  onNameInput(e) {
    this.setData({ name: String(e.detail.value || '').slice(0, 20) });
  },

  onPhoneInput(e) {
    const cleanPhone = String(e.detail.value || '').replace(/\D/g, '').slice(0, 11);
    this.setData({ phone: cleanPhone });
  },

  onWechatInput(e) {
    this.setData({ wechat: String(e.detail.value || '').trim().slice(0, 40) });
  },

  onCityInput(e) {
    this.setData({ city: String(e.detail.value || '').slice(0, 30) });
  },

  onShopNameInput(e) {
    this.setData({ shopName: String(e.detail.value || '').slice(0, 40) });
  },

  onExpInput(e) {
    this.setData({ experience: String(e.detail.value || '').slice(0, 20) });
  },

  onNoteInput(e) {
    this.setData({ note: String(e.detail.value || '').slice(0, 200) });
  },

  async submitApplication() {
    if (this.data.loading) return;
    const { name, phone, wechat, city, shopName, experience, note } = this.data;

    if (!name.trim()) {
      wx.showToast({ title: '请输入称呼或姓名', icon: 'none' });
      return;
    }
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      wx.showToast({ title: '请输入正确的11位手机号码', icon: 'none' });
      return;
    }
    if (!wechat.trim()) {
      wx.showToast({ title: '请输入微信号便于专员对接', icon: 'none' });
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

    this.setData({ loading: true });
    wx.showLoading({ title: '提交申请中...', mask: true });

    try {
      const noteParts = [
        '【官方指导配置标杆美甲师申请】',
        `店铺/形式：${shopName.trim()}`,
        experience.trim() ? `经验：${experience.trim()}` : '',
        note.trim() ? `留言：${note.trim()}` : '',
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

      this.setData({
        loading: false,
        submitted: true,
      });

      wx.showToast({ title: '申请已提交', icon: 'success' });
    } catch (err) {
      wx.hideLoading();
      this.setData({ loading: false });
      const msg = (err && (err.message || err.errMsg)) || '提交失败，请重试';
      wx.showToast({ title: msg, icon: 'none', duration: 2500 });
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
      selector: '.form-card',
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

  goBack() {
    const pages = getCurrentPages();
    if (pages.length > 1) {
      wx.navigateBack();
    } else {
      wx.switchTab({ url: '/pages/technician/home/index' }).catch(() => {
        wx.navigateTo({ url: '/pages/technician/home/index' });
      });
    }
  },

  goCheckProgress() {
    wx.navigateTo({
      url: `/pages/technician/apply/index?mode=query&phone=${encodeURIComponent(this.data.phone || '')}`,
    });
  },

  goLogin() {
    wx.navigateTo({
      url: '/pages/login/index',
    });
  },
});
