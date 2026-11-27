const api = require('../../../services/api');
const { openTechnicianWechatContact } = require('../../../utils/contact-helper');
const { normalizeWork } = require('../../../utils/normalize-work');
const { getLayout, buildColumns } = require('../utils/waterfall');
const {
  claimFirstSubscriptionPrompt,
  getBookingReminderResultState,
  isSubscriptionCategoryMissing,
  prepareBookingReminderStatus,
  requestBookingReminder
} = require('../../../utils/wechat-subscription');

const STATUS_LABELS = {
  pending_quote: '待报价',
  pending_agree: '待我确认',
  pending_confirm: '待美甲师确认',
  pending_client_confirm: '待我确认',
  pending_shop: '待到店',
  pending_home: '待上门',
  in_progress: '服务中'
};

const STATUS_MAP = {
  pending_quote: { text: '待报价', class: 'status-red' },
  quoted: { text: '待我确认', class: 'status-red' },
  pending_agree: { text: '待我确认', class: 'status-red' },
  pending_confirm: { text: '待美甲师确认', class: 'status-red' },
  pending_client_confirm: { text: '待我确认', class: 'status-red' },
  confirmed: { text: '已确认', class: 'status-blue' },
  pending_shop: { text: '待到店', class: 'status-blue' },
  pending_home: { text: '待上门', class: 'status-blue' },
  in_progress: { text: '服务中', class: 'status-blue' }
};

const UPCOMING_STATUSES = new Set(['pending_quote', 'pending_agree', 'pending_confirm', 'pending_client_confirm', 'pending_shop', 'pending_home', 'in_progress']);

const MONTHS = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'];
const WEEKDAYS = ['周日','周一','周二','周三','周四','周五','周六'];

