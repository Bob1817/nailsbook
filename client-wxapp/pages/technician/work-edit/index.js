const api = require('../../../services/api');
const sceneUtils = require('../../../utils/work-scenes') || {};
const BUILTIN_SCENES = Array.isArray(sceneUtils.BUILTIN_SCENES)
  ? sceneUtils.BUILTIN_SCENES
  : ['日常通勤', '约会', '婚礼/宴会', '聚会/上镜', '度假/出游', '节日/氛围感'];
const parseScenes = typeof sceneUtils.parseScenes === 'function'
  ? sceneUtils.parseScenes
  : (value) => [...new Set(String(value || '').split(/[,，、\s]+/).map(s => s.trim()).filter(Boolean))];
const CREATE_INTENT_STORAGE_KEY = 'technician_work_create_intent';

function createRequestId() {
  return `work-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function cleanSingleTag(item) {
  let str = String(item || '').trim();
  str = str.replace(/^[\["'\s\\]+|[\]"'\s\\]+$/g, '').trim();
  str = str.replace(/\\"/g, '').replace(/["']/g, '').trim();
  return str;
}

function parseTagNames(value) {
  if (!value) return [];
  let source = [];
  if (Array.isArray(value)) {
    source = value;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) source = parsed;
      } catch (_) {}
    }
    if (!source.length) {
      source = trimmed.split(/[,，]/);
    }
  }
  return [...new Set(source.map(cleanSingleTag).filter(Boolean))];
}

Page({
  data: {
    isEdit: false,
    workId: null,
    title: '',
    description: '',
    designIdea: '',
    suitableScene: '',
    outfitSuggestion: '',
    sceneOptions: BUILTIN_SCENES,
    selectedSceneMap: {},
    recommendationScore: 5,
    recommendationOptions: ['1 · 小众灵感', '2 · 值得尝试', '3 · 人气推荐', '4 · 高度推荐', '5 · 本季精选'],
    tags: '',
    workTagTemplates: [],
    selectedWorkTagMap: {},
    price: '',
    standardPrice: '',
    promotionEnabled: false,
    promotionTitle: '作品分享优惠',
    promotionDiscount: '',
    promotionEndsAt: '',
    availableServices: [],
    filteredServices: [],
    hasInvalidServiceConfig: false,
    selectedServiceIds: [],
    selectedServices: [],
    serviceCustomPrices: {},
    showServicePicker: false,
    serviceSearchKeyword: '',
    draftSelectedMap: {},
    servicePickerCount: 0,
    serviceSubtotalFen: 0,
    totalDurationMinutes: 0,
    priceDifferenceType: '',
    priceDifferenceFen: 0,
    coverUrl: '',
    coverWidth: 0,
    coverHeight: 0,
    quotaSheetShow: false,
    quotaSheetResource: 'works',
    quotaSheetLimit: 0,
    quotaSheetUsed: 0,
    quotaSheetPlanName: '免费版',
    quotaSheetMessage: '',
    images: [],
    photoCount: 0,
    isVisible: true,
    visibilityScope: 'public',
    accessOptions: [],
    customerNames: [],
    selectedCustomerIndex: -1,
    accessGrants: [],
    displayLevel: 'public',
    displayOptions: [
      { key: 'public', title: '公开展示', desc: '展示在作品列表' },
      { key: 'featured', title: '主页精选', desc: '优先展示在个人主页' },
      { key: 'hero', title: '首页主推', desc: '推荐到客户首页' }
    ],
    moreExpanded: false,
    failedPhotoCount: 0,
    uploadProgress: '',
    uploading: false,
    submitting: false
  },

  async onLoad(options) {
    this._pageActive = true;
    await Promise.all([this.loadAccessOptions(), this.loadServices(), this.loadWorkTags()]);
    if (!options.id && !options.orderId) {
      await this.restoreCreateIntent();
    }
    if (options.id) {
      this.setData({ isEdit: true, workId: options.id });
      await this.loadWork(options.id);
    } else if (options.orderId) {
      await this.prefillFromOrder(options.orderId);
    }
    wx.setNavigationBarTitle({ title: options.id ? '编辑作品' : '上传作品' });
  },

  onShow() {
    this._pageActive = true;
    if (this._savedWhileHidden) {
      this._savedWhileHidden = false;
      wx.navigateBack();
      return;
    }
    if (this._asyncFinishedWhileHidden) {
      this.setData({ uploading: false, submitting: false });
      this._asyncFinishedWhileHidden = false;
    }
  },
  onHide() { this._pageActive = false; },
  onUnload() {
    this._pageActive = false;
    if (this._navTimer) clearTimeout(this._navTimer);
  },

  async restoreCreateIntent() {
    if (typeof wx.getStorageSync !== 'function' || typeof wx.showModal !== 'function') return;
    const intent = wx.getStorageSync(CREATE_INTENT_STORAGE_KEY);
    if (!intent || !intent.requestId) return;
    const result = await new Promise((resolve) => wx.showModal({
      title: intent.workId ? '继续完成作品保存' : '继续编辑本机草稿',
      content: intent.workId ? '上次保存已创建作品但后续设置未完成，是否继续？' : '发现未完成的作品，是否恢复照片和已填写的信息？',
      confirmText: '继续编辑',
      cancelText: '重新开始',
      success: resolve,
      fail: () => resolve({ confirm: false })
    }));
    if (!result.confirm) {
      if (typeof wx.removeStorageSync === 'function') wx.removeStorageSync(CREATE_INTENT_STORAGE_KEY);
      return;
    }
    if (intent.workId) {
      wx.redirectTo({ url: `/pages/technician/work-edit/index?id=${intent.workId}` });
      return;
    }
    this._createRequestId = intent.requestId;
    this.setData({
      title: intent.title || '',
      description: intent.description || '',
      designIdea: intent.designIdea || '',
      suitableScene: intent.suitableScene || '',
      outfitSuggestion: intent.outfitSuggestion || '',
      recommendationScore: intent.recommendationScore || 5,
      tags: intent.tags || '',
      price: intent.price || '',
      standardPrice: intent.standardPrice || '',
      selectedServiceIds: intent.selectedServiceIds || [],
      coverUrl: intent.coverUrl || '',
      coverWidth: intent.coverWidth || 0,
      coverHeight: intent.coverHeight || 0,
      images: intent.images || [],
      photoCount: new Set([intent.coverUrl].concat(intent.images || []).filter(Boolean)).size,
      isVisible: intent.isVisible !== false,
      visibilityScope: intent.visibilityScope || 'public',
      accessGrants: intent.accessGrants || [],
      displayLevel: intent.displayLevel || 'public'
    });
    this.syncSelectedScenes();
    this.syncSelectedWorkTags();
    this.recalculatePricing();
  },

  persistCreateIntent(payload, workId) {
    if (typeof wx.setStorageSync !== 'function' || !this._createRequestId) return;
    wx.setStorageSync(CREATE_INTENT_STORAGE_KEY, {
      requestId: this._createRequestId,
      workId: workId || null,
      title: this.data.title,
      description: this.data.description,
      designIdea: this.data.designIdea,
      suitableScene: this.data.suitableScene,
      outfitSuggestion: this.data.outfitSuggestion,
      recommendationScore: this.data.recommendationScore,
      tags: this.data.tags,
      price: this.data.price,
      standardPrice: this.data.standardPrice,
      selectedServiceIds: this.data.selectedServiceIds,
      coverUrl: this.data.coverUrl,
      coverWidth: this.data.coverWidth,
      coverHeight: this.data.coverHeight,
      images: this.data.images,
      isVisible: this.data.isVisible,
      visibilityScope: this.data.visibilityScope,
      accessGrants: this.data.accessGrants,
      displayLevel: this.data.displayLevel,
      payload
    });
  },

  clearCreateIntent() {
    if (typeof wx.removeStorageSync === 'function') wx.removeStorageSync(CREATE_INTENT_STORAGE_KEY);
  },

  // 由"完成服务"引导进入：预填该订单所属客户的授权，并预选关联该订单
  prefillFromOrder(orderId) {
    const customer = this.data.accessOptions.find(item =>
      (item.orders || []).some(order => String(order.id) === String(orderId))
    );
    if (!customer) {
      wx.showToast({ title: '该订单客户尚未绑定客户端账号', icon: 'none' });
      return;
    }
    const grant = makeGrant(customer, customer.orders || []);
    const orderIndex = grant.customerOrders.findIndex(order => String(order.id) === String(orderId));
    if (orderIndex >= 0) {
      grant.selectedOrderIndex = orderIndex + 1;
      grant.selectedOrderText = grant.orderNames[orderIndex + 1];
    }
    this.setData({
      visibilityScope: 'authorized_clients',
      accessGrants: [grant]
    });
  },

  async loadAccessOptions() {
    try {
      const list = await api.technician.works.accessOptions();
      if (!this._pageActive) return;
      const accessOptions = (list || []).filter(item => item.canAuthorize);
      this.setData({ accessOptions, customerNames: accessOptions.map(item => item.name) });
    } catch (err) {
      console.error('load access options error:', err);
    }
  },

  async loadServices() {
    try {
      const list = await api.technician.services.list();
      if (!this._pageActive) return;
      const availableServices = (list || [])
        .filter(item => item.isActive !== false && !String(item.category).startsWith('surcharge_'))
        .map(item => ({
          ...item,
          configurationValid:
            Number.isFinite(Number(item.price)) &&
            Number(item.price) >= 0 &&
            Number.isInteger(Number(item.durationMinutes)) &&
            Number(item.durationMinutes) >= 15
        }));
      this.setData({
        availableServices,
        filteredServices: availableServices,
        hasInvalidServiceConfig: availableServices.some(item => !item.configurationValid)
      });
      this.syncSelectedServices();
      this.recalculatePricing();
    } catch (err) {
      console.error('load services error:', err);
    }
  },

  async loadWorkTags() {
    try {
      const result = await api.technician.tagTemplates.list('work');
      const rawList = result.list || result.data || result || [];
      const seen = new Set();
      const cleaned = [];
      (Array.isArray(rawList) ? rawList : []).forEach(item => {
        const name = cleanSingleTag(item && item.name || item);
        if (name && !seen.has(name)) {
          seen.add(name);
          cleaned.push({
            id: item.id || `tpl-${name}`,
            name,
            type: 'work'
          });
        }
      });
      this.setData({ workTagTemplates: cleaned });
    } catch (e) { this.setData({ workTagTemplates: [] }); }
  },

  async loadWork(id) {
    wx.showLoading({ title: '加载中...' });
    try {
      if (!this.data.availableServices || !this.data.availableServices.length) {
        await this.loadServices();
      }
      const work = await api.technician.works.detail(id);
      wx.hideLoading();
      if (!this._pageActive) return;
      let images = [];
      if (Array.isArray(work.imageUrls)) {
        images = work.imageUrls.slice();
      } else {
        try { images = JSON.parse(work.images || '[]'); } catch (e) {}
      }
      const serviceCustomPrices = {};
      const selectedServiceIds = [];
      const draftSelectedMap = {};
      const availableServices = (this.data.availableServices || []).slice();

      (work.serviceLines || []).forEach(line => {
        let found = availableServices.find(s =>
          (line.servicePublicIdSnapshot && String(s.publicId) === String(line.servicePublicIdSnapshot)) ||
          (line.serviceId && (String(s.id) === String(line.serviceId) || String(s.publicId) === String(line.serviceId))) ||
          (line.name && s.name === line.name) ||
          (line.nameSnapshot && s.name === line.nameSnapshot)
        );
        if (!found) {
          const fakeId = String(line.servicePublicIdSnapshot || line.serviceId || `custom-${line.name || line.nameSnapshot || Date.now()}`);
          found = {
            id: fakeId,
            publicId: fakeId,
            name: line.name || line.nameSnapshot || '已选服务',
            price: line.unitPriceFen != null ? (Number(line.unitPriceFen) / 100).toFixed(2) : '0.00',
            durationMinutes: Number(line.durationMinutes) || 30,
            configurationValid: true
          };
          availableServices.push(found);
        }
        const resolvedId = String(found.publicId || found.id);
        if (!selectedServiceIds.includes(resolvedId)) {
          selectedServiceIds.push(resolvedId);
          draftSelectedMap[resolvedId] = true;
        }
        if (line.unitPriceFen != null) {
          serviceCustomPrices[resolvedId] = (Number(line.unitPriceFen) / 100).toFixed(2);
        }
      });
      const parsedTags = parseTagNames(work.tags);
      const standardPriceNum = Number(work.standardPrice);
      const standardPrice = Number.isFinite(standardPriceNum) && standardPriceNum > 0
        ? standardPriceNum.toFixed(2)
        : '';
      this._hasManualPrice = standardPrice !== '';
      this.setData({
        availableServices,
        filteredServices: availableServices,
        title: work.title || '',
        description: work.description || '',
        designIdea: work.designIdea || '',
        suitableScene: work.suitableScene || '',
        outfitSuggestion: work.outfitSuggestion || '',
        recommendationScore: work.recommendationScore || 5,
        tags: parsedTags.join(','),
        price: work.price != null ? String(work.price) : '',
        standardPrice,
        promotionEnabled: !!(work.promotion && work.promotion.enabled),
        promotionTitle: (work.promotion && work.promotion.title) || '作品分享优惠',
        promotionDiscount: work.promotion && work.promotion.discountAmount != null ? String(work.promotion.discountAmount) : '',
        promotionEndsAt: work.promotion && work.promotion.endsAt ? String(work.promotion.endsAt).slice(0, 10) : '',
        selectedServiceIds,
        serviceCustomPrices,
        draftSelectedMap,
        servicePickerCount: selectedServiceIds.length,
        coverUrl: work.coverUrl || '',
        coverWidth: work.coverWidth || 0,
        coverHeight: work.coverHeight || 0,
        images,
        photoCount: new Set([work.coverUrl].concat(images).filter(Boolean)).size,
        isVisible: work.isVisible !== false,
        visibilityScope: work.visibilityScope || 'public',
        displayLevel: work.heroSlot ? 'hero' : (work.isFeatured ? 'featured' : 'public'),
        moreExpanded: !!(work.description || work.designIdea || work.visibilityScope === 'authorized_clients')
      });
      this._originalFeatured = !!work.isFeatured;
      this._originalHero = !!work.heroSlot;
      this.syncSelectedScenes();
      this.syncSelectedWorkTags();
      this.syncSelectedServices();
      this.recalculatePricing();
      if (work.clientAccesses && work.clientAccesses.length) this.applyExistingGrants(work.clientAccesses);
    } catch (err) {
      wx.hideLoading();
      if (!this._pageActive) return;
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },

  onInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [field]: e.detail.value }, () => {
      if (field === 'standardPrice') this.recalculatePricing();
      if (field === 'tags') this.syncSelectedWorkTags();
    });
  },

  onPromotionInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [field]: e.detail.value });
  },

  onPromotionEnabledChange(e) {
    this.setData({ promotionEnabled: e.detail.value });
  },

  onPromotionEndChange(e) {
    this.setData({ promotionEndsAt: e.detail.value });
  },

  syncSelectedScenes() {
    const selected = parseScenes(this.data.suitableScene);
    const selectedSceneMap = {};
    selected.forEach((name) => { selectedSceneMap[name] = true; });
    const sceneOptions = BUILTIN_SCENES.concat(
      selected.filter((name) => BUILTIN_SCENES.indexOf(name) < 0)
    );
    this.setData({ sceneOptions, selectedSceneMap });
  },

  toggleScene(e) {
    const name = e.currentTarget.dataset.scene;
    if (!name) return;
    const scenes = parseScenes(this.data.suitableScene);
    const index = scenes.indexOf(name);
    if (index >= 0) scenes.splice(index, 1); else scenes.push(name);
    this.setData({ suitableScene: scenes.join(',') });
    this.syncSelectedScenes();
  },

  syncSelectedWorkTags() {
    const selectedWorkTagMap = {};
    parseTagNames(this.data.tags).forEach((name) => { selectedWorkTagMap[name] = true; });
    this.setData({ selectedWorkTagMap });
  },

  toggleWorkTag(e) {
    const name = e.currentTarget.dataset.name;
    const tags = parseTagNames(this.data.tags);
    const index = tags.indexOf(name);
    if (index >= 0) tags.splice(index, 1); else tags.push(name);
    this.setData({ tags: tags.join(',') });
    this.syncSelectedWorkTags();
  },

  onServiceSearchInput(e) {
    const keyword = String(e.detail.value || '').trim().toLowerCase();
    const filteredServices = keyword
      ? (this.data.availableServices || []).filter(s =>
          (s.name && s.name.toLowerCase().includes(keyword)) ||
          (s.category && s.category.toLowerCase().includes(keyword)) ||
          (s.description && s.description.toLowerCase().includes(keyword))
        )
      : this.data.availableServices;
    this.setData({ serviceSearchKeyword: e.detail.value, filteredServices });
  },

  clearServiceSearch() {
    this.setData({ serviceSearchKeyword: '', filteredServices: this.data.availableServices });
  },

  openServicePicker() {
    const draftSelectedMap = {};
    (this.data.selectedServices || []).forEach(s => {
      draftSelectedMap[String(s.id)] = true;
    });
    this.setData({
      showServicePicker: true,
      serviceSearchKeyword: '',
      filteredServices: this.data.availableServices,
      draftSelectedMap,
      servicePickerCount: Object.keys(draftSelectedMap).length
    });
  },

  closeServicePicker() {
    this.setData({ showServicePicker: false });
  },

  toggleDraftService(e) {
    const id = String(e.currentTarget.dataset.id);
    const service = (this.data.availableServices || []).find(item => String(item.id) === id);
    if (!service || !service.configurationValid) {
      wx.showToast({ title: '请先完善该服务的价格和时长', icon: 'none' });
      return;
    }
    const draft = { ...this.data.draftSelectedMap };
    if (draft[id]) delete draft[id];
    else draft[id] = true;
    this.setData({
      draftSelectedMap: draft,
      servicePickerCount: Object.keys(draft).length
    });
  },

  onServicePickerConfirm(e) {
    const selectedIds = (e && e.detail && e.detail.selectedIds) || [];
    const draftSelectedMap = {};
    selectedIds.forEach(id => { draftSelectedMap[id] = true; });
    this.setData({ draftSelectedMap });
    this.confirmServicePicker();
  },

  confirmServicePicker() {
    const draftMap = this.data.draftSelectedMap;
    const selectedServiceIds = Object.keys(draftMap);
    const serviceCustomPrices = { ...this.data.serviceCustomPrices };
    // Set default price for newly selected services
    selectedServiceIds.forEach(id => {
      if (serviceCustomPrices[id] === undefined) {
        const s = (this.data.availableServices || []).find(item =>
          String(item.id) === String(id) || (item.publicId && String(item.publicId) === String(id))
        );
        if (s) serviceCustomPrices[id] = String(Number(s.price || 0));
      }
    });
    // Clean up unselected
    Object.keys(serviceCustomPrices).forEach(id => {
      if (!draftMap[id]) delete serviceCustomPrices[id];
    });
    this.setData({
      selectedServiceIds,
      serviceCustomPrices,
      showServicePicker: false
    });
    this.syncSelectedServices();
    this.recalculatePricing(true);
  },

  onServicePriceChange(e) {
    this.onServicePriceInput(e);
  },

  onRemoveSelectedService(e) {
    this.removeSelectedService(e);
  },

  onServicePriceInput(e) {
    const id = String((e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.id) || (e.detail && e.detail.id) || '');
    if (!id) return;
    const raw = (e.detail && typeof e.detail.value !== 'undefined') ? e.detail.value : e.detail;
    const serviceCustomPrices = { ...this.data.serviceCustomPrices, [id]: raw };
    this.setData({ serviceCustomPrices });
    this.syncSelectedServices();
    this.recalculatePricing(true);
  },

  removeSelectedService(e) {
    const id = String((e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.id) || (e.detail && e.detail.id) || '');
    if (!id) return;
    const selectedServiceIds = (this.data.selectedServiceIds || []).filter(item => item !== id);
    const serviceCustomPrices = { ...this.data.serviceCustomPrices };
    delete serviceCustomPrices[id];
    const draftSelectedMap = { ...this.data.draftSelectedMap };
    delete draftSelectedMap[id];
    this.setData({
      selectedServiceIds,
      serviceCustomPrices,
      draftSelectedMap
    });
    this.syncSelectedServices();
    this.recalculatePricing(true);
  },

  syncSelectedServices() {
    const selectedServiceIds = this.data.selectedServiceIds || [];
    const selectedServices = selectedServiceIds.map(id => {
      const s = (this.data.availableServices || []).find(item =>
        String(item.id) === String(id) || (item.publicId && String(item.publicId) === String(id))
      );
      if (!s) return null;
      const customPrice = this.data.serviceCustomPrices[id] !== undefined
        ? this.data.serviceCustomPrices[id]
        : String(Number(s.price || 0));
      return {
        ...s,
        customPrice,
        defaultPrice: String(Number(s.price || 0))
      };
    }).filter(Boolean);
    this.setData({ selectedServices });
  },

  recalculatePricing(forceSyncPrice = false, keepInputRaw = false) {
    const selected = this.data.selectedServices || [];
    const serviceSubtotalFen = selected.reduce((sum, item) => {
      const price = item.customPrice !== undefined && item.customPrice !== '' ? Number(item.customPrice) : Number(item.price || 0);
      return sum + Math.round((Number.isFinite(price) && price >= 0 ? price : 0) * 100);
    }, 0);
    const totalDurationMinutes = (this.data.durationHoursInput !== undefined && this.data.durationHoursInput !== '')
      ? Math.round(Number(this.data.durationHoursInput) * 60)
      : selected.reduce((sum, item) => sum + Number(item.durationMinutes || 0), 0);
    const durationHoursPlaceholder = selected.length
      ? String(Number((selected.reduce((sum, item) => sum + Number(item.durationMinutes || 0), 0) / 60).toFixed(2)))
      : '0';
    const totalDurationText = totalDurationMinutes > 0
      ? (totalDurationMinutes % 60 === 0
          ? `${totalDurationMinutes / 60}小时起`
          : (totalDurationMinutes >= 60
              ? `${Math.floor(totalDurationMinutes / 60)}小时${totalDurationMinutes % 60}分钟起`
              : `${totalDurationMinutes}分钟起`))
      : '—';
    const serviceSubtotalText = (serviceSubtotalFen / 100).toFixed(2);
    let standardPrice = String(this.data.standardPrice !== undefined && this.data.standardPrice !== null ? this.data.standardPrice : '').trim();

    // 最终报价联动：
    // forceSyncPrice: 服务变动/点击快捷应用/失焦兜底时强制同步为系统计价
    // keepInputRaw: 用户正在输入/删除过程中，严格保留当前输入，不强行覆盖光标和内容
    if (forceSyncPrice) {
      if (serviceSubtotalFen > 0) {
        standardPrice = serviceSubtotalText;
      }
    } else if (!keepInputRaw) {
      if (standardPrice === '') {
        if (serviceSubtotalFen > 0) {
          standardPrice = serviceSubtotalText;
        }
      } else {
        const num = Number(standardPrice);
        if (Number.isFinite(num) && num > 0 && standardPrice.indexOf('.') < 0) {
          standardPrice = num.toFixed(2);
        }
      }
    }

    const numPrice = Number(standardPrice);
    const hasValidPrice = standardPrice !== '' && Number.isFinite(numPrice) && numPrice > 0;
    const standardPriceFen = hasValidPrice ? Math.round(numPrice * 100) : 0;
    const differenceFen = (serviceSubtotalFen > 0 && standardPriceFen > 0) ? standardPriceFen - serviceSubtotalFen : 0;
    let differenceText = '';
    if (serviceSubtotalFen > 0 && standardPriceFen > 0) {
      if (differenceFen < 0) {
        differenceText = `优惠 ¥${(Math.abs(differenceFen) / 100).toFixed(2)}`;
      } else if (differenceFen > 0) {
        differenceText = `其他 ¥${(differenceFen / 100).toFixed(2)}`;
      }
    }
    const canQuickApply = serviceSubtotalFen > 0 && standardPrice !== serviceSubtotalText;
    this.setData({
      serviceSubtotalFen,
      serviceSubtotalText,
      standardPrice,
      canQuickApply,
      totalDurationMinutes,
      totalDurationText,
      durationHoursPlaceholder,
      differenceText,
      priceDifferenceType: differenceFen < 0 ? 'discount' : (differenceFen > 0 ? 'surcharge' : ''),
      priceDifferenceFen: Math.abs(differenceFen)
    });
  },

  onPriceAdjustInput(e) {
    const value = e.detail && typeof e.detail.value !== 'undefined' ? e.detail.value : e.detail;
    const str = String(value || '').trim();
    if (!str) {
      this._hasManualPrice = false;
      this.setData({ standardPrice: '' });
      this.recalculatePricing(false, true);
      return;
    }
    this._hasManualPrice = true;
    this.setData({ standardPrice: value });
    this.recalculatePricing(false, true);
  },

  onPriceAdjustBlur(e) {
    const value = e.detail && typeof e.detail.value !== 'undefined' ? e.detail.value : e.detail;
    const str = String(value || '').trim();
    const num = Number(str);
    // 为空或无效价格：失焦后恢复填充系统累计原价
    if (!str || !Number.isFinite(num) || num <= 0) {
      this._hasManualPrice = false;
      this.recalculatePricing(true);
      return;
    }
    // 有效价格：失焦后固定规整为两位小数
    this._hasManualPrice = true;
    this.setData({ standardPrice: num.toFixed(2) });
    this.recalculatePricing(false);
  },

  onDurationAdjustInput(e) {
    const value = e.detail && typeof e.detail.value !== 'undefined' ? e.detail.value : e.detail;
    const num = Number(value);
    const totalDurationMinutes = (value !== '' && Number.isFinite(num) && num > 0) ? Math.round(num * 60) : 0;
    this.setData({
      durationHoursInput: value,
      totalDurationMinutes
    });
    this.recalculatePricing(false, true);
  },

  onDurationAdjustBlur(e) {
    const value = e.detail && typeof e.detail.value !== 'undefined' ? e.detail.value : e.detail;
    const str = String(value || '').trim();
    const num = Number(str);
    if (!str || !Number.isFinite(num) || num <= 0) {
      this.setData({ durationHoursInput: '' });
      this.recalculatePricing();
      return;
    }
    this.setData({ durationHoursInput: String(Number(num.toFixed(2))) });
    this.recalculatePricing();
  },

  applyServiceSubtotalAsPrice() {
    this._hasManualPrice = false;
    this.recalculatePricing(true);
  },

  onVisibleChange(e) {
    this.setData({ isVisible: e.detail.value });
  },

  setDisplayLevel(e) {
    const displayLevel = e.currentTarget.dataset.key;
    this.setData({ displayLevel, isVisible: true, visibilityScope: 'public' });
  },

  toggleMoreSettings() {
    this.setData({ moreExpanded: !this.data.moreExpanded });
  },

  saveDraft() {
    if (this.data.uploading || this.data.submitting) return;
    this._createRequestId = this._createRequestId || createRequestId();
    this.persistCreateIntent(null);
    wx.showToast({ title: '草稿已保存在本机', icon: 'success' });
  },

  onScopeChange(e) {
    this.setData({
      visibilityScope: e.detail.value ? 'authorized_clients' : 'public',
      displayLevel: 'public'
    });
  },

  onCustomerChange(e) {
    const index = Number(e.detail.value);
    const customer = this.data.accessOptions[index];
    if (!customer) return;
    if (this.data.accessGrants.some(grant => grant.customerId === customer.id)) {
      wx.showToast({ title: '该客户已添加', icon: 'none' });
      return;
    }
    const orders = customer ? (customer.orders || []) : [];
    this.setData({
      selectedCustomerIndex: index,
      accessGrants: this.data.accessGrants.concat([makeGrant(customer, orders)])
    });
  },

  removeGrant(e) {
    const index = Number(e.currentTarget.dataset.index);
    this.setData({ accessGrants: this.data.accessGrants.filter((_, i) => i !== index) });
  },
  onGrantOrderChange(e) {
    const index = Number(e.currentTarget.dataset.index);
    const selectedOrderIndex = Number(e.detail.value);
    const grant = this.data.accessGrants[index];
    const selectedOrder = selectedOrderIndex > 0 ? grant.customerOrders[selectedOrderIndex - 1] : null;
    this.setData({
      [`accessGrants[${index}].selectedOrderIndex`]: selectedOrderIndex,
      [`accessGrants[${index}].selectedOrderText`]: selectedOrder ? grant.orderNames[selectedOrderIndex] : '未关联预约'
    });
  },
  onGrantPermissionChange(e) {
    const index = Number(e.currentTarget.dataset.index);
    const field = e.currentTarget.dataset.field;
    this.setData({ [`accessGrants[${index}].${field}`]: e.detail.value });
  },
  onRecommendationChange(e) { this.setData({ recommendationScore: Number(e.detail.value) + 1 }); },

  goServiceManagement() {
    wx.navigateTo({ url: '/pages/technician/services/index' });
  },

  applyExistingGrants(grants) {
    const accessGrants = grants.map((grant) => {
      const customer = this.data.accessOptions.find(item => item.id === grant.customerId);
      if (!customer) return null;
      const item = makeGrant(customer, customer.orders || []);
      const orderIndex = grant.orderId ? item.customerOrders.findIndex(order => order.id === grant.orderId) + 1 : 0;
      return {
        ...item,
        selectedOrderIndex: orderIndex > 0 ? orderIndex : 0,
        selectedOrderText: orderIndex > 0 ? item.orderNames[orderIndex] : '未关联预约',
        canShare: grant.canShare,
        canFavorite: grant.canFavorite,
        canLike: grant.canLike,
        canComment: false
      };
    }).filter(Boolean);
    this.setData({ accessGrants });
  },

  openCoverActions(e) {
    if (this.data.coverUrl) this.photoActions(e);
    else this.chooseCover();
  },

  chooseCover() {
    if (this.data.uploading) return;
    this.chooseImages(1, async (files) => {
        const filePath = files[0] && (files[0].tempFilePath || files[0].path);
        if (!filePath) return wx.showToast({ title:'未能读取所选图片', icon:'none' });
        this.setData({ uploading: true });
        wx.showLoading({ title: '上传中...' });
        try {
          const result = await api.upload.image(filePath, 'technician');
          if (!this._pageActive) { this._asyncFinishedWhileHidden = true; return; }
          this.setData({
            coverUrl: result.url,
            coverWidth: Number(result.width) || 0,
            coverHeight: Number(result.height) || 0,
            photoCount: new Set([result.url].concat(this.data.images).filter(Boolean)).size
          });
        } catch (err) {
          if (!this._pageActive) { this._asyncFinishedWhileHidden = true; return; }
          wx.showToast({ title: err.message || '封面上传失败', icon: 'none' });
        } finally {
          wx.hideLoading();
          if (this._pageActive) this.setData({ uploading: false });
          else this._asyncFinishedWhileHidden = true;
        }
    });
  },

  addImage() {
    if (this.data.uploading) return;
    const remaining = Math.min(9, 10 - this.data.photoCount);
    if (remaining <= 0) return wx.showToast({ title: '最多10张图片', icon: 'none' });
    this.chooseImages(remaining, files => this.uploadPhotos(files));
  },

  retryPhotos() {
    if (!this.data.uploading && this._failedPhotos && this._failedPhotos.length) {
      this.uploadPhotos(this._failedPhotos.slice());
    }
  },

  async uploadPhotos(files) {
    this._failedPhotos = [];
    this.setData({ uploading: true, failedPhotoCount: 0 });
    for (let index = 0; index < files.length; index++) {
      const file = files[index];
      const filePath = file.tempFilePath || file.path;
      this.setData({ uploadProgress: '正在上传 ' + (index + 1) + '/' + files.length });
      try {
        if (!filePath) throw new Error('图片无法读取');
        const result = await api.upload.image(filePath, 'technician');
        const images = this.data.images.slice();
        const patch = {};
        if (!this.data.coverUrl) {
          patch.coverUrl = result.url;
          patch.coverWidth = Number(result.width) || 0;
          patch.coverHeight = Number(result.height) || 0;
        } else images.push(result.url);
        this._photoSizes = this._photoSizes || {};
        this._photoSizes[result.url] = { width: Number(result.width) || 0, height: Number(result.height) || 0 };
        const cover = patch.coverUrl || this.data.coverUrl;
        this.setData({ ...patch, images, photoCount: new Set([cover].concat(images).filter(Boolean)).size });
      } catch (error) {
        this._failedPhotos.push(file);
      }
    }
    this.setData({ uploading: false, failedPhotoCount: this._failedPhotos.length,
      uploadProgress: this._failedPhotos.length ? '部分照片上传失败，已保留成功照片' : '照片上传完成' });
  },

  photoActions(e) {
    if (this.data.uploading) return;
    const url = e.currentTarget.dataset.url;
    wx.showActionSheet({
      itemList: url === this.data.coverUrl ? ['预览照片', '更换封面照片'] : ['预览照片', '设为封面'],
      success: async result => {
        if (result.tapIndex === 0) {
          wx.previewImage({ current: url, urls: [...new Set([this.data.coverUrl].concat(this.data.images).filter(Boolean))] });
        } else if (url === this.data.coverUrl) {
          this.chooseCover();
        } else {
          let size = this._photoSizes && this._photoSizes[url];
          if (!size) {
            try { size = await new Promise((resolve, reject) => wx.getImageInfo({ src: url, success: resolve, fail: reject })); }
            catch { return wx.showToast({ title: '读取照片失败，请重试', icon: 'none' }); }
          }
          const images = this.data.images.filter(item => item !== url);
          if (this.data.coverUrl && !images.includes(this.data.coverUrl)) images.unshift(this.data.coverUrl);
          this.setData({ coverUrl: url, coverWidth: size.width, coverHeight: size.height, images });
        }
      }
    });
  },

  chooseImages(count, onSelected) {
    const onChooseFail = (err) => {
      if (!String(err && err.errMsg || '').includes('cancel')) {
        wx.showToast({ title:'无法打开图片选择器', icon:'none' });
      }
    };
    if (typeof wx.chooseMedia === 'function') {
      wx.chooseMedia({ count, mediaType:['image'], sourceType:['album','camera'], sizeType:['compressed'], success:(res) => onSelected(res.tempFiles || []), fail:onChooseFail });
      return;
    }
    wx.chooseImage({ count, sourceType:['album','camera'], sizeType:['compressed'], success:(res) => onSelected((res.tempFilePaths || []).map((path) => ({ tempFilePath:path }))), fail:onChooseFail });
  },

  removeImage(e) {
    const index = e.currentTarget.dataset.index;
    const images = this.data.images.filter((_, i) => i !== index);
    this.setData({
      images,
      photoCount: new Set([this.data.coverUrl].concat(images).filter(Boolean)).size
    });
  },

  validate() {
    if (!this.data.title.trim()) {
      wx.showToast({ title: '请输入作品标题', icon: 'none' });
      return false;
    }
    if (!this.data.coverUrl) {
      wx.showToast({ title: '请上传封面图片', icon: 'none' });
      return false;
    }
    if (!this.data.selectedServiceIds.length) {
      wx.showToast({ title: '请选择作品所需的基础服务', icon: 'none' });
      return false;
    }
    const invalidSelectedService = this.data.availableServices.find(item =>
      this.data.selectedServiceIds.includes(String(item.id)) && !item.configurationValid
    );
    if (invalidSelectedService) {
      wx.showToast({ title: '请先完善所选服务的价格和时长', icon: 'none' });
      return false;
    }
    let standardPrice = Number(this.data.standardPrice);
    if (!Number.isFinite(standardPrice) || standardPrice <= 0) {
      if (this.data.serviceSubtotalFen > 0) {
        const fallback = (this.data.serviceSubtotalFen / 100).toFixed(2);
        this.setData({ standardPrice: fallback });
        standardPrice = Number(fallback);
      } else {
        wx.showToast({ title: '请填写作品综合报价', icon: 'none' });
        return false;
      }
    }
    if (this.data.visibilityScope === 'authorized_clients' && !this.data.accessGrants.length) {
      wx.showToast({ title: '请选择授权客户', icon: 'none' });
      return false;
    }
    if (this.data.promotionEnabled) {
      const discount = Number(this.data.promotionDiscount);
      const standardPriceFen = Math.round(Number(this.data.standardPrice) * 100);
      if (!Number.isFinite(discount) || discount <= 0 || Math.round(discount * 100) > standardPriceFen) {
        wx.showToast({ title: '请填写不超过作品报价的优惠金额', icon: 'none' });
        return false;
      }
    }
    return true;
  },

  buildGrants() {
    return this.data.accessGrants.map(grant => {
      const order = grant.selectedOrderIndex > 0 ? grant.customerOrders[grant.selectedOrderIndex - 1] : null;
      return {
        customerId: grant.customerId, orderId: order ? order.id : undefined, canView: true,
        canShare: grant.canShare, canFavorite: grant.canFavorite,
        canLike: grant.canLike, canComment: false
      };
    });
  },

  async syncDisplayPlacement(savedId) {
    const desiredFeatured = this.data.displayLevel === 'featured' || this.data.displayLevel === 'hero';
    if (desiredFeatured !== !!this._originalFeatured && api.technician.works.toggleFeatured) {
      await api.technician.works.toggleFeatured(savedId);
      this._originalFeatured = desiredFeatured;
    }
    if (this.data.displayLevel !== 'hero' && !this._originalHero) return;
    if (!api.technician.works.heroRecommendations || !api.technician.works.saveHeroRecommendations) return;
    const current = await api.technician.works.heroRecommendations();
    const expectedIds = (current.works || []).map(item => Number(item.id));
    const numericId = Number(savedId);
    let desiredIds = expectedIds.filter(id => id !== numericId);
    if (this.data.displayLevel === 'hero' && !expectedIds.includes(numericId) && expectedIds.length >= 3) {
      this._heroNeedsSelection = numericId;
      return;
    }
    if (this.data.displayLevel === 'hero') desiredIds = [numericId].concat(desiredIds).slice(0, 3);
    if (desiredIds.join(',') !== expectedIds.join(',')) {
      await api.technician.works.saveHeroRecommendations(desiredIds, expectedIds);
    }
    this._originalHero = this.data.displayLevel === 'hero';
  },

  async handleSubmit() {
    if (this.data.submitting || this.data.uploading || !this.validate()) return;

    const { title, description, designIdea, suitableScene, outfitSuggestion, recommendationScore, tags, price, standardPrice, selectedServiceIds, coverUrl, coverWidth, coverHeight, images, isVisible, isEdit, workId } = this.data;
    let finalStandardPrice = Number(this.data.standardPrice);
    if ((!Number.isFinite(finalStandardPrice) || finalStandardPrice <= 0) && this.data.serviceSubtotalFen > 0) {
      finalStandardPrice = Number((this.data.serviceSubtotalFen / 100).toFixed(2));
      this.setData({ standardPrice: finalStandardPrice.toFixed(2) });
    }
    const cleanTagNames = parseTagNames(tags);
    const desiredVisible = isVisible;
    this._createRequestId = this._createRequestId || createRequestId();
    const payload = {
      createRequestId: this._createRequestId,
      title: title.trim(),
      description: description.trim() || undefined,
      designIdea: designIdea.trim() || undefined,
      suitableScene: suitableScene.trim() || undefined,
      outfitSuggestion: outfitSuggestion.trim() || undefined,
      recommendationScore,
      tags: cleanTagNames.length ? cleanTagNames.join(',') : undefined,
      price: price ? Number(price) : undefined,
      standardPrice: Number(finalStandardPrice.toFixed(2)),
      selectedServiceIds: (this.data.selectedServices || []).map(s => String(s.publicId || s.id)),
      serviceCustomPrices: this.data.serviceCustomPrices,
      coverUrl,
      coverWidth: coverWidth || undefined,
      coverHeight: coverHeight || undefined,
      images: JSON.stringify(images),
      isVisible: isEdit ? isVisible : false
    };

    this.setData({ submitting: true });
    if (!isEdit) this.persistCreateIntent(payload);
    wx.showLoading({ title: '保存中...' });

    try {
      const tagNames = cleanTagNames;
      const templateNames = (this.data.workTagTemplates || []).map((item) => item.name);
      await Promise.all(tagNames.filter((name) => templateNames.indexOf(name) < 0).map((name) =>
        api.technician.tagTemplates.create({ name, type: 'work' }).catch((err) => {
          // 标签模板（如超过30个限制或已存在）绝不阻断作品保存
          console.warn('create tag template skipped:', err && err.message);
        })
      ));
      let saved;
      if (isEdit || this._createdWorkId) {
        saved = await api.technician.works.update(workId || this._createdWorkId, payload);
      } else {
        saved = await api.technician.works.create(payload);
        // 后续权限或公开操作失败时，重试同一作品，不能再次创建。
        this._createdWorkId = saved.id;
      }
      const savedId = saved.id || workId || this._createdWorkId;
      if (!isEdit) this.persistCreateIntent(payload, savedId);
      const grants = this.data.visibilityScope === 'authorized_clients' ? this.buildGrants() : [];
      await api.technician.works.updateAccess(savedId, { visibilityScope: this.data.visibilityScope, grants });
      const promotionEndsAt = this.data.promotionEndsAt
        ? `${this.data.promotionEndsAt}T23:59:59+08:00`
        : undefined;
      if (api.technician.works.savePromotion) {
        await api.technician.works.savePromotion(savedId, {
          title: this.data.promotionTitle.trim() || '作品分享优惠',
          discountAmountFen: Math.max(0, Math.round(Number(this.data.promotionDiscount || 0) * 100)),
          enabled: !!this.data.promotionEnabled,
          endsAt: promotionEndsAt
        });
      }
      if (!isEdit && desiredVisible) {
        await api.technician.works.update(savedId, { isVisible: true });
      }
      await this.syncDisplayPlacement(savedId);
      wx.hideLoading();
      if (!isEdit) this.clearCreateIntent();
      if (!this._pageActive) { this._savedWhileHidden = true; return; }
      if (this._heroNeedsSelection) {
        const targetId = this._heroNeedsSelection;
        this._heroNeedsSelection = null;
        wx.showToast({ title: '请选择要替换的首页主推', icon: 'none' });
        this._navTimer = setTimeout(() => wx.redirectTo({ url: '/pages/technician/hero-recommendations/index?workId=' + targetId }), 500);
        return;
      }
      wx.showModal({
        title: isEdit ? '作品已更新' : '作品已提交审核',
        content: '审核通过后，可在作品详情分享给微信好友或朋友圈。',
        confirmText: '查看作品',
        cancelText: '返回管理',
        success: (result) => {
          if (!this._pageActive) return;
          const url = result.confirm
            ? '/pages/technician/work-detail/index?id=' + savedId
            : '/pages/technician/works/index';
          wx.redirectTo({ url });
        }
      });
    } catch (err) {
      wx.hideLoading();
      if (!this._pageActive) { this._asyncFinishedWhileHidden = true; return; }
      this.setData({ submitting: false });
      if (!isEdit) this.persistCreateIntent(payload, this._createdWorkId);
      if (err && (err.code === 'QUOTA_EXCEEDED' || (err.message && err.message.includes('额度已用完')))) {
        this.setData({
          quotaSheetShow: true,
          quotaSheetResource: err.resource || 'works',
          quotaSheetLimit: err.limit || 0,
          quotaSheetUsed: err.used || 0,
          quotaSheetPlanName: err.planName || '免费版',
          quotaSheetMessage: err.message || ''
        });
        return;
      }
      wx.showToast({ title: err.message || '保存失败，可重试', icon: 'none' });
    }
  },

  closeQuotaSheet() {
    this.setData({ quotaSheetShow: false });
  }
});

function formatDate(value) {
  const date = new Date(value);
  return isNaN(date.getTime()) ? '未排期' : `${date.getMonth() + 1}月${date.getDate()}日`;
}

function expandServiceIds(serviceLines) {
  const ids = [];
  serviceLines.forEach(line => {
    const id = line.serviceId;
    const quantity = Math.max(1, Number(line.quantity) || 1);
    if (!id) return;
    for (let index = 0; index < quantity; index += 1) ids.push(String(id));
  });
  return ids;
}

function makeGrant(customer, orders) {
  const sortedOrders = (orders || []).slice().sort((a, b) => {
    if (a.status === 'completed' && b.status !== 'completed') return -1;
    if (a.status !== 'completed' && b.status === 'completed') return 1;
    return new Date(b.startTime).getTime() - new Date(a.startTime).getTime();
  });
  const preferredIndex = sortedOrders.findIndex(item => item.status === 'completed');
  const orderNames = ['不关联具体预约'].concat(sortedOrders.map(item => {
    const status = item.status === 'completed' ? '已完成' : '未完成';
    return `${formatDate(item.startTime)} · ${item.serviceType || item.orderNo} · ${status}`;
  }));
  return {
    customerId: customer.id,
    customerName: customer.name,
    customerOrders: sortedOrders,
    orderNames,
    selectedOrderIndex: preferredIndex >= 0 ? preferredIndex + 1 : 0,
    selectedOrderText: preferredIndex >= 0 ? orderNames[preferredIndex + 1] : '未关联预约',
    canShare: true,
    canFavorite: true,
    canLike: true,
    canComment: false
  };
}
