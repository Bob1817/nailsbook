var api = require('../../../services/api');
var contactHelper = require('../../../utils/contact-helper');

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

function getBadgeClass(type) {
  if (type === 'booking') return 'badge-booking';
  if (type === 'service') return 'badge-service';
  if (type === 'reminder') return 'badge-reminder';
  if (type === 'activity') return 'badge-activity';
  if (type === 'notice') return 'badge-notice';
  return 'badge-system';
}

function categorizeNotification(m) {
  if (m.messageType === 'activity' || m.relatedType === 'activity') return 'activity';
  if (m.messageType === 'notice' || m.relatedType === 'notice') return 'notice';
  if (m.relatedType === 'binding') return 'reminder';
  if (m.messageType === 'booking' || m.relatedType === 'booking') return 'booking';
  if (m.content && (m.content.indexOf('即将开始') >= 0 || m.content.indexOf('服务完成') >= 0)) return 'service';
  return 'system';
}

function getNotificationName(type) {
  if (type === 'activity') return '活动消息';
  if (type === 'notice') return '消息通知';
  if (type === 'booking') return '预约提醒';
  if (type === 'service') return '服务提醒';
  if (type === 'reminder') return '系统提醒';
  return '系统通知';
}

var TAB_LIST = [
  { value: 'unread', label: '未读' },
  { value: 'all', label: '全部' },
  { value: 'reminder', label: '系统提醒' },
  { value: 'booking', label: '预约提醒' },
  { value: 'service', label: '服务提醒' },
  { value: 'system', label: '系统通知' }
];

