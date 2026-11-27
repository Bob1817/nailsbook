const api = require('../../../services/api');
const { hasGuidanceContent } = require('../../../utils/shop-guidance');
const {
  getBookingReminderResultState,
  isSubscriptionCategoryMissing,
  prepareBookingReminderStatus,
  requestBookingReminder
} = require('../../../utils/wechat-subscription');

const TABS = [
  { label: '全部', value: 'all' },
  { label: '待报价', value: 'pending_quote' },
  { label: '待确认', value: 'pending_confirm' },
  { label: '待到店', value: 'pending_shop' },
  { label: '进行中', value: 'in_progress' },
  { label: '已完成', value: 'completed' },
  { label: '已过期', value: 'expired' },
  { label: '已取消', value: 'cancelled' }
];

const STATUS_GROUPS = {
  pending_quote: ['pending_quote'],
  pending_confirm: ['quoted', 'pending_agree', 'pending_confirm', 'pending_client_confirm', 'confirmed'],
  pending_shop: ['pending_shop'],
  in_progress: ['in_progress'],
  completed: ['completed'],
  expired: ['expired'],
  cancelled: ['cancelled', 'rejected']
};

const TERMINAL_STATUSES = new Set(['completed', 'expired', 'cancelled', 'rejected']);
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

const STATUS_MAP = {
  pending_quote: { text: '待报价', class: 'status-red' },
  quoted: { text: '待我确认', class: 'status-red' },
  pending_agree: { text: '待我确认', class: 'status-red' },
  pending_confirm: { text: '待美甲师确认', class: 'status-red' },
  pending_client_confirm: { text: '待我确认', class: 'status-red' },
  confirmed: { text: '已确认', class: 'status-blue' },
  pending_shop: { text: '待到店', class: 'status-blue' },
  in_progress: { text: '进行中', class: 'status-blue' },
  completed: { text: '已完成', class: 'status-green' },
  cancelled: { text: '已取消', class: 'status-gray' },
  rejected: { text: '已拒绝', class: 'status-gray' },
  expired: { text: '已过期', class: 'status-gray' }
};

const NEXT_STEP_MAP = {
  pending_quote: '美甲师报价后会通知你',
  quoted: '请确认报价与预约时间',
  pending_agree: '请确认报价与预约时间',
  pending_confirm: '美甲师正在确认最终排期',
  pending_client_confirm: '请确认本次预约安排',
  confirmed: '预约已确认，请按时到达',
  pending_shop: '排期已确认，请准时到店（档期保留15分钟）',
  in_progress: '服务正在进行，完成后可上传照片',
  completed: '可以评价并加入你的美甲记录',
  expired: '预约已过期，可重新发起预约',
  cancelled: '该预约已取消，可重新预约',
  rejected: '报价未达成，可重新预约'
};

function pad2(n) { return n < 10 ? '0' + n : '' + n; }

function formatMoney(value) {
  if (!value && value !== 0) return '0';
  return Math.round(value);
}

