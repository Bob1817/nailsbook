const uiColors = require('../../../utils/colors');
const api = require('../../../services/api');
const { openTechnicianWechatContact } = require('../../../utils/contact-helper');
const location = require('../utils/location');
const { normalizeSourceWorkSummary } = require('../../../utils/normalize-work');
const { parseDate, formatClock, formatBookingDate, formatMoney } = require('../../../utils/format');
const { resolveOrderPresentation, getStatusLabel, getStatusTone } = require('../../../utils/order');
const { requestBookingReminder } = require('../../../utils/wechat-subscription');
const { resolveActionLayout } = require('../utils/action-layout-resolver');

const STATUS_DESC = {
  pending_quote: '美甲师正在为你准备报价，请稍候',
  pending_agree: '美甲师已报价，请确认是否接受',
  pending_client_confirm: '请确认本次预约信息',
  pending_confirm: '你已同意报价，等待美甲师确认排期',
  pending_shop: '已确认排期，请按时到店',
  in_progress: '服务进行中',
  completed: '服务已完成，期待再次为你服务',
  cancelled: '预约已取消'
};

const CANCELLABLE = ['pending_quote','pending_agree','pending_confirm','pending_shop'];
const EDITABLE = ['pending_quote','pending_agree','pending_confirm'];
const REJECT_REASONS = ['价格超出预算','时间不合适','想换个款式','其他'];
const TIME_SLOTS = ['09:00','09:30','10:00','10:30','11:00','11:30','13:00','13:30','14:00','14:30','15:00','15:30','16:00','16:30','17:00','17:30','18:00','18:30','19:00','19:30','20:00','20:30'];

function timeToMin(t) { var p = t.split(':'); return parseInt(p[0]) * 60 + parseInt(p[1]); }

function actionsForStatus(order) {
  const list = [];
  const s = order.status;
  if (s === 'pending_agree') {
    list.push({ key:'reject', label:'拒绝报价', style:'action-ghost', priority: 2 });
    list.push({ key:'agree', label:'同意报价', style:'action-primary', priority: 1 });
    list.push({ key:'edit', label:'修改预约', style:'action-ghost', priority: 3 });
    list.push({ key:'cancel', label:'取消预约', style:'action-danger', priority: 4 });
    return list;
  }
  if (EDITABLE.indexOf(s) >= 0) list.push({ key:'edit', label:'修改预约', style:'action-ghost', priority: 1 });
  if (s === 'pending_shop') {
    list.push({ key:'reschedule', label:'沟通改期', style:'action-ghost', priority: 1 });
  }
  if (CANCELLABLE.indexOf(s) >= 0) list.push({ key:'cancel', label:'取消预约', style:'action-danger', priority: 2 });
  if (s === 'completed') list.push({ key:'book_again', label:'再次预约', style:'action-primary', priority: 1 });
  return list;
}

