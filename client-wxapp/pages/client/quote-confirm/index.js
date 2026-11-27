const shareAuth = require('../../../utils/share-auth-flow');
const api = require('../../../services/api');
const { parseWorkScene } = require('../../../utils/work-share-scene');
const { buildClientLoginUrl } = require('../../../utils/artist-navigation');
const { goHome: goEntryHome } = require('../../../utils/entry-navigation');
const { requestBookingReminder } = require('../../../utils/wechat-subscription');
function publicAssetUrl(url) {
  if (!url || /^https?:\/\//.test(url)) return url || '';
  let baseUrl = 'https://api.lunails.cn';
  try {
    const app = getApp();
    baseUrl = (app && app.globalData && app.globalData.apiBaseUrl) || baseUrl;
  } catch (e) {}
  return `${baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
}
function pad(n) { return String(n).padStart(2, '0'); }
function formatDateTime(value) { if (!value) return ''; const d = new Date(value); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function phoneMask(value) { const phone = String(value || ''); return phone.length === 11 ? `${phone.slice(0, 3)}****${phone.slice(-4)}` : phone; }
function normalizeCity(name) { return name && typeof name === 'string' ? name.trim().replace(/(市|特别行政区|地区|盟|自治州)$/, '') : ''; }
function getCityHint(techCity, address) {
  techCity = techCity || '';
  const addrCity = (address && address.city) || '';
  const normTech = normalizeCity(techCity);
  const normAddr = normalizeCity(addrCity);
  if (!addrCity) {
    return {
      isCrossCity: false, isSameCity: false,
      hintText: techCity ? `服务范围：限 ${techCity} 及周边，具体路程与时间由美甲师沟通确认` : '上门美甲服务范围及路程由美甲师沟通确认'
    };
  }
  if (normTech && normAddr) {
    if (normTech === normAddr) return { isCrossCity: false, isSameCity: true, hintText: `同城上门 · 美甲师常驻 ${techCity}，路程费用由美甲师沟通确认` };
    return { isCrossCity: true, isSameCity: false, hintText: `跨城提醒：当前地址（${addrCity}）与美甲师常驻城市（${techCity}）不一致，请提前确认是否支持跨城上门及路程费用` };
  }
  return { isCrossCity: false, isSameCity: false, hintText: `已选择 ${addrCity} · 请与美甲师确认是否支持该区域上门` };
}
const invitationMessages = [
  { title: '让喜欢，落在指尖。', subtitle: '愿这次相见，为日常添上一点精致与愉悦。' },
  { title: '今天也值得被认真装点。', subtitle: '把喜欢的灵感，慢慢做成适合你的样子。' },
  { title: '为自己，留一段闪光的时间。', subtitle: '期待与你一起完成这一次专属创作。' },
  { title: '愿你的每一次选择，都更像自己。', subtitle: '从这一刻开始，期待一场关于美的相见。' },
  { title: '把日常，过得更有光。', subtitle: '一双精心完成的指尖，也是一份温柔的自我表达。' }
];
function stableIndex(value, length) {
  let hash = 0;
  for (const char of String(value || '')) hash = ((hash * 31) + char.charCodeAt(0)) >>> 0;
  return length ? hash % length : 0;
}
function buildInvitation(quote) {
  const order = quote && quote.order ? quote.order : {};
  const seed = order.orderNo || quote.quoteNo || '';
  const message = invitationMessages[stableIndex(seed, invitationMessages.length)];
  const start = order.startTime ? new Date(order.startTime) : null;
  const validStart = start && !Number.isNaN(start.getTime());
  return {
    ...message,
    heroImage: '',
    date: validStart ? `${start.getMonth() + 1}月${start.getDate()}日` : '',
    weekday: validStart ? ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][start.getDay()] : '',
    time: validStart ? `${pad(start.getHours())}:${pad(start.getMinutes())}` : '',
    amount: (Number(quote.finalPriceFen || 0) / 100).toFixed(2).replace(/\.00$/, '')
  };
}
Page({
  data: { loading: true, submitting: false, quote: null, owner: false, isOtherTechnician: false, needsOwnerLogin: false, isClientLoggedIn: false, serviceDate: '', startTime: '', timeAttention: false, selectedAddress: null, selectedAddressId: 0, homeCityHint: null, homeQuote: null, homeQuoteError: '', homeQuoteLoading: false, feedbackSent: false, showReasons: false, customReason: false, reasonText: '', downloading: false, showShareConfirm: false, showShareCompletion: false, reasons: ['太贵了', '距离太远了', '最近没空', '只是问问而已', '款式还没决定', '其他原因'], client: null, invitation: null, accepted: false, booked: false, isInvalid: false, invalidReason: '', error: '', coverImage: '' },
  onLoad(options) {
    if (options.scene) {
      // 扫描报价单下载图中的小程序码进入
      const scene = parseWorkScene(options.scene) || {};
      if (scene.shareToken) options = { ...options, token: scene.shareToken };
    }
    this.token = String(options.token || '');
    this.quoteId = Number(options.id || 0);
    this.inviteCode = options.invite ? decodeURIComponent(options.invite) : '';
    this.autoAccept = options.autoAccept === '1';
    const presetDate = /^\d{4}-\d{2}-\d{2}$/.test(options.serviceDate || '') ? options.serviceDate : '';
    const presetTime = /^\d{1,2}:\d{2}$/.test(decodeURIComponent(options.startTime || '')) ? decodeURIComponent(options.startTime || '') : '';
    if (presetDate || presetTime) this.setData({ serviceDate: presetDate, startTime: presetTime });
    this.setData({ isClientLoggedIn: this.loggedIn() });
    this.load();
  },
  onShow() {
    this.setData({ isClientLoggedIn: this.loggedIn() });
    const picked = wx.getStorageSync('client_selected_address');
    if (picked && picked.id && this.data.quote && this.data.quote.serviceType === '上门美甲') {
      wx.removeStorageSync('client_selected_address');
      this.setData({ selectedAddress: picked, selectedAddressId: picked.id });
      this.updateHomeCityHint(picked);
      this.refreshHomeQuote();
    } else if (this.data.quote && this.data.quote.serviceType === '上门美甲' && this.loggedIn() && !this.data.owner && !this.data.booked) {
      this.loadDefaultAddress();
    }
  },
  onHide() {
    this._homeQuoteToken = (this._homeQuoteToken || 0) + 1;
    if (this._attentionTimer) clearTimeout(this._attentionTimer);
  },
  onUnload() {
    if (this._attentionTimer) clearTimeout(this._attentionTimer);
  },
  async load() {
    if (!this.quoteId && !/^[a-f0-9]{48}$/.test(this.token)) return this.setData({ loading: false, error: '报价链接无效' });
    try {
      let quote;
      let owner = false;
      if (this.quoteId) {
        quote = await api.technician.bookingQuotes.detail(this.quoteId);
        owner = true;
        this.token = quote.publicToken;
      } else {
        quote = this.loggedIn() ? await api.client.bookingQuotes.detail(this.token) : await api.public.bookingQuotes.detail(this.token);
        const user = wx.getStorageSync('technician_userInfo') || wx.getStorageSync('userInfo') || {};
        if (shareAuth.isTechnician() && Number(user.id) === Number(quote.technicianId)) {
          quote = await api.technician.bookingQuotes.detail(quote.id);
          owner = true;
        }
      }
      quote = this.decorateQuote(quote);
      if (quote.order) quote.order.displayTime = formatDateTime(quote.order.startTime);
      this.inviteCode = quote.invitationCode || this.inviteCode;
      const booked = quote.status === 'booked';
      let isInvalid = false;
      let invalidReason = '';
      if (!owner) {
        if (quote.status === 'declined') {
          isInvalid = true;
          invalidReason = '该报价已结束，请点击前往美甲师主页';
        } else if (quote.status === 'expired' || quote.status === 'withdrawn') {
          isInvalid = true;
          invalidReason = '该报价已失效，请点击前往美甲师主页';
        } else if (booked) {
          const isBookedClient = this.loggedIn() && quote.isMine === true;
          if (!isBookedClient) {
            isInvalid = true;
            invalidReason = this.loggedIn() ? '该报价已由其他客户预约，你可以继续查看美甲师主页' : '该报价已预约。登录后可查看是否为本人的预约。';
          }
        }
      }

      if (!owner && this.loggedIn() && quote.status === 'accepted_pending_schedule' && !quote.isMine) {
        isInvalid = true;
        invalidReason = '该报价已由其他客户确认，你可以继续查看美甲师主页';
      }
      this.setData({
        needsOwnerLogin: booked && !owner && !this.loggedIn() && !shareAuth.isTechnician(),
        isOtherTechnician: !owner && shareAuth.isTechnician(),
        isClientLoggedIn: this.loggedIn(),
        quote,
        owner,
        invitation: booked ? buildInvitation(quote) : null,
        loading: false,
        accepted: quote.status === 'accepted_pending_schedule',
        booked,
        isInvalid,
        invalidReason,
        error: ''
      });
      this.loadCover(quote);
      if (owner && !booked) wx.hideShareMenu();
      else wx.showShareMenu({ menus: ['shareAppMessage'] });
      if (isInvalid) wx.hideShareMenu();
      if (this.loggedIn() && (quote.status === 'accepted_pending_schedule' || booked)) await this.loadClient();
      if (!owner && !booked && !isInvalid && !shareAuth.isTechnician() && this.loggedIn() && quote.serviceType === '上门美甲') {
        this.updateHomeCityHint();
        await this.loadDefaultAddress();
      } else if (!owner && !booked && !isInvalid && quote.serviceType === '上门美甲') {
        this.updateHomeCityHint();
      }
      if (!isInvalid && this.autoAccept && this.loggedIn() && ['issued', 'viewed', 'accepted_pending_schedule'].includes(quote.status)) {
        this.autoAccept = false;
        if (this.data.startTime) {
          if (quote.serviceType === '上门美甲' && (!this.data.selectedAddressId || !this.data.homeQuote || this.data.homeQuoteError)) {
            if (typeof wx.pageScrollTo === 'function') wx.pageScrollTo({ selector: '#quote-address-card', duration: 240 });
            wx.showToast({ title: this.data.homeQuoteError || '请选择上门服务地址', icon: 'none' });
          } else {
            await this.completeQuoteBooking();
          }
        } else if (typeof wx.pageScrollTo === 'function') {
          wx.pageScrollTo({ selector: '#quote-time-card', duration: 240 });
        }
      }
    } catch (err) { this.setData({ loading: false, error: err.message || '报价加载失败' }); }
  },
  decorateQuote(quote) {
    const minutes = Number(quote.totalDurationMinutes || 0);
    const linesTotalFen = (quote.lines || []).reduce((sum, line) => sum + Number(line.subtotalFen || 0), 0);
    return { ...quote, avatarInitial: String(quote.technicianName || '美').slice(0, 1), priceText: (Number(quote.finalPriceFen || 0) / 100).toFixed(2), durationText: minutes % 60 === 0 ? `${minutes / 60}小时` : `${minutes}分钟`, linesTotalText: (linesTotalFen / 100).toFixed(2), discountFen: linesTotalFen - Number(quote.finalPriceFen || 0), discountText: ((linesTotalFen - Number(quote.finalPriceFen || 0)) / 100).toFixed(2), lines: (quote.lines || []).map(line => ({ ...line, priceText: (Number(line.subtotalFen || 0) / 100).toFixed(2) })) };
  },
  async loadCover(quote) {
    try {
      const res = await api.public.artists.detail(quote.technicianId);
      const artist = (res && (res.artist || res.technician || res)) || {};
      const shops = Array.isArray(artist.shopAddresses) ? artist.shopAddresses : [];
      const photosOf = (shop) => (Array.isArray(shop && shop.photos) ? shop.photos : []).filter(Boolean);
      const shop = shops.find(item => item.name && item.name === quote.shopName && photosOf(item).length)
        || shops.find(item => item.enabled !== false && photosOf(item).length)
        || shops.find(item => photosOf(item).length);
      const cover = shop ? photosOf(shop)[0] : '';
      const updateData = {};
      if (cover) {
        // 环境主图同时用于报价预览封面与已预约邀请卡背景
        updateData.coverImage = cover;
        Object.assign(updateData, { 'invitation.heroImage': cover });
      }
      if (artist.avatarUrl && (!this.data.quote || !this.data.quote.technicianAvatarUrl)) {
        updateData['quote.technicianAvatarUrl'] = artist.avatarUrl;
      }
      if (Object.keys(updateData).length) {
        this.setData(updateData);
      }
    } catch (err) { /* 封面图仅用于展示，加载失败不阻断报价预览 */ }
  },
  returnToEdit() {
    if (!this.data.owner) return;
    const pages = getCurrentPages();
    const previous = pages[pages.length - 2];
    if (previous && previous.route === 'pages/technician/quick-quote/index') return wx.navigateBack();
    wx.redirectTo({ url: `/pages/technician/quick-quote/index?quoteId=${this.data.quote.id}` });
  },
  openShareConfirm() {
    if (!this.data.owner || this.data.booked) return;
    this.setData({ showShareConfirm: true, showShareCompletion: false });
  },
  closeShareConfirm() {
    this.setData({ showShareConfirm: false });
  },
  markShareStarted() {
    // 先让原生 open-type="share" 唤起微信面板，再更新面板背后的页面状态。
    setTimeout(() => this.setData({ showShareConfirm: false, showShareCompletion: true }), 300);
  },
  closeShareCompletion() {
    this.setData({ showShareCompletion: false });
  },
  completeQuoteShare() {
    if (!this.data.owner || this.data.booked) return;
    this.setData({ showShareCompletion: false });
    wx.showToast({ title: '报价单已分享', icon: 'success', duration: 1200 });
    setTimeout(() => wx.reLaunch({ url: '/pages/technician/all-bookings/index?view=quotes' }), 1200);
  },
  openCleanPoster() {
    if (!this.data.owner || this.data.booked || this.data.isInvalid || !this.data.quote) return;
    const poster = this.selectComponent('#quote-clean-poster');
    if (poster) poster.openCleanExport();
  },
  async downloadQuote() {
    if (this.data.downloading || !this.data.quote) return;
    this.setData({ downloading: true });
    wx.showLoading({ title: '正在生成报价单', mask: true });
    try {
      const result = await api.technician.bookingQuotes.image(this.data.quote.id);
      const filePath = `${wx.env.USER_DATA_PATH}/${result.fileName || `quote-${this.data.quote.id}.png`}`;
      wx.getFileSystemManager().writeFileSync(filePath, result.imageBase64, 'base64');
      wx.hideLoading();
      this.setData({ downloading: false });
      wx.showActionSheet({
        itemList: ['下载到相册', '转发给好友'],
        success: (res) => {
          if (res.tapIndex === 0) this.saveQuoteImage(filePath);
          else this.shareQuoteImage(filePath);
        }
      });
    } catch (err) {
      wx.hideLoading();
      this.setData({ downloading: false });
      wx.showToast({ title: err.message || '报价单生成失败，请重试', icon: 'none' });
    }
  },
  async saveQuoteImage(filePath) {
    try {
      await new Promise((resolve, reject) => wx.saveImageToPhotosAlbum({ filePath, success: resolve, fail: reject }));
      wx.showToast({ title: '已下载到相册', icon: 'success' });
    } catch (err) {
      if (err && /auth|denied/i.test(String(err.errMsg || ''))) {
        wx.showModal({ title: '需要相册权限', content: '请允许保存图片到相册后重试', confirmText: '去设置', success: (res) => { if (res.confirm) wx.openSetting(); } });
      } else {
        wx.showToast({ title: '下载失败，请重试', icon: 'none' });
      }
    }
  },
  shareQuoteImage(filePath) {
    if (typeof wx.showShareImageMenu === 'function') return wx.showShareImageMenu({ path: filePath });
    this.saveQuoteImage(filePath);
  },
  async downloadInvitation() {
    if (this.data.downloading || !this.data.booked) return;
    this.setData({ downloading: true });
    wx.showLoading({ title: '正在生成邀请卡', mask: true });
    try {
      const result = await api.public.bookingQuotes.invitation(this.token);
      const filePath = `${wx.env.USER_DATA_PATH}/${result.fileName || `invitation-${this.token.slice(0, 8)}.png`}`;
      wx.getFileSystemManager().writeFileSync(filePath, result.imageBase64, 'base64');
      wx.hideLoading();
      this.setData({ downloading: false });
      wx.showActionSheet({
        itemList: ['下载到相册', '转发给好友'],
        success: (res) => {
          if (res.tapIndex === 0) this.saveQuoteImage(filePath);
          else this.shareQuoteImage(filePath);
        }
      });
    } catch (err) {
      wx.hideLoading();
      this.setData({ downloading: false });
      wx.showToast({ title: err.message || '邀请卡生成失败，请重试', icon: 'none' });
    }
  },
  viewArtist() {
    const quote = this.data.quote;
    wx.navigateTo({ url: `/pages/client/artist-home/index?id=${quote.technicianId}&invite=${encodeURIComponent(this.inviteCode)}&source=booking_quote` });
  },
  viewShop() {
    const quote = this.data.quote;
    wx.navigateTo({ url: `/pages/client/shop-guidance/index?techId=${quote.technicianId}&shopName=${encodeURIComponent(quote.shopName || '')}&address=${encodeURIComponent(quote.shopAddress || '')}` });
  },
  thinkLater() { if (!this.data.owner && !this.data.submitting) this.setData({ showReasons: true }); },
  closeReasons() { if (!this.data.submitting) this.setData({ showReasons: false, customReason: false, reasonText: '' }); },
  noop() {},
  onReasonInput(e) { this.setData({ reasonText: e.detail.value }); },
  async selectReason(e) {
    const reason = e.currentTarget.dataset.reason;
    if (this.data.submitting || !this.data.reasons.includes(reason)) return;
    if (reason === '其他原因') return this.setData({ customReason: true });
    this.setData({ submitting: true });
    try {
      await api.public.bookingQuotes.decline(this.token, reason);
      this.setData({
        showReasons: false,
        feedbackSent: true,
        isInvalid: false
      });
      wx.showToast({ title: '已记录想法，报价仍有效', icon: 'none' });
    } catch (err) { wx.showToast({ title: err.message || '提交失败，请重试', icon: 'none' }); }
    finally { this.setData({ submitting: false }); }
  },
  async submitCustomReason() {
    const reason = String(this.data.reasonText || '').trim();
    if (this.data.submitting || !reason) return;
    this.setData({ submitting: true });
    try {
      await api.public.bookingQuotes.decline(this.token, reason);
      this.setData({
        showReasons: false,
        customReason: false,
        reasonText: '',
        feedbackSent: true,
        isInvalid: false
      });
      wx.showToast({ title: '已记录想法，报价仍有效', icon: 'none' });
    } catch (err) { wx.showToast({ title: err.message || '提交失败，请重试', icon: 'none' }); }
    finally { this.setData({ submitting: false }); }
  },
  loggedIn() {
    const app = getApp();
    if ((wx.getStorageSync('role') || app.globalData.role) !== 'client') return false;
    const token = wx.getStorageSync('client_token') || app.globalData.token;
    if (!token) return false;
    // 过期登录态视为未登录：走登录跳转并保留报价回跳，避免请求层 401 清态后丢失报价上下文
    const expiresAt = typeof app.getTokenExpiresAt === 'function' ? app.getTokenExpiresAt(token) : 0;
    return !(expiresAt > 0 && expiresAt <= Date.now());
  },
  goHome() {
    goEntryHome();
  },
  focusTimeCard(message) {
    if (typeof wx.pageScrollTo === 'function') wx.pageScrollTo({ selector: '#quote-time-card', duration: 240 });
    this.setData({ timeAttention: true });
    if (this._attentionTimer) clearTimeout(this._attentionTimer);
    this._attentionTimer = setTimeout(() => this.setData({ timeAttention: false }), 650);
    if (message) wx.showToast({ title: message, icon: 'none' });
  },
  updateHomeCityHint(address) {
    const quote = this.data.quote;
    const techCity = (quote && (quote.technicianCity || quote.technicianServiceArea)) || '';
    const addr = address !== undefined ? address : this.data.selectedAddress;
    this.setData({ homeCityHint: getCityHint(techCity, addr) });
  },
  onBookingTimeChange(e) {
    const detail = e.detail || {};
    this.setData({ serviceDate: detail.serviceDate || '', startTime: detail.startTime || '', timeAttention: false });
  },
  chooseAddress() {
    wx.navigateTo({ url: '/pages/client/addresses/index?mode=select' });
  },
  editSelectedAddress() {
    if (!this.data.selectedAddressId) return;
    wx.navigateTo({ url: '/pages/client/address-edit/index?id=' + this.data.selectedAddressId + '&requireLocation=1&select=1' });
  },
  async loadDefaultAddress() {
    const quote = this.data.quote;
    if (!quote || quote.serviceType !== '上门美甲' || !this.loggedIn()) return;
    try {
      const res = await api.client.addresses.list();
      const list = res.list || res.data || res || [];
      const def = list.find(a => String(a.id) === String(this.data.selectedAddressId)) || (list.length === 1 ? list[0] : null);
      if (def) this.setData({ selectedAddress: def, selectedAddressId: def.id });
      else this.setData({ selectedAddress: null, selectedAddressId: 0 });
      this.updateHomeCityHint(def);
      await this.refreshHomeQuote();
    } catch (e) {
      this.setData({ homeQuote: null, homeQuoteError: '地址加载失败，请重新选择' });
    }
  },
  async refreshHomeQuote() {
    const token = (this._homeQuoteToken || 0) + 1;
    this._homeQuoteToken = token;
    this.setData({ homeQuote: null, homeQuoteError: '', homeQuoteLoading: false });
    const quote = this.data.quote;
    if (!quote || quote.serviceType !== '上门美甲' || !this.data.selectedAddressId) return;
    this.setData({ homeQuoteLoading: true });
    try {
      const result = await api.client.orders.homeServiceQuote(quote.technicianId, this.data.selectedAddressId);
      if (token === this._homeQuoteToken) {
        this.setData({
          homeQuote: {
            ...result,
            feeText: (result.feeFen / 100).toFixed(2),
            totalText: ((quote.finalPriceFen + result.feeFen) / 100).toFixed(2)
          }
        });
      }
    } catch (err) {
      if (token === this._homeQuoteToken) this.setData({ homeQuoteError: err.message || '上门费计算失败' });
    } finally {
      if (token === this._homeQuoteToken) this.setData({ homeQuoteLoading: false });
    }
  },
  loginForQuote() {
    if (shareAuth.isTechnician()) return shareAuth.explainClientOnly();
    const target = `/pages/client/quote-confirm/index?token=${this.token}`;
    wx.navigateTo({ url: buildClientLoginUrl(target, { inviteCode: this.inviteCode, source: 'booking_quote', quickBookingTechId: this.data.quote && this.data.quote.technicianId }) });
  },
  goBooking() {
    if (this.data.owner || this.data.submitting) return;
    if (shareAuth.isTechnician()) return shareAuth.explainClientOnly();
    if (!this.loggedIn()) return this.accept();
    if (!this.data.quote || !this.data.quote.canSchedule) return wx.showToast({ title: '该报价不可预约，请刷新后查看', icon: 'none' });
    if (this.data.startTime) return this.completeQuoteBooking();
    if (typeof wx.pageScrollTo === 'function') wx.pageScrollTo({ selector: '#quote-time-card', duration: 240 });
    wx.showToast({ title: '请先选择预约日期和时间', icon: 'none' });
  },
  async loadClient() {
    if (this.data.client) return this.data.client;
    const result = await api.auth.getUserInfo('client');
    const client = result.client || result;
    const decorated = { ...client, displayName: client.nickname || client.phone || '客户', phoneText: phoneMask(client.phone) };
    this.setData({ client: decorated });
    return decorated;
  },
  async accept() {
    if (this.data.owner || this.data.submitting) return;
    if (shareAuth.isTechnician()) return shareAuth.explainClientOnly();
    if (!this.data.startTime) {
      this.focusTimeCard('请先选择预约日期和时间');
      return;
    }
    if (!this.loggedIn()) {
      const launch = typeof wx.getLaunchOptionsSync === 'function' ? wx.getLaunchOptionsSync() : {};
      if (launch && launch.scene === 1154) {
        wx.showModal({ title: '进入小程序预约', content: '请点击页面底部“前往小程序”，进入后选择时间即可完成绑定与预约。', showCancel: false });
        return;
      }
      const path = `/pages/client/quote-confirm/index?token=${this.token}${this.inviteCode ? `&invite=${encodeURIComponent(this.inviteCode)}` : ''}&serviceDate=${encodeURIComponent(this.data.serviceDate)}&startTime=${encodeURIComponent(this.data.startTime)}&autoAccept=1`;
      const loginUrl = buildClientLoginUrl(path, {
        inviteCode: this.inviteCode,
        source: 'booking_quote',
        quickBookingTechId: this.data.quote && this.data.quote.technicianId
      });
      // navigateTo 失败（如页面栈异常）时用 reLaunch 兜底，确保登录页总能唤起
      return wx.navigateTo({ url: loginUrl, fail: () => wx.reLaunch({ url: loginUrl }) });
    }
    await this.completeQuoteBooking();
  },
  async completeQuoteBooking() {
    const currentQuote = this.data.quote;
    if (!currentQuote || this.data.owner || this.data.submitting) return;
    if (!this.data.startTime) {
      this.focusTimeCard('请先选择预约日期和时间');
      return;
    }
    if (currentQuote.serviceType === '上门美甲' && (!this.data.selectedAddressId || !this.data.homeQuote || this.data.homeQuoteLoading || this.data.homeQuoteError)) {
      if (typeof wx.pageScrollTo === 'function') wx.pageScrollTo({ selector: '#quote-address-card', duration: 240 });
      wx.showToast({ title: this.data.homeQuoteError || '请先选择上门服务地址', icon: 'none' });
      return;
    }
    this.setData({ submitting: true });
    try {
      await requestBookingReminder('client', {}, ['bookingEvent']).catch(() => {});
      let activeQuote = currentQuote;
      const techId = Number(currentQuote.technicianId);
      const inviteCode = this.inviteCode || currentQuote.invitationCode || '';
      const bindings = wx.getStorageSync('client_bindings') || [];
      const isBound = bindings.some((b) => Number((b.technician && b.technician.id) || b.techId || b.technicianId || b.id) === techId);
      if (activeQuote.status !== 'accepted_pending_schedule') {
        activeQuote = await api.client.bookingQuotes.accept(this.token);
      } else if (!isBound && techId && inviteCode && api.client.profile && api.client.profile.bindQuickBooking) {
        await api.client.profile.bindQuickBooking(techId, inviteCode).catch(() => {});
      }
      try {
        const profile = await api.auth.getUserInfo('client');
        shareAuth.cacheBindings(profile);
      } catch (_) {}
      await api.client.bookingQuotes.book(this.token, {
        expectedHomeServiceFeeFen: this.data.homeQuote ? this.data.homeQuote.feeFen : undefined,
        version: activeQuote.version,
        serviceDate: this.data.serviceDate,
        startTime: this.data.startTime,
        addressId: activeQuote.serviceType === '上门美甲' ? this.data.selectedAddressId : undefined
      });
      this.setData({ submitting: false });
      wx.showToast({ title: '预约成功', icon: 'success' });
      await this.load();
    } catch (err) {
      const msg = (err && err.message) || '预约失败，请重试';
      this.setData({ submitting: false });
      if (/时段|冲突|不可约|已约|占用|排期/.test(msg)) {
        this.setData({ startTime: '' });
        const picker = typeof this.selectComponent === 'function' ? this.selectComponent('#quote-time-picker') : null;
        if (picker && typeof picker.retryLoad === 'function') picker.retryLoad();
        this.focusTimeCard(msg + '，请重选时间');
        return;
      }
      wx.showToast({ title: msg, icon: 'none' });
    }
  },
  abandonQuote() {
    if (!this.loggedIn() || !this.data.quote?.canSchedule || this.data.submitting) return;
    wx.showModal({ title: '放弃本次报价？', content: '放弃后，该报价将失效，无法继续选择预约时间。', confirmText: '确认放弃', cancelText: '继续保留',
      success: async result => {
        if (!result.confirm || this.data.submitting) return;
        this.setData({ submitting: true });
        try { await api.client.bookingQuotes.decline(this.token, '客户主动放弃'); await this.load(); }
        catch (err) { wx.showToast({ title: err.message || '操作失败，请重试', icon: 'none' }); }
        finally { this.setData({ submitting: false }); }
      }
    });
  },
  openNavigation() {
    const q = this.data.quote || {};
    if (!Number.isFinite(Number(q.shopLatitude)) || !Number.isFinite(Number(q.shopLongitude))) return wx.showToast({ title: '工作室暂未配置导航坐标', icon: 'none' });
    wx.openLocation({ name: q.shopName || '美甲工作室', address: q.shopAddress || '', latitude: Number(q.shopLatitude), longitude: Number(q.shopLongitude), scale: 16 });
  },
  onShareAppMessage() {
    const q = this.data.quote || {};
    const { buildQuoteChatTitle } = require('../../../utils/share-copy');
    const rawAvatar = q.technicianAvatarUrl || q.technicianAvatar || this.data.coverImage || (q.referenceImages && q.referenceImages[0]) || '';
    const coverImage = publicAssetUrl(rawAvatar);
    const payload = {
      title: buildQuoteChatTitle(q, this.data.booked),
      path: `/pages/client/quote-confirm/index?token=${this.token}${this.inviteCode ? `&invite=${encodeURIComponent(this.inviteCode)}` : ''}`,
      imageUrl: coverImage
    };
    if (this.data.owner && !this.data.booked) {
      payload.success = () => this.completeQuoteShare();
      payload.fail = () => {
        this.setData({ showShareCompletion: false });
        wx.showToast({ title: '未完成分享，请重试', icon: 'none' });
      };
    }
    return payload;
  }
});
