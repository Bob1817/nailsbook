var api = require('../../../services/api');
var { normalizeWork } = require('../../../utils/normalize-work');
var { buildClientLoginUrl } = require('../../../utils/artist-navigation');
var { getLayout, buildColumns } = require('../utils/waterfall');
var sceneUtils = require('../../../utils/work-scenes') || {};
var BUILTIN_SCENES = Array.isArray(sceneUtils.BUILTIN_SCENES)
  ? sceneUtils.BUILTIN_SCENES
  : ['日常通勤', '约会', '婚礼/宴会', '聚会/上镜', '度假/出游', '节日/氛围感'];
var matchesSceneCategory = typeof sceneUtils.matchesSceneCategory === 'function'
  ? sceneUtils.matchesSceneCategory
  : function () { return true; };

function buildSceneFilters(works) {
  var list = Array.isArray(works) ? works : [];
  var matched = BUILTIN_SCENES.filter(function (scene) {
    return list.some(function (work) { return matchesSceneCategory(work, scene); });
  });
  return ['全部场景'].concat(matched);
}

var SORT_TABS = [
  { key: 'latest', label: '最新' },
  { key: 'likes', label: '点赞' },
  { key: 'favorites', label: '收藏' }
];

function formatDate(dateStr) {
  if (!dateStr) return '';
  var d = new Date(dateStr);
  var m = d.getMonth() + 1;
  var day = d.getDate();
  return m + '月' + day + '日';
}

function formatAddress(address) {
  return [address.province, address.city, address.district, address.detailAddress]
    .filter(Boolean).join(' ');
}

function formatSchedule(schedule) {
  if (!schedule) return '预约后确认具体时间';
  var schemes = schedule.schemes || [];
  var active = schemes.find(function (item) { return item.id === schedule.activeSchemeId; });
  if (!active || !active.days || active.days.length === 0) return '时间灵活，预约后确认';
  var dayLabels = { mon: '一', tue: '二', wed: '三', thu: '四', fri: '五', sat: '六', sun: '日' };
  var days = active.days.map(function (day) { return dayLabels[day]; }).filter(Boolean).join('、');
  return '周' + days + ' ' + (active.startTime || '') + '-' + (active.endTime || '');
}