Page({
  data: {
    navBarHeight: 88,
    allItems: [],
    filteredItems: [],
    activeTab: 'all',
    tabs: [],
    unreadCount: 0,
    loading: true,
    loadFailed: false,
    selectedNotification: null,
    topCampaignCards: [],
    tabReadDropdown: null
  },

  onLoad: function() {
    try {
      var si = wx.getSystemInfoSync();
      var mb = wx.getMenuButtonBoundingClientRect();
      var navH = mb.top + mb.height + (mb.top - si.statusBarHeight);
      this.setData({ navBarHeight: Math.round(navH) });
    } catch (_) {}
    this.loadInbox();
    this.loadTopCampaignCards();
  },


  onShow: function() {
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

  loadTopCampaignCards: function() {
    var self = this;
    if (!api || !api.public || !api.public.platformCampaigns || typeof api.public.platformCampaigns.active !== 'function') {
      return Promise.resolve();
    }
    return api.public.platformCampaigns.active({
      location: 'client_chat_top_card',
      audience: 'client'
    }).then(function(list) {
      var items = Array.isArray(list) ? list : [];
      var now = Date.now();
      var cards = [];
      for (var i = 0; i < items.length; i++) {
        var c = items[i];
        if (!c || !c.id) continue;
        if (c.endTime && new Date(c.endTime).getTime() <= now) continue;
        if (c.startTime && new Date(c.startTime).getTime() > now) continue;
        cards.push({
          id: c.id,
          title: c.title || '官方活动',
          summary: c.summary || '',
          badgeText: c.badgeText || '官方活动',
          actionType: c.actionType || 'page',
          actionUrl: c.actionUrl || ''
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

  loadInbox: function() {
    var self = this;
    self.setData({ loading: true, loadFailed: false });
    self._loaded = true;

    return api.chat.conversations('client', { timeout: 15000, silent: true }).then(function(conversations) {
      var convList = [];
      if (Array.isArray(conversations)) {
        convList = conversations;
      } else if (conversations && conversations.list) {
        convList = conversations.list;
      } else if (conversations && conversations.data) {
        convList = conversations.data;
      }


      var requests = convList.map(function(conv) {
        return api.chat.messages({ conversation_id: conv.id }, 'client', { timeout: 10000, silent: true })
          .then(function(result) { return { conv: conv, messages: result.messages || result || [] }; })
          .catch(function() { return { conv: conv, messages: [] }; });
      });
      var sysNotifPromise = (api && api.chat && typeof api.chat.systemNotifications === 'function')
        ? api.chat.systemNotifications('client', { timeout: 10000, silent: true }).catch(function() { return []; })
        : Promise.resolve([]);

      return Promise.all([Promise.all(requests), sysNotifPromise]).then(function(combined) {
        var results = combined[0] || [];
        var sysNotifsRaw = Array.isArray(combined[1]) ? combined[1] : [];
        var notificationItems = [];
        for (var s = 0; s < sysNotifsRaw.length; s++) {
          var sn = sysNotifsRaw[s];
          notificationItems.push({
            id: 'sys-campaign-' + sn.id,
            systemNotificationId: sn.id,
            type: 'system',
            name: sn.title || '官方活动通知',
            preview: sn.summary || '点击查看官方活动详情',
            imageUrl: sn.coverUrl || '',
            time: sn.createdAt || new Date().toISOString(),
            unread: !sn.isRead,
            unreadCount: sn.isRead ? 0 : 1,
            conversationId: null,
            techId: null,
            techName: '官方通知',
            techAvatar: '',
            relatedType: 'platform_campaign',
            relatedId: sn.campaignId,
            actionType: sn.actionType || 'page',
            actionUrl: sn.actionUrl || '',
            badge: sn.categoryLabel || '活动通知',
            _avatarChar: '活'
          });
        }
        results.forEach(function(result) {
          var tech = result.conv.technician || {};
          result.messages.forEach(function(m) {
            if (!['system', 'booking', 'quote', 'order', 'notice', 'activity'].includes(m.messageType)) return;
            var type = categorizeNotification(m);
            notificationItems.push({
              id: 'notif-' + result.conv.id + '-' + m.id,
              type: type,
              name: getNotificationName(type),
              preview: m.content || getNotificationName(type),
              imageUrl: m.imageUrl || '',
              time: m.createdAt,
              unread: !m.isRead,
              unreadCount: m.isRead ? 0 : 1,
              conversationId: result.conv.id,
              techId: tech.id,
              techName: tech.name || '美甲师',
              techAvatar: tech.avatarUrl || '',
              techPhone: tech.phone || '',
              techWechat: (tech.socialMedia && tech.socialMedia.wechat) || tech.wechat || '',
              relatedType: m.relatedType,
              relatedId: m.relatedId,
              badge: getNotificationName(type),
              _avatarChar: type === 'activity' ? '活' : (type === 'notice' ? '通' : (type === 'reminder' ? '提' : '通'))
            });
          });
        });
        var allItems = notificationItems.sort(function(a, b) { return new Date(b.time) - new Date(a.time); });
        var unreadCount = 0;
        allItems.forEach(function(item) {
          item._timeText = formatTime(item.time);
          item._badgeClass = getBadgeClass(item.type);
          if (item.unread) unreadCount++;
        });
        var activeTab = self.data.activeTab;
        if (!self._tabInitialized) {
          activeTab = unreadCount > 0 ? 'unread' : 'all';
          self._tabInitialized = true;
        }
        self.setData({ allItems: allItems, unreadCount: unreadCount, activeTab: activeTab, loading: false, loadFailed: false });
        self._rebuildTabs();
        self._applyFilter();
      });
    }).catch(function(err) {
      console.error('Load inbox error:', err);
      self.setData({ loading: false, loadFailed: true });
    });
  },

  _applyFilter: function() {
    var allItems = this.data.allItems;
    var activeTab = this.data.activeTab;
    var filtered = [];
    for (var i = 0; i < allItems.length; i++) {
      var item = allItems[i];
      if (activeTab === 'unread' && !item.unread) continue;
      if (activeTab !== 'all' && activeTab !== 'unread' && item.type !== activeTab) continue;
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

    if (api && api.chat && typeof api.chat.markRead === 'function') {
      Promise.all(convIds.map(function(cid) {
        return api.chat.markRead(cid, 'client').catch(function() {});
      }));
    }
    if (sysIds.length > 0 && api && api.chat && typeof api.chat.markSystemNotificationsRead === 'function') {
      api.chat.markSystemNotificationsRead({ ids: sysIds }, 'client').catch(function() {});
    }
    if (typeof wx !== 'undefined' && typeof wx.showToast === 'function') {
      wx.showToast({ title: '已全部标记为已读', icon: 'success' });
    }
  },

  onItemClick: function(e) {
    var index = e.currentTarget.dataset.index;
    var item = this.data.filteredItems[index];
    if (!item) return;

    if (item.relatedType === 'platform_campaign') {
      if (item.unread) {
        if (item.systemNotificationId && api && api.chat && typeof api.chat.markSystemNotificationsRead === 'function') {
          api.chat.markSystemNotificationsRead({ ids: [item.systemNotificationId] }, 'client').catch(function() {});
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

    if (item.type === 'activity' && item.relatedId) {
      if (item.unread) {
        api.chat.markRead(item.conversationId, 'client').catch(function() {});
      }
      wx.navigateTo({ url: '/pages/client/activity-detail/index?id=' + item.relatedId });
    } else {
      this.setData({ selectedNotification: item });
    }
  },

  viewRelatedActivity: function() {
    var selected = this.data.selectedNotification;
    if (selected && selected.relatedId) {
      this.closeNotification();
      wx.navigateTo({ url: '/pages/client/activity-detail/index?id=' + selected.relatedId });
    }
  },

  contactTechnician: function() {
    var selected = this.data.selectedNotification;
    if (!selected) return;
    this.closeNotification();
    contactHelper.openTechnicianContact({
      techId: selected.techId,
      name: selected.techName,
      phone: selected.techPhone,
      wechat: selected.techWechat,
      allowBook: true
    });
  },

  viewArtist: function(e) {
    var id = e.currentTarget.dataset.id;
    if (id) wx.navigateTo({ url: '/pages/client/artist-home/index?id=' + id });
  },

  closeNotification: function() {
    var self = this;
    var selected = self.data.selectedNotification;
    if (selected && selected.unread) {
      api.chat.markRead(selected.conversationId, 'client').catch(function() {});
      var allItems = self.data.allItems;
      var updated = [];
      for (var i = 0; i < allItems.length; i++) {
        var n = allItems[i];
        if (n.id === selected.id) {
          updated.push(Object.assign({}, n, { unread: false, unreadCount: 0 }));
        } else {
          updated.push(n);
        }
      }
      var unreadCount = 0;
      for (var j = 0; j < updated.length; j++) {
        if (updated[j].unread) unreadCount++;
      }
      self.setData({ allItems: updated, unreadCount: unreadCount, selectedNotification: null });
      self._applyFilter();
      self._rebuildTabs();
    } else {
      self.setData({ selectedNotification: null });
    }
  },

  _rebuildTabs: function() {
    var allItems = this.data.allItems;
    var unreadCount = this.data.unreadCount;
    var hasBooking = false, hasService = false;
    for (var i = 0; i < allItems.length; i++) {
      if (allItems[i].type === 'booking') hasBooking = true;
      if (allItems[i].type === 'service') hasService = true;
    }
    var tabs = [];
    for (var w = 0; w < TAB_LIST.length; w++) {
      var tabDef = TAB_LIST[w];
      var show = true;
      if (tabDef.value === 'unread' && unreadCount <= 0) show = false;
      if (tabDef.value === 'booking' && !hasBooking) show = false;
      if (tabDef.value === 'service' && !hasService) show = false;
      // 系统通知和系统提醒是固定信息架构，即使暂时为 0 也保留入口。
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
      wx.navigateTo({ url: '/pages/client/order-detail/index?id=' + selected.relatedId });
    }
  },

  viewRelatedWork: function() {
    var selected = this.data.selectedNotification;
    if (selected && selected.relatedId) {
      this.setData({ selectedNotification: null });
      wx.navigateTo({ url: '/pages/client/work-detail/index?id=' + selected.relatedId });
    }
  },

  noop: function() {}
});
