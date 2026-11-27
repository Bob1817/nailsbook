const api = require('../../../services/api');

function money(fen) { return (Number(fen || 0) / 100).toFixed(2); }
function servicePriceFen(service) { return Math.round(Number(service.price || 0) * 100); }
function formatDuration(minutes) {
  const value = Number(minutes || 0);
  if (value > 0 && value % 60 === 0) return `${value / 60}小时`;
  return `${value}分钟`;
}
Page({
  data: {
    loading: true,
    submitting: false,
    requirement: '',
    services: [],
    serviceQuantities: {},
    draftServiceQuantities: {},
    servicePriceOverrides: {},
    temporaryFee: { name: '', price: '' },
    selectedServices: [],
    servicePickerCount: 0,
    servicePickerDurationText: '0分钟',
    servicePickerTotalText: '0.00',
    otherFees: [],
    displayFees: [],
    quoteLines: [],
    calculatedFen: 0,
    calculatedText: '0.00',
    duration: 0,
    durationText: '0分钟',
    durationInput: '',
    durationError: false,
    quoteItemCount: 0,
    finalPrice: '',
    finalPriceError: false,
    feeNameError: false,
    feePriceError: false,
    showServicePicker: false,
    showMore: false,
    serviceType: '到店美甲',
    canChooseServiceType: false
  },

  async onLoad(options = {}) {
    try {
      const userInfoPromise = (api.technician && api.technician.auth && typeof api.technician.auth.getUserInfo === 'function')
        ? api.technician.auth.getUserInfo().catch(() => ({}))
        : Promise.resolve({});
      const [serviceResult, userInfo] = await Promise.all([
        api.technician.services.list(),
        userInfoPromise
      ]);
      const isAuditMode = Boolean(userInfo && userInfo.auditMode);
      const homeOn = Boolean(userInfo && userInfo.homeService) && !isAuditMode;
      const shopOn = userInfo ? userInfo.shopService !== false : true;
      let serviceType = '到店美甲';
      let canChooseServiceType = false;
      if (homeOn && shopOn) {
        canChooseServiceType = true;
        serviceType = '到店美甲';
      } else if (homeOn && !shopOn) {
        serviceType = '上门美甲';
      }
      const services = (serviceResult.list || serviceResult.data || serviceResult || [])
        .filter(item => item.isActive !== false && item.isBookable !== false && item.price !== null && item.price !== undefined)
        .map(item => ({
          ...item,
          _priceText: Number(item.price || 0).toFixed(2),
          _pickerPriceText: String(Number(item.price || 0)),
          _pickerCategory: ({ basic_care: '基础服务', color_style: '美甲设计', extension_reinforcement: '进阶服务', removal: '基础服务', surcharge_home: '上门服务费', surcharge_night: '晚间服务费', surcharge_holiday: '假日服务费' })[item.category] || '美甲服务'
        }));
      this.setData({ services, serviceType, canChooseServiceType, loading: false });
      this._loaded = true;
      if (options.quoteId) {
        const quote = await api.technician.bookingQuotes.detail(Number(options.quoteId));
        const serviceQuantities = {};
        const servicePriceOverrides = {};
        quote.lines.filter(item => item.lineType === 'service').forEach(item => {
          const sid = String(item.servicePublicIdSnapshot);
          serviceQuantities[sid] = 1;
          if (item.unitPriceFen != null) {
            servicePriceOverrides[sid] = money(item.unitPriceFen);
          }
        });
        this.setData({
          serviceQuantities,
          servicePriceOverrides,
          otherFees: quote.lines.filter(item => item.lineType !== 'service').map(item => ({ name: item.nameSnapshot, price: money(item.subtotalFen) })),
          requirement: quote.requirement || '',
          serviceType: quote.serviceType || serviceType
        });
        this.syncSelectedServices();
        this.recalculate();
        this.setData({
          finalPrice: money(quote.finalPriceFen),
          duration: quote.totalDurationMinutes,
          durationInput: this.formatDurationInput(quote.totalDurationMinutes),
          durationText: formatDuration(quote.totalDurationMinutes)
        });
      }
    } catch (err) {
      this.setData({ loading: false });
      wx.showToast({ title: err.message || '服务加载失败', icon: 'none' });
    }
  },

  async onShow() {
    if (!this._loaded) return;
    try {
      const serviceResult = await api.technician.services.list();
      const services = (serviceResult.list || serviceResult.data || serviceResult || [])
        .filter(item => item.isActive !== false && item.isBookable !== false && item.price !== null && item.price !== undefined)
        .map(item => ({
          ...item,
          _priceText: Number(item.price || 0).toFixed(2),
          _pickerPriceText: String(Number(item.price || 0)),
          _pickerCategory: ({ basic_care: '基础服务', color_style: '美甲设计', extension_reinforcement: '进阶服务', removal: '基础服务', surcharge_home: '上门服务费', surcharge_night: '晚间服务费', surcharge_holiday: '假日服务费' })[item.category] || '美甲服务'
        }));
      this.setData({ services });
      this.syncSelectedServices();
      this.recalculate(false);
    } catch {
      // 容错静默
    }
  },

  noop() {},
  changeServiceType(e) {
    const type = e.currentTarget.dataset.type;
    if (type && type !== this.data.serviceType) {
      this.setData({ serviceType: type });
    }
  },
  toggleMore() { this.setData({ showMore: !this.data.showMore }); },
  input(e) {
    const field = e.currentTarget.dataset.field;
    const value = e.detail.value;
    const patch = { [field]: value };
    if (field === 'finalPrice') {
      const num = Number(value);
      patch.finalPriceError = value !== '' && (!Number.isFinite(num) || num <= 0);
    }
    this.setData(patch);
  },
  formatDurationInput(minutes) {
    const value = Number(minutes || 0);
    if (!value) return '';
    return String(Number((value / 60).toFixed(2)));
  },
  onDurationInput(e) {
    const raw = String(e.detail.value || '').trim();
    const num = Number(raw);
    const valid = raw !== '' && Number.isFinite(num) && num > 0;
    this.setData({
      duration: valid ? Math.round(num * 60) : 0,
      durationInput: raw,
      durationError: raw !== '' && !valid
    });
  },

  openServicePicker() {
    this.setData({
      showServicePicker: true,
      draftServiceQuantities: { ...this.data.serviceQuantities }
    });
    this.updateServicePickerSummary();
  },
  closeServicePicker() { this.setData({ showServicePicker: false }); },
  goToServiceSettings() {
    this.setData({ showServicePicker: false });
    wx.navigateTo({
      url: '/pages/technician/services/index?action=create'
    });
  },
  toggleDraftService(e) {
    const id = String(e.currentTarget.dataset.id);
    const draft = { ...this.data.draftServiceQuantities };
    if (draft[id]) delete draft[id];
    else draft[id] = 1;
    this.setData({ draftServiceQuantities: draft });
    this.updateServicePickerSummary();
  },
  getEffectiveServicePriceFen(item) {
    const override = this.data.servicePriceOverrides && this.data.servicePriceOverrides[String(item.id)];
    if (override !== undefined && override !== '') {
      const parsed = Number(override);
      if (Number.isFinite(parsed) && parsed >= 0) return Math.round(parsed * 100);
    }
    return servicePriceFen(item);
  },
  updateServicePickerSummary() {
    let count = 0;
    let totalFen = 0;
    let duration = 0;
    this.data.services.forEach(item => {
      if (!this.data.draftServiceQuantities[String(item.id)]) return;
      count += 1;
      totalFen += this.getEffectiveServicePriceFen(item);
      duration += Number(item.durationMinutes || 0);
    });
    this.setData({ servicePickerCount: count, servicePickerTotalText: money(totalFen), servicePickerDurationText: formatDuration(duration) });
  },
  confirmServicePicker() {
    if (!this.data.servicePickerCount) return;
    const serviceQuantities = { ...this.data.draftServiceQuantities };
    const servicePriceOverrides = { ...this.data.servicePriceOverrides };
    this.data.services.forEach(item => {
      const id = String(item.id);
      if (serviceQuantities[id]) {
        if (servicePriceOverrides[id] === undefined) {
          servicePriceOverrides[id] = money(servicePriceFen(item));
        }
      } else {
        delete servicePriceOverrides[id];
      }
    });
    this.setData({ serviceQuantities, servicePriceOverrides, showServicePicker: false });
    this.syncSelectedServices();
    this.recalculate();
  },
  onServicePriceInput(e) {
    const id = String(e.currentTarget.dataset.id);
    const value = e.detail.value;
    const servicePriceOverrides = { ...this.data.servicePriceOverrides, [id]: value };
    this.setData({ servicePriceOverrides });
    this.recalculate(false);
  },
  onServicePriceBlur(e) {
    const id = String(e.currentTarget.dataset.id);
    const raw = (this.data.servicePriceOverrides && this.data.servicePriceOverrides[id]) || '';
    const parsed = Number(raw);
    const item = this.data.services.find(s => String(s.id) === id);
    const formatted = Number.isFinite(parsed) && parsed >= 0 && raw !== ''
      ? parsed.toFixed(2)
      : (item ? money(servicePriceFen(item)) : '0.00');
    const servicePriceOverrides = { ...this.data.servicePriceOverrides, [id]: formatted };
    this.setData({ servicePriceOverrides });
    this.syncSelectedServices();
    this.recalculate(false);
  },
  removeSelectedService(e) {
    const id = String(e.currentTarget.dataset.id);
    const next = { ...this.data.serviceQuantities };
    delete next[id];
    const nextOverrides = { ...this.data.servicePriceOverrides };
    delete nextOverrides[id];
    this.setData({ serviceQuantities: next, servicePriceOverrides: nextOverrides });
    this.syncSelectedServices();
    this.recalculate();
  },
  syncSelectedServices() {
    const selectedServices = this.data.services
      .map(item => {
        const id = String(item.id);
        if (!this.data.serviceQuantities[id]) return null;
        const subtotalFen = this.getEffectiveServicePriceFen(item);
        const priceValue = (this.data.servicePriceOverrides && this.data.servicePriceOverrides[id] !== undefined)
          ? this.data.servicePriceOverrides[id]
          : money(subtotalFen);
        return { ...item, quantity: 1, _priceInput: priceValue, _subtotalText: money(subtotalFen) };
      })
      .filter(Boolean);
    this.setData({ selectedServices });
  },

  editTemporaryFee(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({
      temporaryFee: { ...this.data.temporaryFee, [field]: e.detail.value },
      ...(field === 'name' ? { feeNameError: false } : { feePriceError: false })
    });
  },
  addTemporaryFee() {
    const fee = this.data.temporaryFee;
    const nameValid = !!fee.name.trim();
    const priceValid = Number.isFinite(Number(fee.price)) && Number(fee.price) > 0;
    if (!nameValid || !priceValid) {
      this.setData({ feeNameError: !nameValid, feePriceError: !priceValid });
      return wx.showToast({ title: !nameValid ? '请填写项目名称' : '请填写有效金额', icon: 'none' });
    }
    this.setData({
      otherFees: this.data.otherFees.concat([{ name: fee.name.trim(), price: fee.price }]),
      temporaryFee: { name: '', price: '' },
      feeNameError: false,
      feePriceError: false
    });
    this.recalculate(false);
  },
  removeFee(e) {
    const index = Number(e.currentTarget.dataset.index);
    this.setData({ otherFees: this.data.otherFees.filter((_, itemIndex) => itemIndex !== index) });
    this.recalculate(false);
  },

  recalculate(resetDuration = true) {
    let calculatedFen = 0;
    let duration = 0;
    const quoteLines = [];
    this.data.services.forEach(item => {
      if (!this.data.serviceQuantities[String(item.id)]) return;
      const subtotalFen = this.getEffectiveServicePriceFen(item);
      const lineDuration = Number(item.durationMinutes || 0);
      calculatedFen += subtotalFen;
      duration += lineDuration;
      quoteLines.push({
        key: `service-${item.id}`,
        name: item.name,
        subtotalText: money(subtotalFen),
        duration: lineDuration,
        quantity: 1
      });
    });
    // 临时收费项目仅在点击【添加】后进入服务项目列表
    const displayFees = this.data.otherFees.map(item => {
      const price = Number(item.price);
      const subtotalFen = Number.isFinite(price) && price > 0 ? Math.round(price * 100) : 0;
      return { ...item, _subtotalFen: subtotalFen, _subtotalText: money(subtotalFen) };
    });
    displayFees.forEach((item, index) => {
      const subtotalFen = item._subtotalFen;
      calculatedFen += subtotalFen;
      quoteLines.push({ key: `fee-${index}`, name: item.name.trim() || '临时收费项目', subtotalText: money(subtotalFen), duration: 0, quantity: 1 });
    });
    const nextDuration = resetDuration ? duration : this.data.duration;
    this.setData({
      calculatedFen,
      calculatedText: money(calculatedFen),
      duration: nextDuration,
      durationText: formatDuration(duration),
      quoteItemCount: quoteLines.length,
      quoteLines,
      displayFees,
      finalPrice: money(calculatedFen),
      finalPriceError: false,
      ...(resetDuration ? { durationInput: this.formatDurationInput(duration), durationError: false } : {}),
      ...(!this.data.selectedServices.length && !this.data.otherFees.length ? { showMore: false, finalPrice: '' } : {})
    });
  },

  async submit() {
    if (!this.data.selectedServices.length || this.data.submitting) return;
    const pendingFee = this.data.temporaryFee;
    if (pendingFee.name.trim() || pendingFee.price !== '') {
      return wx.showToast({ title: '请先点击【添加】加入临时收费项目', icon: 'none' });
    }
    const serviceLines = this.data.services
      .filter(item => Boolean(this.data.serviceQuantities[String(item.id)]))
      .map(item => ({
        lineType: 'service',
        servicePublicId: item.id,
        quantity: 1,
        unitPriceFen: this.getEffectiveServicePriceFen(item)
      }));
    const feeLines = this.data.displayFees
      .filter(item => item.name.trim() && Number(item.price || 0) > 0)
      .map(item => ({
        lineType: 'surcharge',
        name: item.name.trim(),
        unitPriceFen: Math.round(Number(item.price || 0) * 100),
        quantity: 1,
        durationMinutes: 0
      }));
    if (!serviceLines.length) return wx.showToast({ title: '请先选择报价服务项目', icon: 'none' });
    if (!this.data.duration) return wx.showToast({ title: '预计服务时长不能为 0', icon: 'none' });
    const finalPriceFen = this.data.finalPrice === '' ? this.data.calculatedFen : Math.round(Number(this.data.finalPrice) * 100);
    if (!(finalPriceFen > 0)) return wx.showToast({ title: '请输入有效的最终报价', icon: 'none' });
    this.setData({ submitting: true });
    try {
      const quote = await api.technician.bookingQuotes.create({
        requirement: this.data.requirement.trim() || undefined,
        serviceType: this.data.serviceType,
        lines: serviceLines.concat(feeLines),
        finalPriceFen,
        totalDurationMinutes: Number(this.data.duration)
      });
      this.setData({ submitting: false });
      const url = `/pages/client/quote-confirm/index?id=${quote.id}`;
      wx.redirectTo({ url, fail: () => wx.reLaunch({ url }) });
    } catch (err) {
      this.setData({ submitting: false });
      wx.showToast({ title: err.message || '生成失败', icon: 'none' });
    }
  }
});