Page({
  data: {
    works: [],
    filteredWorks: [],
    waterfallCols: [],
    loading: true,
    loadFailed: false,
    hasLoaded: false,
    sortBy: 'latest',
    sortDirs: { latest: 'desc', likes: 'desc', comments: 'desc', favorites: 'desc' },
    sortTabs: SORT_TABS,
    selectedTech: '全部',
    techFilters: ['全部'],
    selectedCategory: '全部场景',
    categoryFilters: ['全部场景'],
    totalCount: 0,
    keyword: '',
    targetTechId: '',
    businessPage: false,
    galleryOnly: false,
    artist: null,
    serviceItems: [],
    shopAddresses: [],
    availabilityText: ''
  },

  onLoad: function (options) {
    this.entrySource = options.source || (options.techId ? 'artist_home' : 'works');
    this.inviteCode = options.invite ? decodeURIComponent(options.invite) : '';
    wx.hideShareMenu();
    this.setData({
      keyword: options.keyword ? decodeURIComponent(options.keyword) : '',
      targetTechId: options.techId ? String(options.techId) : '',
      galleryOnly: options.mode === 'gallery'
    });
    this.updateLayout();
    if (this.data.targetTechId) {
      this.loadBusinessPage();
    } else {
      this.loadWorks();
    }
  },

  onPageScroll: function (event) { this._scrollTop = event.scrollTop; },
  onHide: function () { this._returnScrollTop = this._scrollTop || 0; },
  onShow: function () {
    if (this.data.hasLoaded && this._returnScrollTop != null && wx.pageScrollTo) {
      wx.pageScrollTo({ scrollTop: this._returnScrollTop, duration: 0 });
      this._returnScrollTop = null;
    }
  },
  clearFilters: function () {
    this.setData({ keyword: '', selectedCategory: '全部场景', selectedTech: '全部' });
    this.applyFilter();
  },

  onUnload: function () { this._worksRequest = (this._worksRequest || 0) + 1; },

  onResize: function () {
    this.updateLayout();
    this.applyFilter();
  },

  updateLayout: function () {
    this._layout = getLayout({ paddingRpx: 32, gapRpx: 16 });
  },

  loadBusinessPage: function () {
    var self = this;
    var requestId = this._worksRequest = (this._worksRequest || 0) + 1;
    self.setData({ loading: true, loadFailed: false, businessPage: true });
    return Promise.all([
      api.public.artists.detail(self.data.targetTechId),
      api.public.brands.works(self.data.targetTechId, { page: 1, pageSize: 50, imageSize: 'thumbnail' })
    ]).then(function (results) {
      if (requestId !== self._worksRequest) return;
      var res = results[0];
      var artist = res.artist || {};
      // 公开作品集按 techId 加载，归因邀请码以该美甲师的公开资料为准。
      self.inviteCode = artist.invitationCode || '';
      artist.initial = (artist.name || '美').charAt(0);
      var techSnapshot = {
        id: artist.id,
        technicianId: artist.id,
        name: artist.name,
        avatarUrl: artist.avatarUrl,
        city: artist.city,
        experienceYears: artist.experienceYears || 0,
        specialtiesText: artist.specialtiesText || '',
        specialties: artist.styleTags || [],
        styleTags: artist.styleTags || []
      };
      var worksData = results[1];
      var works = (worksData.items || worksData.list || worksData.data || (Array.isArray(worksData) ? worksData : [])).map(function (work, index) {
        return normalizeWork(work, techSnapshot, { index: index, styleTags: techSnapshot.styleTags });
      });
      works.sort(function (a, b) {
        return Number(!!b.heroSlot) - Number(!!a.heroSlot)
          || Number(!!b.isFeatured) - Number(!!a.isFeatured)
          || new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      });
      var categoryFilters = buildSceneFilters(works);
      self.setData({
        hasLoaded: true,
        artist: artist,
        serviceItems: (artist.serviceItems || []).slice(0, 6),
        shopAddresses: (artist.shopAddresses || []).map(function (address) {
          return Object.assign({}, address, { displayAddress: formatAddress(address) });
        }),
        availabilityText: formatSchedule(artist.serviceSchedule),
        works: works,
        categoryFilters: categoryFilters,
        totalCount: works.length,
        loading: false,
        loadFailed: false
      });
      if (self.inviteCode) wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] });
      else wx.hideShareMenu();
      self.applyFilter();
    }).catch(function (err) {
      if (requestId !== self._worksRequest) return;
      console.error('loadBusinessPage error:', err);
      self.setData({ loading: false, loadFailed: true });
    });
  },

  retryLoad: function () {
    if (this.data.businessPage) this.loadBusinessPage(); else this.loadWorks();
  },

  goHome: require('../../../utils/entry-navigation').goHome,

  loadWorks: function () {
    var self = this;
    var requestId = this._worksRequest = (this._worksRequest || 0) + 1;
    self.setData({ loading: true, loadFailed: false });
    return Promise.all([
      api.client.works.list({ sortBy: self.data.sortBy, sortDir: self.data.sortDirs[self.data.sortBy] }),
      api.client.likes.list().catch(function () { return []; })
    ]).then(function (results) {
      if (requestId !== self._worksRequest) return;
        var res = results[0];
        var likedList = results[1] || [];
        var likedIds = {};
        likedList.forEach(function (item) {
          var wid = item.workId || (item.work && item.work.id) || item.id;
          if (wid) likedIds[wid] = true;
        });
        var list = res.list || res.data || res || [];
        var sortBy = self.data.sortBy;
        var dir = self.data.sortDirs[sortBy] === 'asc' ? -1 : 1;
        var works = list.map(function (w, index) {
          var normalized = normalizeWork(w, null, { index: index });
          normalized.isLiked = !!w.isLiked || !!likedIds[w.id];
          normalized.dateStr = normalized.dateStr || formatDate(w.createdAt);
          return normalized;
        });

        // 客户端排序（保证排序生效，不依赖后端部署）
        works.sort(function (a, b) {
          if (sortBy === 'likes') return (b.likeCount - a.likeCount) * dir;
          if (sortBy === 'comments') return (b.commentCount - a.commentCount) * dir;
          if (sortBy === 'favorites') return (b.favoriteCount - a.favoriteCount) * dir;
          return (new Date(b.createdAt) - new Date(a.createdAt)) * dir;
        });

        var techSet = {};
        works.forEach(function (w) { if (w.technicianName) techSet[w.technicianName] = true; });
        var techFilters = ['全部'].concat(Object.keys(techSet));
        var categoryFilters = buildSceneFilters(works);

        var targetWork = self.data.targetTechId
          ? works.find(function (w) { return String(w.technicianId) === self.data.targetTechId; })
          : null;
        self.setData({ hasLoaded: true, works: works, techFilters: techFilters, categoryFilters: categoryFilters, totalCount: works.length, loading: false, loadFailed: false, selectedTech: targetWork ? targetWork.technicianName : self.data.selectedTech });
        self.applyFilter();
      })
      .catch(function (err) {
        if (requestId !== self._worksRequest) return;
        console.error('loadWorks error:', err);
        self.setData({ loading: false, loadFailed: true });
      });
  },

  applyFilter: function () {
    var selected = this.data.selectedTech;
    var keyword = this.data.keyword;
    var targetTechId = this.data.targetTechId;
    var filtered = targetTechId
      ? this.data.works.filter(function (w) { return String(w.technicianId) === targetTechId; })
      : (selected === '全部'
        ? this.data.works
        : this.data.works.filter(function (w) { return w.technicianName === selected; }));
    if (keyword) {
      var kw = String(keyword).toLowerCase();
      filtered = filtered.filter(function (w) {
        var searchable = [w.title, w.suitableScene, w.outfitSuggestion].concat(w.tags || []).join(' ').toLowerCase();
        return searchable.indexOf(kw) >= 0;
      });
    }
    if (this.data.selectedCategory !== '全部场景') {
      var selectedCategory = this.data.selectedCategory;
      filtered = filtered.filter(function (w) { return matchesSceneCategory(w, selectedCategory); });
    }

    var waterfallCols = buildColumns(filtered, this._layout || getLayout({ paddingRpx: 32, gapRpx: 16 }));

    this.setData({ filteredWorks: filtered, waterfallCols: waterfallCols });
  },

  switchSort: function (e) {
    var key = e.currentTarget.dataset.key;
    var dirs = this.data.sortDirs;
    if (key === this.data.sortBy) {
      dirs[key] = dirs[key] === 'desc' ? 'asc' : 'desc';
    } else {
      dirs[key] = 'desc';
    }
    this.setData({ sortBy: key, sortDirs: dirs });
    // 先用已有数据立即排序，再从后端刷新
    this.sortWorks();
    this.loadWorks();
  },

  sortWorks: function () {
    var sortBy = this.data.sortBy;
    var dir = this.data.sortDirs[sortBy] === 'asc' ? -1 : 1;
    var works = this.data.works.slice();
    works.sort(function (a, b) {
      if (sortBy === 'likes') return (b.likeCount - a.likeCount) * dir;
      if (sortBy === 'comments') return (b.commentCount - a.commentCount) * dir;
      if (sortBy === 'favorites') return (b.favoriteCount - a.favoriteCount) * dir;
      return (new Date(b.createdAt) - new Date(a.createdAt)) * dir;
    });
    this.setData({ works: works });
    this.applyFilter();
  },

  switchTech: function (e) {
    var name = e.currentTarget.dataset.name;
    this.setData({ selectedTech: name, targetTechId: '' });
    this.applyFilter();
  },

  switchCategory: function (e) {
    this.setData({ selectedCategory: e.currentTarget.dataset.name });
    this.applyFilter();
  },

  onAvatarError: function (e) {
    var id = e.currentTarget.dataset.id;
    var works = this.data.works.map(function (w) {
      if (String(w.id) === String(id)) {
        w.technicianAvatarUrl = '';
      }
      return w;
    });
    this.setData({ works: works });
    this.applyFilter();
  },

  viewWork: function (e) {
    var id = (e.detail && e.detail.id) || e.currentTarget.dataset.id;
    var path = this.data.businessPage ? '/pages/client/public-work/index?id=' : '/pages/client/work-detail/index?id=';
    var invite = this.inviteCode ? '&invite=' + encodeURIComponent(this.inviteCode) : '';
    var source = this.entrySource || (this.data.businessPage ? 'artist_home' : 'works');
    wx.navigateTo({ url: path + id + invite + '&source=' + encodeURIComponent(source) + '&channel=wechat_share' });
  },

  viewArtist: function (e) {
    var id = (e.detail && e.detail.id) || e.currentTarget.dataset.id;
    if (id) {
      var invite = this.inviteCode ? '&invite=' + encodeURIComponent(this.inviteCode) : '';
      wx.navigateTo({ url: '/pages/client/artist-home/index?id=' + id + invite + '&source=' + encodeURIComponent(this.entrySource || 'works') });
    }
  },

  bookArtist: function () {
    var artist = this.data.artist;
    if (!artist) return;
    if (artist.acceptingBookings === false) {
      wx.showToast({ title: '这位美甲师暂未接单', icon: 'none' });
      return;
    }
    var app = getApp();
    var source = this.entrySource || 'card';
    var target = '/pages/client/artist-home/index?id=' + artist.id + '&source=' + encodeURIComponent(source) + (artist.invitationCode ? '&invite=' + encodeURIComponent(artist.invitationCode) : '') + '&book=1';
    if (!app.globalData.token || wx.getStorageSync('role') !== 'client') {
      wx.navigateTo({
        url: buildClientLoginUrl(target, {
          source: source,
          inviteCode: artist.invitationCode,
          quickBookingTechId: artist.id
        })
      });
      return;
    }
    var bindings = wx.getStorageSync('client_bindings') || [];
    var bound = bindings.some(function (binding) {
      return String((binding.technician && binding.technician.id) || binding.id) === String(artist.id);
    });
    if (bound) {
      wx.navigateTo({ url: '/pages/client/create-order/index?techId=' + artist.id + '&invite=' + encodeURIComponent(artist.invitationCode || '') + '&source=' + encodeURIComponent(source) });
      return;
    }
    if (!artist.invitationCode) {
      wx.showToast({ title: '该美甲师暂未开放预约', icon: 'none' });
      return;
    }
    wx.showModal({
      title: '绑定后预约',
      content: '绑定 ' + (artist.name || '该美甲师') + ' 后即可查看可约时段并提交预约。',
      confirmText: '绑定并预约',
      success: function (result) {
        if (!result.confirm) return;
        api.client.profile.bindQuickBooking(Number(artist.id), artist.invitationCode).then(function () {
          wx.navigateTo({ url: '/pages/client/create-order/index?techId=' + artist.id + '&invite=' + encodeURIComponent(artist.invitationCode) + '&source=' + encodeURIComponent(source) });
        }).catch(function (err) {
          wx.showToast({ title: err.message || '绑定失败，请稍后重试', icon: 'none' });
        });
      }
    });
  },

  navigateToAddress: function (e) {
    var idx = e.currentTarget.dataset.idx;
    var shop = (this.data.shopAddresses || [])[idx];
    if (!shop) return;
    var lat = parseFloat(shop.latitude) || 0;
    var lng = parseFloat(shop.longitude) || 0;
    if (!lat && !lng) { wx.showToast({ title: '暂无导航信息', icon: 'none' }); return; }
    wx.openLocation({
      latitude: lat,
      longitude: lng,
      name: shop.name || '工作室',
      address: shop.displayAddress || '',
      scale: 18
    });
  },

  openShopGuidance: function (e) {
    var shop = (this.data.shopAddresses || [])[e.currentTarget.dataset.idx];
    var artist = this.data.artist || {};
    if (!shop || !artist.id) return;
    wx.navigateTo({
      url: '/pages/client/shop-guidance/index?techId=' + artist.id + '&shopName=' + encodeURIComponent(shop.name || '') + '&address=' + encodeURIComponent(shop.displayAddress || '')
    });
  },

  onShareAppMessage: function () {
    var artist = this.data.artist;
    if (!artist) return { title: 'OnlyNail', path: '/pages/client/home/index' };
    return {
      title: require('../../../utils/share-copy').buildArtistShareTitle(artist),
      path: '/pages/client/artist-home/index?id=' + artist.id + '&source=card' + (artist.invitationCode ? '&invite=' + encodeURIComponent(artist.invitationCode) : ''),
      imageUrl: artist.avatarUrl || (this.data.works[0] && this.data.works[0].coverUrl) || ''
    };
  },

  onShareTimeline: function () {
    var artist = this.data.artist;
    if (!artist) return { title: '美甲作品', query: '' };
    return {
      title: require('../../../utils/share-copy').buildArtistShareTitle(artist),
      query: 'techId=' + encodeURIComponent(artist.id) + '&source=card' + (artist.invitationCode ? '&invite=' + encodeURIComponent(artist.invitationCode) : ''),
      imageUrl: artist.avatarUrl || (this.data.works[0] && this.data.works[0].coverUrl) || ''
    };
  },

  onPullDownRefresh: function () {
    var self = this;
    if (this.data.businessPage) this.loadBusinessPage(); else this.loadWorks();
    setTimeout(function () { wx.stopPullDownRefresh(); }, 1000);
  }
});