Page({
  data: {
    userInfo: {},
    technician: null,
    upcomingOrder: null,
    recentWorks: [],
    featuredWorks: [],
    featuredLead: null,
    featuredCols: [],
    loading: true,
    swiperIndex: 0,
    technicianCount: 0,
    heroLoadFailed: false,
    clientLoggedIn: false,
    orderMonth: '',
    orderDay: '',
    orderWeekday: '',
    orderAddress: '',
    orderLatitude: 0,
    orderLongitude: 0,
    orderShopGuidance: false,
    orderShopName: '',
    worksPage: 1,
    worksHasMore: true,
    worksLoading: false,
    showSubscriptionOnboarding: false,
    subscriptionRequesting: false,
    onboardingReminderStatus: null
  },

  onLoad() {
    this._layout = getLayout({ paddingRpx: 40, gapRpx: 16 });
  },

  onResize() {
    this._layout = getLayout({ paddingRpx: 40, gapRpx: 16 });
    this.splitFeaturedWorks();
  },

  onShow() {
    this.loadData();
  },

  async loadData() {
    const userInfo = wx.getStorageSync('userInfo') || wx.getStorageSync('client_userInfo') || {};
    const bindings = wx.getStorageSync('client_bindings') || [];
    const tech = bindings[0] && bindings[0].technician ? bindings[0].technician : null;

    this.setData({ userInfo: userInfo, technician: tech, loading: false });

    try {
      var homeData = await api.client.home().catch(function () { return null; });
      this.setData({ heroLoadFailed: !homeData, recentWorks: [], swiperIndex: 0 });
      var app = getApp();
      var currentRole = app.globalData.role || wx.getStorageSync('role');
      var loggedIn = currentRole === 'client' && !!(app.globalData.token || wx.getStorageSync('client_token'));
      this._clientLoggedIn = loggedIn;
      this.setData({ clientLoggedIn: loggedIn });
      if (loggedIn) this.loadSubscriptionOnboarding(userInfo);
      var ordersData = loggedIn
        ? await api.client.orders.list({ limit: 10 }).catch(function () { return null; })
        : null;
      var likedList = loggedIn
        ? await api.client.likes.list().catch(function () { return []; })
        : [];
      var likedIds = {};
      (likedList || []).forEach(function (item) {
        var wid = item.workId || (item.work && item.work.id) || item.id;
        if (wid) likedIds[wid] = true;
      });
      this._likedIds = likedIds;

      if (homeData) {
        var techFromHome = homeData.technician;
        this.setData({ technician: techFromHome || null });

        var boundTech = techFromHome || tech;
        var works = (homeData.works || []).slice(0, 5).map(function (w, index) {
          var workTechId = String(w.technicianId || (w.technician && (w.technician.id || w.technician.technicianId)) || '');
          var boundId = String(boundTech ? (boundTech.id || boundTech.technicianId || '') : '');
          var techLite = null;
          // 只要 boundTech 存在且该作品 technicianId 命中（或作品本身没 technicianId，默认用绑定的）就强制覆盖
          // 保证作品卡从业年限/城市与技师主页顶部完全一致
          if (boundTech && (!workTechId || workTechId === boundId)) {
            techLite = {
              id: String(boundTech.id || boundTech.technicianId || workTechId),
              name: boundTech.name || w.technicianName || '',
              avatarUrl: boundTech.avatarUrl || w.technicianAvatarUrl || '',
              invitationCode: boundTech.invitationCode || w.invitationCode || '',
              city: boundTech.city || '',
              experienceYears: Number(boundTech.experienceYears || 0) || 0,
              specialtiesText: boundTech.specialtiesText || '',
              specialties: Array.isArray(boundTech.styleTags) ? boundTech.styleTags : (Array.isArray(boundTech.specialties) ? boundTech.specialties : []),
              styleTags: Array.isArray(boundTech.styleTags) ? boundTech.styleTags : []
            };
          }
          var normalized = normalizeWork(w, techLite, { index: index });
          normalized.isLiked = !!w.isLiked || !!likedIds[normalized.id];
          if (w.isActivity) {
            normalized.isActivity = true;
            normalized.itemType = 'activity';
          }
          return normalized;
        });

        this.setData({ recentWorks: works, technicianCount: Number(homeData.technicianCount) || (techFromHome ? 1 : 0) });
      }

      if (ordersData) {
        var orders = ordersData.list || ordersData.data || ordersData || [];
        var upcoming = orders
          .filter(function (o) { return UPCOMING_STATUSES.has(o.status) && o.startTime; })
          .sort(function (a, b) { return new Date(a.startTime) - new Date(b.startTime); })[0];

        if (upcoming) {
          var startDate = new Date(upcoming.startTime);
          var endStr = upcoming.endTime ? formatTimeShort(upcoming.endTime) : '';
          var timeRange = formatTimeShort(upcoming.startTime) + (endStr ? '–' + endStr : '');
          var statusMeta = STATUS_MAP[upcoming.status] || {
            text: STATUS_LABELS[upcoming.status] || upcoming.status,
            class: 'status-red'
          };
          var cd = calcCountdown(upcoming.startTime);
          var cdText = cd ? (cd === '已开始' ? '已开始' : '还有 ' + cd) : '';
          var rawPrice = Number(upcoming.quotePrice || upcoming.price || (upcoming.finalPriceFen ? upcoming.finalPriceFen / 100 : 0) || 0);
          var priceText = rawPrice > 0
            ? '¥' + (Number.isInteger(rawPrice) ? rawPrice : rawPrice.toFixed(2).replace(/0+$/, '').replace(/\.$/, ''))
            : '';
          var actionHint = upcoming.status === 'pending_agree' || upcoming.status === 'quoted'
            ? ('美甲师已发送报价' + (priceText ? '（' + priceText + '）' : '') + '，请确认是否接受方案')
            : upcoming.status === 'pending_client_confirm'
              ? '美甲师已发送预约方案，请确认本次预约安排'
              : upcoming.status === 'pending_quote'
                ? '已提交预约需求，等待美甲师为您报价'
                : upcoming.status === 'pending_confirm'
                  ? '你已确认方案，等待美甲师最终确认排期'
                  : upcoming.status === 'in_progress'
                    ? '当前服务正在进行中'
                    : '';

          this.setData({
            upcomingOrder: {
              id: upcoming.id,
              status: upcoming.status,
              statusText: statusMeta.text,
              statusClass: statusMeta.class,
              serviceType: upcoming.serviceType || '美甲服务',
              timeStr: timeRange,
              countdown: cd,
              countdownText: cdText,
              technician: upcoming.technician || null,
              address: upcoming.address || '',
              quoteVersion: Number(upcoming.quoteVersion || 0),
              price: rawPrice,
              priceText: priceText,
              actionHint: actionHint
            },
            orderMonth: MONTHS[startDate.getMonth()],
            orderDay: String(startDate.getDate()),
            orderWeekday: WEEKDAYS[startDate.getDay()],
            orderAddress: upcoming.address || '',
            orderLatitude: 0,
            orderLongitude: 0,
            orderShopGuidance: false,
            orderShopName: upcoming.shopName || ''
          });

          // 异步获取坐标用于导航（公开接口，不阻塞渲染）
          var techId = (upcoming.technician && (upcoming.technician.id || upcoming.technician.technicianId)) || upcoming.technicianId;
          if (techId) {
            var self = this;
            api.public.artists.detail(techId).then(function (result) {
              var artist = result.artist || result;
              var shops = (artist.shopAddresses || []).filter(function (s) { return s.enabled !== false; });
              // 优先按地址匹配，匹配不到则取第一个有坐标的店铺
              var normAddr = (upcoming.address || '').replace(/\s+/g, '');
              var matched = normAddr ? shops.find(function (s) {
                var full = ((s.province || '') + (s.city || '') + (s.district || '') + (s.detailAddress || '')).replace(/\s+/g, '');
                return full === normAddr || normAddr.indexOf((s.detailAddress || '').replace(/\s+/g, '')) >= 0;
              }) : null;
              if (!matched) matched = shops.find(function (s) { return s.latitude && s.longitude; }) || null;
              if (matched && matched.latitude && matched.longitude) {
                self.setData({
                  orderLatitude: parseFloat(matched.latitude),
                  orderLongitude: parseFloat(matched.longitude)
                });
              }
              if (matched) {
                self.setData({
                  orderShopName: matched.name || self.data.orderShopName,
                  orderShopGuidance: !!(matched.guidance && matched.guidance.enabled)
                });
              }
              var artistWechat = (artist.socialMedia && artist.socialMedia.wechat) || artist.wechat || '';
              if (artistWechat && self.data.upcomingOrder) {
                self.setData({ 'upcomingOrder.technicianWechat': artistWechat });
              }
            }).catch(function () {});
          }
        } else {
          this.setData({ upcomingOrder: null });
        }
      }

      this.loadMoreWorks(true);
    } catch (err) {
      console.error('loadData error:', err);
    }
  },

  async loadSubscriptionOnboarding(userInfo) {
    try {
      const result = await api.client.wechatSubscriptions.status();
      const status = await prepareBookingReminderStatus('client', result.data || result);
      const isFirstEntry = claimFirstSubscriptionPrompt('client', userInfo);
      const needsReminder = isSubscriptionCategoryMissing(status, [
        'bookingEvent',
        'bookingStatus',
        'dayBefore',
        'hourBefore',
        'consultationReply'
      ]);
      this.setData({
        onboardingReminderStatus: status,
        showSubscriptionOnboarding: isFirstEntry && needsReminder
      });
    } catch (_) {}
  },

  closeSubscriptionOnboarding() {
    this.setData({ showSubscriptionOnboarding: false });
  },

  async enableFirstSubscription() {
    if (this.data.subscriptionRequesting) return;
    this.setData({ subscriptionRequesting: true });
    try {
      const result = await requestBookingReminder(
        'client',
        this.data.onboardingReminderStatus || {}
      );
      const state = getBookingReminderResultState(result);
      if (state === 'accepted') {
        wx.showToast({ title: '提醒设置已更新', icon: 'success' });
      } else if (state === 'banned') {
        wx.showModal({
          title: '提醒权限已关闭',
          content: '请在小程序右上角“···”的设置中开启订阅消息。',
          showCancel: false,
          confirmText: '我知道了'
        });
      } else if (state === 'rejected') {
        wx.showToast({ title: '你暂未允许提醒', icon: 'none' });
      } else {
        wx.showToast({ title: '未能开启，请稍后重试', icon: 'none' });
      }
    } finally {
      this.setData({
        subscriptionRequesting: false,
        showSubscriptionOnboarding: false
      });
    }
  },

  async loadMoreWorks(reset) {
    if (this.data.worksLoading) return;
    if (!reset && !this.data.worksHasMore) return;

    var page = reset ? 1 : this.data.worksPage;
    this.setData({ worksLoading: true });

    try {
      // 首页只展示登录客户可见的精选作品。
      var res = await api.client.featuredWorks(
        { page: page, limit: 10 },
        { silent: true }
      );
      var list = res.works || res.list || res.data || (Array.isArray(res) ? res : []);
      var boundTech = this.data.technician;
      var likedIds = this._likedIds || {};
      var newWorks = list.map(function (w, index) {
        var workTechId = String(w.technicianId || (w.technician && (w.technician.id || w.technician.technicianId)) || '');
        var boundId = String(boundTech ? (boundTech.id || boundTech.technicianId || '') : '');
        var techLite = null;
        // 只要 technicianId 命中绑定技师就强制覆盖（即使作品自带 technician 快照），保证与美甲师详情页同步
        if (boundTech && (!workTechId || workTechId === boundId)) {
          techLite = {
            id: String(boundTech.id || boundTech.technicianId || workTechId),
            name: boundTech.name || w.technicianName || '',
            avatarUrl: boundTech.avatarUrl || w.technicianAvatarUrl || '',
            city: boundTech.city || '',
            experienceYears: Number(boundTech.experienceYears || 0) || 0,
            specialtiesText: boundTech.specialtiesText || '',
            specialties: Array.isArray(boundTech.styleTags) ? boundTech.styleTags : (Array.isArray(boundTech.specialties) ? boundTech.specialties : []),
            styleTags: Array.isArray(boundTech.styleTags) ? boundTech.styleTags : []
          };
        }
        var normalized = normalizeWork(w, techLite, { index: index });
        normalized.isLiked = !!w.isLiked || !!likedIds[normalized.id];
        normalized.isFavorited = !!w.isFavorited;
        normalized.tagsText = normalizeTags(normalized.tags).slice(0, 3).join(' · ');
        normalized.priceText = formatWorkPrice(normalized) || formatWorkPrice(w);
        normalized.createdAt = normalized.createdAt || formatShortDate(w.createdAt);
        return normalized;
      });

      this.setData({
        featuredWorks: reset ? newWorks : this._dedupWorks(this.data.featuredWorks, newWorks),
        worksPage: page + 1,
        worksHasMore: typeof res.hasMore === 'boolean' ? res.hasMore : newWorks.length >= 10,
        worksLoading: false
      });
      this.splitFeaturedWorks();
    } catch (err) {
      console.error('loadMoreWorks error:', err);
      this.setData({ worksLoading: false, worksHasMore: false });
    }
  },

  onReachBottom() {
    this.loadMoreWorks(false);
  },

  onSwiperChange(e) {
    this.setData({ swiperIndex: e.detail.current });
  },

  onHeroItemTap(e) {
    const item = (e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.item) || null;
    const id = (e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.id) || (item && item.id);
    if (!id) return;
    if (item && (item.isActivity || item.itemType === 'activity')) {
      wx.navigateTo({ url: '/pages/client/activity-detail/index?id=' + id });
    } else {
      wx.navigateTo({ url: '/pages/client/work-detail/index?id=' + id });
    }
  },

  viewWork(e) {
    const item = (e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.item) || null;
    const id = (e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.id) || (item && item.id);
    if (!id) return;
    if (item && (item.isActivity || item.itemType === 'activity')) {
      wx.navigateTo({ url: '/pages/client/activity-detail/index?id=' + id });
    } else {
      wx.navigateTo({ url: '/pages/client/work-detail/index?id=' + id });
    }
  },

  onDotTap(e) {
    var index = e.currentTarget.dataset.index;
    this.setData({ swiperIndex: index });
  },

  navigateToWorks() { wx.navigateTo({ url: '/pages/client/works/index' }); },
  navigateToBooking() {
    var tech = this.data.technician;
    var techId = tech && (tech.id || tech.technicianId);
    if (techId) {
      wx.navigateTo({ url: '/pages/client/create-order/index?techId=' + encodeURIComponent(techId) + '&source=home_shortcut' });
    } else {
      wx.navigateTo({ url: '/pages/client/create-order/index' });
    }
  },
  navigateToOrders() { wx.navigateTo({ url: '/pages/client/orders/index' }); },
  contactTechWechat() {
    var order = this.data.upcomingOrder || {};
    var tech = order.technician || this.data.technician || {};
    var wechat = order.technicianWechat || tech.wechat || (tech.socialMedia && tech.socialMedia.wechat) || '';
    var phone = tech.phone || (this.data.technician && this.data.technician.phone) || '';
    openTechnicianWechatContact({ wechat: wechat, phone: phone, name: tech.name || '美甲师' });
  },
  navigateToChat() { this.contactTechWechat(); },

  navigateToShop() {
    var lat = this.data.orderLatitude;
    var lng = this.data.orderLongitude;
    if (!lat && !lng) {
      // 无坐标时复制地址
      var addr = this.data.orderAddress;
      if (addr) wx.setClipboardData({ data: addr, success: function () { wx.showToast({ title: '地址已复制，请手动导航', icon: 'none' }); } });
      return;
    }
    var order = this.data.upcomingOrder || {};
    wx.openLocation({
      latitude: lat,
      longitude: lng,
      name: (order.technician && order.technician.name) || '店铺位置',
      address: this.data.orderAddress || '',
      scale: 18
    });
  },

  openUpcomingGuidance() {
    var order = this.data.upcomingOrder;
    var techId = order && order.technician && (order.technician.id || order.technician.technicianId);
    if (!techId) return;
    wx.navigateTo({ url: `/pages/client/shop-guidance/index?techId=${techId}&shopName=${encodeURIComponent(this.data.orderShopName || '')}&address=${encodeURIComponent(this.data.orderAddress || '')}` });
  },

  // === work-card 组件事件 ===
  onWorkCardTap(e) {
    var id = e.detail && e.detail.id;
    if (id) wx.navigateTo({ url: '/pages/client/work-detail/index?id=' + id });
  },

  onArtistTap(e) {
    var id = e.detail && e.detail.id;
    if (id) wx.navigateTo({ url: '/pages/client/artist-home/index?id=' + id });
  },

  onLikeTap(e) {
    var id = e.detail && e.detail.id;
    if (!id) return;
    var self = this;
    var featuredWorks = self.data.featuredWorks.map(function (w) {
      if (String(w.id) === String(id)) {
        return Object.assign({}, w, {
          isLiked: !w.isLiked,
          likeCount: w.isLiked ? Math.max(0, w.likeCount - 1) : w.likeCount + 1
        });
      }
      return w;
    });
    self.setData({ featuredWorks: featuredWorks });
    self.splitFeaturedWorks();
    api.client.works.like(id).catch(function () { self.loadMoreWorks(true); });
  },

  onFavoriteTap(e) {
    var id = e.detail && e.detail.id;
    if (!id) return;
    var self = this;
    var featuredWorks = self.data.featuredWorks.map(function (w) {
      if (String(w.id) !== String(id)) return w;
      return Object.assign({}, w, {
        isFavorited: !w.isFavorited,
        favoriteCount: w.isFavorited ? Math.max(0, w.favoriteCount - 1) : w.favoriteCount + 1
      });
    });
    self.setData({ featuredWorks: featuredWorks });
    self.splitFeaturedWorks();
    api.client.works.favorite(id).catch(function () { self.loadMoreWorks(true); });
  },

  /** 按 id 去重合并作品数组 */
  _dedupWorks(existing, incoming) {
    var seen = {};
    var result = [];
    existing.forEach(function (w) { if (!seen[w.id]) { seen[w.id] = true; result.push(w); } });
    incoming.forEach(function (w) { if (!seen[w.id]) { seen[w.id] = true; result.push(w); } });
    return result;
  },

  /** 将 featuredWorks 按封面真实比例拆分为自适应列数的瀑布流 */
  splitFeaturedWorks() {
    this.setData({
      featuredLead: null,
      featuredCols: buildColumns(this.data.featuredWorks, this._layout || getLayout({ paddingRpx: 40, gapRpx: 16 }))
    });
  },

  noop() {},

  viewUpcomingOrder() {
    if (this.data.upcomingOrder) {
      wx.navigateTo({ url: '/pages/client/order-detail/index?id=' + this.data.upcomingOrder.id });
    }
  },

  async agreeUpcomingQuote() {
    var order = this.data.upcomingOrder;
    if (!order || order.status !== 'pending_agree' || this._orderActionSubmitting) return;
    var modalRes = await new Promise(function (resolve) {
      wx.showModal({
        title: '同意报价',
        content: order.priceText ? ('确认接受报价 ' + order.priceText + '？实际付款由你与门店线下完成。') : '确认同意美甲师报价方案？',
        confirmText: '同意报价',
        success: resolve,
        fail: function () { resolve({ confirm: false }); }
      });
    });
    if (!modalRes || !modalRes.confirm) return;
    this._orderActionSubmitting = true;
    try {
      await requestBookingReminder('client', {}, ['bookingEvent']).catch(function () {});
      wx.showLoading({ title: '处理中...', mask: true });
      await api.client.orders.acceptQuote(order.id, 0, order.quoteVersion);
      wx.hideLoading();
      wx.showToast({ title: '已同意报价', icon: 'success' });
      await this.loadData();
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: (err && err.message) || '操作失败，请重试', icon: 'none' });
    } finally {
      this._orderActionSubmitting = false;
    }
  },

  async rejectUpcomingQuote() {
    var order = this.data.upcomingOrder;
    if (!order || order.status !== 'pending_agree' || this._orderActionSubmitting) return;
    var reasons = ['时间还想再调整', '款式/预算想再沟通', '先考虑一下'];
    var sheetRes = await new Promise(function (resolve) {
      wx.showActionSheet({
        itemList: reasons,
        success: resolve,
        fail: function () { resolve(null); }
      });
    });
    if (!sheetRes || typeof sheetRes.tapIndex !== 'number') return;
    var reason = reasons[sheetRes.tapIndex] || '用户暂不接受当前报价';
    this._orderActionSubmitting = true;
    try {
      wx.showLoading({ title: '处理中...', mask: true });
      await api.client.orders.rejectQuote(order.id, reason, order.quoteVersion);
      wx.hideLoading();
      wx.showToast({ title: '已告知美甲师', icon: 'none' });
      await this.loadData();
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: (err && err.message) || '操作失败，请重试', icon: 'none' });
    } finally {
      this._orderActionSubmitting = false;
    }
  },

  callTech() {
    var phone = null;
    if (this.data.upcomingOrder && this.data.upcomingOrder.technician) {
      phone = this.data.upcomingOrder.technician.phone;
    }
    if (!phone && this.data.technician) {
      phone = this.data.technician.phone;
    }
    if (phone) wx.makePhoneCall({ phoneNumber: phone });
  },

  goBindTech() {
    wx.navigateTo({ url: '/pages/client/my-technicians/index' });
  },

  onPullDownRefresh() {
    var self = this;
    this.loadData().finally(function () { wx.stopPullDownRefresh(); });
  }
});

