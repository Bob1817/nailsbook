const api = require('../../services/api');

function todayISO() {
  const d = new Date();
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

Component({
  properties: {
    order: {
      type: Object,
      value: null,
      observer(newVal) {
        if (newVal) this.initFromOrder(newVal);
      }
    }
  },
  data: {
    isRevise: false,
    showServicePicker: false,
    selectedQuoteServices: [],
    serviceCustomPrices: {},
    quoteServices: [],
    quoteSurcharges: [],
    quoteSurchargeIds: [],
    quoteSurchargeMap: {},
    quoteExtraFen: 0,
    quoteCorePrice: '',
    quoteSelectedServiceIds: [],
    quoteSubtotalFen: 0,
    quoteFinalFen: 0,
    quoteTotalDuration: 0,
    quotePrice: '',
    quoteDepositAmount: '',
    quoteDepositPaid: false,
    quoteDepositStatusIndex: 0,
    depositStatusOptions: ['未支付', '已支付'],
    quoteRemark: '',
    submitting: false
  },
  methods: {
    stop() {},
    noop() {},
    close() {
      if (this.data.submitting) return;
      this.triggerEvent('close');
    },

    async initFromOrder(order) {
      this._order = order;
      this._quoteCoreTouched = false;
      this._quoteFinalTouched = false;
      this._quoteDepositTouched = false;

      let allServices = [];
      try {
        const res = await api.technician.services.list();
        allServices = (res || []).filter(item => item.isActive !== false).map(item => ({
          ...item,
          id: String(item.publicId || item.id),
          publicId: item.publicId || item.id,
          price: Number(item.price || 0),
          durationMinutes: Number(item.durationMinutes || 0),
          configurationValid: true
        }));
      } catch (e) {
        console.error('load services fail in quote sheet:', e);
      }

      const quoteServices = allServices.filter(item => !String(item.category).startsWith('surcharge_'));
      const quoteSurcharges = allServices.filter(item => String(item.category).startsWith('surcharge_'));

      const quoteSelectedServiceIds = [];
      const serviceCustomPrices = {};
      (order.serviceLines || []).filter(line => line.source !== 'surcharge').forEach(line => {
        const matched = quoteServices.find(s =>
          (line.servicePublicIdSnapshot && (s.publicId === line.servicePublicIdSnapshot || String(s.id) === String(line.servicePublicIdSnapshot))) ||
          (line.nameSnapshot && s.name === line.nameSnapshot) ||
          (line.name && s.name === line.name)
        );
        if (matched) {
          const key = String(matched.id);
          if (!quoteSelectedServiceIds.includes(key)) quoteSelectedServiceIds.push(key);
          if (line.unitPriceFen != null) {
            serviceCustomPrices[key] = String(line.unitPriceFen / 100);
          }
        }
      });

      if (!quoteSelectedServiceIds.length && order.service) {
        const matched = quoteServices.find(s =>
          (order.service.publicId && (s.publicId === order.service.publicId || String(s.id) === String(order.service.publicId))) ||
          s.name === order.service.name
        );
        if (matched) {
          const key = String(matched.id);
          quoteSelectedServiceIds.push(key);
          if (order.service.price != null) {
            serviceCustomPrices[key] = String(order.service.price);
          }
        }
      }

      const surchargeIds = (order.serviceLines || []).filter(line => line.source === 'surcharge').map(line => line.servicePublicIdSnapshot).filter(Boolean);
      const isDepositPaid = Boolean(order.isDepositPaid || order.depositPaid);
      const depositAmount = order.depositAmount != null ? String(order.depositAmount) : '';
      const isRevise = order.status !== 'pending_quote';

      this.setData({
        isRevise,
        quoteServices,
        quoteSurcharges,
        quoteSurchargeIds: surchargeIds,
        quoteSurchargeMap: Object.fromEntries(surchargeIds.map(id => [id, true])),
        quoteSelectedServiceIds,
        serviceCustomPrices,
        quotePrice: order.price ? String(order.price) : '',
        quoteDepositAmount: depositAmount,
        quoteDepositPaid: isDepositPaid,
        quoteDepositStatusIndex: isDepositPaid ? 1 : 0,
        quoteRemark: order.remark || ''
      });

      this.syncSelectedServices();
      this.recalculateQuote();
    },

    openServicePicker() {
      this.setData({ showServicePicker: true });
    },
    closeServicePicker() {
      this.setData({ showServicePicker: false });
    },
    onServicePickerConfirm(e) {
      const selectedIds = (e.detail && e.detail.selectedIds) || [];
      const serviceCustomPrices = { ...this.data.serviceCustomPrices };
      selectedIds.forEach(id => {
        const strId = String(id);
        if (serviceCustomPrices[strId] === undefined) {
          const s = (this.data.quoteServices || []).find(item => String(item.id) === strId || String(item.publicId) === strId);
          if (s) serviceCustomPrices[strId] = String(Number(s.price || 0));
        }
      });
      Object.keys(serviceCustomPrices).forEach(strId => {
        if (!selectedIds.includes(strId)) delete serviceCustomPrices[strId];
      });
      this._quoteCoreTouched = false;
      this.setData({
        quoteSelectedServiceIds: selectedIds,
        serviceCustomPrices,
        showServicePicker: false
      });
      this.syncSelectedServices();
      this.recalculateQuote();
    },

    onServicePriceChange(e) {
      const id = String((e.detail && e.detail.id) || '');
      if (!id) return;
      const value = e.detail && e.detail.value;
      const serviceCustomPrices = { ...this.data.serviceCustomPrices, [id]: value };
      this._quoteCoreTouched = false;
      this.setData({ serviceCustomPrices });
      this.syncSelectedServices();
      this.recalculateQuote();
    },

    onServicePriceInput(e) {
      const id = String((e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.id) || '');
      if (!id) return;
      const value = e.detail && e.detail.value;
      const serviceCustomPrices = { ...this.data.serviceCustomPrices, [id]: value };
      this._quoteCoreTouched = false;
      this.setData({ serviceCustomPrices });
      this.syncSelectedServices();
      this.recalculateQuote();
    },

    onRemoveSelectedService(e) {
      const id = String((e.detail && e.detail.id) || '');
      if (!id) return;
      const quoteSelectedServiceIds = (this.data.quoteSelectedServiceIds || []).filter(item => String(item) !== id);
      const serviceCustomPrices = { ...this.data.serviceCustomPrices };
      delete serviceCustomPrices[id];
      this._quoteCoreTouched = false;
      this.setData({ quoteSelectedServiceIds, serviceCustomPrices });
      this.syncSelectedServices();
      this.recalculateQuote();
    },

    removeService(e) {
      const id = String((e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.id) || '');
      if (!id) return;
      const quoteSelectedServiceIds = (this.data.quoteSelectedServiceIds || []).filter(item => String(item) !== id);
      const serviceCustomPrices = { ...this.data.serviceCustomPrices };
      delete serviceCustomPrices[id];
      this._quoteCoreTouched = false;
      this.setData({ quoteSelectedServiceIds, serviceCustomPrices });
      this.syncSelectedServices();
      this.recalculateQuote();
    },

    onQuoteDurationInput(e) {
      const val = parseInt(e.detail.value) || 0;
      this.setData({ quoteTotalDuration: val });
    },

    syncSelectedServices() {
      const selectedIds = this.data.quoteSelectedServiceIds || [];
      const customPrices = this.data.serviceCustomPrices || {};
      const selectedQuoteServices = selectedIds.map(id => {
        const s = (this.data.quoteServices || []).find(item =>
          String(item.id) === String(id) || String(item.publicId) === String(id)
        );
        if (!s) return null;
        const key = String(s.id);
        const customPrice = customPrices[key] !== undefined && customPrices[key] !== ''
          ? customPrices[key]
          : (customPrices[String(s.publicId)] !== undefined && customPrices[String(s.publicId)] !== ''
              ? customPrices[String(s.publicId)]
              : String(Number(s.price || 0)));
        return {
          ...s,
          id: key,
          customPrice,
          defaultPrice: String(Number(s.price || 0)),
          durationMinutes: s.durationMinutes || 30
        };
      }).filter(Boolean);
      this.setData({ selectedQuoteServices });
    },

    onQuoteCoreInput(e) {
      this._quoteCoreTouched = true;
      this.setData({ quoteCorePrice: e.detail.value });
      this.recalculateQuote();
    },

    onQuoteFinalPriceInput(e) {
      this._quoteFinalTouched = true;
      this.setData({ quotePrice: e.detail.value });
      this.recalculateQuote();
    },

    toggleQuoteSurcharge(e) {
      const id = String(e.currentTarget.dataset.id);
      const ids = this.data.quoteSurchargeIds.includes(id)
        ? this.data.quoteSurchargeIds.filter(value => value !== id)
        : this.data.quoteSurchargeIds.concat(id);
      this.setData({ quoteSurchargeIds: ids, quoteSurchargeMap: Object.fromEntries(ids.map(value => [value, true])) });
      this.recalculateQuote();
    },

    onQuoteDepositStatusChange(e) {
      const index = Number(e.detail.value) === 1 ? 1 : 0;
      this.setData({ quoteDepositStatusIndex: index, quoteDepositPaid: index === 1 });
    },

    onQuoteDepositAmountInput(e) {
      this._quoteDepositTouched = true;
      this.setData({ quoteDepositAmount: e.detail.value });
    },

    onQuoteRemarkInput(e) {
      this.setData({ quoteRemark: e.detail.value });
    },

    recalculateQuote() {
      const raw = this._order || {};
      const selected = (this.data.selectedQuoteServices && this.data.selectedQuoteServices.length > 0)
        ? this.data.selectedQuoteServices
        : (this.data.quoteServices || []).filter(item => (this.data.quoteSelectedServiceIds || []).includes(String(item.id)));
      
      const lines = selected.map(item => ({
        unitPriceFen: Math.round(Number(item.defaultPrice || item.price || 0) * 100),
        customPriceFen: Math.round((Number.isFinite(Number(item.customPrice)) && Number(item.customPrice) >= 0 ? Number(item.customPrice) : Number(item.defaultPrice || item.price || 0)) * 100),
        durationMinutes: Number(item.durationMinutes || 0)
      }));

      const subtotal = lines.reduce((sum, line) => sum + line.unitPriceFen, 0);
      const customCombo = lines.reduce((sum, line) => sum + line.customPriceFen, 0);
      const duration = lines.reduce((sum, line) => sum + line.durationMinutes, 0);
      const extras = (raw.homeServiceFeeFen || 0) + this.data.quoteSurcharges.filter(item => this.data.quoteSurchargeIds.includes(String(item.id))).reduce((sum, item) => sum + Math.round(Number(item.price) * 100), 0);
      const core = this._quoteCoreTouched ? Math.round(Number(this.data.quoteCorePrice || 0) * 100) : customCombo;
      const oldPricing = typeof raw.pricingDetails === 'string' ? JSON.parse(raw.pricingDetails) : raw.pricingDetails;
      const final = this._quoteFinalTouched ? Math.round(Number(this.data.quotePrice || 0) * 100) : Math.max(0, core + extras - (oldPricing ? oldPricing.finalDiscountFen || 0 : 0));

      const patch = {
        quoteSubtotalFen: subtotal,
        quoteExtraFen: extras,
        quoteFinalFen: final,
        quoteTotalDuration: duration,
        quoteCorePrice: (core / 100).toFixed(2),
        quotePrice: this._quoteFinalTouched ? this.data.quotePrice : (final > 0 ? String(final / 100) : (core > 0 ? String(core / 100) : ''))
      };

      if (!this._quoteDepositTouched) {
        patch.quoteDepositAmount = String((raw.depositModeSnapshot === 'percentage' ? Math.round(final * (raw.depositValueSnapshot || 0) / 10000) : raw.depositModeSnapshot === 'fixed' ? raw.depositValueSnapshot : Math.round((raw.depositAmount || 0) * 100)) / 100);
      }
      this.setData(patch);
    },

    async submitQuote() {
      if (this.data.submitting) return;
      const d = this.data;
      const order = this._order || {};
      const orderId = order.id || order.orderId;
      if (!d.quoteSelectedServiceIds.length) {
        return wx.showToast({ title: '请选择至少一项基础服务', icon: 'none' });
      }

      const finalFen = Math.round(Number(d.quotePrice) * 100);
      const depositAmount = Number(d.quoteDepositAmount || 0);
      if (!Number.isFinite(finalFen) || finalFen <= 0 || finalFen > Math.round(Number(d.quoteCorePrice) * 100) + d.quoteExtraFen) {
        return wx.showToast({ title: '请核对最终报价与费用明细', icon: 'none' });
      }
      if (!Number.isFinite(depositAmount) || depositAmount < 0 || depositAmount * 100 > finalFen || (d.quoteDepositPaid && depositAmount <= 0)) {
        return wx.showToast({ title: '请核对定金金额', icon: 'none' });
      }

      const parsedStart = order.startTime ? new Date(order.startTime) : new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const serviceDate = `${parsedStart.getFullYear()}-${pad(parsedStart.getMonth() + 1)}-${pad(parsedStart.getDate())}`;
      const startTime = `${pad(parsedStart.getHours())}:${pad(parsedStart.getMinutes())}`;

      this.setData({ submitting: true });
      try {
        const payload = {
          useCurrentServices: false,
          quoteVersion: order.quoteVersion || 0,
          services: d.quoteSelectedServiceIds.map(id => {
            const s = (d.quoteServices || []).find(item => String(item.id) === String(id) || String(item.publicId) === String(id));
            const customP = d.serviceCustomPrices && d.serviceCustomPrices[String(id)];
            const unitPriceFen = customP !== undefined && customP !== '' && Number.isFinite(Number(customP)) && Number(customP) >= 0
              ? Math.round(Number(customP) * 100)
              : undefined;
            return {
              servicePublicId: (s && (s.publicId || s.id)) || id,
              quantity: 1,
              ...(unitPriceFen !== undefined ? { unitPriceFen } : {})
            };
          }),
          surchargeIds: d.quoteSurchargeIds,
          corePriceFen: Math.round(Number(d.quoteCorePrice) * 100),
          finalPriceFen: finalFen,
          serviceDate,
          startTime,
          remark: d.quoteRemark,
          isDepositPaid: !!d.quoteDepositPaid
        };
        if (this._quoteDepositTouched) payload.depositAmount = depositAmount;

        const result = await api.technician.orders.quote(orderId, payload);
        wx.showToast({
          title: ['pending_shop', 'pending_home'].includes(result.status) ? '已确认排期' : '已发送客户确认',
          icon: 'success'
        });
        this.triggerEvent('saved', { orderId, status: result.status });
      } catch (err) {
        wx.showToast({ title: err.message || '提交失败', icon: 'none' });
      } finally {
        this.setData({ submitting: false });
      }
    }
  }
});
