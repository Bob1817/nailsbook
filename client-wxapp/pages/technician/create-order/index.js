const api = require('../../../services/api');
const { buildClientLoginUrl } = require('../../../utils/artist-navigation');

Page({
  data: {
    loading: true, error: '', submitting: false, uploading: false,
    customers: [], customer: null, search: '', customerPage: 1, moreCustomers: false,
    technician: null,
    // 统一报价模块数据
    services: [],
    selectedServices: [],
    selectedServiceIds: [],
    serviceCustomPrices: {},
    selectedServicesCount: 0,
    serviceNames: '',
    subtotalFen: 0,
    subtotalText: '0.00',
    duration: 120,
    durationPlaceholder: '120',
    price: '',
    showServicePicker: false,
    // 门店与排期
    shops: [], shop: null, serviceDate: '', startTime: '', available: false,
    note: '', images: [],
    quotaSheetShow: false, quotaSheetResource: 'monthlyBookings', quotaSheetLimit: 0, quotaSheetUsed: 0, quotaSheetPlanName: '免费版', quotaSheetMessage: ''
  },
  async onLoad(options) {
    const app = getApp();
    if (!app.globalData.token) {
      wx.redirectTo({ url: buildClientLoginUrl('/pages/booking/index') });
      return;
    }
    if (app.globalData.role !== 'technician') {
      wx.redirectTo({ url: '/pages/client/create-order/index' });
      return;
    }
    this.presetCustomerId = Number(options.customerId) || null;
    await this.load();
  },
  async load() {
    this.setData({ loading: true, error: '' });
    try {
      const [technician, services] = await Promise.all([api.technician.auth.getUserInfo(), api.technician.services.list()]);
      const validServices = (services.list || services.data || services || [])
        .filter(s => s.isActive !== false && s.isBookable !== false && s.price !== null && s.price !== undefined);
      const shops = (technician.shopAddresses || [])
        .filter(shop => shop.enabled !== false && shop.bookingSelected === true)
        .map(shop => ({
          ...shop,
          address: shop.address || [shop.province, shop.city, shop.district, shop.detailAddress || shop.detail, shop.doorInfo].filter(Boolean).join('')
        }));
      this._priceManuallyEdited = false;
      this._durationManuallyEdited = false;
      this._autoServiceName = true;
      this.setData({
        technician,
        services: validServices,
        shops,
        shop: shops[0] || null,
        selectedServices: [],
        selectedServiceIds: [],
        serviceCustomPrices: {},
        selectedServicesCount: 0,
        serviceNames: '',
        subtotalFen: 0,
        subtotalText: '0.00',
        duration: 120,
        durationPlaceholder: '120',
        price: '',
        showServicePicker: false
      });
      await this.loadCustomers(true);
      if (this.presetCustomerId) {
        const customer = await api.technician.customers.detail(this.presetCustomerId);
        if (customer.clientUserId && customer.account && customer.account.status === 'active' && customer.bindingStatus === 'active') this.setData({ customer });
      }
    } catch (error) { this.setData({ error: error.message || '加载失败，请重试' }); }
    finally { this.setData({ loading: false }); }
  },
  async loadCustomers(reset) {
    const page = reset === true ? 1 : this.data.customerPage + 1;
    const result = await api.technician.customers.list({ page, limit: 20, search: this.data.search });
    const rows = result.data || [];
    const valid = rows.filter(c => c.clientUserId && c.account && c.account.status === 'active' && c.bindingStatus === 'active');
    this.setData({ customers: page === 1 ? valid : this.data.customers.concat(valid), customerPage: page, moreCustomers: page * 20 < result.total });
  },
  onSearch(e) { this.setData({ search: e.detail.value }); },
  clearSearch() {
    this.setData({ search: '' });
    this.loadCustomers(true);
  },
  async searchCustomers() { try { await this.loadCustomers(true); } catch (e) { wx.showToast({ title: e.message || '搜索失败', icon: 'none' }); } },
  async moreCustomers() { try { await this.loadCustomers(false); } catch (e) { wx.showToast({ title: e.message || '加载失败', icon: 'none' }); } },
  selectCustomer(e) { this.setData({ customer: this.data.customers.find(c => c.id === Number(e.currentTarget.dataset.id)) }); },
  changeCustomer() { this.setData({ customer: null }); },

  // ===== 统一报价模块交互 =====
  openServicePicker() {
    this.setData({ showServicePicker: true });
  },
  closeServicePicker() {
    this.setData({ showServicePicker: false });
  },
  onServicePickerConfirm(e) {
    const selectedIds = (e && e.detail && e.detail.selectedIds) || [];
    const serviceCustomPrices = Object.assign({}, this.data.serviceCustomPrices);
    selectedIds.forEach(id => {
      const sId = String(id);
      if (serviceCustomPrices[sId] === undefined) {
        const s = (this.data.services || []).find(item => String(item.id) === sId);
        if (s) serviceCustomPrices[sId] = String(Number(s.price || 0));
      }
    });
    const idSet = new Set(selectedIds.map(String));
    Object.keys(serviceCustomPrices).forEach(id => {
      if (!idSet.has(String(id))) delete serviceCustomPrices[id];
    });

    this.setData({
      selectedServiceIds: selectedIds,
      serviceCustomPrices,
      showServicePicker: false
    });
    this.syncSelectedServices();
    this.recalculatePricing(true);
  },
  onServicePriceChange(e) {
    const id = String((e.detail && e.detail.id) || (e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.id) || '');
    if (!id) return;
    const value = (e.detail && typeof e.detail.value !== 'undefined') ? e.detail.value : (e.detail !== undefined ? e.detail : '');
    const serviceCustomPrices = Object.assign({}, this.data.serviceCustomPrices, { [id]: value });
    this.setData({ serviceCustomPrices });
    this.syncSelectedServices();
    this.recalculatePricing(true);
  },
  onRemoveSelectedService(e) {
    const id = String((e.detail && e.detail.id) || (e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.id) || '');
    if (!id) return;
    const selectedServiceIds = (this.data.selectedServiceIds || []).filter(item => String(item) !== id);
    const serviceCustomPrices = Object.assign({}, this.data.serviceCustomPrices);
    delete serviceCustomPrices[id];
    this.setData({
      selectedServiceIds,
      serviceCustomPrices
    });
    this.syncSelectedServices();
    this.recalculatePricing(true);
  },
  syncSelectedServices() {
    const selectedServiceIds = this.data.selectedServiceIds || [];
    const selectedServices = selectedServiceIds.map(id => {
      const s = (this.data.services || []).find(item => String(item.id) === String(id));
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

    const autoName = selectedServices.map(s => s.name).join(' + ');

    this.setData({
      selectedServices,
      selectedServicesCount: selectedServices.length,
      serviceNames: (this.data.serviceNames && !this._autoServiceName) ? this.data.serviceNames : autoName
    });
    this._autoServiceName = true;
  },
  recalculatePricing(forceSyncPrice = false) {
    const selected = this.data.selectedServices || [];
    const subtotalFen = selected.reduce((sum, item) => {
      const price = item.customPrice !== undefined && item.customPrice !== '' ? Number(item.customPrice) : Number(item.price || 0);
      return sum + Math.round((Number.isFinite(price) && price >= 0 ? price : 0) * 100);
    }, 0);
    const totalDurationMinutes = selected.reduce((sum, item) => sum + Number(item.durationMinutes || 0), 0);
    const subtotalText = (subtotalFen / 100).toFixed(2);
    const nextDuration = totalDurationMinutes > 0 ? totalDurationMinutes : 120;

    let price = this.data.price;
    // 最终报价默认为组合累加的原始价格；若 forceSyncPrice 或未手动修改，则自动同步为累加价格
    if (forceSyncPrice || !this._priceManuallyEdited || !price) {
      price = subtotalFen > 0 ? subtotalText : '';
    }

    this.setData({
      subtotalFen,
      subtotalText,
      duration: this._durationManuallyEdited ? this.data.duration : nextDuration,
      durationPlaceholder: String(nextDuration),
      price,
      available: false,
      startTime: ''
    });
  },
  onPriceAdjustInput(e) {
    const val = (e && e.detail && typeof e.detail.value !== 'undefined') ? e.detail.value : (e && e.detail);
    this._priceManuallyEdited = true;
    this.setData({ price: val });
  },
  onDurationAdjustInput(e) {
    const val = (e && e.detail && typeof e.detail.value !== 'undefined') ? e.detail.value : (e && e.detail);
    this._durationManuallyEdited = true;
    const num = Number(val);
    this.setData({
      duration: Number.isFinite(num) && num > 0 ? Math.round(num) : 0,
      available: false,
      startTime: ''
    });
  },
  clearSelectedServices() {
    this._priceManuallyEdited = false;
    this._durationManuallyEdited = false;
    this._autoServiceName = true;
    this.setData({
      selectedServiceIds: [],
      selectedServices: [],
      serviceCustomPrices: {},
      selectedServicesCount: 0,
      serviceNames: '',
      subtotalFen: 0,
      subtotalText: '0.00',
      duration: 120,
      durationPlaceholder: '120',
      price: '',
      available: false,
      startTime: ''
    });
  },
  onServiceName(e) {
    this._autoServiceName = false;
    this.setData({ serviceNames: e.detail.value });
  },
  onDuration(e) {
    this._durationManuallyEdited = true;
    this.setData({ duration: Number(e.detail.value), available: false, startTime: '' });
  },
  onPrice(e) {
    this._priceManuallyEdited = true;
    this.setData({ price: e.detail.value });
  },
  onNote(e) { this.setData({ note: e.detail.value }); },
  selectShop(e) { this.setData({ shop: this.data.shops[Number(e.detail.value)], available: false, startTime: '' }); },
  onTimeChange(e) { this.setData({ serviceDate: e.detail.serviceDate, startTime: e.detail.startTime, available: !!e.detail.available }); },
  onAvailability(e) { if (!e.detail.ready || e.detail.paused) this.setData({ available: false }); },
  async addImages() {
    if (this.data.uploading || this.data.images.length >= 6) return;
    try {
      const files = await new Promise((resolve, reject) => wx.chooseMedia({
        count: 6 - this.data.images.length,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        sizeType: ['compressed'],
        success: resolve,
        fail: reject
      }));
      this.setData({ uploading: true });
      const results = await Promise.all(files.tempFiles.map(f => api.upload.image(f.tempFilePath)));
      this.setData({ images: this.data.images.concat(results.map(r => r.url)) });
    } catch (e) { if (!String(e.errMsg || '').includes('cancel')) wx.showToast({ title: '图片上传失败，请重试', icon: 'none' }); }
    finally { this.setData({ uploading: false }); }
  },
  removeImage(e) { this.setData({ images: this.data.images.filter((_, i) => i !== Number(e.currentTarget.dataset.index)) }); },
  previewImage(e) {
    const current = e.currentTarget.dataset.url;
    wx.previewImage({ current, urls: this.data.images });
  },
  async submit() {
    const d = this.data;
    if (d.submitting || d.uploading) return;
    if (!d.customer || !d.shop || !d.serviceNames.trim() || !d.available || !d.serviceDate || !d.startTime || !Number.isInteger(d.duration) || d.duration < 1 || d.duration > 1440 || !/^\d+(\.\d{1,2})?$/.test(d.price) || Number(d.price) <= 0) {
      wx.showToast({ title: '请完整选择客户、服务、门店、可用时间和报价', icon: 'none' }); return;
    }
    const start = new Date(`${d.serviceDate}T${d.startTime}:00+08:00`);
    this.setData({ submitting: true });
    try {
      const shop = d.shop;
      const address = shop.address || [shop.province, shop.city, shop.district, shop.detailAddress || shop.detail, shop.doorInfo].filter(Boolean).join('');
      const order = await api.technician.orders.create({ customerId: d.customer.id, serviceName: d.serviceNames.trim(), startTime: start.toISOString(), endTime: new Date(start.getTime() + d.duration * 60000).toISOString(), serviceType: '到店美甲', address, price: Number(d.price), note: d.note, customImages: d.images, submitQuote: true });
      wx.redirectTo({ url: `/pages/technician/order-detail/index?id=${order.id}` });
    } catch (error) {
      if (error && (error.code === 'QUOTA_EXCEEDED' || (error.message && error.message.includes('额度已用完')))) {
        this.setData({
          quotaSheetShow: true,
          quotaSheetResource: error.resource || 'monthlyBookings',
          quotaSheetLimit: error.limit || 0,
          quotaSheetUsed: error.used || 0,
          quotaSheetPlanName: error.planName || '免费版',
          quotaSheetMessage: error.message || ''
        });
        return;
      }
      wx.showToast({ title: error.message || '提交失败，请重试', icon: 'none' });
    }
    finally { this.setData({ submitting: false }); }
  },

  closeQuotaSheet() {
    this.setData({ quotaSheetShow: false });
  }
});