function formatTimeShort(dateStr) {
  var d = new Date(dateStr);
  var h = String(d.getHours()).padStart(2, '0');
  var m = String(d.getMinutes()).padStart(2, '0');
  return h + ':' + m;
}

function formatShortDate(dateStr) {
  if (!dateStr) return '';
  var d = new Date(dateStr);
  return (d.getMonth() + 1) + '月' + d.getDate() + '日';
}

function calcCountdown(startTime) {
  var diff = Math.floor((new Date(startTime) - new Date()) / 60000);
  if (diff <= 0) return '已开始';
  var days = Math.floor(diff / (60 * 24));
  var hours = Math.floor((diff % (60 * 24)) / 60);
  var minutes = diff % 60;
  if (days >= 1) return days + '天' + hours + '小时';
  if (hours >= 1) return hours + '小时' + minutes + '分';
  return minutes + '分钟';
}

function normalizeTags(tags) {
  return Array.isArray(tags) ? tags : String(tags || '').split(',').map(function (tag) { return tag.trim(); }).filter(Boolean);
}

function formatWorkPrice(work) {
  var cents = work.referencePriceCents || work.priceCents;
  var price = cents ? Math.round(cents / 100) : Number(work.price || 0);
  return price ? '¥' + price + (work.priceDisplayType === 'fixed' ? '' : ' 起') : '';
}

function getWorkExpertise(work, fallbackTech) {
  var tech = work.technician || fallbackTech || {};
  return [tech.experienceYears ? tech.experienceYears + '年经验' : '', tech.specialty || tech.positioning || ''].filter(Boolean).join(' · ');
}