function formatCountdown(startTime, status) {
  if (status === 'in_progress') return '服务进行中';
  if (!startTime) return '预约时间待确认';

  const diff = new Date(startTime).getTime() - Date.now();
  if (diff <= 0) return '预约即将开始';

  const totalMinutes = Math.ceil(diff / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return '距离预约还有 ' + days + '天' + (hours ? hours + '小时' : '');
  if (hours > 0) return '距离预约还有 ' + hours + '小时' + (minutes ? minutes + '分钟' : '');
  return '距离预约还有 ' + Math.max(minutes, 1) + '分钟';
}

function filterOrders(orders, status) {
  if (status === 'all') return orders;
  const statuses = STATUS_GROUPS[status] || [];
  return orders.filter((order) => statuses.includes(order.status));
}

function compactAddress(value) {
  return String(value || '').replace(/\s+/g, '');
}

async function enrichShopMetadata(orders) {
  const techIds = [...new Set(orders
    .filter((order) => order.serviceType === '到店美甲' && order.technician && order.technician.id)
    .map((order) => order.technician.id))];
  if (!techIds.length) return orders;

  const artistEntries = await Promise.all(techIds.map(async (id) => {
    try {
      const result = await api.public.artists.detail(id);
      return [String(id), (result && result.artist) || {}];
    } catch (_) {
      return [String(id), null];
    }
  }));
  const artists = Object.fromEntries(artistEntries);

  return orders.map((order) => {
    if (order.serviceType !== '到店美甲') return order;
    const hideUnverifiedGuidance = () => ({
      ...order,
      shopAddress: {
        ...(order.shopAddress || {}),
        guidanceEnabled: false
      }
    });
    if (!order.technician) return hideUnverifiedGuidance();
    const artist = artists[String(order.technician.id)];
    const shops = artist && Array.isArray(artist.shopAddresses)
      ? artist.shopAddresses.filter((shop) => shop && shop.enabled !== false)
      : [];
    const targetAddress = compactAddress(order.address);
    const matched = shops.find((shop) => {
      const full = compactAddress([shop.province, shop.city, shop.district, shop.detailAddress].filter(Boolean).join(''));
      const detail = compactAddress(shop.detailAddress);
      return targetAddress && (full === targetAddress || (detail && targetAddress.includes(detail)) || full.includes(targetAddress));
    }) || (shops.length === 1 ? shops[0] : null);
    if (!matched) return hideUnverifiedGuidance();
    return {
      ...order,
      shopAddress: {
        ...(order.shopAddress || {}),
        name: matched.name || (order.shopAddress && order.shopAddress.name) || '',
        guidanceEnabled: hasGuidanceContent(matched.guidance)
      }
    };
  });
}

function formatAddress(address) {
  if (!address) return '';
  return [address.province, address.city, address.district, address.detailAddress, address.doorInfo]
    .filter(Boolean)
    .join(' ');
}

function decorateOrder(order) {
  const statusInfo = STATUS_MAP[order.status] || { text: '状态待确认', class: 'status-gray' };
  // Date block fields
  var startDate = order.startTime ? new Date(order.startTime) : null;
  var monthText = startDate ? pad2(startDate.getMonth() + 1) + '月' : '--';
  var dayText = startDate ? '' + startDate.getDate() : '--';
  var weekdayText = startDate ? WEEKDAYS[startDate.getDay()] : '待定';

  // Time range
  var timeRangeText = '';
  if (order.startTime && order.endTime) {
    var st = new Date(order.startTime);
    var et = new Date(order.endTime);
    timeRangeText = pad2(st.getHours()) + ':' + pad2(st.getMinutes()) + ' - ' + pad2(et.getHours()) + ':' + pad2(et.getMinutes());
  }

  // Service mode and location
  var isShopService = order.serviceType === '到店美甲';
  var isHomeService = order.serviceType === '上门美甲';
  if (!isShopService && !isHomeService) {
    isHomeService = Boolean(order.clientAddress);
    isShopService = !isHomeService && Boolean(order.address || order.shopAddress);
  }
  var serviceModeText = isShopService ? '到店美甲' : (isHomeService ? '上门美甲' : '服务方式待确认');
  var addr = order.address || formatAddress(isShopService ? order.shopAddress : order.clientAddress) || order.addressDetail;
  var shopName = isShopService && order.shopAddress ? order.shopAddress.name : '';

  var quoteText = order.status === 'pending_quote' ? '等待美甲师报价' : '暂未提供报价';
  var hasQuote = order.quotePrice !== null && order.quotePrice !== undefined;
  var depositText = order.isDepositPaid && Number(order.depositAmount) > 0
    ? '已付定金 ¥' + (Number(order.depositAmount) / 100)
    : '未付定金';

  return {
    ...order,
    statusText: statusInfo.text,
    _statusClass: statusInfo.class,
    _monthText: monthText,
    _dayText: dayText,
    _weekdayText: weekdayText,
    _timeTitleText: timeRangeText || '预约时间待确认',
    _serviceModeText: serviceModeText,
    _isShopService: isShopService,
    _shopNameText: shopName,
    _timeRangeText: timeRangeText,
    _addressText: addr || '地址待确认',
    _priceText: formatMoney(order.quotePrice || order.price),
    _quoteText: quoteText,
    _paymentSummary: hasQuote ? '¥' + formatMoney(order.quotePrice || order.price) + ' · ' + depositText : quoteText,
    _hasShopGuidance: Boolean(isShopService && order.shopAddress && order.shopAddress.guidanceEnabled),
    _isTerminal: TERMINAL_STATUSES.has(order.status),
    _depositAmount: order.depositAmount || 0,
    _depositPaid: !!order.isDepositPaid,
    _countdownText: formatCountdown(order.startTime, order.status),
    _nextStepText: NEXT_STEP_MAP[order.status] || '点击查看预约详情'
  };
}

Page({
  data: {
    navBarHeight: 88,
    tabs: TABS,
    currentStatus: 'all',
    allOrders: [],
    orders: [],
    loading: false,
    emptyTitle: '还没有预约',
    emptyCopy: '选择喜欢的作品或服务，发起你的下一次美甲预约',
    tradeView: false,
    reminderStatus: null,
    bookingReminderNeeded: false,
    reminderRequesting: false
  },

  onLoad(options) {
    try {
      const systemInfo = wx.getSystemInfoSync();
      const menuButton = wx.getMenuButtonBoundingClientRect();
      const navBarHeight = menuButton.top + menuButton.height + (menuButton.top - systemInfo.statusBarHeight);
      this.setData({ navBarHeight: Math.round(navBarHeight) });
    } catch (_) {}
    this.setData({ tradeView: options && options.view === 'trade' });
    this.startCountdownTimer();
    this.loadOrders();
  },

  onUnload() {
    if (this.countdownTimer) clearInterval(this.countdownTimer);
  },

  onShow() {
    this.loadOrders();
    this.loadReminderStatus();
  },

  onPullDownRefresh() {
    Promise.all([this.loadOrders(), this.loadReminderStatus()])
      .finally(() => wx.stopPullDownRefresh());
  },

  async loadReminderStatus() {
    try {
      const result = await api.client.wechatSubscriptions.status();
      const reminderStatus = await prepareBookingReminderStatus(
        'client',
        result.data || result
      );
      this.setData({
        reminderStatus,
        bookingReminderNeeded: isSubscriptionCategoryMissing(
          reminderStatus,
          ['bookingStatus']
        )
      });
    } catch (_) {
      this.setData({ reminderStatus: null, bookingReminderNeeded: false });
    }
  },

  async enableBookingReminders() {
    if (this.data.reminderRequesting) return;
    this.setData({ reminderRequesting: true });
    try {
      // 此入口只接收报价、改期等进展，不能轮换到预约成功或聊天模板。
      const result = await requestBookingReminder(
        'client',
        this.data.reminderStatus || {},
        ['bookingStatus']
      );
      const resultState = getBookingReminderResultState(result);
      if (resultState === 'accepted') {
        await this.loadReminderStatus();
        wx.showToast({ title: '可接收一条预约进展提醒', icon: 'none' });
      } else if (resultState === 'settings_disabled') {
        wx.showModal({
          title: '提醒权限已关闭',
          content: '请点击小程序右上角“···”→“设置”，打开“接收订阅消息”，再回到这里点击“接收提醒”。',
          showCancel: false,
          confirmText: '我知道了'
        });
      } else if (resultState === 'rejected') {
        wx.showToast({ title: '未开启，仍可在预约页查看进展', icon: 'none' });
      } else if (['missing', 'configuration_error', 'banned'].includes(resultState)) {
        wx.showModal({
          title: '微信提醒暂不可用',
          content: '提醒服务配置异常，不是你的操作问题。你仍可在预约页查看报价和时间安排。',
          showCancel: false,
          confirmText: '我知道了'
        });
      } else if (resultState === 'record_failed') {
        wx.showToast({ title: '提醒设置未保存，请稍后重试', icon: 'none' });
      } else {
        wx.showToast({ title: '暂时无法连接微信，请稍后重试', icon: 'none' });
      }
    } finally {
      this.setData({ reminderRequesting: false });
    }
  },

  async loadOrders() {
    this.setData({ loading: true });

    try {
      const res = await api.client.orders.list();
      const rawList = res.list || res.data || (Array.isArray(res) ? res : []);
      const visibleOrders = rawList.filter(order => !this.data.tradeView || Boolean(order.tradeCreatedAt || order.tradeStatus));
      const enrichedOrders = await enrichShopMetadata(visibleOrders);
      const allOrders = enrichedOrders.map(decorateOrder);

      this.setData({
        allOrders,
        orders: filterOrders(allOrders, this.data.currentStatus),
        loading: false
      });
    } catch (err) {
      this.setData({ loading: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },

  switchStatus(e) {
    const status = e.currentTarget.dataset.status;
    if (status === this.data.currentStatus) return;
    const tab = this.data.tabs.find(item => item.value === status);
    this.setData({
      currentStatus: status,
      orders: filterOrders(this.data.allOrders, status),
      emptyTitle: status === 'all' ? '还没有预约' : `暂无${tab ? tab.label : ''}预约`,
      emptyCopy: status === 'all' ? '选择喜欢的作品或服务，发起你的下一次美甲预约' : '可以切换其他状态查看，或发起新的预约'
    });
  },

  startCountdownTimer() {
    this.countdownTimer = setInterval(() => {
      const allOrders = this.data.allOrders.map(decorateOrder);
      this.setData({
        allOrders,
        orders: filterOrders(allOrders, this.data.currentStatus)
      });
    }, 60000);
  },

  viewOrder(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/client/order-detail/index?id=${id}` });
  },

  openShopGuidance(e) {
    const item = this.data.orders.find((order) => String(order.id) === String(e.currentTarget.dataset.id));
    if (!item || !item.technician) return;
    wx.navigateTo({
      url: `/pages/client/shop-guidance/index?techId=${item.technician.id}&shopName=${encodeURIComponent(item._shopNameText || '')}&address=${encodeURIComponent(item._addressText || '')}`
    });
  },

  createOrder() {
    wx.navigateTo({ url: '/pages/client/create-order/index' });
  }
});
