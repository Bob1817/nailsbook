const api = require('../../../services/api');
const location = require('../utils/location');

const CATEGORIES = {
  basic_care: '基础护理',
  color_style: '美色造型',
  extension_reinforcement: '延长加固',
  removal: '卸甲',
};

const CATEGORY_LIST = Object.entries(CATEGORIES).map(([value, label]) => ({ value, label }));

const DEFAULT_WEEKDAYS = [
  { key: 'mon', label: '周一', active: true },
  { key: 'tue', label: '周二', active: true },
  { key: 'wed', label: '周三', active: true },
  { key: 'thu', label: '周四', active: true },
  { key: 'fri', label: '周五', active: true },
  { key: 'sat', label: '周六', active: true },
  { key: 'sun', label: '周日', active: true },
];

Page({
  data: {
    currentStep: 1, // 1: 服务内容, 2: 服务形式与时间, 3: 接单能力与休息日
    loading: false,
    saving: false,

    // Step 1: 服务内容
    services: [
      {
        id: 'init_1',
        name: '纯色美甲',
        category: 'color_style',
        categoryLabel: '美色造型',
        price: '168',
        durationMinutes: 60,
        depositMode: 'none',
        depositValue: '',
        depositPercent: '',
        description: '',
      },
    ],
    showServiceSheet: false,
    editingServiceIndex: null,
    categories: CATEGORY_LIST,
    categoryIndex: 1, // 默认'美色造型'
    serviceForm: {
      name: '',
      category: 'color_style',
      price: '',
      durationMinutes: '60',
      depositMode: 'none',
      depositValue: '',
      depositPercent: '',
      description: '',
    },

    // Step 2: 服务形式与服务时间
    shopEnabled: true,
    shopName: '',
    shopCity: '杭州市',
    shopAddress: '',
    shopStartTime: '09:00',
    shopEndTime: '21:00',

    homeEnabled: false,
    homeOrigin: null,
    homeOriginText: '',
    choosingOrigin: false,
    homeRadius: 10,
    homeFee: '0',
    homeStartTime: '10:00',
    homeEndTime: '20:00',

    // 综合接单时间计算展示
    serviceTimeSummary: '到店 09:00 - 21:00',

    // Step 3: 接单能力与休息日
    concurrentLimit: 1,
    dailyLimit: 6,
    bufferMinutes: 15,
    isCustomBuffer: false,
    customBufferInput: '',
    weekdays: JSON.parse(JSON.stringify(DEFAULT_WEEKDAYS)),
    restDaysSummary: '周一至周日全周接单（无固定休息日）',

    // 综合概览
    serviceItemsSummary: '',
    serviceFormsSummary: '',
  },

  onLoad(query) {
    if (query && query.step) {
      const step = Number(query.step);
      if ([1, 2, 3].includes(step)) {
        this.setData({ currentStep: step });
      }
    }
    this._loadExistingProfile();
  },

  async _loadExistingProfile() {
    try {
      const userInfo = wx.getStorageSync('technician_userInfo') || wx.getStorageSync('userInfo') || {};
      const shopName = userInfo.shopName || (userInfo.name ? `${userInfo.name}的美甲工作室` : '独立美甲工作室');
      const shopCity = userInfo.city || '杭州市';

      // 尝试预填已有配置
      const patch = {};
      if (shopName) patch.shopName = shopName;
      if (shopCity) patch.shopCity = shopCity;

      if (Array.isArray(userInfo.shopAddresses) && userInfo.shopAddresses.length > 0) {
        const firstShop = userInfo.shopAddresses[0];
        if (firstShop.name) patch.shopName = firstShop.name;
        if (firstShop.detailAddress || firstShop.address) {
          patch.shopAddress = firstShop.detailAddress || firstShop.address;
        }
        if (firstShop.city) patch.shopCity = firstShop.city;
        if (firstShop.businessHours && firstShop.businessHours.includes('-')) {
          const parts = firstShop.businessHours.split('-').map(s => s.trim());
          if (parts.length === 2) {
            patch.shopStartTime = parts[0];
            patch.shopEndTime = parts[1];
          }
        }
      }

      if (userInfo.homeServiceSettings) {
        const hs = userInfo.homeServiceSettings;
        if (hs.origin) {
          patch.homeOrigin = hs.origin;
          patch.homeOriginText = hs.origin.address || hs.origin.name || '';
        }
        if (Array.isArray(hs.tiers) && hs.tiers.length > 0) {
          patch.homeRadius = hs.tiers[0].maxKm || 10;
          patch.homeFee = hs.tiers[0].feeFen != null ? String(hs.tiers[0].feeFen / 100) : '0';
        }
        if (hs.startTime) patch.homeStartTime = hs.startTime;
        if (hs.endTime) patch.homeEndTime = hs.endTime;
      }
      if (Array.isArray(userInfo.serviceForms) && userInfo.serviceForms.includes('home')) {
        patch.homeEnabled = true;
      }

      // 尝试拉取美甲师已有的服务列表
      try {
        const res = await api.technician.services.list();
        const existingList = Array.isArray(res) ? res : (res.data || res.list || []);
        if (existingList.length > 0) {
          const loaded = existingList.map((s, idx) => ({
            id: s.id || `existing_${idx}`,
            name: s.name,
            category: s.category || 'color_style',
            categoryLabel: CATEGORIES[s.category] || '美色造型',
            price: s.price != null ? String(s.price) : '168',
            durationMinutes: s.durationMinutes != null ? Number(s.durationMinutes) : 60,
            depositMode: s.depositMode || 'none',
            depositValue: s.depositValue ? String(s.depositValue / 100) : '',
            depositPercent: s.depositValue ? String(s.depositValue / 10000) : '',
            description: s.description || '',
          }));
          patch.services = loaded;
        }
      } catch {
        // 保持默认
      }

      this.setData(patch);
      this._updateServiceTimeSummary();
    } catch {
      // 容错兜底
    }
  },

  // ================= 步骤切换 =================
  goBack() {
    if (this.data.showServiceSheet) {
      this.closeServiceSheet();
      return;
    }
    if (this.data.currentStep > 1) {
      this.setData({ currentStep: this.data.currentStep - 1 });
      return;
    }
    const pages = getCurrentPages();
    if (pages.length > 1) {
      wx.navigateBack();
    } else {
      wx.reLaunch({ url: '/pages/technician/home/index' });
    }
  },

  nextToStep2() {
    // 校验第 1 步
    const validServices = this.data.services.filter(s => s.name && s.name.trim() && Number(s.price) >= 0);
    if (!validServices.length) {
      wx.showToast({ title: '请至少添加一项服务项目与价格', icon: 'none' });
      return;
    }
    this._updateServiceTimeSummary();
    this.setData({ currentStep: 2 });
  },

  nextToStep3() {
    // 校验第 2 步
    const { shopEnabled, homeEnabled, shopName, shopAddress, shopStartTime, shopEndTime, homeStartTime, homeEndTime, homeRadius } = this.data;
    if (!shopEnabled && !homeEnabled) {
      wx.showToast({ title: '请至少开启到店美甲或上门美甲中的一种', icon: 'none' });
      return;
    }

    if (shopEnabled) {
      if (!shopName || !shopName.trim()) {
        wx.showToast({ title: '请填写到店美甲的店铺名称', icon: 'none' });
        return;
      }
      if (!shopAddress || !shopAddress.trim()) {
        wx.showToast({ title: '请填写到店美甲的详细地址', icon: 'none' });
        return;
      }
      if (shopStartTime >= shopEndTime) {
        wx.showToast({ title: '店铺营业开始时间必须早于结束时间', icon: 'none' });
        return;
      }
    }

    if (homeEnabled) {
      const originAddr = (this.data.homeOrigin && this.data.homeOrigin.address ? this.data.homeOrigin.address.trim() : (this.data.homeOriginText || '').trim());
      if (!originAddr) {
        wx.showToast({ title: '请设置上门美甲的出发点', icon: 'none' });
        return;
      }
      if (!homeRadius || Number(homeRadius) <= 0) {
        wx.showToast({ title: '请设置有效的上门服务范围', icon: 'none' });
        return;
      }
      if (homeStartTime >= homeEndTime) {
        wx.showToast({ title: '上门服务开始时间必须早于结束时间', icon: 'none' });
        return;
      }
    }

    this._updateOverviewSummary();
    this.setData({ currentStep: 3 });
  },

  prevStep() {
    if (this.data.currentStep > 1) {
      this.setData({ currentStep: this.data.currentStep - 1 });
    }
  },

  // ================= 步骤 1: 服务管理式抽屉表单交互 =================
  openAddService() {
    this.setData({
      showServiceSheet: true,
      editingServiceIndex: null,
      categoryIndex: 1, // 美色造型
      serviceForm: {
        name: '',
        category: 'color_style',
        price: '',
        durationMinutes: '',
        depositMode: 'none',
        depositValue: '',
        depositPercent: '',
        description: '',
      },
    });
  },

  openEditService(e) {
    const idx = Number(e.currentTarget.dataset.index);
    const svc = this.data.services[idx];
    if (!svc) return;
    const catIdx = this.data.categories.findIndex(c => c.value === svc.category);
    this.setData({
      showServiceSheet: true,
      editingServiceIndex: idx,
      categoryIndex: catIdx >= 0 ? catIdx : 1,
      serviceForm: {
        name: svc.name,
        category: svc.category || 'color_style',
        price: svc.price != null ? String(svc.price) : '',
        durationMinutes: svc.durationMinutes != null ? String(svc.durationMinutes) : '',
        depositMode: svc.depositMode || 'none',
        depositValue: svc.depositValue ? String(svc.depositValue) : '',
        depositPercent: svc.depositPercent ? String(svc.depositPercent) : '',
        description: svc.description || '',
      },
    });
  },

  closeServiceSheet() {
    this.setData({ showServiceSheet: false });
  },

  onServiceFormInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [`serviceForm.${field}`]: e.detail.value });
  },

  onServiceCategoryChange(e) {
    const idx = Number(e.detail.value);
    const category = this.data.categories[idx].value;
    this.setData({ categoryIndex: idx, 'serviceForm.category': category });
  },

  onDepositModeSelect(e) {
    const mode = e.currentTarget.dataset.mode;
    this.setData({ 'serviceForm.depositMode': mode, 'serviceForm.depositValue': '', 'serviceForm.depositPercent': '' });
  },

  onDepositPercentInput(e) {
    this.setData({ 'serviceForm.depositPercent': e.detail.value });
  },

  saveServiceForm() {
    const form = this.data.serviceForm;
    if (!form.name || !form.name.trim()) {
      wx.showToast({ title: '请输入服务名称', icon: 'none' });
      return;
    }
    const hasPriceInput = form.price !== null && form.price !== undefined && String(form.price).trim() !== '';
    const price = hasPriceInput ? Number(form.price) : 168;

    const hasDurationInput = form.durationMinutes !== null && form.durationMinutes !== undefined && String(form.durationMinutes).trim() !== '';
    const durationMinutes = hasDurationInput ? Number(form.durationMinutes) : 60;

    if (!Number.isFinite(price) || price < 0) {
      wx.showToast({ title: '请输入有效价格', icon: 'none' });
      return;
    }
    if (!Number.isFinite(durationMinutes) || durationMinutes < 15) {
      wx.showToast({ title: '服务时长不能少于15分钟', icon: 'none' });
      return;
    }

    const catObj = this.data.categories.find(c => c.value === form.category);
    const newService = {
      id: this.data.editingServiceIndex !== null ? this.data.services[this.data.editingServiceIndex].id : (`temp_${Date.now()}`),
      name: form.name.trim(),
      category: form.category,
      categoryLabel: catObj ? catObj.label : '美甲服务',
      price: String(price),
      durationMinutes,
      depositMode: form.depositMode || 'none',
      depositValue: form.depositValue,
      depositPercent: form.depositPercent,
      description: form.description ? form.description.trim() : '',
    };

    const nextServices = [...this.data.services];
    if (this.data.editingServiceIndex !== null) {
      nextServices[this.data.editingServiceIndex] = newService;
    } else {
      nextServices.push(newService);
    }

    this.setData({
      services: nextServices,
      showServiceSheet: false,
    });
    wx.showToast({ title: '服务已保存', icon: 'success' });
  },

  removeService(e) {
    const idx = Number(e.currentTarget.dataset.index);
    if (this.data.services.length <= 1) {
      wx.showToast({ title: '至少保留一项服务项目', icon: 'none' });
      return;
    }
    const nextServices = this.data.services.filter((_, i) => i !== idx);
    this.setData({ services: nextServices });
  },

  // ================= 步骤 2: 服务形式与时间 =================
  toggleShopService(e) {
    const enabled = e && e.detail && typeof e.detail.value === 'boolean' ? e.detail.value : !this.data.shopEnabled;
    this.setData({ shopEnabled: enabled });
    this._updateServiceTimeSummary();
  },

  toggleHomeService(e) {
    const enabled = e && e.detail && typeof e.detail.value === 'boolean' ? e.detail.value : !this.data.homeEnabled;
    this.setData({ homeEnabled: enabled });
    this._updateServiceTimeSummary();
  },

  chooseHomeOrigin() {
    if (this.data.choosingOrigin) return;
    this.setData({ choosingOrigin: true });
    location.selectLocation(this.data.homeOrigin, res => {
      const address = res.address || res.name;
      this.setData({
        homeOrigin: {
          latitude: res.latitude,
          longitude: res.longitude,
          address,
          name: res.name || '',
        },
        homeOriginText: address,
        choosingOrigin: false,
      });
    }, () => {
      this.setData({ choosingOrigin: false });
    });
  },

  onHomeOriginTextInput(e) {
    const val = String(e.detail.value || '').trim();
    this.setData({
      homeOriginText: val,
      homeOrigin: {
        address: val,
        latitude: this.data.homeOrigin ? this.data.homeOrigin.latitude : null,
        longitude: this.data.homeOrigin ? this.data.homeOrigin.longitude : null,
      },
    });
  },

  onShopNameInput(e) {
    this.setData({ shopName: String(e.detail.value || '').slice(0, 40) });
  },

  onShopCityInput(e) {
    this.setData({ shopCity: String(e.detail.value || '').slice(0, 20) });
  },

  onShopAddressInput(e) {
    this.setData({ shopAddress: String(e.detail.value || '').slice(0, 80) });
  },

  onShopStartTimeChange(e) {
    this.setData({ shopStartTime: e.detail.value });
    this._updateServiceTimeSummary();
  },

  onShopEndTimeChange(e) {
    this.setData({ shopEndTime: e.detail.value });
    this._updateServiceTimeSummary();
  },

  onHomeRadiusSelect(e) {
    const radius = Number(e.currentTarget.dataset.radius || 10);
    this.setData({ homeRadius: radius });
  },

  onHomeFeeInput(e) {
    this.setData({ homeFee: String(e.detail.value || '').trim() });
  },

  onHomeStartTimeChange(e) {
    this.setData({ homeStartTime: e.detail.value });
    this._updateServiceTimeSummary();
  },

  onHomeEndTimeChange(e) {
    this.setData({ homeEndTime: e.detail.value });
    this._updateServiceTimeSummary();
  },

  _updateServiceTimeSummary() {
    const { shopEnabled, homeEnabled, shopStartTime, shopEndTime, homeStartTime, homeEndTime } = this.data;
    let summary = '';
    if (shopEnabled && homeEnabled) {
      summary = `到店 ${shopStartTime} - ${shopEndTime} · 上门 ${homeStartTime} - ${homeEndTime}`;
    } else if (shopEnabled) {
      summary = `到店美甲：每日 ${shopStartTime} - ${shopEndTime}`;
    } else if (homeEnabled) {
      summary = `上门美甲：每日 ${homeStartTime} - ${homeEndTime}`;
    } else {
      summary = '未选择服务形式';
    }
    this.setData({ serviceTimeSummary: summary });
  },

  _updateOverviewSummary() {
    const { services, shopEnabled, homeEnabled, shopName, homeRadius, homeFee } = this.data;
    const itemsSummary = services.map(s => `${s.name}(¥${s.price})`).join('、');
    const formsArr = [];
    if (shopEnabled) formsArr.push(`到店美甲(${shopName || '实体店铺'})`);
    if (homeEnabled) formsArr.push(`上门美甲(${homeRadius}km${Number(homeFee) > 0 ? `·¥${homeFee}路费` : '·免路费'})`);
    this.setData({
      serviceItemsSummary: itemsSummary,
      serviceFormsSummary: formsArr.join(' + ') || '未设置',
    });
  },

  // ================= 步骤 3: 接单能力与休息日 =================
  onConcurrentStepper(e) {
    const delta = Number(e.currentTarget.dataset.delta || 0);
    const current = this.data.concurrentLimit;
    const next = Math.max(1, Math.min(5, current + delta));
    this.setData({ concurrentLimit: next });
  },

  onDailyLimitStepper(e) {
    const delta = Number(e.currentTarget.dataset.delta || 0);
    const current = this.data.dailyLimit;
    const next = Math.max(1, Math.min(20, current + delta));
    this.setData({ dailyLimit: next });
  },

  onBufferSelect(e) {
    const minutes = Number(e.currentTarget.dataset.minutes || 0);
    this.setData({
      bufferMinutes: minutes,
      isCustomBuffer: false,
      customBufferInput: '',
    });
  },

  onBufferMoreSelect() {
    const current = this.data.bufferMinutes;
    const inputVal = [0, 15, 30].includes(current) ? '' : String(current);
    this.setData({
      isCustomBuffer: true,
      customBufferInput: inputVal,
    });
  },

  onCustomBufferInput(e) {
    const raw = String(e.detail.value || '').replace(/\D/g, '');
    const num = raw === '' ? 0 : Number(raw);
    this.setData({
      customBufferInput: raw,
      bufferMinutes: Math.min(240, num),
    });
  },

  toggleWeekday(e) {
    const key = e.currentTarget.dataset.key;
    const weekdays = this.data.weekdays.map(d => {
      if (d.key === key) return { ...d, active: !d.active };
      return d;
    });

    const activeCount = weekdays.filter(d => d.active).length;
    if (activeCount === 0) {
      wx.showToast({ title: '请至少保留一个工作接单日', icon: 'none' });
      return;
    }

    const restDaysLabels = weekdays.filter(d => !d.active).map(d => d.label);
    let restSummary = '';
    if (restDaysLabels.length === 0) {
      restSummary = '周一至周日全周接单（无固定休息日）';
    } else {
      restSummary = `每周${restDaysLabels.join('、')}固定休息 · 其余日期正常接单`;
    }

    this.setData({ weekdays, restDaysSummary: restSummary });
  },

  // ================= 最终保存并开启接单 =================
  async saveAndActivate() {
    if (this.data.saving) return;
    this.setData({ saving: true });
    wx.showLoading({ title: '正在开启接单...', mask: true });

    try {
      const userInfo = wx.getStorageSync('technician_userInfo') || wx.getStorageSync('userInfo') || {};
      const {
        services, shopEnabled, homeEnabled,
        shopName, shopCity, shopAddress, shopStartTime, shopEndTime,
        homeRadius, homeFee, homeStartTime, homeEndTime,
        dailyLimit, bufferMinutes, weekdays
      } = this.data;

      // 1. 同步服务项目到服务模块
      const validServices = services.filter(s => s.name && s.name.trim() && Number(s.price) >= 0);
      for (const s of validServices) {
        try {
          const price = Number(s.price);
          const durationMinutes = Number(s.durationMinutes || 60);
          let depositValue = 0;
          if (s.depositMode === 'fixed') {
            depositValue = Math.round(Number(s.depositValue || 0) * 100);
          } else if (s.depositMode === 'percentage') {
            depositValue = Math.round(Number(s.depositPercent || 0) * 10000);
          }
          await api.technician.services.create({
            name: s.name.trim(),
            description: s.description || undefined,
            category: s.category || 'color_style',
            price,
            durationMinutes,
            depositMode: s.depositMode || 'none',
            depositValue: depositValue || undefined,
            isActive: true,
            isBookable: true,
          });
        } catch {
          // 容错单个已存在项
        }
      }

      // 2. 组装店铺信息
      let shopAddresses = Array.isArray(userInfo.shopAddresses) ? [...userInfo.shopAddresses] : [];
      if (shopEnabled) {
        const fullDetail = shopAddress.trim();
        const fullAddr = (shopCity ? `${shopCity} ` : '') + fullDetail;
        const newShop = {
          id: `shop_${Date.now()}`,
          name: shopName.trim(),
          city: shopCity || userInfo.city || '杭州市',
          address: fullAddr,
          detailAddress: fullDetail,
          businessHours: `${shopStartTime} - ${shopEndTime}`,
          enabled: true,
          bookingSelected: true,
        };
        const existingIdx = shopAddresses.findIndex(s => s.bookingSelected);
        if (existingIdx >= 0) {
          shopAddresses[existingIdx] = { ...shopAddresses[existingIdx], ...newShop, id: shopAddresses[existingIdx].id };
        } else {
          shopAddresses.push(newShop);
        }
      }

      // 3. 组装上门美甲信息
      const activeDays = weekdays.filter(d => d.active).map(d => d.key);
      const originObj = this.data.homeOrigin ? {
        latitude: this.data.homeOrigin.latitude != null ? Number(this.data.homeOrigin.latitude) : ((userInfo.latitude && Number(userInfo.latitude)) || 30.2741),
        longitude: this.data.homeOrigin.longitude != null ? Number(this.data.homeOrigin.longitude) : ((userInfo.longitude && Number(userInfo.longitude)) || 120.1551),
        address: this.data.homeOrigin.address || this.data.homeOriginText || (shopAddress && shopAddress.trim()) || `${userInfo.city || '杭州市'}中心`,
        name: this.data.homeOrigin.name || '',
      } : {
        latitude: (userInfo.latitude && Number(userInfo.latitude)) || 30.2741,
        longitude: (userInfo.longitude && Number(userInfo.longitude)) || 120.1551,
        address: (shopAddress && shopAddress.trim()) || `${userInfo.city || '杭州市'}中心`,
      };

      const homeSettings = homeEnabled ? {
        province: userInfo.province || '浙江省',
        city: userInfo.city || shopCity || '杭州市',
        origin: originObj,
        tiers: [
          { maxKm: Number(homeRadius || 10), feeFen: Math.round(Number(homeFee || 0) * 100) },
        ],
        days: activeDays,
        startTime: homeStartTime,
        endTime: homeEndTime,
      } : null;

      // 4. 同步服务形式到账号设置
      const serviceTypePayload = {
        shopService: !!shopEnabled,
        homeService: !!homeEnabled,
      };
      if (shopEnabled) serviceTypePayload.shopAddresses = shopAddresses;
      if (homeEnabled) serviceTypePayload.homeServiceSettings = homeSettings;
      await api.technician.auth.updateServiceType(serviceTypePayload);

      // 5. 同步工作时间与工作方案到排期日程模块
      const finalStartTime = (shopEnabled && homeEnabled)
        ? (shopStartTime < homeStartTime ? shopStartTime : homeStartTime)
        : (shopEnabled ? shopStartTime : homeStartTime);
      const finalEndTime = (shopEnabled && homeEnabled)
        ? (shopEndTime > homeEndTime ? shopEndTime : homeEndTime)
        : (shopEnabled ? shopEndTime : homeEndTime);

      const schedulePayload = {
        activeSchemeId: 'scheme_standard',
        schemes: [
          {
            id: 'scheme_standard',
            name: '综合接单时段',
            days: activeDays,
            startTime: finalStartTime,
            endTime: finalEndTime,
          },
        ],
        restDays: [],
      };
      await api.technician.schedule.update(schedulePayload);

      // 6. 同步接单能力与间隔到预约排期控制
      try {
        await api.technician.bookingDays.updateCapacity({
          dailyBookingLimit: Number(dailyLimit || 6),
          appointmentBufferMinutes: Number(bufferMinutes || 15),
        });
      } catch {
        // 容错支持
      }

      // 7. 正式开启接单状态 (status = 'active')
      await api.technician.auth.updateStatus('active', {
        shopService: !!shopEnabled,
        homeService: !!homeEnabled,
      });

      // 8. 同步更新本地缓存
      const nextUser = {
        ...userInfo,
        status: 'active',
        shopService: !!shopEnabled,
        homeService: !!homeEnabled,
        shopAddresses,
        homeServiceSettings: homeSettings,
        serviceSchedule: schedulePayload,
      };
      wx.setStorageSync('userInfo', nextUser);
      wx.setStorageSync('technician_userInfo', nextUser);

      wx.hideLoading();
      this.setData({ saving: false });

      wx.showToast({ title: '已成功开启接单！', icon: 'success' });
      setTimeout(() => {
        wx.reLaunch({ url: '/pages/technician/home/index' });
      }, 1000);
    } catch (err) {
      wx.hideLoading();
      this.setData({ saving: false });
      wx.showModal({
        title: '开启接单失败',
        content: err.message || '请检查配置信息后重试',
        showCancel: false,
      });
    }
  },
});
