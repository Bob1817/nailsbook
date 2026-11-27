const bookingRealtime = require('../../../utils/booking-realtime');
const uiColors = require('../../../utils/colors');
const api = require('../../../services/api');
const { openClientWechatContact } = require('../../../utils/contact-helper');
const {
  claimFirstSubscriptionPrompt,
  getBookingReminderResultState,
  isSubscriptionCategoryMissing,
  isSubscriptionCategoryUnavailable,
  prepareBookingReminderStatus,
  requestBookingReminder
} = require('../../../utils/wechat-subscription');
const { isTouristTechnician } = require('../../../utils/permission');
const {
  parseDate,
  formatClock,
  formatBookingDate,
  formatMoney
} = require('../../../utils/format');
const {
  normalizeOrder,
  getOrderStateMeta,
  getStatusLabel,
  getStatusTone,
  resolveOrderPresentation,
  hasAddressIssue,
  buildDashboardSummary
} = require('../../../utils/order');
const { buildThumbnail } = require('../../../utils/cdn-image');

const ONBOARDING_FEATURE_TASKS = [
  {
    key: 'work',
    title: '上传第一个作品',
    desc: '发布精选手艺款式，打造个人展示橱窗',
    tag: '作品',
    actionText: '去上传',
    url: '/pages/technician/work-edit/index'
  },
  {
    key: 'service',
    title: '创建第一个服务',
    desc: '设置常规项目与定价，供客户直接选购',
    tag: '服务',
    actionText: '去创建',
    url: '/pages/technician/services/index'
  },
  {
    key: 'shop',
    title: '创建第一个店铺',
    desc: '完善工作室或门店地址，方便客户导航',
    tag: '店铺',
    actionText: '去创建',
    url: '/pages/technician/shop-management/index'
  },
  {
    key: 'customer',
    title: '邀请第一个客户',
    desc: '建立客户档案，支持微信发送预约邀请',
    tag: '客户',
    actionText: '去邀请',
    url: '/pages/technician/customers/index'
  },
  {
    key: 'quote',
    title: '生成第一个报价单',
    desc: '输入款式诉求，一键生成方案费用明细',
    tag: '报价',
    actionText: '去报价',
    url: '/pages/technician/quick-quote/index'
  },
  {
    key: 'tag',
    title: '创建第一个标签',
    desc: '添加款式与客情标签，精细化分类管理',
    tag: '标签',
    actionText: '去创建',
    url: '/pages/technician/tag-management/index'
  },
  {
    key: 'profile',
    title: '开启我的主页',
    desc: '完善个人主页与风采资料，支持公开展现',
    tag: '主页',
    actionText: '去开启',
    url: '/pages/technician/homepage-settings/index'
  }
];

