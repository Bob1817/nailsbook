const api = require('../../../services/api');
const { openClientWechatContact } = require('../../../utils/contact-helper');
const location = require('../utils/location');
const { resolveActionLayout } = require('../utils/action-layout-resolver');
const { normalizeSourceWorkSummary } = require('../../../utils/normalize-work');
const {
  parseDate,
  formatClock,
  formatBookingDate,
  formatMoney
} = require('../../../utils/format');
const {
  normalizeOrder,
  normalizeDepositAmount,
  resolveOrderPresentation,
  getStatusLabel,
  getStatusTone
} = require('../../../utils/order');

function parseReviewPhotos(value) {
  try {
    const photos = typeof value === 'string' ? JSON.parse(value) : value;
    const base = getApp().globalData.apiBaseUrl;
    return Array.isArray(photos) ? photos.filter(url => typeof url === 'string').map(url => url.startsWith('/') ? base + url : url) : [];
  } catch (e) { return []; }
}

// 状态描述 - 帮助技师理解预约当前阶段
const STATUS_DESC = {
  pending_quote:   '客户已发起预约，请尽快给出报价',
  pending_agree:   '已发送报价，等待客户确认',
  pending_client_confirm: '预约链接已发送，等待客户确认',
  pending_confirm: '客户已同意报价，请确认到店排期',
  pending_shop:    '已确认排期，记得准时到店',
  in_progress:     '服务进行中',
  completed:       '预约已完成',
  cancelled:       '预约已取消'
};

// 按状态返回详情页底部应显示的动作
function actionsForStatus(status) {
  const QUOTE  = { key: 'quote',   label: '发送报价', style: 'action-primary', priority: 1 };
  const CONFIRM = { key: 'confirm', label: '确认排期', style: 'action-primary', priority: 1 };
  const EDIT_QUOTE = { key: 'edit_quote', label: '编辑报价', style: 'action-primary', priority: 1 };
  const WITHDRAW_QUOTE = { key: 'withdraw_quote', label: '取消报价', style: 'action-danger', priority: 2 };
  const EDIT_BOOKING = { key: 'edit_booking', label: '编辑预约', style: 'action-secondary', priority: 2 };
  const COMPLETE={ key: 'complete',label: '确认完成', style: 'action-primary', priority: 1 };
  const CANCEL = { key: 'cancel',  label: '取消预约', style: 'action-danger', priority: 3 };
  const REFUSE = { key: 'cancel',  label: '拒绝排期', style: 'action-danger', priority: 3 };
  const REBOOK = { key: 'repeat_booking', label: '为TA再次预约', style: 'action-primary', priority: 1 };

  switch (status) {
    case 'pending_quote':   return [QUOTE, EDIT_BOOKING, CANCEL];
    case 'pending_agree':   return [EDIT_QUOTE, WITHDRAW_QUOTE];
    case 'pending_client_confirm': return [CANCEL];
    case 'pending_confirm': return [CONFIRM, EDIT_BOOKING, REFUSE];
    case 'pending_shop':    return [EDIT_BOOKING, CANCEL];
    case 'in_progress':     return [COMPLETE, CANCEL];
    case 'completed':       return [REBOOK];
    default:                return [];
  }
}

// 取消原因常用项
const CANCEL_REASONS = ['客户临时取消', '档期冲突', '双方未能确认时间', '其他'];

function maskPhone(phone) {
  if (!phone) return '';
  const p = String(phone);
  if (p.length < 7) return p;
  return p.slice(0, 3) + '****' + p.slice(-4);
}