Page({
  data: {
    order: null, orderId: '', loading: true, loadFailed: false, loadErrorText: '',
    shopLocation: null,
    shopGuidance: null,
    showReject: false, rejectReason: '', rejectReasons: REJECT_REASONS, submitting: false,
    showEdit: false, editDate: '', editTime: '', editAddresses: [], editAddressId: null, savingEdit: false,
    reviewRating: 5, reviewContent: '', reviewPhotos: [], photoUseAuthorized: false, savingReview: false,
    actionSubmitting: '',
    showActions: false
  },

  onLoad(options) {
    this.orderId = options.id;
    this.setData({ orderId: this.orderId || '' });
    if (this.orderId) this.prepareAndLoad();
    else this.setData({ loading: false, loadFailed: true, loadErrorText: '预约参数无效' });
  },
  async prepareAndLoad() {
    return this.loadOrder();
  },
  openServiceRecord() {
    if (!this.data.order || this.data.order.status !== 'completed') return;
    wx.navigateTo({ url: '/pages/client/beauty-archive/index?orderId=' + encodeURIComponent(this.orderId) });
  },
  onShow() { if (this.orderId && !this.data.loading) this.loadOrder(); },
  onPullDownRefresh() { this.loadOrder().finally(() => wx.stopPullDownRefresh()); },

  async loadOrder() {
    if (this._loadingOrder || !this.orderId) return;
    this._loadingOrder = true;
    this.setData({ loading: true, loadFailed: false, loadErrorText: '' });
    try {
      const raw = await api.client.orders.detail(this.orderId);
      let sourceWork = raw.sourceWork || null;
      const sourceWorkId = raw.sourceWorkId || (sourceWork && sourceWork.id);
      if (sourceWorkId && (!sourceWork || !normalizeSourceWorkSummary(sourceWork)._priceFen)) {
        try { sourceWork = await api.client.works.detail(sourceWorkId); } catch (e) {}
      }
      sourceWork = normalizeSourceWorkSummary(sourceWork);
      const isShop = raw.serviceType === 'shop' || raw.serviceType === '到店美甲';
      let address = '';
      if (typeof raw.address === 'string') address = raw.address;
      else if (raw.address) { const a = raw.address; address = `${a.province||''}${a.city||''}${a.district||''}${a.detail||a.detailAddress||''}`; }
      else if (raw.clientAddress) { const a = raw.clientAddress; address = `${a.province||''}${a.city||''}${a.district||''}${a.detailAddress||''}`; }
      const start = parseDate(raw.startTime), end = parseDate(raw.endTime);
      const durationMinutes = start && end ? Math.round((end.getTime()-start.getTime())/60000) : 0;
      const price = raw.quotePrice || raw.price || 0;
      const serviceSubtotalFen = Number(raw.serviceSubtotalFen || 0);
      const finalPriceFen = raw.finalPriceFen == null ? Math.round(price * 100) : Number(raw.finalPriceFen);
      const priceDifferenceFen = finalPriceFen - serviceSubtotalFen;
      const workPriceFen = sourceWork && sourceWork.standardPriceFen ? Number(sourceWork.standardPriceFen) : 0;
      const hasTechnicianQuote = !!raw.quotedAt;
      const depositAmount = raw.depositAmount || 0;
      const depositPaid = !!raw.isDepositPaid;
      const pres = resolveOrderPresentation({ serviceType: isShop ? 'shop' : 'home', address });
      const order = {
        id: raw.id, orderNo: raw.orderNo, status: raw.status, address,
        bookingPhase: raw.bookingPhase || 'application', bookingType: raw.bookingType || 'legacy',
        serviceName: raw.customTitle || raw.customServiceRequest?.title || raw.designRequest?.title || '预约服务',
        remark: raw.remark || raw.note || '', durationMinutes, price, depositAmount, depositPaid,
        techName: raw.technician?.name || '美甲师', techAvatar: raw.technician?.avatarUrl || '',
        techPhone: raw.technician?.phone || '',
        techWechat: raw.technician?.socialMedia?.wechat || raw.technician?.wechat || '',
        techId: raw.technician?.id || raw.technicianId,
        startTime: raw.startTime, endTime: raw.endTime, durationPending: raw.durationPending === true,
        shopName: raw.shopAddress?.name || '',
        _isShop: isShop, _statusLabel: getStatusLabel(raw.status, 'client'), _statusTone: getStatusTone(raw.status),
        _statusDesc: STATUS_DESC[raw.status] || '', _typeLabel: pres.typeLabel,
        _dateLabel: formatBookingDate(raw.startTime),
        _timeRange: start && end ? `${formatClock(raw.startTime)} - ${formatClock(raw.endTime)}` : formatClock(raw.startTime),
        _priceText: price ? formatMoney(price) : '待报价',
        _actualAmountText: formatMoney(raw.actualAmount == null ? price : Number(raw.actualAmount)),
        _showPriceCard: price > 0 || depositAmount > 0, _actions: null,
        review: raw.review || null,
        sourceWork,
        quoteVersion: raw.quoteVersion || 0,
        acceptedProposal: raw.acceptedProposal,
        pricingDetails: raw.pricingDetails,
        serviceLines: raw.serviceLines || [],
        serviceSubtotalFen,
        homeServiceFeeFen:raw.homeServiceFeeFen || 0, homeServiceDistanceKm:raw.homeServiceDistanceKm,
        discountAmountFen: Number(raw.discountAmountFen || 0),
        finalPriceFen,
        priceDifferenceFen,
        workPriceFen,
        hasTechnicianQuote,
        priceLabel: hasTechnicianQuote ? '最终报价' : (raw.bookingType === 'work' ? '作品报价' : raw.bookingType === 'standard' ? '组合价格' : '待报价'),
        servicePriceSuperseded: finalPriceFen > 0 && finalPriceFen !== serviceSubtotalFen,
        workPriceSuperseded: hasTechnicianQuote && workPriceFen > 0 && finalPriceFen !== workPriceFen,
        _depositText: depositPaid && depositAmount > 0 ? `已支付定金 ¥${depositAmount}` : (depositAmount > 0 ? `待收定金 ¥${depositAmount}` : '无需定金')
      };
      const rawActions = actionsForStatus(order);
      const actionLayout = resolveActionLayout(rawActions);
      order._actions = rawActions;
      order._visibleActions = actionLayout.visibleActions;
      order._overflowActions = actionLayout.overflowActions;
      order._hasMoreActions = actionLayout.hasMore;

      // 店铺订单：拉取美甲师公开信息，获取坐标、营业时间、电话与指引
      let shopLocation = null;
      let shopGuidance = null;
      let matchedShopInfo = null;
      if (order.techId && isShop) {
        try {
          const publicGuidance = await api.public.artists.shopGuidance(order.techId, { address: order.address || '' });
          const matchedShop = location.matchingShop([publicGuidance.shop || {}], order.address) || publicGuidance.shop || {};
          matchedShopInfo = matchedShop;
          order.shopName = matchedShop.name || order.shopName || '';
          if (matchedShop.latitude && matchedShop.longitude) {
              shopLocation = {
                latitude: parseFloat(matchedShop.latitude),
                longitude: parseFloat(matchedShop.longitude),
                name: matchedShop.name || order.techName,
                address: order.address
              };
          }
          shopGuidance = publicGuidance.guidance || null;
        } catch(e) { /* non-critical */ }
      }

      if ((!shopLocation || !matchedShopInfo || !matchedShopInfo.businessHours) && order.techId && isShop) {
        try {
          const result = await api.public.artists.detail(order.techId);
          const artistDetail = result.artist || result || {};
          const matched = location.matchingShop(artistDetail.shopAddresses, order.address);
          if (matched) {
            matchedShopInfo = { ...(matchedShopInfo || {}), ...matched };
            if (!order.shopName && matched.name) order.shopName = matched.name;
            if (!shopLocation && location.coordinates(matched)) shopLocation = { ...location.coordinates(matched), name:matched.name, address:order.address };
          }
          if (!order.techWechat && artistDetail.socialMedia && artistDetail.socialMedia.wechat) {
            order.techWechat = artistDetail.socialMedia.wechat;
          }
        } catch (_) { /* 缺少地图坐标时保留地址复制入口 */ }
      }

      const artistCard = {
        id: order.techId,
        name: order.techName,
        avatarUrl: order.techAvatar,
        phone: order.techPhone,
        wechat: order.techWechat
      };
      const shopCard = {
        name: order._isShop ? (order.shopName || '预约门店') : '上门服务',
        address: order.address,
        businessHours: (matchedShopInfo && matchedShopInfo.businessHours) || null,
        phone: (matchedShopInfo && matchedShopInfo.phone) || order.techPhone || '',
        wechat: order.techWechat || '',
        hasGuidance: Boolean(order._isShop && shopGuidance && shopGuidance.enabled),
        guidance: shopGuidance,
        hasShopPage: Boolean(order._isShop && order.shopName && order.techId)
      };

      this.setData({
        order, artistCard, shopCard, loading: false, loadFailed: false,
        shopLocation, shopGuidance,
        reviewRating: raw.review ? raw.review.rating : 5,
        reviewContent: raw.review ? raw.review.content : '',
        reviewPhotos: raw.review ? (raw.review.photos || []) : [],
        photoUseAuthorized: raw.review ? !!raw.review.photoUseAuthorized : false
      });
    } catch (err) {
      this.setData({ loading: false, loadFailed: true, loadErrorText: '预约暂时无法加载' });
    } finally {
      this._loadingOrder = false;
    }
  },

  onAction(e) {
    const isMore = e.currentTarget.dataset.isMore === 'true' || e.currentTarget.dataset.isMore === true || e.currentTarget.dataset.key === '__more__';
    if (isMore) {
      this.openActionsSheet();
      return;
    }
    const key = e.currentTarget.dataset.key;
    this.handleAction(key);
  },

  handleAction(key) {
    if (this.data.actionSubmitting) return;
    this.setData({ showActions: false });
    if (key === 'agree') return this.agreeQuote();
    if (key === 'reject') return this.openReject();
    if (key === 'cancel') return this.cancelOrder();
    if (key === 'edit') return this.openEdit();
    if (key === 'reschedule') return this.contactForReschedule();
    if (key === 'book_again') return this.bookAgain();
  },

  bookAgain() {
    const o = this.data.order;
    const techId = o && (o.techId || (o.technician && o.technician.id));
    const orderId = o && o.id;
    const query = [
      techId ? `techId=${techId}` : '',
      orderId ? `sourceOrderId=${orderId}` : ''
    ].filter(Boolean).join('&');
    wx.navigateTo({ url: `/pages/client/create-order/index${query ? `?${query}` : ''}` });
  },

  contactForReschedule() {
    const o = this.data.order;
    if (!o || !o.techId) {
      wx.showToast({ title: '美甲师信息不完整', icon: 'none' });
      return;
    }
    wx.showModal({
      title: '协商改期',
      content: '当前排期已确认。如需调整时间，请微信联系美甲师沟通，美甲师可直接在端内为你修改预约时间。',
      confirmText: '微信沟通',
      cancelText: '返回',
      success: (res) => {
        if (res.confirm) {
          openTechnicianWechatContact({
            name: o.techName || '美甲师',
            phone: o.techPhone,
            wechat: o.techWechat
          });
        }
      }
    });
  },

  openActionsSheet() {
    if (this.data.actionSubmitting) return;
    this.setData({ showActions: true });
  },

  closeActions() {
    this.setData({ showActions: false });
  },

  callTech() {
    const phone = this.data.order?.techPhone;
    if (!phone) { wx.showToast({ title: '暂无电话', icon: 'none' }); return; }
    wx.makePhoneCall({ phoneNumber: String(phone) });
  },

  viewArtist() {
    const id = this.data.order?.techId;
    if (id) wx.navigateTo({ url: `/pages/client/artist-home/index?id=${id}` });
  },

  goChat() {
    const o = this.data.order;
    if (!o?.techId) return;
    openTechnicianWechatContact({
      name: o.techName || '美甲师',
      phone: o.techPhone,
      wechat: o.techWechat
    });
  },

  copyAddress() {
    const addr = this.data.order?.address;
    if (addr) wx.setClipboardData({ data: addr, success: () => wx.showToast({ title: '已复制', icon: 'success' }) });
  },

  navigateToShop() {
    location.openLocation(this.data.shopLocation || { address:this.data.order && this.data.order.address, name:'服务地点' });
  },

  openShopHome() {
    const o = this.data.order;
    if (!o?.techId || !o.shopName) return;
    wx.navigateTo({
      url: `/pages/client/shop-guidance/index?view=shop&techId=${encodeURIComponent(o.techId)}&shopName=${encodeURIComponent(o.shopName)}&address=${encodeURIComponent(o.address || '')}`
    });
  },

  openShopGuidance() {
    const o = this.data.order;
    if (!o?.techId) return;
    wx.navigateTo({
      url: `/pages/client/shop-guidance/index?techId=${o.techId}&shopName=${encodeURIComponent(o.shopName || '')}&address=${encodeURIComponent(o.address || '')}`
    });
  },

  viewSourceWork() {
    const sourceWork = this.data.order?.sourceWork;
    if (!sourceWork?.id) return;
    wx.navigateTo({ url: `/pages/client/work-detail/index?id=${sourceWork.id}` });
  },

  selectReviewRating(e) { this.setData({ reviewRating: Number(e.currentTarget.dataset.rating) }); },
  onReviewInput(e) { this.setData({ reviewContent: e.detail.value }); },
  onPhotoAuthorizationChange(e) { this.setData({ photoUseAuthorized: e.detail.value }); },
  chooseReviewPhotos() {
    const remaining = 6 - this.data.reviewPhotos.length;
    if (remaining <= 0) return wx.showToast({ title: '最多上传6张照片', icon: 'none' });
    wx.chooseMedia({
      count: remaining, mediaType: ['image'], sourceType: ['album', 'camera'],
      success: async (res) => {
        wx.showLoading({ title: '上传中...' });
        try {
          const urls = [];
          for (const file of res.tempFiles) {
            const uploaded = await api.upload.image(file.tempFilePath, 'client');
            urls.push(uploaded.url);
          }
          this.setData({ reviewPhotos: this.data.reviewPhotos.concat(urls) });
        } catch (err) { wx.showToast({ title: '照片上传失败', icon: 'none' }); }
        finally { wx.hideLoading(); }
      }
    });
  },
  removeReviewPhoto(e) {
    const index = Number(e.currentTarget.dataset.index);
    this.setData({ reviewPhotos: this.data.reviewPhotos.filter((_, i) => i !== index) });
  },
  async saveReview() {
    if (this.data.savingReview) return;
    this.setData({ savingReview: true });
    try {
      await api.client.orders.saveReview(this.orderId, {
        rating: this.data.reviewRating,
        content: this.data.reviewContent.trim(),
        photos: this.data.reviewPhotos,
        photoUseAuthorized: this.data.photoUseAuthorized
      });
      wx.showToast({ title: this.data.order.review ? '评价已更新' : '感谢你的评价', icon: 'success' });
      this.loadOrder();
    } catch (err) { wx.showToast({ title: err.message || '评价保存失败', icon: 'none' }); }
    finally { this.setData({ savingReview: false }); }
  },

  // ---- 同意报价 ----
  async agreeQuote() {
    const r = await wx.showModal({ title: '同意报价', content: `确认接受报价 ${this.data.order._priceText}？实际付款由你与门店线下完成。`, confirmText: '同意' });
    if (!r.confirm) return;
    if (this.data.actionSubmitting) return;
    this.setData({ actionSubmitting: 'agree' });
    await requestBookingReminder('client', {}, ['bookingEvent']);
    try {
      wx.showLoading({ title: '处理中...' });
      await api.client.orders.acceptQuote(this.orderId, 0, this.data.order.quoteVersion);
      wx.hideLoading(); wx.showToast({ title: '已同意报价', icon: 'success' });
      this.loadOrder();
    } catch (err) { wx.hideLoading(); wx.showToast({ title: err.message || '操作失败', icon: 'none' }); }
    finally { this.setData({ actionSubmitting: '' }); }
  },

  // ---- 拒绝报价 ----
  openReject() { this.setData({ showReject: true, rejectReason: '' }); },
  closeReject() { this.setData({ showReject: false }); },
  onRejectReasonInput(e) { this.setData({ rejectReason: e.detail.value }); },
  onPickReason(e) { this.setData({ rejectReason: e.currentTarget.dataset.reason }); },
  async submitReject() {
    if (this.data.submitting) return;
    this.setData({ submitting: true });
    try {
      await api.client.orders.rejectQuote(this.orderId, this.data.rejectReason || '用户拒绝', this.data.order.quoteVersion);
      this.setData({ submitting: false, showReject: false });
      wx.showToast({ title: '已拒绝报价', icon: 'success' }); this.loadOrder();
    } catch (err) { this.setData({ submitting: false }); wx.showToast({ title: err.message || '操作失败', icon: 'none' }); }
  },

  // ---- 取消 ----
  async cancelOrder() {
    const o = this.data.order || {};
    const hasPaidDeposit = (Number(o.depositAmount) > 0) && o.depositPaid;
    const content = hasPaidDeposit
      ? `确定要取消这个预约吗？包含已付定金 ¥${o.depositAmount}。取消后请与美甲师线下沟通退款或抵扣。`
      : '确定要取消这个预约吗？取消后预约档期将被释放。';
    const r = await wx.showModal({
      title: '取消预约',
      content,
      confirmText: '确认取消',
      confirmColor: uiColors.danger
    });
    if (!r.confirm) return;
    this.setData({ actionSubmitting: 'cancel' });
    try {
      wx.showLoading({ title: '处理中...' });
      await api.client.orders.cancel(this.orderId);
      wx.hideLoading(); wx.showToast({ title: '预约已取消', icon: 'success' }); this.loadOrder();
    } catch (err) { wx.hideLoading(); wx.showToast({ title: err.message || '操作失败', icon: 'none' }); }
    finally { this.setData({ actionSubmitting: '' }); }
  },

  // ---- 编辑预约 ----
  async openEdit() {
    const o = this.data.order;
    const d = new Date(o.startTime);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const timeStr = formatClock(o.startTime);
    this.setData({ showEdit: true, editDate: dateStr, editTime: timeStr, editAddressId: null });
    if (o._isShop) return;
    try {
      const res = await api.client.addresses.list();
      const addrs = res.list || res.data || res || [];
      this.setData({ editAddresses: addrs, editAddressId: addrs.find(a => a.isDefault)?.id || addrs[0]?.id || null });
    } catch(e) {}
  },
  closeEdit() { this.setData({ showEdit: false }); },
  onEditTimeChange(e) {
    var detail = e.detail;
    this.setData({ editDate: detail.serviceDate, editTime: detail.startTime });
  },
  onEditAddressSelect(e) { this.setData({ editAddressId: e.currentTarget.dataset.id }); },
  async saveEdit() {
    if (this.data.savingEdit) return;
    const { editDate, editTime, editAddressId } = this.data;
    if (!editDate) { wx.showToast({ title: '请选择日期', icon: 'none' }); return; }
    if (!editTime) { wx.showToast({ title: '请选择时间', icon: 'none' }); return; }
    this.setData({ savingEdit: true });
    wx.showLoading({ title: '保存中...' });
    try {
      await api.client.orders.update(this.orderId, {
        serviceDate: editDate, startTime: editTime,
        addressId: editAddressId || undefined
      });
      wx.hideLoading(); wx.showToast({ title: '修改成功', icon: 'success' });
      this.setData({ showEdit: false }); this.loadOrder();
    } catch (err) {
      wx.hideLoading(); wx.showToast({ title: err.message || '修改失败', icon: 'none' });
    } finally { this.setData({ savingEdit: false }); }
  }
});