Page({
  onBookingChanged() { return this.loadDashboard({ silent: true }); },
  data: {
    loading: true,
    isTourist: false,
    nextOrder: null,

    todoItems: [],
    todoSummaryItems: [],
    confirmationTodos: [],
    pendingFeatureTodos: [],
    displayFeatureTodos: [],
    showAllFeatureTodos: false,
    todoTotal: 0,
    pendingTotal: 0,
    todoSummaryText: '',
    actionTasks: [],
    businessOverview: null,

    featuredWorks: [],
    featuredLead: null,
    worksLeft: [],
    worksRight: [],
    unreadMessageCount: 0,
    reminderStatus: null,
    bookingReminderNeeded: false,
    showSubscriptionOnboarding: false,
    reminderRequesting: false,
    shareProfile: null,
    shareIdentityReady: false,
    needsAcceptingSetup: false
  },

  // ---------- 生命周期 ----------
  onLoad() {
    const role = wx.getStorageSync('role');
    if (role !== 'technician') {
      wx.reLaunch({ url: '/pages/login/index' });
      return;
    }
  },

  onShow() {
    bookingRealtime.start();
    if (wx.getStorageSync('role') !== 'technician') return;
    const shareProfile = wx.getStorageSync('technician_userInfo') || wx.getStorageSync('userInfo') || {};
    const isDemoMode = Boolean(shareProfile.isDemo || shareProfile.phone === '19900000012');
    if (!isDemoMode) wx.removeStorageSync('is_demo_mode');
    const isInactive = !isDemoMode && shareProfile.status !== 'active';
    this.setData({
      isTourist: false,
      isDemoMode,
      shareProfile,
      shareIdentityReady: !!shareProfile.id && !!shareProfile.invitationCode,
      needsAcceptingSetup: isInactive
    });
    if (!shareProfile.id || !shareProfile.invitationCode) this.prepareShortcutShares();
    this.loadDashboard();
  },

  onPullDownRefresh() {
    this.loadDashboard().finally(() => wx.stopPullDownRefresh());
  },

  goToAcceptingSetup() {
    wx.navigateTo({ url: '/pages/technician/accepting-setup/index' });
  },

  goToAcceptingSetupStep(e) {
    const step = (e && e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.step) ? e.currentTarget.dataset.step : 1;
    wx.navigateTo({ url: `/pages/technician/accepting-setup/index?step=${step}` });
  },

  navigateToFeatureTodo(e) {
    const url = e && e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.url;
    if (url) wx.navigateTo({ url });
  },

  toggleAllFeatureTodos() {
    this.setData({ showAllFeatureTodos: !this.data.showAllFeatureTodos });
  },

  exitDemoMode() {
    wx.removeStorageSync('is_demo_mode');
    wx.removeStorageSync('technician_token');
    wx.removeStorageSync('technician_userInfo');
    wx.removeStorageSync('token');
    wx.removeStorageSync('userInfo');
    wx.removeStorageSync('role');
    const app = getApp();
    if (app && app.globalData) {
      app.globalData.token = '';
      app.globalData.role = '';
      app.globalData.userInfo = null;
    }
    wx.reLaunch({ url: '/pages/login/index' });
  },

  goActivate() {
    wx.navigateTo({ url: '/pages/technician/set-password/index' });
  },

  // ---------- 主数据加载 ----------
  async loadDashboard(options = {}) {
    if (this._dashboardLoading) return;
    this._dashboardLoading = true;
    if (!options.silent) this.setData({ loading: true });

    try {
      const [
        tripsResult,
        ordersResult,
        convResult,
        worksResult,
        insights,
        incomeCalendar,
        reminderResult,
        actionTasksResult,
        servicesResult,
        customersResult,
        quotesResult,
        tagsResult
      ] = await Promise.all([
        api.technician.orders.trips().catch(error => { if (options.silent) throw error; return []; }),
        api.technician.orders.list().catch(error => { if (options.silent) throw error; return []; }),
        api.chat.technician.conversations().catch(() => []),
        api.technician.works.list().catch(() => []),
        api.technician.insights.overview().catch(() => null),
        api.technician.orders.incomeCalendar().catch(() => null),
        isTouristTechnician()
          ? Promise.resolve(null)
          : api.technician.wechatSubscriptions.status().catch(() => null),
        isTouristTechnician() ? Promise.resolve([]) : api.technician.actionTasks.today().catch(() => []),
        (api.technician.services && api.technician.services.list)
          ? api.technician.services.list().catch(() => [])
          : Promise.resolve([]),
        (api.technician.customers && api.technician.customers.list)
          ? api.technician.customers.list({ pageSize: 1 }).catch(() => [])
          : Promise.resolve([]),
        (api.technician.bookingQuotes && api.technician.bookingQuotes.list)
          ? api.technician.bookingQuotes.list().catch(() => [])
          : Promise.resolve([]),
        (api.technician.tagTemplates && api.technician.tagTemplates.list)
          ? api.technician.tagTemplates.list('customer').catch(() => [])
          : Promise.resolve([])
      ]);
      const actionTasks = (Array.isArray(actionTasksResult) ? actionTasksResult : (actionTasksResult.data || []))
        .filter(item => ['complete_service_record', 'booking_preparation', 'allergy_risk'].includes(item.type))
        .slice(0, 8);

      const tripsRaw = Array.isArray(tripsResult) ? tripsResult : (tripsResult.data || []);
      const allOrdersRaw = Array.isArray(ordersResult) ? ordersResult : (ordersResult.data || []);
      const convs = Array.isArray(convResult) ? convResult : (convResult.data || []);
      const worksRaw = Array.isArray(worksResult) ? worksResult : (worksResult.data || []);
      const orders = tripsRaw.map(normalizeOrder).filter(Boolean);
      const allOrders = allOrdersRaw.map(normalizeOrder).filter(Boolean);
      const summary = buildDashboardSummary(orders, new Date());
      const reminderStatus = reminderResult
        ? await prepareBookingReminderStatus(
            'technician',
            reminderResult.data || reminderResult
          )
        : null;

      const unread = 0;
      const unreadConversations = [];
      const technicianProfile = wx.getStorageSync('userInfo') || wx.getStorageSync('technician_userInfo') || {};
      const configuredShops = Array.isArray(technicianProfile.shopAddresses) ? technicianProfile.shopAddresses : [];
      const configuredShop = configuredShops.find((shop) => shop && shop.enabled !== false);

      // 装饰每个预约（添加 _ 前缀的展示字段）
      const MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
      const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
      const calcCountdown = (startTime) => {
        const start = parseDate(startTime);
        if (!start) return '';
        const diff = Math.floor((start - new Date()) / 60000);
        if (diff <= 0) return '已开始';
        const days = Math.floor(diff / (60 * 24));
        const hours = Math.floor((diff % (60 * 24)) / 60);
        const minutes = diff % 60;
        if (days >= 1) return `还有 ${days}天${hours}小时`;
        if (hours >= 1) return `还有 ${hours}小时${minutes}分`;
        return `还有 ${minutes}分钟`;
      };
      function cleanDisplayAddress(addr, shopName) {
        var s = String(addr || '')
          .replace(/^(浙江省|广东省|江苏省|北京市|上海市|[\u4e00-\u9fa5]{2,6}(省|自治区|特别行政区))\s*/g, '')
          .replace(/^([\u4e00-\u9fa5]{2,6}市)\s*/g, '')
          .replace(/^([\u4e00-\u9fa5]{2,6}(区|县|市))\s*/g, '')
          .replace(/^([\u4e00-\u9fa5]{2,6}市)\s*/g, '')
          .trim();
        if (shopName) {
          return s ? `${shopName} · ${s}` : shopName;
        }
        return s || addr || '';
      }
      const decorate = (o) => {
        const pres = resolveOrderPresentation(o);
        const stateMeta = getOrderStateMeta(o.status);
        const startDate = parseDate(o.startTime);
        const hoursUntilStart = startDate ? (startDate.getTime() - Date.now()) / 3600000 : Infinity;
        const depositAmount = Number(o.depositAmount || 0);
        const rawCover = o.coverUrl || (o.sourceWork && (o.sourceWork.coverUrl || (Array.isArray(o.sourceWork.imageUrls) && o.sourceWork.imageUrls[0]))) || (Array.isArray(o.customImages) && o.customImages[0]) || (Array.isArray(o.imageUrls) && o.imageUrls[0]) || '';
        const coverThumb = rawCover ? buildThumbnail(rawCover, 'avatar') : '';
        const shopTitle = o.shopName || (configuredShop && configuredShop.name) || '';
        const cleanAddr = cleanDisplayAddress(o.address, shopTitle);
        return {
          ...o,
          _clock: formatClock(o.startTime),
          _dateLabel: formatBookingDate(o.startTime),
          _dateMain: startDate ? `${startDate.getMonth() + 1}月${startDate.getDate()}日` : '',
          _cardDate: startDate ? `${startDate.getMonth() + 1}月${startDate.getDate()}日` : '',
          _dateMonth: startDate ? MONTHS[startDate.getMonth()] : '',
          _dateDay: startDate ? String(startDate.getDate()) : '',
          _dateWeekday: startDate ? WEEKDAYS[startDate.getDay()] : '',
          _cardWeekday: startDate ? WEEKDAYS[startDate.getDay()] : '',
          _weekday: startDate ? WEEKDAYS[startDate.getDay()] : '',
          _periodLabel: startDate && startDate.getHours() >= 12 ? 'PM' : 'AM',
          _typeLabel: pres.typeLabel,
          _typeClass: pres.typeClass,
          _fullAddress: pres.fullAddress,
          _stateLabel: stateMeta.label,
          _stateTone: stateMeta.tone,
          _statusLabel: getStatusLabel(o.status),
          _statusTone: getStatusTone(o.status),
          _priceText: o.status === 'pending_quote' ? '' : formatMoney(o.price),
          _shopName: shopTitle,
          _cleanAddress: cleanAddr,
          _coverUrl: coverThumb,
          _urgencyLabel: hoursUntilStart > 0 && hoursUntilStart <= 24 ? '24小时内' : '',
          _priceAmount: formatMoney(o.price).replace('¥', ''),
          _serviceTypeLabel: formatClock(o.startTime) + ' - ' + formatClock(o.endTime),
          _customerId: o.customerId || (o.customer && o.customer.id) || '',
          _countdown: o.status === 'in_progress' ? '' : calcCountdown(o.startTime),
          _depositText: depositAmount <= 0
            ? '无需定金'
            : (o.depositPaid
              ? `已支付 ${formatMoney(depositAmount)}`
              : `待支付 ${formatMoney(depositAmount)}`)
        };
      };

      // 下一单加额外字段
      let nextOrder = null;
      if (summary.nextOrder) {
        const order = decorate(summary.nextOrder);
        nextOrder = {
          ...order,
          shopName: order.shopName || (configuredShop && configuredShop.name) || '',
          _heroStatusLabel: order.status === 'in_progress' ? '进行中' : '待到店',
          _heroStatusTone: order.status === 'in_progress' ? 'tone-sky' : 'tone-teal'
        };
      }

      // 待处理项
      const confirmationTodos = allOrders
        .filter((o) => o.status === 'pending_confirm' || o.status === 'pending_quote')
        .map(decorate)
        .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
      const unpaidDepositOrders = allOrders.filter((o) => Number(o.depositAmount || 0) > 0 && !o.depositPaid && !['completed', 'cancelled', 'expired'].includes(o.status));
      const unpaidDepositCount = unpaidDepositOrders.length;
      const addressPendingCount = allOrders.filter((o) => hasAddressIssue(o) && !['completed', 'cancelled', 'expired'].includes(o.status)).length;

      // 评估各项功能待办：仅在对应配置为空时提醒；配置不为空时消失不再提醒；若删除为空则再次显示
      const isWorkConfigured = Array.isArray(worksRaw) && worksRaw.length > 0;
      const isServiceConfigured = Array.isArray(servicesResult) ? servicesResult.length > 0 : Boolean(servicesResult && servicesResult.data && servicesResult.data.length > 0);
      const isShopConfigured = Boolean(
        (Array.isArray(technicianProfile.shopAddresses) && technicianProfile.shopAddresses.length > 0) ||
        (technicianProfile.shopName && technicianProfile.shopName.trim()) ||
        (technicianProfile.shopAddress && technicianProfile.shopAddress.trim()) ||
        technicianProfile.shopId
      );
      const isCustomerConfigured = Array.isArray(customersResult) ? customersResult.length > 0 : Boolean(customersResult && customersResult.data && customersResult.data.length > 0);
      const isQuoteConfigured = Array.isArray(quotesResult) ? quotesResult.length > 0 : Boolean(quotesResult && quotesResult.data && quotesResult.data.length > 0);
      const isTagConfigured = Array.isArray(tagsResult) ? tagsResult.length > 0 : Boolean(tagsResult && tagsResult.data && tagsResult.data.length > 0);
      const isProfileConfigured = technicianProfile.status === 'active' || technicianProfile.isPublished === true || technicianProfile.publicationStatus === 'published';

      const statusMap = {
        work: isWorkConfigured,
        service: isServiceConfigured,
        shop: isShopConfigured,
        customer: isCustomerConfigured,
        quote: isQuoteConfigured,
        tag: isTagConfigured,
        profile: isProfileConfigured
      };

      const pendingFeatureTodos = ONBOARDING_FEATURE_TASKS.filter(task => !statusMap[task.key]);
      const displayFeatureTodos = pendingFeatureTodos.slice(0, 3);

      const todoItemsRaw = [
        { key: 'deposit',  count: unpaidDepositCount,      label: '个预约待支付定金', tone: 'tone-amber', targetId: unpaidDepositCount === 1 ? unpaidDepositOrders[0].id : '' },
        { key: 'address',  count: addressPendingCount,     label: '个客户未确认地址', tone: 'tone-orange' }
      ];
      const todoItems = todoItemsRaw.filter((t) => t.count > 0);
      const normalTodoCount = confirmationTodos.length + todoItems.reduce((s, t) => s + t.count, 0);
      const todoTotal = normalTodoCount + pendingFeatureTodos.length;
      const pendingTotal = todoTotal + unread;
      const todoSummaryItems = [
        { key: 'pending', count: confirmationTodos.length, label: '待处理预约' },
        { key: 'deposit', count: unpaidDepositCount, label: '待支付定金' },
        { key: 'address', count: addressPendingCount, label: '待确认地址' },
        { key: 'messages', count: unread, label: '未读消息' }
      ];
      let todoSummaryText = '';
      if (confirmationTodos.length > 0 && pendingFeatureTodos.length > 0) {
        todoSummaryText = `${confirmationTodos.length} 个预约待处理 · ${pendingFeatureTodos.length} 项功能待办`;
      } else if (confirmationTodos.length > 0) {
        todoSummaryText = `${confirmationTodos.length} 个预约待处理`;
      } else if (pendingFeatureTodos.length > 0) {
        todoSummaryText = `功能引导待办（${pendingFeatureTodos.length} 项待完成）`;
      } else if (unread > 0) {
        todoSummaryText = `${unread} 条客户消息`;
      } else if (todoTotal > 0) {
        todoSummaryText = '还有事项需要处理';
      } else {
        todoSummaryText = '今天没有待处理事项';
      }

      // 热门作品 top 6（照片墙，按热度排序）
      const featuredWorks = [...worksRaw]
        .sort((a, b) => {
          const ha = (b.favoriteCount || 0) + (b.likeCount || 0) - (a.favoriteCount || 0) - (a.likeCount || 0);
          if (ha !== 0) return ha;
          const ta = parseDate(a.createdAt)?.getTime() || 0;
          const tb = parseDate(b.createdAt)?.getTime() || 0;
          return tb - ta;
        })
        .slice(0, 6)
        .map((w) => ({
          ...w,
          id: w.id,
          likeCount: w.likeCount || 0,
          favoriteCount: w.favoriteCount || 0,
          commentCount: w.commentCount || 0,
          isLiked: !!w.isLiked,
          isFavorited: !!w.isFavorited,
          isVisible: w.isVisible !== false,
          isPinned: !!w.isPinned,
          isFeatured: !!w.isFeatured,
          coverUrl: w.coverUrl || '',
          title: w.title || '',
          tags: Array.isArray(w.tags) ? w.tags : [],
          technicianId: technicianProfile.id || '',
          technicianName: technicianProfile.name || '我的作品',
          technicianAvatarUrl: technicianProfile.avatarUrl || '',
          techInitial: (technicianProfile.name || '我').charAt(0),
          expertiseText: technicianProfile.specialty || '',
          _fav: w.favoriteCount || w.likeCount || 0
        }));

      // 双列瀑布流分列（奇偶分配）
      const worksLeft = featuredWorks.filter((_, i) => i % 2 === 0);
      const worksRight = featuredWorks.filter((_, i) => i % 2 === 1);

      const now = new Date();
      const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const monthBookings = ((incomeCalendar && incomeCalendar.orders) || []).filter((order) => {
        const startTime = parseDate(order.startTime);
        if (!startTime || ['cancelled', 'expired'].includes(order.status)) return false;
        const month = `${startTime.getFullYear()}-${String(startTime.getMonth() + 1).padStart(2, '0')}`;
        return month === currentMonth;
      });

      const businessOverview = insights ? {
        revenue: formatMoney(insights.revenue.monthConfirmed || 0),
        estimatedRevenue: formatMoney(monthBookings.reduce((sum, order) => sum + (Number(order.quotePrice) || 0), 0)),
        monthCompleted: insights.bookings.monthCompleted || 0,
        monthBookings: monthBookings.length,
        newCustomers: insights.customers.newThisMonth || 0
      } : null;

      const bookingReminderNeeded = isSubscriptionCategoryUnavailable(
        reminderStatus,
        ['bookingEvent', 'bookingStatus', 'dayBefore', 'hourBefore']
      );
      const showSubscriptionOnboarding = Boolean(
        reminderStatus &&
        claimFirstSubscriptionPrompt('technician', technicianProfile) &&
        isSubscriptionCategoryMissing(reminderStatus, [
          'bookingEvent',
          'bookingStatus',
          'dayBefore',
          'hourBefore',
          'consultationReply'
        ])
      );

      this.setData({
        loading: false,
        nextOrder,
        todoItems,
        todoSummaryItems,
        confirmationTodos,
        pendingFeatureTodos,
        displayFeatureTodos,
        todoTotal,
        pendingTotal,
        todoSummaryText,
        actionTasks,
        businessOverview,
        featuredWorks,
        featuredLead: null,
        worksLeft,
        worksRight,
        unreadMessageCount: unread,
        unreadConversations,
        reminderStatus,
        bookingReminderNeeded,
        showSubscriptionOnboarding
      });
      if (!options.silent && !showSubscriptionOnboarding) {
        this.maybeShowDailySummary({
          todoTotal: todoTotal + unread,
          pendingActionCount: confirmationTodos.length,
          unread,
          nextOrder
        });
      }
    } catch (e) {
      if (options.silent) throw e;
      this.setData({ loading: false });
    } finally {
      this._dashboardLoading = false;
    }
  },

  maybeShowDailySummary({ todoTotal, pendingActionCount, unread, nextOrder }) {
    if (todoTotal < 1) return;
    const now = new Date();
    const dayKey = [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-');
    const storageKey = 'technician_daily_summary_seen';
    if (wx.getStorageSync(storageKey) === dayKey) return;
    wx.setStorageSync(storageKey, dayKey);
    const parts = [];
    if (pendingActionCount > 0) parts.push(`${pendingActionCount} 个预约待处理`);
    if (unread > 0) parts.push(`${unread} 条客户消息未读`);
    if (nextOrder && nextOrder._dateMain) {
      parts.push(`下一单：${nextOrder._dateMain} ${nextOrder._clock}`);
    }
    wx.showModal({
      title: '今日提醒',
      content: parts.join('\n'),
      confirmText: '去处理',
      cancelText: '稍后',
      success: (result) => {
        if (!result.confirm) return;
        wx.navigateTo({ url: '/pages/technician/all-bookings/index' });
      }
    });
  },

  async enableBookingReminders() {
    if (this.data.reminderRequesting) return;
    this.setData({ reminderRequesting: true });
    try {
      const result = await requestBookingReminder(
        'technician',
        this.data.reminderStatus || {}
      );
      const resultState = getBookingReminderResultState(result);
      if (resultState === 'accepted') {
        this.setData({
          bookingReminderNeeded: false,
          showSubscriptionOnboarding: false
        });
        const statusResult = await api.technician.wechatSubscriptions.status();
        const reminderStatus = await prepareBookingReminderStatus(
          'technician',
          statusResult.data || statusResult
        );
        this.setData({ reminderStatus });
        wx.showToast({ title: '提醒设置已更新', icon: 'success' });
      } else if (['banned', 'settings_disabled'].includes(resultState)) {
        wx.showModal({
          title: '提醒权限已关闭',
          content: '请在小程序右上角“···”的设置中开启订阅消息后，再回来补充提醒。',
          showCancel: false,
          confirmText: '我知道了'
        });
      } else if (resultState === 'rejected') {
        wx.showToast({ title: '你暂未允许提醒', icon: 'none' });
      } else if (resultState === 'missing') {
        wx.showToast({ title: '提醒配置未就绪，请重新进入页面', icon: 'none' });
      } else if (resultState === 'configuration_error') {
        const app = getApp();
        if (app && typeof app.loadLaunchConfig === 'function') {
          await app.loadLaunchConfig(true);
        }
        const statusResult = await api.technician.wechatSubscriptions.status();
        const reminderStatus = await prepareBookingReminderStatus(
          'technician',
          statusResult.data || statusResult
        );
        this.setData({ reminderStatus });
        wx.showToast({ title: '提醒配置已更新，请重新点击', icon: 'none' });
      } else {
        wx.showToast({ title: '未能开启，请稍后重试', icon: 'none' });
      }
    } finally {
      this.setData({ reminderRequesting: false });
    }
  },

  closeSubscriptionOnboarding() {
    this.setData({ showSubscriptionOnboarding: false });
  },

  async enableFirstSubscription() {
    await this.enableBookingReminders();
    this.setData({ showSubscriptionOnboarding: false });
  },

  // ---------- 导航 ----------
  navigateToAddress(e) {
    const orderId = e.currentTarget.dataset.orderId;
    const o = this.findOrderById(orderId);
    if (!o) return;

    if (o.latitude && o.longitude) {
      wx.openLocation({
        latitude: Number(o.latitude),
        longitude: Number(o.longitude),
        name: o.shopName || '预约地点',
        address: o.address || '',
        scale: 16
      });
      return;
    }

    // 没有经纬度时，复制地址到剪贴板
    if (!o.address) {
      wx.showToast({ title: '当前预约暂无地址', icon: 'none' });
      return;
    }
    wx.setClipboardData({
      data: o.address,
      success: () => wx.showToast({ title: '地址已复制，请在地图中粘贴', icon: 'none' })
    });
  },

  findOrderById(id) {
    if (!id) return null;
    if (this.data.nextOrder && this.data.nextOrder.id === id) return this.data.nextOrder;
    return null;
  },

  // ---------- 联系客户 ----------
  contactCustomer(e) {
    const phone = e.currentTarget.dataset.phone;
    if (!phone) {
      wx.showToast({ title: '客户暂无联系电话', icon: 'none' });
      return;
    }
    wx.makePhoneCall({ phoneNumber: String(phone) });
  },

  // ---------- 跳转 ----------
  openOrderDetail(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({ url: `/pages/technician/order-detail/index?id=${id}` });
  },

  findConfirmationById(id) {
    return this.data.confirmationTodos.find((item) => String(item.id) === String(id));
  },

  confirmationSummary(order) {
    if (!order) return '';
    return `${order._dateLabel} ${order._clock}\n${order.customerName || '客户'} · ${order._shopName || '店铺待确认'}`;
  },

  confirmConfirmation(e) {
    if (this.data.confirmationOrder) return;
    const id = (e.detail && e.detail.id) || e.currentTarget.dataset.id;
    const order = this.findConfirmationById(id);
    if (order) this.setData({ confirmationOrder: order });
  },
  closeConfirmation() { this.setData({ confirmationOrder: null }); },
  confirmationSaved() { this.closeConfirmation(); this.loadDashboard(); },

  async refuseConfirmation(e) {
    const id = (e.detail && e.detail.id) || e.currentTarget.dataset.id;
    if (!id) return;
    const order = this.findConfirmationById(id);
    const result = await wx.showModal({ title: '拒绝排期', content: `${this.confirmationSummary(order)}\n\n拒绝后该预约将被取消，是否继续？`, confirmText: '拒绝排期', confirmColor: uiColors.danger });
    if (!result.confirm) return;
    try {
      wx.showLoading({ title: '处理中...' });
      await api.technician.orders.cancel(id, '美甲师拒绝排期');
      wx.hideLoading();
      wx.showToast({ title: '已拒绝排期', icon: 'success' });
      this.loadDashboard();
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: err.message || '操作失败', icon: 'none' });
    }
  },

  onBookingCardOpen(e) {
    const id = e.detail && e.detail.id;
    if (id) wx.navigateTo({ url: `/pages/technician/order-detail/index?id=${id}` });
  },

  onTodoQuote(e) {
    const id = e.detail && e.detail.id;
    if (id) wx.navigateTo({ url: `/pages/technician/order-detail/index?id=${id}&action=quote` });
  },

  closeQuoteSheet() {
    this.setData({ quotingOrder: null });
  },

  onQuoteSheetSaved() {
    this.setData({ quotingOrder: null });
    this.loadDashboard();
  },

  onBookingCardNavigate(e) {
    this.navigateToAddress({ currentTarget: { dataset: { orderId: e.detail && e.detail.id } } });
  },

  onBookingCardContact(e) {
    this.contactCustomer({ currentTarget: { dataset: { phone: e.detail && e.detail.phone } } });
  },

  onBookingCardMessage(e) {
    const detail = (e && e.detail) || {};
    openClientWechatContact({
      wechat: detail.wechat,
      phone: detail.phone,
      name: detail.customerName
    });
  },

  navigateToMessages() {
    wx.reLaunch({ url: '/pages/technician/chat/index' });
  },

  onOpenConversation(e) {
    const item = (e && e.detail) || {};
    const clientId = item.clientId;
    if (clientId) {
      wx.navigateTo({ url: `/pages/technician/customer-detail/index?id=${clientId}` });
    } else {
      this.navigateToMessages();
    }
  },

  navigateToWorks() {
    wx.navigateTo({ url: '/pages/technician/works/index' });
  },

  openBusinessDetail() {
    wx.navigateTo({ url: '/pages/technician/business-data/index' });
  },

  openQuickQuote() {
    if (isTouristTechnician()) {
      wx.showToast({ title: '请先激活美甲师账号', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/technician/quick-quote/index' });
  },

  openCreateBooking() {
    if (isTouristTechnician()) {
      wx.showToast({ title: '请先激活美甲师账号', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/technician/create-order/index' });
  },

  async prepareShortcutShares() {
    try {
      const cached = this.data.shareProfile || {};
      const fresh = await api.technician.auth.getUserInfo();
      const shareProfile = { ...cached, ...fresh };
      wx.setStorageSync('userInfo', shareProfile);
      wx.setStorageSync('technician_userInfo', shareProfile);
      this.setData({
        shareProfile,
        shareIdentityReady: !!shareProfile.id && !!shareProfile.invitationCode
      });
    } catch (err) {
      console.warn('refresh shortcut share profile failed', err);
    }
  },

  handleShortcutShareUnavailable() {
    if (isTouristTechnician()) {
      wx.showToast({ title: '请先激活美甲师账号', icon: 'none' });
      return;
    }
    wx.showToast({ title: '主页信息加载中，请稍后重试', icon: 'none' });
    this.prepareShortcutShares();
  },

  onShareAppMessage(e) {
    const profile = this.data.shareProfile || {};
    const invite = profile.invitationCode || '';
    const shareKind = e && e.target && e.target.dataset.shareKind;
    if (!profile.id || !invite) {
      return { title: 'OnlyNail', path: '/pages/login/index' };
    }
    if (shareKind === 'homepage') {
      return {
        title: `${profile.name || '美甲师'}的美甲主页`,
        path: `/pages/client/artist-home/index?id=${profile.id}&source=artist_share&invite=${encodeURIComponent(invite)}`,
        imageUrl: profile.avatarUrl || undefined
      };
    }
    if (shareKind === 'booking') {
      return {
        title: `预约${profile.name || '美甲师'} · 选个时间就好`,
        path: `/pages/client/quick-booking/index?techId=${profile.id}&invite=${encodeURIComponent(invite)}`,
        imageUrl: profile.avatarUrl || undefined
      };
    }
    return {
      title: `${profile.name || '美甲师'}邀请你成为专属客户`,
      path: `/pages/login/index?invite=${encodeURIComponent(invite)}&source=invite`,
      imageUrl: profile.avatarUrl || undefined
    };
  },

  navigateToWorkDetail(e) {
    const id = (e.detail && e.detail.id) || e.currentTarget.dataset.id;
    if (id) wx.navigateTo({ url: `/pages/technician/work-detail/index?id=${id}` });
  },

  openArtistHome(e) {
    const id = e.detail && e.detail.id;
    if (id) wx.navigateTo({ url: `/pages/client/artist-home/index?id=${id}` });
  },

  showWorkActions(e) {
    if (isTouristTechnician()) {
      wx.showToast({ title: '请先激活美甲师账号', icon: 'none' });
      return;
    }
    const source = e.detail || {};
    const { id, visible, pinned, featured, heroSlot } = source;
    if (!id) return;
    wx.showActionSheet({
      itemList: [
        visible ? '隐藏作品' : '显示作品',
        pinned ? '取消作品置顶' : '置顶作品',
        featured ? '移出主页精选' : '加入主页精选',
        heroSlot ? '取消客户首页推荐' : '推荐至客户首页',
        '编辑作品',
        '删除作品'
      ],
      success: async (res) => {
        try {
          if (res.tapIndex === 3) return wx.navigateTo({ url: '/pages/technician/hero-recommendations/index?' + (heroSlot ? 'removeWorkId=' : 'workId=') + id });
          if (res.tapIndex === 0) await api.technician.works.toggleVisible(id);
          if (res.tapIndex === 1) await api.technician.works.togglePinned(id);
          if (res.tapIndex === 2) await api.technician.works.toggleFeatured(id);
          if (res.tapIndex === 4) {
            wx.navigateTo({ url: `/pages/technician/work-edit/index?id=${id}` });
            return;
          }
          if (res.tapIndex === 5) {
            this.confirmDeleteWork(id);
            return;
          }
          const messages = [visible ? '作品已隐藏' : '作品已显示', pinned ? '已取消作品置顶' : '作品已置顶', featured ? '已移出主页精选' : '已加入主页精选'];
          wx.showToast({ title: messages[res.tapIndex], icon: 'success' });
          this.loadDashboard();
        } catch (err) {
          wx.showToast({ title: '操作失败', icon: 'none' });
        }
      }
    });
  },

  confirmDeleteWork(id) {
    wx.showModal({
      title: '删除作品',
      content: '确定删除这个作品吗？删除后无法恢复。',
      confirmText: '删除',
      confirmColor: uiColors.danger,
      success: (res) => {
        if (res.confirm) this.deleteWork(id);
      }
    });
  },

  async deleteWork(id) {
    wx.showLoading({ title: '删除中...' });
    try {
      await api.technician.works.delete(id);
      wx.hideLoading();
      wx.showToast({ title: '已删除', icon: 'success' });
      this.loadDashboard();
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: '删除失败', icon: 'none' });
    }
  },

  onTodoTap(e) {
    const key = e.currentTarget.dataset.key;
    const todo = (this.data.todoItems || []).find((item) => item.key === key);
    if (key === 'deposit') {
      const url = todo && todo.count === 1 && todo.targetId
        ? `/pages/technician/order-detail/index?id=${todo.targetId}`
        : '/pages/technician/all-bookings/index?filter=unpaid_deposit';
      wx.navigateTo({ url });
      return;
    }
    const map = {
      pending:  '/pages/technician/orders/index?task=pending',
      address:  '/pages/technician/customers/index',
      messages: '/pages/technician/chat/index'
    };
    const url = map[key];
    if (!url) return;
    if (key === 'messages') {
      wx.reLaunch({ url });
    } else {
      wx.navigateTo({ url });
    }
  },

  openActionTask(e) {
    const task = (this.data.actionTasks || []).find(item => item.id === Number(e.currentTarget.dataset.id));
    if (task && task.actionPath) wx.navigateTo({ url: task.actionPath });
  },

  async completeActionTask(e) {
    const id = Number(e.currentTarget.dataset.id);
    if (!id) return;
    try {
      await api.technician.actionTasks.update(id, { status: 'completed' });
      this.setData({
        actionTasks: (this.data.actionTasks || []).filter(item => item.id !== id),
        todoTotal: Math.max(0, this.data.todoTotal - 1)
      });
    } catch (err) {
      wx.showToast({ title: err.message || '操作失败', icon: 'none' });
    }
  }
});