function todayISO() {
  const d = new Date();
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function formatTechnicianSchedule(iso) {
  const d = parseDate(iso);
  if (!d) return '';
  const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const pad2 = (n) => (n < 10 ? '0' + n : '' + n);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${pad2(d.getHours())}:${pad2(d.getMinutes())} ${WEEKDAYS[d.getDay()]}`;
}

function recordServiceTitle(record) {
  const order = record && record.order;
  if (!order) return '美甲服务';
  return order.customTitle
    || (order.serviceLines || []).map(line => line.nameSnapshot).filter(Boolean).join('、')
    || (order.service && order.service.name)
    || '美甲服务';
}

function hasPreparation(preparation) {
  return !!(preparation && [
    preparation.tools,
    preparation.materials,
    preparation.preparation,
    preparation.steps,
    preparation.riskNotes,
    preparation.estimatedMinutes
  ].some(Boolean));
}

function preparationWorks(raw, sourceWork) {
  const works = [];
  if (sourceWork) works.push(sourceWork);
  (raw.intentWorks || []).forEach(item => {
    if (item && item.work) works.push(item.work);
  });
  return works
    .filter((work, index, values) => work && work.id && values.findIndex(item => item && item.id === work.id) === index)
    .filter(work => hasPreparation(work.preparation))
    .map(work => ({
      id: work.id,
      title: work.title || '关联作品',
      preparation: work.preparation
    }));
}

Page({
  data: {
    order: null,
    orderId: '',
    loading: true,
    loadFailed: false,
    loadErrorText: '',
    shopGuidance: null,
    guidanceShop: null,

    todayDate: todayISO(),

    // 报价 sheet
    showQuote: false,
    quoteIsRevise: false,
    quickBooking: false,
    quoteContinue: '',
    quoteDayVersion: null,
    quoteDayWasClosed: false,
    quoteEnd: '',
    quotePrice: '',
    quoteDate: '',
    quoteTime: '',
    quoteDuration: '120',
    quoteRemark: '',
    showServicePicker: false,
    selectedQuoteServices: [],
    serviceCustomPrices: {},
    quoteServices: [], quoteSurcharges: [], quoteSurchargeIds: [], quoteSurchargeMap: {}, quoteExtraFen: 0, quoteCorePrice: '', quoteUseCurrent: false,
    quoteSelectedServiceIds: [],
    quoteServiceQuantities: {},
    quoteSubtotalFen: 0,
    quoteDiscount: '',
    quoteFinalFen: 0,
    quoteTotalDuration: 0,
    quoteDepositAmount: '',
    quoteDepositPaid: false,
    quoteDepositStatusIndex: 0,
    depositStatusOptions: ['未支付', '已支付'],

    // 取消 sheet
    showCancel: false,
    cancelReason: '',
    cancelReasons: CANCEL_REASONS,
    cancelRefundDeposit: null,

    // 服务项目编辑 sheet
    showServiceEdit: false,
    showActionMenu: false,
    editAllServices: [],
    editSubtotalFen: 0,
    editTotalDuration: 0,
    serviceEditSubmitting: false,

    // 报价调整 sheet
    showEditPrice: false,
    editQuotePrice: '',
    editDepositAmount: '',
    editDepositPaid: false,
    editDepositStatusIndex: 0,
    editPriceSubmitting: false,

    // 完成及实际支付金额
    showActualAmount: false,
    actualAmountInput: '',
    actualAmountMode: 'complete',

    // 修改店铺与服务地点
    showShopEdit: false,
    shopEditSubmitting: false,
    editServiceType: 'shop',
    availableShops: [],
    selectedShopIndex: -1,
    editAddress: '',

    // 修改预约时间
    showTimeEdit: false,
    timeEditSubmitting: false,
    todayDate: todayISO(),
    editTimeDate: '',
    editTimeStart: '',
    editTimeDuration: 120,

    submitting: false
  },

  onLoad(options) {
    this.orderId = options.id;
    this.setData({ orderId: this.orderId || '' });
    this.pendingAction = options.action || ''; // 来自列表传参，例如 quote
    if (this.orderId) this.loadOrder();
    else this.setData({ loading: false, loadFailed: true, loadErrorText: '预约参数无效' });
  },

  onShow() {
    if (!this.orderId) return;
    if (!this.data.loading) this.loadOrder();
  },

  onPullDownRefresh() {
    this.loadOrder().finally(() => wx.stopPullDownRefresh());
  },

  noop() {},

  async addBookingToCalendar() {
    const order = this.data.order;
    if (!order || typeof wx.addPhoneCalendar !== 'function') {
      wx.showToast({ title: '当前微信版本暂不支持加入日历', icon: 'none' });
      return;
    }
    const start = parseDate(order.startTime);
    const end = parseDate(order.endTime);
    if (!start || !end || end <= start) {
      wx.showToast({ title: '预约时间无效，请刷新后重试', icon: 'none' });
      return;
    }
    const syncs = wx.getStorageSync('technician_calendar_syncs') || {};
    const fingerprint = `${start.toISOString()}|${end.toISOString()}`;
    const previous = syncs[String(order.id)];
    if (previous) {
      const result = await wx.showModal({
        title: previous === fingerprint ? '预约已加入过日历' : '预约时间已变化',
        content: previous === fingerprint
          ? '系统无法检查原日程是否仍存在。继续会再添加一条日程。'
          : '请先在系统日历中删除旧日程，再同步新的预约时间。',
        confirmText: '继续添加',
        cancelText: '暂不添加'
      });
      if (!result.confirm) return;
    }
    try {
      await new Promise((resolve, reject) => {
        wx.addPhoneCalendar({
          title: `OnlyNail｜${order.customerName || '客户'}｜${order.serviceName || '美甲服务'}`,
          startTime: Math.floor(start.getTime() / 1000),
          endTime: Math.floor(end.getTime() / 1000),
          location: order.shopName || order.address || '听栖美甲工作室',
          description: `预约号：${order.orderNo || order.id}\n客户：${order.customerName || '客户'}\n项目：${order.serviceName || '美甲服务'}`,
          alarm: true,
          alarmOffset: 2 * 60 * 60,
          success: resolve,
          fail: reject
        });
      });
      syncs[String(order.id)] = fingerprint;
      wx.setStorageSync('technician_calendar_syncs', syncs);
      wx.showToast({ title: '已加入手机日历', icon: 'success' });
    } catch (error) {
      const message = String(error && error.errMsg ? error.errMsg : '');
      if (/auth|deny|denied|permission/i.test(message)) {
        wx.showModal({
          title: '需要日历权限',
          content: '请在小程序设置中允许写入系统日历后重试。',
          confirmText: '打开设置',
          success: (result) => {
            if (result.confirm) wx.openSetting({});
          }
        });
      } else {
        wx.showToast({ title: '加入日历失败，请稍后重试', icon: 'none' });
      }
    }
  },

  // ---------- 数据加载 ----------
  async loadOrder() {
    if (this._loadingOrder || !this.orderId) return;
    this._loadingOrder = true;
    this.setData({ loading: true, loadFailed: false, loadErrorText: '' });
    try {
      const result = await Promise.all([
        api.technician.orders.detail(this.orderId),
        api.technician.services.list(),
        api.technician.auth.getUserInfo()
      ]);
      const raw = result[0];
      this.setData({ quickBooking: raw.quickBooking === true });
      const allServices = (result[1] || []).filter(item => item.isActive !== false).map(item => ({
        ...item,
        id: String(item.publicId || item.id),
        publicId: item.publicId || item.id,
        price: Number(item.price || 0),
        durationMinutes: Number(item.durationMinutes || 0),
        configurationValid: true
      }));
      const quoteServices = allServices.filter(item => !String(item.category).startsWith('surcharge_'));
      const quoteSurcharges = allServices.filter(item => String(item.category).startsWith('surcharge_'));
      this._rawOrder = raw;
      this._quoteBaseTouched = false; this._quoteCoreTouched = false; this._quoteFinalTouched = false; this._quoteDepositTouched = false;
      const pricing = typeof raw.pricingDetails === 'string' ? JSON.parse(raw.pricingDetails) : raw.pricingDetails;
      const surchargeIds = (raw.serviceLines || []).filter(line => line.source === 'surcharge').map(line => line.servicePublicIdSnapshot).filter(Boolean);
      this.setData({ quoteSurcharges, quoteSurchargeIds: surchargeIds, quoteSurchargeMap: Object.fromEntries(surchargeIds.map(id => [id, true])), quoteUseCurrent: (raw.serviceLines || []).some(line => line.source !== 'surcharge'), quoteCorePrice: String((pricing ? pricing.coreFen : (raw.finalPriceFen == null ? raw.serviceSubtotalFen || 0 : raw.finalPriceFen - (raw.homeServiceFeeFen || 0))) / 100) });
      const technicianProfile = result[2] || {};
      let sourceWork = raw.sourceWork || null;
      const sourceWorkId = raw.sourceWorkId || (sourceWork && sourceWork.id);
      if (sourceWorkId && (!sourceWork || !normalizeSourceWorkSummary(sourceWork)._priceFen)) {
        try { sourceWork = await api.technician.works.detail(sourceWorkId); } catch (e) {}
      }
      sourceWork = normalizeSourceWorkSummary(sourceWork);
      const o = normalizeOrder(raw);

      // 补充详情页专有字段
      o.orderNo = raw.orderNo;
      o.remark = raw.remark || raw.note || '';

      const start = parseDate(o.startTime);
      const end = parseDate(o.endTime);
      o.durationMinutes = start && end ? Math.round((end.getTime() - start.getTime()) / 60000) : 0;

      const pres = resolveOrderPresentation(o);

      // 是否显示价格卡
      const price = raw.quotePrice || raw.price || 0;
      const depositAmount = normalizeDepositAmount(raw);
      const serviceSubtotalFen = Number(raw.serviceSubtotalFen || 0);
      const showPriceCard = price > 0 || depositAmount > 0 || serviceSubtotalFen > 0 || (raw.serviceLines && raw.serviceLines.length > 0);

      const quotePriceFen = Math.round(price * 100);
      // 未设置报价时默认=服务合计，差额为0
      const effectivePriceFen = quotePriceFen > 0 ? quotePriceFen : serviceSubtotalFen;
      const priceDiffFen = quotePriceFen > 0 ? (quotePriceFen - serviceSubtotalFen) : 0;
      const workPriceFen = sourceWork && sourceWork.standardPriceFen ? Number(sourceWork.standardPriceFen) : 0;
      const hasTechnicianQuote = !!raw.quotedAt;
      const customerAlerts = [
        raw.customer && raw.customer.allergies ? `过敏：${raw.customer.allergies}` : '',
        raw.customer && raw.customer.contraindications ? `禁忌：${raw.customer.contraindications}` : '',
        raw.customer && raw.customer.specialReminders ? `提醒：${raw.customer.specialReminders}` : '',
        ...(((raw.customer && raw.customer.profileFacts) || [])
          .filter(fact => ['allergy', 'contraindication', 'reminder'].includes(fact.category))
          .map(fact => fact.status === 'pending' ? `${fact.content}（待确认）` : fact.content))
      ].filter((text, index, values) => text && values.indexOf(text) === index);
      const customerPreferences = [
        raw.customer && raw.customer.preferredStyles ? `款式：${raw.customer.preferredStyles}` : '',
        raw.customer && raw.customer.preferredColors ? `颜色：${raw.customer.preferredColors}` : '',
        raw.customer && raw.customer.preferredNailShapes ? `甲型：${raw.customer.preferredNailShapes}` : '',
        raw.customer && raw.customer.preferredNailLengths ? `长度：${raw.customer.preferredNailLengths}` : '',
        ...(((raw.customer && raw.customer.profileFacts) || [])
          .filter(fact => ['preference', 'communication'].includes(fact.category))
          .map(fact => fact.status === 'pending' ? `${fact.content}（待确认）` : fact.content))
      ].filter((text, index, values) => text && values.indexOf(text) === index);
      const workPreparations = preparationWorks(raw, sourceWork);
      let customerTags = [];
      if (raw.customer && raw.customer.tags) {
        if (Array.isArray(raw.customer.tags)) {
          customerTags = raw.customer.tags;
        } else if (typeof raw.customer.tags === 'string') {
          try {
            const parsed = JSON.parse(raw.customer.tags);
            customerTags = Array.isArray(parsed) ? parsed : [raw.customer.tags];
          } catch (e) {
            customerTags = raw.customer.tags.split(/[,，\s]+/).map(t => t.trim()).filter(Boolean);
          }
        }
      }
      const customerNotes = (raw.customer && raw.customer.notes) ? String(raw.customer.notes).trim() : '';

      const isShop = raw.serviceType === 'shop' || raw.serviceType === '到店美甲';
      const decorated = {
        ...o,
        _isShop: isShop,
        homeServiceFeeFen:raw.homeServiceFeeFen || 0, homeServiceDistanceKm:raw.homeServiceDistanceKm,
        pricingDetails: pricing || null,
        review: raw.review ? { ...raw.review, photos: parseReviewPhotos(raw.review.photos) } : null,
        techId: o.techId || raw.techId || raw.technicianId || (raw.technician && raw.technician.id),
        _statusLabel: getStatusLabel(o.status),
        _statusTone:  getStatusTone(o.status),
        _statusDesc:  STATUS_DESC[o.status] || '',
        _typeLabel:   pres.typeLabel,
        _typeClass:   pres.typeClass,
        _dateLabel:   formatBookingDate(o.startTime),
        _timeRange:   start && end
          ? `${formatClock(o.startTime)} - ${formatClock(o.endTime)}`
          : formatClock(o.startTime),
        _technicianScheduleText: formatTechnicianSchedule(o.startTime),
        _priceText:   price ? formatMoney(price) : (serviceSubtotalFen > 0 ? formatMoney(serviceSubtotalFen / 100) : '待报价'),
        _customerPhoneMasked: maskPhone(o.customerPhone),
        _customerTags: customerTags,
        _customerNotes: customerNotes,
        _showPriceCard: showPriceCard,
        _actions: actionsForStatus(o.status),
        _visibleActions: resolveActionLayout(actionsForStatus(o.status)).visibleActions,
        _overflowActions: resolveActionLayout(actionsForStatus(o.status)).overflowActions,
        _hasMoreActions: resolveActionLayout(actionsForStatus(o.status)).hasMore,
        serviceLines: (raw.serviceLines || []).map(line => ({
          id: line.id,
          name: line.nameSnapshot || line.name || '服务',
          quantity: line.quantity || 1,
          unitPriceFen: line.unitPriceFen || 0,
          subtotalFen: line.subtotalFen || 0,
          servicePublicIdSnapshot: line.servicePublicIdSnapshot || null,
        })),
        serviceSubtotalFen: serviceSubtotalFen,
        workPriceFen,
        hasTechnicianQuote,
        priceLabel: hasTechnicianQuote ? '最终报价' : (raw.bookingType === 'work' ? '作品报价' : raw.bookingType === 'standard' ? '组合价格' : '待报价'),
        servicePriceSuperseded: effectivePriceFen > 0 && effectivePriceFen !== serviceSubtotalFen,
        workPriceSuperseded: hasTechnicianQuote && workPriceFen > 0 && effectivePriceFen !== workPriceFen,
        _priceDiffFen: priceDiffFen,
        _priceDiffType: priceDiffFen > 0 ? 'surcharge' : (priceDiffFen < 0 ? 'discount' : ''),
        discountAmountFen: Number(raw.discountAmountFen || 0),
        depositAmount: depositAmount,
        depositPaid: !!raw.isDepositPaid,
        actualAmount: raw.actualAmount == null ? price : Number(raw.actualAmount),
        _actualAmountText: formatMoney(raw.actualAmount == null ? price : Number(raw.actualAmount)),
        _depositStatusText: raw.isDepositPaid
          ? (depositAmount > 0 ? `已支付定金 ¥${depositAmount}` : '定金已支付')
          : (depositAmount > 0 ? `待支付定金 ¥${depositAmount}` : '未支付定金'),
        bookingType: raw.bookingType || 'legacy',
        sourceWork,
        _customerAlerts: customerAlerts,
        _customerPreferences: customerPreferences,
        _preparationWorks: workPreparations,
        _hasPreparationContext: customerAlerts.length > 0 || customerPreferences.length > 0 || workPreparations.length > 0 || customerTags.length > 0 || !!customerNotes,
        _customerId: (raw.customer && raw.customer.id) || '',
        _recordTotal: (raw.customer && raw.customer._count && raw.customer._count.serviceRecords) || 0,
        _recentRecords: ((raw.customer && raw.customer.serviceRecords) || [])
          .filter(record => !raw.serviceRecord || record.id !== raw.serviceRecord.id)
          .slice(0, 3)
          .map(record => ({
            id: record.id,
            orderId: record.orderId,
            _dateText: record.actualEndTime
              ? formatBookingDate(record.actualEndTime)
              : (record.actualStartTime ? formatBookingDate(record.actualStartTime) : '记录草稿'),
            _serviceText: recordServiceTitle(record),
            _statusText: record.status === 'complete' ? '已完善' : '待补全'
          })),
        _ctaLabel: o.status === 'in_progress' ? '继续记录' : '开始服务',
        _showStartCta: ['pending_home', 'pending_shop', 'in_progress'].includes(o.status),
        _serviceRecordStatus: raw.serviceRecord ? raw.serviceRecord.status : 'none'
        ,promotion: raw.promotion || null
      };
      const normalizedAddress = String(decorated.address || '').replace(/\s+/g, '');
      const guidanceShop = (technicianProfile.shopAddresses || []).find((shop) => {
        const fullAddress = [shop.province, shop.city, shop.district, shop.detailAddress].filter(Boolean).join('').replace(/\s+/g, '');
        const detailAddress = String(shop.detailAddress || '').replace(/\s+/g, '');
        return shop.enabled !== false && normalizedAddress && (fullAddress === normalizedAddress || (detailAddress && normalizedAddress.includes(detailAddress)) || fullAddress.includes(normalizedAddress));
      }) || null;
      const shopGuidance = guidanceShop?.guidance?.enabled ? guidanceShop.guidance : null;

      // 用拉到的数据预填报价表单
      const sd = start ? `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}` : '';
      const st = start ? formatClock(o.startTime) : '14:00';

      const quoteSelectedServiceIds = [];
      const serviceCustomPrices = {};
      const quoteServiceQuantities = {};
      (raw.serviceLines || []).filter(line => line.source !== 'surcharge').forEach(line => {
        const matched = quoteServices.find(s =>
          (line.servicePublicIdSnapshot && (s.publicId === line.servicePublicIdSnapshot || String(s.id) === String(line.servicePublicIdSnapshot))) ||
          (line.nameSnapshot && s.name === line.nameSnapshot) ||
          (line.name && s.name === line.name)
        );
        if (matched) {
          const key = String(matched.id);
          if (!quoteSelectedServiceIds.includes(key)) quoteSelectedServiceIds.push(key);
          quoteServiceQuantities[key] = Math.max(1, Number(line.quantity) || 1);
          if (line.unitPriceFen != null) {
            serviceCustomPrices[key] = String(line.unitPriceFen / 100);
          }
        }
      });
      if (!quoteSelectedServiceIds.length && raw.service) {
        const matched = quoteServices.find(s =>
          (raw.service.publicId && (s.publicId === raw.service.publicId || String(s.id) === String(raw.service.publicId))) ||
          s.name === raw.service.name
        );
        if (matched) {
          const key = String(matched.id);
          quoteSelectedServiceIds.push(key);
          quoteServiceQuantities[key] = 1;
          if (raw.service.price != null) {
            serviceCustomPrices[key] = String(raw.service.price);
          }
        }
      }

      const matchedShopName = decorated.shopName || (guidanceShop && guidanceShop.name) || '';
      const shopCard = {
        name: decorated._isShop ? (matchedShopName || '到店服务') : '上门服务',
        address: decorated.address || '',
        businessHours: (guidanceShop && guidanceShop.businessHours) || null,
        phone: (guidanceShop && guidanceShop.phone) || technicianProfile.phone || '',
        wechat: (technicianProfile.socialMedia && technicianProfile.socialMedia.wechat) || '',
        latitude: (guidanceShop && guidanceShop.latitude) || 0,
        longitude: (guidanceShop && guidanceShop.longitude) || 0,
        hasGuidance: Boolean(decorated._isShop && shopGuidance),
        guidance: shopGuidance,
        hasShopPage: false
      };
      const homeFeeText = (decorated.homeServiceDistanceKm !== null && decorated.homeServiceDistanceKm !== undefined)
        ? `上门费（直线 ${decorated.homeServiceDistanceKm}km）：¥${(decorated.homeServiceFeeFen || 0) / 100}`
        : '';

      this.setData({
        order: decorated,
        shopCard,
        homeFeeText,
        shopGuidance,
        guidanceShop,
        loading: false,
        loadFailed: false,
        quotePrice: o.price ? String(o.price) : '',
        quoteDate: sd,
        quoteTime: st,
        quoteDuration: decorated.durationMinutes > 0 ? String(decorated.durationMinutes) : (raw.quickBooking ? '' : '120'),
        quoteRemark: o.remark || '',
        quoteServices,
        quoteSelectedServiceIds,
        quoteServiceQuantities,
        serviceCustomPrices,
        quoteDiscount: raw.discountAmountFen ? String(raw.discountAmountFen / 100) : ''
        ,quoteDepositAmount: depositAmount ? String(depositAmount) : ''
        ,quoteDepositPaid: !!raw.isDepositPaid
        ,quoteDepositStatusIndex: raw.isDepositPaid ? 1 : 0
      });
      this.syncSelectedServices();
      this.recalculateQuote();

      // 从列表跳来时如果带 action=quote，直接打开报价 sheet
      if (this.pendingAction === 'quote' && actionsForStatus(o.status).some((a) => ['quote', 'edit_quote'].includes(a.key))) {
        this.pendingAction = '';
        setTimeout(() => this.openQuote(), 100);
      }
    } catch (err) {
      this.setData({ loading: false, loadFailed: true, loadErrorText: '预约暂时无法加载' });
    } finally {
      this._loadingOrder = false;
    }
  },

  // ---------- 操作分发 ----------
  onAction(e) {
    const isMore = e.currentTarget.dataset.isMore === 'true' || e.currentTarget.dataset.isMore === true || e.currentTarget.dataset.key === '__more__';
    if (isMore) {
      this.openActionMenu();
      return;
    }
    const key = e.currentTarget.dataset.key;
    this.setData({ showActionMenu: false });
    switch (key) {
      case 'quote':    return this.openQuote();
      case 'edit_quote': return this.openQuote();
      case 'withdraw_quote': return this.withdrawQuote();
      case 'edit_booking': return this.editBookingTime();
      case 'confirm':  return this.confirmOrder();
      case 'complete': return this.completeOrder();
      case 'cancel':   return this.openCancel();
      case 'repeat_booking': return this.repeatBooking();
    }
  },

  previewReviewPhoto(e) {
    const urls = this.data.order.review.photos;
    wx.previewImage({ current: e.currentTarget.dataset.url, urls });
  },

  openActionMenu() { this.setData({ showActionMenu: true }); },
  closeActionMenu() { this.setData({ showActionMenu: false }); },

  viewSourceWork() {
    const sourceWork = this.data.order && this.data.order.sourceWork;
    if (sourceWork && sourceWork.id) wx.navigateTo({ url: `/pages/technician/work-detail/index?id=${sourceWork.id}` });
  },

  viewPreparationWork(e) {
    const id = Number(e.currentTarget.dataset.id);
    if (id) wx.navigateTo({ url: `/pages/technician/work-detail/index?id=${id}` });
  },

  // ---------- 客户操作 ----------
  callCustomer() {
    const phone = this.data.order && this.data.order.customerPhone;
    if (!phone) {
      wx.showToast({ title: '暂无电话', icon: 'none' });
      return;
    }
    wx.makePhoneCall({ phoneNumber: String(phone) });
  },

  contactCustomerWechat() {
    const o = this.data.order || {};
    openClientWechatContact({
      wechat: o.customerWechat,
      phone: o.customerPhone,
      name: o.customerName
    });
  },

  async navigateToAddress() {
    const order = this.data.order || {};
    if (!order.address) return;
    if (!['到店美甲', 'shop'].includes(order.serviceType)) {
      return location.openLocation({ name:'上门服务地址', address:order.address });
    }
    const cached = wx.getStorageSync('technician_userInfo') || wx.getStorageSync('userInfo') || {};
    let matched = location.matchingShop(cached.shopAddresses, order.address);
    if (!matched) {
      try {
        const user = await api.technician.auth.getUserInfo();
        matched = location.matchingShop(user.shopAddresses, order.address);
      } catch (_) { /* 缺少坐标时仍可复制当前预约地址 */ }
    }
    location.openLocation({ ...(matched || {}), name:matched ? matched.name : '预约店铺', address:order.address });
  },

  openShopGuidance() {
    const order = this.data.order;
    const shop = this.data.guidanceShop;
    const techId = order && (order.techId || order.technicianId);
    if (!techId || !shop) return;
    wx.navigateTo({ url: `/pages/client/shop-guidance/index?techId=${techId}&shopName=${encodeURIComponent(shop.name || '')}&address=${encodeURIComponent(order.address || '')}` });
  },

  onShareAppMessage() {
    const order = this.data.order;
    const shop = this.data.guidanceShop;
    const techId = order && (order.techId || order.technicianId);
    if (!this.data.shopGuidance || !techId || !shop) return { title: 'OnlyNail', path: '/pages/client/home/index' };
    return {
      title: `${shop.name || '美甲工作室'}到店指引`,
      path: `/pages/client/shop-guidance/index?techId=${techId}&shopName=${encodeURIComponent(shop.name || '')}&address=${encodeURIComponent(order.address || '')}`
    };
  },

  // ---------- 修改店铺与服务地点 ----------
  async openShopEdit() {
    const order = this.data.order;
    if (!order) return;
    const isShop = ['shop', '到店美甲'].includes(order.serviceType || '');
    let shops = [];
    try {
      const userInfo = wx.getStorageSync('technician_userInfo') || await api.technician.auth.getUserInfo();
      shops = (userInfo.shopAddresses || []).filter(s => s.enabled !== false);
    } catch (_) {
      shops = [];
    }
    const currentAddress = (order.address || '').replace(/\s+/g, '');
    let foundIndex = -1;
    if (isShop && shops.length > 0) {
      foundIndex = shops.findIndex(s => {
        const full = `${s.province || ''}${s.city || ''}${s.district || ''}${s.detailAddress || ''}`.replace(/\s+/g, '');
        return full.includes(currentAddress) || currentAddress.includes(full) || s.name === order.shopName;
      });
      if (foundIndex < 0) foundIndex = 0;
    }
    this.setData({
      showShopEdit: true,
      editServiceType: isShop ? 'shop' : 'home',
      availableShops: shops,
      selectedShopIndex: foundIndex,
      editAddress: order.address || ''
    });
  },

  closeShopEdit() {
    this.setData({ showShopEdit: false });
  },

  onSelectServiceType(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ editServiceType: type });
  },

  onSelectShop(e) {
    const index = Number(e.currentTarget.dataset.index);
    const shop = this.data.availableShops[index];
    this.setData({
      selectedShopIndex: index,
      editAddress: shop ? `${shop.province || ''}${shop.city || ''}${shop.district || ''}${shop.detailAddress || ''}` : this.data.editAddress
    });
  },

  onAddressInput(e) {
    this.setData({ editAddress: e.detail.value });
  },

  async saveShopEdit() {
    if (this.data.shopEditSubmitting) return;
    const isShop = this.data.editServiceType === 'shop' || this.data.editServiceType === '到店美甲';
    let address = this.data.editAddress;
    if (isShop) {
      const shop = this.data.availableShops[this.data.selectedShopIndex];
      if (shop) {
        address = `${shop.province || ''}${shop.city || ''}${shop.district || ''}${shop.detailAddress || ''}`;
      } else if (!address) {
        return wx.showToast({ title: '请选择有效店铺', icon: 'none' });
      }
    } else if (!address || !address.trim()) {
      return wx.showToast({ title: '请输入上门服务地址', icon: 'none' });
    }

    this.setData({ shopEditSubmitting: true });
    try {
      await api.technician.orders.update(this.orderId, {
        serviceType: isShop ? '到店美甲' : '上门美甲',
        address: address.trim()
      });
      this.setData({ showShopEdit: false });
      wx.showToast({ title: '店铺与地点已更新', icon: 'success' });
      await this.loadOrder();
    } catch (err) {
      wx.showToast({ title: err.message || '更新失败', icon: 'none' });
    } finally {
      this.setData({ shopEditSubmitting: false });
    }
  },

  // ---------- 修改预约时间 ----------
  openTimeEdit() {
    const order = this.data.order;
    if (!order) return;
    const start = parseDate(order.startTime);
    const pad = n => (n < 10 ? '0' + n : '' + n);
    const dateStr = start ? `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}` : todayISO();
    const timeStr = start ? `${pad(start.getHours())}:${pad(start.getMinutes())}` : '10:00';
    this.setData({
      showTimeEdit: true,
      editTimeDate: dateStr,
      editTimeStart: timeStr,
      editTimeDuration: order.durationMinutes || 120
    });
  },

  closeTimeEdit() {
    this.setData({ showTimeEdit: false });
  },

  onTimeEditDateChange(e) {
    this.setData({ editTimeDate: e.detail.value });
  },

  onTimeEditTimeChange(e) {
    this.setData({ editTimeStart: e.detail.value });
  },

  onTimeEditDurationInput(e) {
    this.setData({ editTimeDuration: Math.max(1, parseInt(e.detail.value) || 120) });
  },

  async saveTimeEdit() {
    if (this.data.timeEditSubmitting) return;
    if (!this.data.editTimeDate || !this.data.editTimeStart) {
      return wx.showToast({ title: '请选择日期与时间', icon: 'none' });
    }
    const start = new Date(`${this.data.editTimeDate}T${this.data.editTimeStart}:00`);
    if (!Number.isFinite(start.getTime())) {
      return wx.showToast({ title: '预约时间格式无效', icon: 'none' });
    }
    const duration = Number(this.data.editTimeDuration) || 120;
    const end = new Date(start.getTime() + duration * 60000);

    this.setData({ timeEditSubmitting: true });
    try {
      await api.technician.orders.update(this.orderId, {
        startTime: start.toISOString(),
        endTime: end.toISOString()
      });
      this.setData({ showTimeEdit: false });
      wx.showToast({ title: '预约时间已更新', icon: 'success' });
      await this.loadOrder();
    } catch (err) {
      wx.showToast({ title: err.message || '更新失败', icon: 'none' });
    } finally {
      this.setData({ timeEditSubmitting: false });
    }
  },

  // ---------- 报价 ----------
  openQuote() {
    const status = this.data.order && this.data.order.status;
    this.recalculateQuote();
    this.setData({ quoteContinue: '', quoteDayVersion: null });
    if (this.data.quickBooking) this.loadQuoteDay();
    this.setData({
      showQuote: true,
      quoteIsRevise: status !== 'pending_quote'
    });
  },
  closeQuote() { this.setData({ showQuote: false }); },

  onQuoteDateChange(e)    { this.setData({ quoteDate: e.detail.value, quoteContinue: '', quoteDayVersion: null }); if (this.data.quickBooking) this.loadQuoteDay(); },
  onQuoteTimeChange(e)    { this.setData({ quoteTime: e.detail.value }); this.updateQuoteEnd(); },
  onManualPrice(e) { this.setData({ quotePrice: e.detail.value }); },
  onManualDuration(e) { this.setData({ quoteDuration: e.detail.value }); this.updateQuoteEnd(); },
  onQuoteContinue(e) { this.setData({ quoteContinue: e.detail.value }); },
  updateQuoteEnd() {
    const parts = this.data.quoteTime.split(':').map(Number);
    const minutes = parts[0] * 60 + parts[1] + Number(this.data.quoteDuration);
    this.setData({ quoteEnd: Number.isFinite(minutes) && minutes < 1440 && Number(this.data.quoteDuration) > 0 ? String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0') : '' });
  },
  async loadQuoteDay() {
    const date = this.data.quoteDate;
    try {
      const result = await api.technician.bookingDays.list();
      if (date !== this.data.quoteDate) return;
      const day = result.days.find(item => item.serviceDate === date);
      this.setData({ quoteDayVersion: day ? day.version : 0, quoteDayWasClosed: !!day && !day.accepting });
      this.updateQuoteEnd();
    } catch (err) { wx.showToast({ title: '接单设置加载失败，请重试', icon: 'none' }); }
  },
  toggleQuoteService(e) {
    const id = String(e.currentTarget.dataset.id);
    const quantities = { ...this.data.quoteServiceQuantities };
    this._quoteBaseTouched = true;
    quantities[id] = quantities[id] > 0 ? 0 : 1;
    const ids = Object.keys(quantities).filter(key => quantities[key] > 0);
    this.setData({ quoteSelectedServiceIds: ids, quoteServiceQuantities: quantities });
    this.syncSelectedServices();
    this.recalculateQuote();
  },
  changeQuoteServiceQuantity(e) {
    const id = String(e.currentTarget.dataset.id);
    this._quoteBaseTouched = true;
    const delta = Number(e.currentTarget.dataset.delta);
    const quantities = { ...this.data.quoteServiceQuantities };
    quantities[id] = Math.max(0, Math.min(20, Number(quantities[id] || 0) + delta));
    const ids = Object.keys(quantities).filter(key => quantities[key] > 0);
    this.setData({ quoteSelectedServiceIds: ids, quoteServiceQuantities: quantities });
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
    this._quoteBaseTouched = true;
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
    this._quoteBaseTouched = true;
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
    this._quoteBaseTouched = true;
    this._quoteCoreTouched = false;
    this.setData({ quoteSelectedServiceIds, serviceCustomPrices });
    this.syncSelectedServices();
    this.recalculateQuote();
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
  onQuoteDiscountInput(e) { this.setData({ quoteDiscount: e.detail.value }); this.recalculateQuote(); },
  onQuoteCoreInput(e) { this._quoteCoreTouched = true; this.setData({ quoteCorePrice: e.detail.value }); this.recalculateQuote(); },
  onQuoteFinalPriceInput(e) { this._quoteFinalTouched = true; this.setData({ quotePrice: e.detail.value }); this.recalculateQuote(); },
  toggleQuoteSurcharge(e) {
    const id = String(e.currentTarget.dataset.id);
    const ids = this.data.quoteSurchargeIds.includes(id) ? this.data.quoteSurchargeIds.filter(value => value !== id) : this.data.quoteSurchargeIds.concat(id);
    this.setData({ quoteSurchargeIds: ids, quoteSurchargeMap: Object.fromEntries(ids.map(value => [value, true])) });
    this.recalculateQuote();
  },
  recalculateQuote() {
    const raw = this._rawOrder || {};
    const useCurrent = !this._quoteBaseTouched && (raw.serviceLines || []).some(line => line.source !== 'surcharge');
    const selected = (this.data.selectedQuoteServices && this.data.selectedQuoteServices.length > 0)
      ? this.data.selectedQuoteServices
      : (this.data.quoteServices || []).filter(item => (this.data.quoteSelectedServiceIds || []).includes(String(item.id)));
    const lines = useCurrent ? raw.serviceLines.filter(line => line.source !== 'surcharge') : selected.map(item => ({
      unitPriceFen: Math.round(Number(item.defaultPrice || item.price || 0) * 100),
      customPriceFen: Math.round((Number.isFinite(Number(item.customPrice)) && Number(item.customPrice) >= 0 ? Number(item.customPrice) : Number(item.defaultPrice || item.price || 0)) * 100),
      durationMinutes: Number(item.durationMinutes || 0)
    }));
    const subtotal = lines.reduce((sum, line) => sum + line.unitPriceFen, 0);
    const customCombo = lines.reduce((sum, line) => sum + (line.customPriceFen !== undefined ? line.customPriceFen : line.unitPriceFen), 0);
    const duration = lines.reduce((sum, line) => sum + line.durationMinutes, 0);
    const extras = (raw.homeServiceFeeFen || 0) + this.data.quoteSurcharges.filter(item => this.data.quoteSurchargeIds.includes(String(item.id))).reduce((sum, item) => sum + Math.round(Number(item.price) * 100), 0);
    const core = this._quoteCoreTouched ? Math.round(Number(this.data.quoteCorePrice || 0) * 100) : (useCurrent ? Math.round(Number(this.data.quoteCorePrice || 0) * 100) : customCombo);
    const oldPricing = typeof raw.pricingDetails === 'string' ? JSON.parse(raw.pricingDetails) : raw.pricingDetails;
    const final = this._quoteFinalTouched ? Math.round(Number(this.data.quotePrice || 0) * 100) : Math.max(0, core + extras - (oldPricing ? oldPricing.finalDiscountFen || 0 : 0));
    const patch = {
      quoteUseCurrent: useCurrent,
      quoteSubtotalFen: subtotal,
      quoteExtraFen: extras,
      quoteFinalFen: final,
      quoteTotalDuration: duration,
      quoteCorePrice: String(core / 100),
      quotePrice: this._quoteFinalTouched ? this.data.quotePrice : String(final / 100)
    };
    if (duration > 0 && (!this.data.quoteDuration || this.data.quoteDuration === '120')) {
      patch.quoteDuration = String(duration);
    }
    if (!this._quoteDepositTouched) {
      patch.quoteDepositAmount = String((raw.depositModeSnapshot === 'percentage' ? Math.round(final * (raw.depositValueSnapshot || 0) / 10000) : raw.depositModeSnapshot === 'fixed' ? raw.depositValueSnapshot : Math.round((raw.depositAmount || 0) * 100)) / 100);
    }
    this.setData(patch);
    this.updateQuoteEnd();
  },
  onQuoteRemarkInput(e)   { this.setData({ quoteRemark: e.detail.value }); },
  onQuoteDepositAmountInput(e) { this._quoteDepositTouched = true; this.setData({ quoteDepositAmount: e.detail.value }); },
  onQuoteDepositStatusChange(e) {
    const index = Number(e.detail.value) === 1 ? 1 : 0;
    this.setData({ quoteDepositStatusIndex: index, quoteDepositPaid: index === 1 });
  },

  async submitQuote() {
    if (this.data.submitting) return;
    const d = this.data;
    if (!d.quoteUseCurrent && !d.quoteSelectedServiceIds.length) return wx.showToast({ title: '请选择至少一项基础服务', icon: 'none' });
    if (!d.quoteDate || !d.quoteTime) return wx.showToast({ title: '请选择服务日期和时间', icon: 'none' });
    const finalFen = Math.round(Number(d.quotePrice) * 100);
    const depositAmount = Number(d.quoteDepositAmount || 0);
    if (!Number.isFinite(finalFen) || finalFen <= 0 || finalFen > Math.round(Number(d.quoteCorePrice) * 100) + d.quoteExtraFen) return wx.showToast({ title: '请核对最终报价与费用明细', icon: 'none' });
    if (!Number.isFinite(depositAmount) || depositAmount < 0 || depositAmount * 100 > finalFen || (d.quoteDepositPaid && depositAmount <= 0)) return wx.showToast({ title: '请核对定金金额', icon: 'none' });
    this.setData({ submitting: true });
    try {
      const payload = {
        useCurrentServices: d.quoteUseCurrent,
        quoteVersion: (this._rawOrder || {}).quoteVersion || 0,
        services: d.quoteUseCurrent ? [] : d.quoteSelectedServiceIds.map(id => {
          const s = (d.quoteServices || []).find(item => String(item.id) === String(id) || String(item.publicId) === String(id));
          const customP = d.serviceCustomPrices && d.serviceCustomPrices[String(id)];
          const unitPriceFen = customP !== undefined && customP !== '' && Number.isFinite(Number(customP)) && Number(customP) >= 0
            ? Math.round(Number(customP) * 100)
            : undefined;
          return {
            servicePublicId: (s && (s.publicId || s.id)) || id,
            quantity: (d.quoteServiceQuantities && d.quoteServiceQuantities[id]) || 1,
            ...(unitPriceFen !== undefined ? { unitPriceFen } : {})
          };
        }),
        surchargeIds: d.quoteSurchargeIds,
        corePriceFen: Math.round(Number(d.quoteCorePrice) * 100), finalPriceFen: finalFen,
        serviceDate: d.quoteDate, startTime: d.quoteTime, remark: d.quoteRemark,
        isDepositPaid: !!d.quoteDepositPaid,
      };
      if (this._quoteDepositTouched) payload.depositAmount = depositAmount;
      if (d.quoteContinue && d.quoteDayVersion !== null) { payload.continueAccepting = d.quoteContinue === 'yes'; payload.dayVersion = d.quoteDayVersion; }
      const result = await api.technician.orders.quote(this.orderId, payload);
      this.setData({ showQuote: false });
      wx.showToast({ title: ['pending_shop', 'pending_home'].includes(result.status) ? '已确认排期' : '已发送客户确认', icon: 'success' });
      this.loadOrder();
    } catch (err) { wx.showToast({ title: err.message || '提交失败', icon: 'none' }); }
    finally { this.setData({ submitting: false }); }
  },

  async withdrawQuote() {
    if (this.data.submitting) return;
    const result = await wx.showModal({
      title: '取消报价',
      content: '撤回后客户将无法确认当前报价，你可以重新编辑并发送。',
      confirmText: '确认撤回'
    });
    if (!result.confirm) return;
    this.setData({ submitting: true });
    try {
      await api.technician.orders.withdrawQuote(this.orderId);
      wx.showToast({ title: '报价已撤回', icon: 'success' });
      await this.loadOrder();
    } catch (err) {
      wx.showToast({ title: err.message || '撤回失败', icon: 'none' });
    } finally {
      this.setData({ submitting: false });
    }
  },

  confirmOrder() {
    if (this.data.confirmationOrder || !this.data.order) return;
    this.openQuote();
  },
  closeConfirmation() { this.setData({ confirmationOrder: null }); },
  confirmationSaved() { this.closeConfirmation(); this.loadOrder(); },

  // ---------- 报价调整 ----------
  openEditPrice() {
    if (this._rawOrder && ['pending_quote', 'pending_agree'].includes(this._rawOrder.status)) return this.openQuote();
    if (this._rawOrder && ['pending_confirm', 'pending_shop'].includes(this._rawOrder.status)) return wx.showToast({ title: '报价已确认，仅可编辑预约时间', icon: 'none' });
    if (this.data.quickBooking) return wx.showToast({ title: '调整报价需先由客户拒绝，再重新报价', icon: 'none' });
    var o = this.data.order;
    if (!o) return;
    var defaultPrice = o.price || (o.serviceSubtotalFen > 0 ? o.serviceSubtotalFen / 100 : '');
    this.setData({
      showEditPrice: true,
      editQuotePrice: defaultPrice ? String(defaultPrice) : '',
      editDepositAmount: o.depositAmount ? String(o.depositAmount) : '',
      editDepositPaid: !!o.depositPaid,
      editDepositStatusIndex: o.depositPaid ? 1 : 0,
      editPriceSubmitting: false
    });
  },
  closeEditPrice() { this.setData({ showEditPrice: false }); },
  onEditQuotePriceInput(e) { this.setData({ editQuotePrice: e.detail.value }); },
  onEditDepositAmountInput(e) { this.setData({ editDepositAmount: e.detail.value }); },
  onEditDepositStatusChange(e) {
    const index = Number(e.detail.value) === 1 ? 1 : 0;
    this.setData({ editDepositStatusIndex: index, editDepositPaid: index === 1 });
  },

  async submitEditPrice() {
    if (this.data.editPriceSubmitting) return;
    var priceStr = this.data.editQuotePrice;
    var priceFen = priceStr ? Math.round(Number(priceStr) * 100) : 0;
    if (priceStr && (isNaN(priceFen) || priceFen < 0)) {
      return wx.showToast({ title: '请输入有效的报价金额', icon: 'none' });
    }
    var depositStr = this.data.editDepositAmount;
    var depositFen = depositStr ? Math.round(Number(depositStr) * 100) : 0;
    if (depositStr && (isNaN(depositFen) || depositFen < 0)) {
      return wx.showToast({ title: '请输入有效的定金金额', icon: 'none' });
    }
    if (this.data.editDepositPaid && depositFen <= 0) {
      return wx.showToast({ title: '定金已支付时，请填写大于 0 的定金金额', icon: 'none' });
    }
    this.setData({ editPriceSubmitting: true });
    try {
      var payload = {
        price: priceFen / 100,
        depositAmount: Number(depositStr || 0),
        isDepositPaid: !!this.data.editDepositPaid
      };
      await api.technician.orders.update(this.orderId, payload);
      this.setData({ editPriceSubmitting: false, showEditPrice: false });
      wx.showToast({ title: '报价已更新', icon: 'success' });
      this.loadOrder();
    } catch (err) {
      this.setData({ editPriceSubmitting: false });
      wx.showToast({ title: err.message || '更新失败', icon: 'none' });
    }
  },

  // ---------- 确认完成 / 修改实际支付金额 ----------
  completeOrder() {
    const order = this.data.order;
    if (!order) return;
    wx.navigateTo({
      url: `/pages/technician/complete-service/index?id=${this.orderId}`
    });
  },
  repeatBooking() {
    if (!this.orderId) return;
    wx.navigateTo({
      url: `/pages/technician/edit-booking-time/index?id=${this.orderId}&mode=repeat`
    });
  },
  openServiceRecord(e) {
    const dataset = (e && e.currentTarget && e.currentTarget.dataset) || {};
    const orderId = dataset.orderId || this.orderId;
    const useEditMode = dataset.mode === 'edit';
    wx.navigateTo({
      url: useEditMode
        ? `/pages/technician/complete-service/index?id=${orderId}`
        : `/pages/technician/complete-service/index?id=${orderId}&mode=record`
    });
  },
  openCustomerDetail() {
    const customerId = this.data.order && this.data.order._customerId;
    if (!customerId) return;
    wx.navigateTo({ url: `/pages/technician/customer-detail/index?id=${customerId}` });
  },

  async startService() {
    const order = this.data.order;
    if (!order || this.data.submitting) return;
    if (order.status === 'in_progress') {
      wx.navigateTo({ url: `/pages/technician/complete-service/index?id=${this.orderId}` });
      return;
    }
    this.setData({ submitting: true });
    try {
      await api.technician.orders.startService(this.orderId);
      await this.loadOrder();
      wx.navigateTo({ url: `/pages/technician/complete-service/index?id=${this.orderId}` });
    } catch (err) {
      wx.showToast({ title: err.message || '开始服务失败', icon: 'none' });
    } finally {
      this.setData({ submitting: false });
    }
  },

  openEditActualAmount() {
    const order = this.data.order;
    if (!order || order.status !== 'completed') return;
    this.setData({
      showActualAmount: true,
      actualAmountMode: 'edit',
      actualAmountInput: String(order.actualAmount == null ? (order.price || 0) : order.actualAmount)
    });
  },
  closeActualAmount() { this.setData({ showActualAmount: false }); },
  onActualAmountInput(e) { this.setData({ actualAmountInput: e.detail.value }); },
  async submitActualAmount() {
    if (this.data.submitting) return;
    const amount = Number(this.data.actualAmountInput);
    if (!Number.isFinite(amount) || amount < 0) return wx.showToast({ title: '请输入正确的实际支付金额', icon: 'none' });
    this.setData({ submitting: true });
    try {
      if (this.data.actualAmountMode === 'edit') {
        await api.technician.orders.updateActualAmount(this.orderId, amount);
      } else {
        await api.technician.orders.complete(this.orderId, { actualAmount: amount });
      }
      this.setData({ submitting: false, showActualAmount: false });
      wx.showToast({ title: this.data.actualAmountMode === 'edit' ? '金额已更新' : '预约已完成', icon: 'success' });
      this.loadOrder();
    } catch (err) {
      this.setData({ submitting: false });
      wx.showToast({ title: err.message || '提交失败', icon: 'none' });
    }
  },

  // ---------- 编辑预约时间（跳转日历页）----------
  editBookingTime() {
    if (this._rawOrder && ['pending_quote', 'pending_agree'].includes(this._rawOrder.status)) return this.openQuote();
    var o = this.data.order;
    if (!o) return;
    var start = parseDate(o.startTime);
    var dateStr = start ? `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}` : '';
    var timeStr = start ? formatClock(o.startTime) : '';
    var params = [
      `id=${this.orderId}`,
      `date=${dateStr}`,
      `time=${timeStr}`,
      `duration=${o.durationMinutes || 120}`,
      `serviceType=${encodeURIComponent(o.serviceType || 'shop')}`,
      `shopName=${encodeURIComponent(o.shopName || '')}`,
      `address=${encodeURIComponent(o.address || '')}`
    ];
    wx.navigateTo({
      url: `/pages/technician/edit-booking-time/index?${params.join('&')}`
    });
  },

  // ---------- 编辑服务项目 ----------
  openServiceEdit() {
    if (this._rawOrder && ['pending_quote', 'pending_agree'].includes(this._rawOrder.status)) return this.openQuote();
    if (this._rawOrder && ['pending_confirm', 'pending_shop'].includes(this._rawOrder.status)) return wx.showToast({ title: '报价已确认，仅可编辑预约时间', icon: 'none' });
    if (this.data.quickBooking) return;
    var o = this.data.order;
    if (!o) return;
    // 统计当前预约中每个服务的数量
    var lineCounts = {};
    (o.serviceLines || []).forEach(function(line) {
      var key = line.servicePublicIdSnapshot || line.name;
      lineCounts[key] = (lineCounts[key] || 0) + 1;
    });
    // 构建全部服务列表，标记当前数量
    var allServices = (this.data.quoteServices || []).map(function(s) {
      var key = s.publicId || String(s.id);
      return {
        id: s.id,
        publicId: s.publicId || '',
        name: s.name,
        price: Number(s.price || 0),
        priceFen: Math.round(Number(s.price || 0) * 100),
        durationMinutes: Number(s.durationMinutes || 0),
        quantity: lineCounts[key] || lineCounts[s.name] || 0
      };
    });
    this._recalcServiceEdit(allServices);
    this.setData({ showServiceEdit: true, editAllServices: allServices });
  },
  closeServiceEdit() { this.setData({ showServiceEdit: false }); },

  svcIncrement(e) {
    var id = e.currentTarget.dataset.id;
    var list = this.data.editAllServices.map(function(s) {
      if (String(s.id) === String(id)) return Object.assign({}, s, { quantity: s.quantity + 1 });
      return s;
    });
    this._recalcServiceEdit(list);
    this.setData({ editAllServices: list });
  },

  svcDecrement(e) {
    var id = e.currentTarget.dataset.id;
    var list = this.data.editAllServices.map(function(s) {
      if (String(s.id) === String(id) && s.quantity > 0) return Object.assign({}, s, { quantity: s.quantity - 1 });
      return s;
    });
    this._recalcServiceEdit(list);
    this.setData({ editAllServices: list });
  },

  _recalcServiceEdit(list) {
    var subtotal = 0, duration = 0;
    list.forEach(function(s) {
      if (s.quantity > 0) {
        subtotal += s.priceFen * s.quantity;
        duration += s.durationMinutes * s.quantity;
      }
    });
    this.setData({ editSubtotalFen: subtotal, editTotalDuration: duration });
  },

  async submitServiceEdit() {
    if (this.data.serviceEditSubmitting) return;
    var services = [];
    this.data.editAllServices.forEach(function(s) {
      for (var i = 0; i < s.quantity; i++) {
        services.push({ servicePublicId: s.publicId || String(s.id), quantity: 1 });
      }
    });
    if (services.length === 0) return wx.showToast({ title: '请至少选择一项服务', icon: 'none' });
    this.setData({ serviceEditSubmitting: true });
    wx.showLoading({ title: '保存中...' });
    try {
      // 通过 review 端点更新服务组合（仅限 custom/legacy 类型且为 pending_quote/pending_agree 状态）
      var o = this.data.order;
      var canUseReview = (o.bookingType === 'custom' || o.bookingType === 'legacy') &&
        (o.status === 'pending_quote' || o.status === 'pending_agree');
      if (canUseReview) {
        await api.technician.orders.quote(this.orderId, { services: services });
      } else {
        // 其他状态/类型：通过 update 端点更新价格
        await api.technician.orders.update(this.orderId, { price: Math.round(this.data.editSubtotalFen / 100) });
      }
      wx.hideLoading();
      wx.showToast({ title: '服务已更新', icon: 'success' });
      this.setData({ showServiceEdit: false });
      this.loadOrder();
    } catch(err) {
      wx.hideLoading();
      wx.showToast({ title: err.message || '保存失败', icon: 'none' });
    } finally {
      this.setData({ serviceEditSubmitting: false });
    }
  },

  // ---------- 取消 ----------
  openCancel() { this.setData({ showCancel: true, cancelReason: '', cancelRefundDeposit: null }); },
  closeCancel() { this.setData({ showCancel: false }); },
  onCancelReasonInput(e) { this.setData({ cancelReason: e.detail.value }); },
  onPickReason(e) {
    this.setData({ cancelReason: e.currentTarget.dataset.reason });
  },
  onPickRefundDeposit(e) {
    this.setData({ cancelRefundDeposit: e.currentTarget.dataset.value === 'true' });
  },

  async submitCancel() {
    if (this.data.submitting) return;
    if (this.data.order.depositPaid && this.data.cancelRefundDeposit == null) {
      return wx.showToast({ title: '请选择是否退还定金', icon: 'none' });
    }
    this.setData({ submitting: true });
    try {
      await api.technician.orders.cancel(this.orderId, {
        reason: this.data.cancelReason || undefined,
        refundDeposit: this.data.order.depositPaid ? this.data.cancelRefundDeposit : undefined
      });
      this.setData({ submitting: false, showCancel: false });
      wx.showToast({ title: '预约已取消', icon: 'success' });
      this.loadOrder();
    } catch (err) {
      this.setData({ submitting: false });
      wx.showToast({ title: err.message || '取消失败', icon: 'none' });
    }
  }
});
