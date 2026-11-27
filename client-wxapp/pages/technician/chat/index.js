const bookingRealtime = require('../../../utils/booking-realtime');
var api = require('../../../services/api');

function formatTime(time) {
  if (!time) return '';
  var d = new Date(time);
  var now = new Date();
  var diffDays = Math.floor((now - d) / 86400000);
  if (diffDays === 0) {
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  if (diffDays === 1) return '昨天';
  return (d.getMonth() + 1) + '-' + String(d.getDate()).padStart(2, '0');
}

function categorizeNotification(m) {
  if (m.messageType === 'booking' || m.relatedType === 'booking') return 'pending';
  if (m.content && (m.content.indexOf('即将开始') >= 0 || m.content.indexOf('服务完成') >= 0)) return 'service';
  return 'system';
}

function getNotificationName(type) {
  if (type === 'pending') return '待确认预约';
  if (type === 'service') return '服务提醒';
  return '系统通知';
}

function getBadgeClass(type) {
  if (type === 'pending') return 'badge-pending';
  if (type === 'service') return 'badge-service';
  return 'badge-system';
}

function getAvatarBgClass(type) {
  if (type === 'pending') return 'avatar-pending';
  if (type === 'service') return 'avatar-service';
  return 'avatar-system';
}

var TAB_LIST = [
  { value: 'unread', label: '未读' },
  { value: 'all', label: '全部' },
  { value: 'pending', label: '待确认预约' },
  { value: 'service', label: '服务提醒' },
  { value: 'system', label: '系统通知' }
];

Page({
  onBookingChanged() { return this.loadInbox({ silent: true }); },
  data: {
    allItems: [],
    filteredItems: [],
    activeTab: 'all',
    tabs: [],
    unreadCount: 0,
    loading: true,
    loadFailed: false,
    searchText: '',
    selectedNotification: null,
    topCampaignCards: [],
    tabReadDropdown: null
  },

  onLoad: function() {
    this.loadInbox();
    this.loadTopCampaignCards();
  },

  onShow: function() {
    bookingRealtime.start();
    if (this._loaded) this.loadInbox();
    this.loadTopCampaignCards();
  },

  onPullDownRefresh: function() {
    this.loadTopCampaignCards();
    this.loadInbox().then(function() {
      wx.stopPullDownRefresh();
    }).catch(function() {
      wx.stopPullDownRefresh();
    });
  },

  _resolveTechnicianPhone: function() {
    var phone = '';
    if (typeof wx !== 'undefined' && typeof wx.getStorageSync === 'function') {
      var techInfo = wx.getStorageSync('technician_userInfo') || wx.getStorageSync('userInfo') || null;
      if (techInfo && techInfo.phone) phone = String(techInfo.phone).trim();
    }
    if (!phone && typeof getApp === 'function') {
      try {
        var app = getApp();
        var appUser = app && app.globalData && app.globalData.userInfo;
        if (appUser && appUser.phone) phone = String(appUser.phone).trim();
      } catch (e) {}
    }
    if (/^1[3-9]\d{9}$/.test(phone)) {
      return Promise.resolve(phone);
    }
    if (api && api.technician && api.technician.auth && typeof api.technician.auth.getUserInfo === 'function') {
      return api.technician.auth.getUserInfo().then(function(info) {
        var p = info && info.phone ? String(info.phone).trim() : '';
        return /^1[3-9]\d{9}$/.test(p) ? p : '';
      }).catch(function() {
        return '';
      });
    }
    return Promise.resolve('');
  },

  _isApplyCampaign: function(campaign) {
    var url = String((campaign && campaign.actionUrl) || '');
    var title = String((campaign && campaign.title) || '');
    return url.indexOf('/pages/technician/apply') >= 0
      || url.indexOf('/pages/technician/campaign-model-artist') >= 0
      || title.indexOf('标杆') >= 0;
  },

  loadTopCampaignCards: function() {
    var self = this;
    if (!api || !api.public || !api.public.platformCampaigns || typeof api.public.platformCampaigns.active !== 'function') {
      return Promise.resolve();
    }
    var activeReq = api.public.platformCampaigns.active({
      location: 'technician_chat_top_card',
      audience: 'technician'
    }).catch(function() { return []; });

    var quotaReq = (api.auth && typeof api.auth.getCampaignQuota === 'function')
      ? api.auth.getCampaignQuota().catch(function() { return null; })
      : Promise.resolve(null);

    var progressReq = self._resolveTechnicianPhone().then(function(phone) {
      if (!phone || !api.auth || typeof api.auth.getArtistApplicationProgress !== 'function') return null;
      return api.auth.getArtistApplicationProgress(phone, 'model_artist', { silent: true }).catch(function() { return null; });
    });

    return Promise.all([activeReq, quotaReq, progressReq]).then(function(results) {
      var list = Array.isArray(results[0]) ? results[0] : [];
      var quota = results[1];
      var progress = results[2];
      var quotaEnded = !!(quota && (quota.isEnded || (typeof quota.remainingQuota === 'number' && quota.remainingQuota <= 0)));
      var hasApplied = !!(progress && progress.status && progress.status !== 'none');
      var now = Date.now();

      var cards = [];
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (!c || !c.id) continue;
        if (c.endTime && new Date(c.endTime).getTime() <= now) continue;
        if (c.startTime && new Date(c.startTime).getTime() > now) continue;
        var isApply = self._isApplyCampaign(c);
        if (isApply && (quotaEnded || hasApplied)) continue;
        cards.push({
          id: c.id,
          title: c.title || '官方活动',
          summary: c.summary || '',
          badgeText: c.badgeText || '官方活动',
          actionType: c.actionType || 'page',
          actionUrl: c.actionUrl || '',
          ctaText: isApply ? '立即申请' : '立即参与',
          isEndedText: isApply && quota && typeof quota.remainingQuota === 'number'
            ? ('仅剩 ' + quota.remainingQuota + ' 席')
            : '限时进行中'
        });
      }
      self.setData({ topCampaignCards: cards });
    }).catch(function() {});
  },

  openTopCampaignCard: function(e) {
    var index = Number(e.currentTarget.dataset.index);
    var card = (this.data.topCampaignCards || [])[index];
    if (!card) return;
    if (api && api.public && api.public.platformCampaigns && typeof api.public.platformCampaigns.recordClick === 'function') {
      api.public.platformCampaigns.recordClick(card.id).catch(function() {});
    }
    var actionUrl = String(card.actionUrl || '').trim();
    var targetUrl = (card.actionType === 'internal_link' && actionUrl.indexOf('/pages/') === 0)
      ? actionUrl
      : ('/pages/platform-campaign/index?id=' + card.id);
    wx.navigateTo({
      url: targetUrl,
      fail: function() { wx.reLaunch({ url: targetUrl }); }
    });
  },

  loadInbox: function(options = {}) {
    var self = this;
    if (!options.silent) self.setData({ loading: true, loadFailed: false });
    self._loaded = true;

    return api.chat.technician.conversations({ timeout: 15000, silent: true }).then(function(conversations) {
      var convList = [];
      if (Array.isArray(conversations)) convList = conversations;
      else if (conversations && conversations.list) convList = conversations.list;
      else if (conversations && conversations.data) convList = conversations.data;


      // Fetch messages to extract notifications
      var notifItems = [];
      var msgResults = [];
      var fetchPromises = [];
      for (var j = 0; j < convList.length; j++) {
        (function(idx) {
          var p = api.chat.technician.messages({ conversation_id: convList[idx].id }, { timeout: 10000, silent: true }).then(function(res) {
            msgResults.push({ conv: convList[idx], res: res });
          }).catch(function() {});
          fetchPromises.push(p);
        })(j);
      }

      var sysNotifPromise = (api && api.chat && api.chat.technician && typeof api.chat.technician.systemNotifications === 'function')
        ? api.chat.technician.systemNotifications({ timeout: 10000, silent: true }).catch(function() { return []; })
        : Promise.resolve([]);

      return Promise.all([Promise.all(fetchPromises), sysNotifPromise]).then(function(results) {
        var sysNotifsRaw = Array.isArray(results[1]) ? results[1] : [];
        for (var s = 0; s < sysNotifsRaw.length; s++) {
          var sn = sysNotifsRaw[s];
          notifItems.push({
            id: 'sys-campaign-' + sn.id,
            systemNotificationId: sn.id,
            type: 'system',
            name: sn.title || '官方活动通知',
            preview: sn.summary || '点击查看官方活动详情',
            time: sn.createdAt || new Date().toISOString(),
            unread: !sn.isRead,
            unreadCount: sn.isRead ? 0 : 1,
            conversationId: null,
            clientId: null,
            clientName: '官方通知',
            clientAvatar: '',
            relatedType: 'platform_campaign',
            relatedId: sn.campaignId,
            actionType: sn.actionType || 'page',
            actionUrl: sn.actionUrl || '',
            badge: sn.categoryLabel || '活动通知',
            _avatarChar: '活',
            _avatarBgClass: getAvatarBgClass('system'),
            _actionLabel: '查看活动',
            _actionClass: 'action-system'
          });
        }

        for (var k = 0; k < msgResults.length; k++) {
          var conv = msgResults[k].conv;
          var msgData = msgResults[k].res;
          var messages = msgData.messages || msgData || [];
          var client2 = conv.client || {};
          var clientName2 = client2.nickname || client2.phone || '客户';

          for (var n = 0; n < messages.length; n++) {
            var m = messages[n];
            var isNotifType = m.messageType === 'system' || m.messageType === 'booking' || m.messageType === 'quote' || m.messageType === 'order';
            var isNotifRelated = m.relatedType === 'order' || m.relatedType === 'booking' || m.relatedType === 'comment' || m.relatedType === 'work_comment' || m.relatedType === 'binding' || m.relatedType === 'service_review';
            if (isNotifType && isNotifRelated) {
              var nType = categorizeNotification(m);
              var actionLabel = '';
              var actionClass = '';
              if (nType === 'pending') { actionLabel = '去确认'; actionClass = 'action-pending'; }
              else if (nType === 'service') { actionLabel = '查看行程'; actionClass = 'action-service'; }
              else { actionLabel = '查看预约'; actionClass = 'action-system'; }

              notifItems.push({
                id: 'notif-' + conv.id + '-' + m.id,
                type: nType,
                name: m.relatedType === 'service_review' ? '客户评价' : getNotificationName(nType),
                preview: m.content || '系统通知',
                time: m.createdAt,
                unread: !m.isRead,
                unreadCount: m.isRead ? 0 : 1,
                conversationId: conv.id,
                clientId: client2.id,
                clientName: clientName2,
                clientAvatar: client2.avatarUrl || '',
                relatedType: m.relatedType,
                relatedId: m.relatedId,
                badge: getNotificationName(nType),
                _avatarChar: clientName2[0] || '客',
                _avatarBgClass: getAvatarBgClass(nType),
                _actionLabel: m.relatedType === 'service_review' ? '查看评价' : actionLabel,
                _actionClass: actionClass
              });
            }
          }
        }

        // Sort notifications by latest time
        var allItems = notifItems;
        allItems.sort(function(a, b) {
          return new Date(b.time).getTime() - new Date(a.time).getTime();
        });

        var unreadCount = 0;
        for (var u = 0; u < allItems.length; u++) {
          allItems[u]._timeText = formatTime(allItems[u].time);
          allItems[u]._badgeClass = getBadgeClass(allItems[u].type);
          if (allItems[u].unread) unreadCount++;
        }

        // Auto-select unread tab if there are unread items
        var activeTab = self.data.activeTab;
        if (!self._tabInitialized) {
          activeTab = unreadCount > 0 ? 'unread' : 'all';
          self._tabInitialized = true;
        }

        // Build tabs
        var hasPending = false, hasService = false, hasSystem = false;
        for (var v = 0; v < allItems.length; v++) {
          if (allItems[v].type === 'pending') hasPending = true;
          if (allItems[v].type === 'service') hasService = true;
          if (allItems[v].type === 'system') hasSystem = true;
        }

        var tabs = [];
        for (var w = 0; w < TAB_LIST.length; w++) {
          var tabDef = TAB_LIST[w];
          var show = true;
          if (tabDef.value === 'unread' && unreadCount <= 0) show = false;
          if (tabDef.value === 'pending' && !hasPending) show = false;
          if (tabDef.value === 'service' && !hasService) show = false;
          if (tabDef.value === 'system' && !hasSystem) show = false;
          if (show) {
            var count = 0;
            if (tabDef.value === 'unread' || tabDef.value === 'all') count = unreadCount;
            else {
              for (var c2 = 0; c2 < allItems.length; c2++) {
                if (allItems[c2].type === tabDef.value && allItems[c2].unread) count++;
              }
            }
            tabs.push({ value: tabDef.value, label: tabDef.label, count: count });
          }
        }

        self.setData({
          allItems: allItems,
          tabs: tabs,
          unreadCount: unreadCount,
          loading: false,
          loadFailed: false,
          activeTab: activeTab
        });
        self._applyFilter();
      });
    }).catch(function(err) {
      console.error('Load inbox error:', err);
      if (options.silent) throw err;
      self.setData({ loading: false, loadFailed: true });
    });
  },

  _applyFilter: function() {
    var allItems = this.data.allItems;
    var activeTab = this.data.activeTab;
    var searchText = this.data.searchText.toLowerCase();
    var filtered = [];
    for (var i = 0; i < allItems.length; i++) {
      var item = allItems[i];
      if (activeTab === 'unread' && !item.unread) continue;
      if (activeTab !== 'all' && activeTab !== 'unread' && item.type !== activeTab) continue;
      if (searchText && item.name.toLowerCase().indexOf(searchText) < 0 && item.preview.toLowerCase().indexOf(searchText) < 0) continue;
      filtered.push(item);
    }
    this.setData({ filteredItems: filtered });
  },

  _isItemInTab: function(item, tab) {
    if (tab === 'unread') return !!item.unread;
    if (tab === 'all') return true;
    return item.type === tab;
  },

  _getTabLabel: function(tab) {
    var tabs = this.data.tabs || [];
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].value === tab) return tabs[i].label;
    }
    for (var j = 0; j < TAB_LIST.length; j++) {
      if (TAB_LIST[j].value === tab) return TAB_LIST[j].label;
    }
    return '消息';
  },

  onTabChange: function(e) {
    var tab = e.currentTarget.dataset.tab;
    var now = Date.now();
    var last = this._lastTabTap;
    var isDoubleTap = !!(last && last.tab === tab && (now - last.time) <= 350);

    if (isDoubleTap) {
      this._lastTabTap = null;
      var unreadInTab = 0;
      var allItems = this.data.allItems || [];
      for (var i = 0; i < allItems.length; i++) {
        if (allItems[i].unread && this._isItemInTab(allItems[i], tab)) {
          unreadInTab++;
        }
      }
      if (unreadInTab > 0) {
        var patch = {
          tabReadDropdown: {
            tab: tab,
            label: this._getTabLabel(tab),
            unreadCount: unreadInTab
          }
        };
        if (tab !== this.data.activeTab) patch.activeTab = tab;
        this.setData(patch);
        if (patch.activeTab) this._applyFilter();
      } else if (this.data.tabReadDropdown) {
        this.setData({ tabReadDropdown: null });
      }
      return;
    }

    this._lastTabTap = { tab: tab, time: now };
    if (this.data.tabReadDropdown) {
      this.setData({ tabReadDropdown: null });
    }
    if (tab === this.data.activeTab) return;
    this.setData({ activeTab: tab });
    this._applyFilter();
  },

  closeTabDropdown: function() {
    if (this.data.tabReadDropdown) {
      this.setData({ tabReadDropdown: null });
    }
  },

  markTabAllRead: function() {
    var dropdown = this.data.tabReadDropdown;
    if (!dropdown) return;
    var tab = dropdown.tab;
    var allItems = this.data.allItems || [];
    var convIds = [];
    var sysIds = [];
    var seen = {};
    var updated = [];
    var unreadCount = 0;

    for (var i = 0; i < allItems.length; i++) {
      var item = allItems[i];
      if (item.unread && this._isItemInTab(item, tab)) {
        if (item.systemNotificationId) {
          sysIds.push(item.systemNotificationId);
        } else if (item.conversationId && !seen[item.conversationId]) {
          seen[item.conversationId] = true;
          convIds.push(item.conversationId);
        }
        updated.push(Object.assign({}, item, { unread: false, unreadCount: 0 }));
      } else {
        updated.push(item);
        if (item.unread) unreadCount++;
      }
    }

    var nextActiveTab = this.data.activeTab;
    if (nextActiveTab === 'unread' && unreadCount <= 0) {
      nextActiveTab = 'all';
    }

    this.setData({
      allItems: updated,
      unreadCount: unreadCount,
      activeTab: nextActiveTab,
      tabReadDropdown: null
    });
    this._applyFilter();
    this._rebuildTabs();

    if (api && api.chat && api.chat.technician && typeof api.chat.technician.markRead === 'function') {
      Promise.all(convIds.map(function(cid) {
        return api.chat.technician.markRead(cid).catch(function() {});
      }));
    }
    if (sysIds.length > 0 && api && api.chat && api.chat.technician && typeof api.chat.technician.markSystemNotificationsRead === 'function') {
      api.chat.technician.markSystemNotificationsRead({ ids: sysIds }).catch(function() {});
    }
    if (typeof wx !== 'undefined' && typeof wx.showToast === 'function') {
      wx.showToast({ title: '已全部标记为已读', icon: 'success' });
    }
  },

  goToModelArtistCampaign: function() {
    wx.navigateTo({ url: '/pages/technician/apply/index' });
  },

  onSearchInput: function(e) {
    this.setData({ searchText: e.detail.value });
    this._applyFilter();
  },

  onItemClick: function(e) {
    var index = e.currentTarget.dataset.index;
    var item = this.data.filteredItems[index];
    if (!item) return;

    if (item.relatedType === 'platform_campaign') {
      if (item.unread) {
        if (item.systemNotificationId && api && api.chat && api.chat.technician && typeof api.chat.technician.markSystemNotificationsRead === 'function') {
          api.chat.technician.markSystemNotificationsRead({ ids: [item.systemNotificationId] }).catch(function() {});
        }
        var curItems = this.data.allItems || [];
        var nextItems = [];
        var nextUnread = 0;
        for (var p = 0; p < curItems.length; p++) {
          if (curItems[p].id === item.id) {
            nextItems.push(Object.assign({}, curItems[p], { unread: false, unreadCount: 0 }));
          } else {
            nextItems.push(curItems[p]);
            if (curItems[p].unread) nextUnread++;
          }
        }
        var nextTab = (this.data.activeTab === 'unread' && nextUnread <= 0) ? 'all' : this.data.activeTab;
        this.setData({ allItems: nextItems, unreadCount: nextUnread, activeTab: nextTab });
        this._applyFilter();
        this._rebuildTabs();
      }
      var actionUrl = String(item.actionUrl || '').trim();
      var targetUrl = (item.actionType === 'internal_link' && actionUrl.indexOf('/pages/') === 0)
        ? actionUrl
        : ('/pages/platform-campaign/index?id=' + item.relatedId);
      wx.navigateTo({
        url: targetUrl,
        fail: function() { wx.reLaunch({ url: targetUrl }); }
      });
      return;
    }

    if (item.relatedType === 'binding') {
      api.chat.technician.markRead(item.conversationId).catch(function() {});
      wx.navigateTo({ url: '/pages/technician/binding-applications/index' });
    } else if (item.relatedType === 'service_review') {
      api.chat.technician.markRead(item.conversationId).catch(function() {});
      wx.navigateTo({ url: '/pages/technician/order-detail/index?id=' + item.relatedId });
    } else {
      // Mark as read
      if (item.unread) {
        api.chat.technician.markRead(item.conversationId).catch(function() {});
        var allItems = this.data.allItems;
        var updated = [];
        for (var i = 0; i < allItems.length; i++) {
          if (allItems[i].id === item.id) {
            updated.push(Object.assign({}, allItems[i], { unread: false, unreadCount: 0 }));
          } else {
            updated.push(allItems[i]);
          }
        }
        var unreadCount = 0;
        for (var j = 0; j < updated.length; j++) {
          if (updated[j].unread) unreadCount++;
        }
        this.setData({ allItems: updated, unreadCount: unreadCount, selectedNotification: Object.assign({}, item, { unread: false, unreadCount: 0 }) });
        this._applyFilter();
        this._rebuildTabs();
      } else {
        this.setData({ selectedNotification: item });
      }
    }
  },

  closeNotification: function() {
    this.setData({ selectedNotification: null });
  },

  _rebuildTabs: function() {
    var allItems = this.data.allItems;
    var unreadCount = this.data.unreadCount;
    var hasPending = false, hasService = false, hasSystem = false;
    for (var i = 0; i < allItems.length; i++) {
      if (allItems[i].type === 'pending') hasPending = true;
      if (allItems[i].type === 'service') hasService = true;
      if (allItems[i].type === 'system') hasSystem = true;
    }
    var tabs = [];
    for (var w = 0; w < TAB_LIST.length; w++) {
      var tabDef = TAB_LIST[w];
      var show = true;
      if (tabDef.value === 'unread' && unreadCount <= 0) show = false;
      if (tabDef.value === 'pending' && !hasPending) show = false;
      if (tabDef.value === 'service' && !hasService) show = false;
      if (tabDef.value === 'system' && !hasSystem) show = false;
      if (show) {
        var count = 0;
        if (tabDef.value === 'unread' || tabDef.value === 'all') count = unreadCount;
        else {
          for (var c = 0; c < allItems.length; c++) {
            if (allItems[c].type === tabDef.value && allItems[c].unread) count++;
          }
        }
        tabs.push({ value: tabDef.value, label: tabDef.label, count: count });
      }
    }
    this.setData({ tabs: tabs });
  },

  viewRelatedOrder: function() {
    var selected = this.data.selectedNotification;
    if (selected && selected.relatedId) {
      this.setData({ selectedNotification: null });
      wx.navigateTo({ url: '/pages/technician/order-detail/index?id=' + selected.relatedId });
    }
  },

  viewBindingApplications: function() {
    this.setData({ selectedNotification: null });
    wx.navigateTo({ url: '/pages/technician/binding-applications/index' });
  },

  noop: function() {}
});
