const api = require('../../../services/api');
const { normalizeWorkDetail } = require('../../../utils/normalize-work');
const { goHome: goEntryHome } = require('../../../utils/entry-navigation');
const { buildClientLoginUrl } = require('../../../utils/artist-navigation');
const detailContext = require('../utils/work-detail-context') || {};
const buildTechSnapshot = typeof detailContext.buildTechSnapshot === 'function' ? detailContext.buildTechSnapshot : () => null;
const buildShopInfo = typeof detailContext.buildShopInfo === 'function' ? detailContext.buildShopInfo : () => null;
const buildRecommendedWorks = typeof detailContext.buildRecommendedWorks === 'function' ? detailContext.buildRecommendedWorks : () => [];
const extractWorksList = typeof detailContext.extractWorksList === 'function' ? detailContext.extractWorksList : () => [];

Page({
  onPageScroll(e) {
    const detail = this.selectComponent('#work-detail');
    if (detail) detail.updateScroll(e.scrollTop);
  },
  data: {
    work: {},
    imageUrls: [],
    shopInfo: null,
    recommendedWorks: [],
    recommendShowArtist: false,
    liking: false,
    favoriting: false,
    loading: true,
    loadFailed: false,
    loadErrorText: '',
    canRetryLoad: false,
    currentImageIndex: 0,
    techAvatar: '',
    techName: '',
    permissions: { canView: true, canShare: true, canFavorite: true, canLike: true },
    sharePath: '',
    showShareSheet: false,
    isSinglePageMode: false
  },

  onLoad: function (options) {
    var launch = typeof wx.getLaunchOptionsSync === 'function' ? wx.getLaunchOptionsSync() : {};
    var isSinglePageMode = !!(launch && launch.scene === 1154);
    this.setData({ isSinglePageMode: isSinglePageMode });
    this.shareToken = options.shareToken || '';
    if (!isSinglePageMode && options.channel === 'wechat_moments' && (options.id || options.shareToken)) {
      var publicParams = [];
      if (options.shareToken) publicParams.push('shareToken=' + encodeURIComponent(options.shareToken));
      else publicParams.push('id=' + encodeURIComponent(options.id));
      if (options.invite) publicParams.push('invite=' + encodeURIComponent(options.invite));
      publicParams.push('source=' + encodeURIComponent(options.source || 'work_share'));
      publicParams.push('channel=wechat_moments');
      wx.redirectTo({ url: '/pages/client/public-work/index?' + publicParams.join('&') });
      return;
    }
    this.resumeBooking = options.book === '1';
    if (options.id || options.shareToken) {
      this.workId = options.id ? parseInt(options.id) : 0;
      this.loadWork();
    } else {
      this.setData({ loading: false, loadFailed: true, loadErrorText: '作品参数无效', canRetryLoad: false });
    }
  },

  onShow: function () {
    if (this.workId && !this._loaded) {
      this.loadWork();
    }
  },

  loadWork: function () {
    if (this._loadingWork || (!this.workId && !this.shareToken)) return;
    var self = this;
    self._loadingWork = true;
    self.setData({ sharePath: '' });
    wx.hideShareMenu();
    self.setData({ loading: true, loadFailed: false, loadErrorText: '', canRetryLoad: false });
    var loader = self.data.isSinglePageMode
      ? (self.shareToken ? api.public.works.shared(self.shareToken) : api.public.works.detail(self.workId))
      : api.client.works.detail(self.workId);
    loader.then(function (rawWork) {
      var work = normalizeWorkDetail(rawWork);
      work.tags = work.tags ? (typeof work.tags === 'string' ? JSON.parse(work.tags) : work.tags) : [];
      // mapWork 输出 imageUrls 数组；旧数据可能仍是 images（JSON 串）；都没有时退回封面。
      var imageUrls = Array.isArray(work.imageUrls) && work.imageUrls.length
        ? work.imageUrls.slice()
        : (work.images ? (typeof work.images === 'string' ? JSON.parse(work.images) : work.images) : []);
      if (imageUrls.length === 0 && work.coverUrl) imageUrls.push(work.coverUrl);

      var techName = work.technicianName || (work.technician && work.technician.name) || '';
      var techAvatar = work.technicianAvatarUrl || (work.technician && work.technician.avatarUrl) || '';

      self._loaded = true;
      self.setData({
        work: work,
        imageUrls: imageUrls,
        shopInfo: buildShopInfo(null, null, work.shops || [], work),
        techName: techName,
        techAvatar: techAvatar,
        loading: false,
        loadFailed: false,
        permissions: work.permissions || { canView: true, canShare: true, canFavorite: true, canLike: true }
      });
      self.prepareSharePath();
      self.loadProductContext(work);
      if (self.resumeBooking) {
        self.resumeBooking = false;
        self.bookSameStyle();
      }
    }).catch(function () {
      self.setData({ loading: false, loadFailed: true, loadErrorText: '作品暂时无法加载', canRetryLoad: true });
    }).finally(function () {
      self._loadingWork = false;
    });
  },

  loadProductContext: async function (work) {
    var technicianId = (work && (work.technicianId || (work.technician && work.technician.id))) || '';
    if (!technicianId || !this.workId) return;
    var requestId = this._contextReq = (this._contextReq || 0) + 1;
    try {
      var results = await Promise.all([
        api.public.artists.detail(String(technicianId)).catch(function () { return null; }),
        api.public.brands && api.public.brands.profile
          ? api.public.brands.profile(String(technicianId)).catch(function () { return null; })
          : Promise.resolve(null),
        api.public && api.public.works && api.public.works.list
          ? api.public.works.list({ techId: String(technicianId), limit: 12 }).catch(function () { return null; })
          : Promise.resolve(null)
      ]);
      if (requestId !== this._contextReq || String(this.workId) !== String(work.id)) return;
      var artistRes = results[0];
      var brandRes = results[1];
      var worksRes = results[2];
      var artist = (artistRes && (artistRes.artist || artistRes.technician || artistRes)) || {};
      if (artist.invitationCode) this.inviteCode = artist.invitationCode;
      var techSnapshot = buildTechSnapshot(artistRes, brandRes, work);
      var shopInfo = buildShopInfo(artistRes, brandRes, work.shops || [], work);
      var recommendedWorks = buildRecommendedWorks(extractWorksList(worksRes), work.id, techSnapshot, 6, shopInfo);
      if (!recommendedWorks.length && api.public && api.public.works && api.public.works.list) {
        var publicWorksRes = await api.public.works.list({ techId: String(technicianId), limit: 12 }).catch(function () { return null; });
        if (requestId !== this._contextReq) return;
        recommendedWorks = buildRecommendedWorks(extractWorksList(publicWorksRes), work.id, techSnapshot, 6, shopInfo);
      }
      if (!recommendedWorks.length && api.public && api.public.brands && api.public.brands.works) {
        var brandWorksRes = await api.public.brands.works(String(technicianId), { page: 1, pageSize: 12, imageSize: 'thumbnail' }).catch(function () { return null; });
        if (requestId !== this._contextReq) return;
        recommendedWorks = buildRecommendedWorks(extractWorksList(brandWorksRes), work.id, techSnapshot, 6, shopInfo);
      }
      var recommendShowArtist = false;
      if (!recommendedWorks.length) {
        var fallbackRes = await (
          api.client.featuredWorks
            ? api.client.featuredWorks({ limit: 8 }, { silent: true }).catch(function () { return null; })
            : Promise.resolve(null)
        );
        if (!fallbackRes && api.public && api.public.works && api.public.works.featured) {
          fallbackRes = await api.public.works.featured().catch(function () { return null; });
        }
        if (requestId !== this._contextReq) return;
        recommendedWorks = buildRecommendedWorks(extractWorksList(fallbackRes), work.id, null, 6);
        recommendShowArtist = recommendedWorks.length > 0;
      }
      this.setData({ shopInfo: shopInfo, recommendedWorks: recommendedWorks, recommendShowArtist: recommendShowArtist });
    } catch (_) {}
  },

  // ── 导航 ──────────────────────────────────

  goBack: function () {
    var pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
    if (pages.length > 1) {
      wx.navigateBack({ fail: function () { goEntryHome(); } });
      return;
    }
    goEntryHome();
  },

  goHome: function () {
    goEntryHome();
  },

  resolveInviteCode: async function () {
    var work = this.data.work || {};
    var technicianId = work.technicianId || (work.technician && work.technician.id);
    if (!technicianId) return '';
    var embeddedInvite = (work.technician && work.technician.invitationCode) || work.invitationCode || '';
    try {
      var result = await api.public.artists.detail(String(technicianId));
      var artist = result.artist || result || {};
      if (artist.id && String(artist.id) !== String(technicianId)) return '';
      this.inviteCode = artist.invitationCode || embeddedInvite;
    } catch (_) {
      this.inviteCode = embeddedInvite;
    }
    return this.inviteCode || '';
  },

  viewArtist: async function (e) {
    var work = this.data.work || {};
    var technicianId = (e && e.detail && e.detail.id) || work.technicianId || (work.technician && work.technician.id);
    if (!technicianId) return;
    var inviteCode = String(technicianId) === String(work.technicianId || (work.technician && work.technician.id))
      ? await this.resolveInviteCode()
      : '';
    if (!inviteCode) {
      try {
        var result = await api.public.artists.detail(String(technicianId));
        var artist = result.artist || result || {};
        inviteCode = artist.invitationCode || '';
      } catch (_) {}
    }
    if (!inviteCode) return wx.showToast({ title: '美甲师邀请信息暂不可用', icon: 'none' });
    wx.navigateTo({
      url: '/pages/client/artist-home/index?id=' + technicianId + '&invite=' + encodeURIComponent(inviteCode) + '&source=work_detail'
    });
  },

  openShopHome: function () {
    var shopInfo = this.data.shopInfo || {};
    var work = this.data.work || {};
    var technicianId = shopInfo.technicianId || work.technicianId || (work.technician && work.technician.id);
    if (!technicianId || !shopInfo.hasShopPage) return;
    wx.navigateTo({
      url: '/pages/client/shop-guidance/index?view=shop&techId=' + encodeURIComponent(technicianId)
        + '&shopName=' + encodeURIComponent(shopInfo.shopName || '')
        + '&address=' + encodeURIComponent(shopInfo.detailAddress || shopInfo.address || '')
    });
  },

  openGuidance: function () {
    var shopInfo = this.data.shopInfo || {};
    var work = this.data.work || {};
    var technicianId = shopInfo.technicianId || work.technicianId || (work.technician && work.technician.id);
    if (!technicianId) return;
    wx.navigateTo({
      url: '/pages/client/shop-guidance/index?techId=' + encodeURIComponent(technicianId)
        + '&shopName=' + encodeURIComponent(shopInfo.shopName || '')
        + '&address=' + encodeURIComponent(shopInfo.address || '')
    });
  },

  openRecommendedWork: function (e) {
    var id = e && e.detail && e.detail.id;
    if (!id) return;
    wx.navigateTo({ url: '/pages/client/work-detail/index?id=' + encodeURIComponent(id) });
  },

  viewAllWorks: function () {
    var work = this.data.work || {};
    var technicianId = work.technicianId || (work.technician && work.technician.id);
    if (!technicianId || this.data.recommendShowArtist) {
      wx.navigateTo({ url: '/pages/client/works/index' });
      return;
    }
    var invite = this.inviteCode ? '&invite=' + encodeURIComponent(this.inviteCode) : '';
    wx.navigateTo({
      url: '/pages/client/works/index?techId=' + encodeURIComponent(technicianId) + invite + '&source=work_detail&mode=gallery'
    });
  },

  // 预约同款
  bookSameStyle: async function () {
    var work = this.data.work;
    if (!work || !work.id || this._bookingOpening) return;
    var app = getApp();
    var role = wx.getStorageSync('role') || (app && app.globalData && app.globalData.role);
    var token = wx.getStorageSync('client_token') || wx.getStorageSync('token') || (app && app.globalData && app.globalData.token);
    if (role === 'technician') {
      wx.showToast({ title: '美甲师账号不能以客户身份预约', icon: 'none' });
      return;
    }
    var technicianId = work.technicianId || (work.technician && work.technician.id);
    if (!technicianId) {
      wx.showToast({ title: '暂无法获取美甲师信息', icon: 'none' });
      return;
    }
    var inviteCode = await this.resolveInviteCode();
    if (!inviteCode) return wx.showToast({ title: '美甲师邀请信息暂不可用', icon: 'none' });

    var isPriced = Boolean(work.pricingReady || (Number(work.standardPriceFen) > 0) || (Number(work.serviceSubtotalFen) > 0) || (Number(work.price) > 0));
    var referenceQuery = isPriced ? '' : '&reference=1';
    var target = '/pages/client/create-order/index?workId=' + work.id + '&techId=' + technicianId + '&invite=' + encodeURIComponent(inviteCode) + referenceQuery + '&source=work_detail';

    if (!token || role !== 'client') {
      wx.navigateTo({
        url: buildClientLoginUrl(target, {
          source: 'work_detail',
          inviteCode: inviteCode,
          quickBookingTechId: technicianId
        })
      });
      return;
    }

    this._bookingOpening = true;
    try {
      var bindings = wx.getStorageSync('client_bindings') || [];
      var isBound = bindings.some(function (b) {
        var t = b.technician || b;
        return Number(t.id) === Number(technicianId);
      });
      if (!isBound && inviteCode) {
        wx.showLoading({ title: '正在关联美甲师', mask: true });
        await api.client.profile.bindQuickBooking(Number(technicianId), inviteCode);
        wx.hideLoading();
      }
      wx.navigateTo({ url: target });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: err.message || '关联美甲师失败，请重试', icon: 'none' });
    } finally {
      this._bookingOpening = false;
    }
  },

  onShareAppMessage: function () {
    var work = this.data.work || {};
    if (!this.data.sharePath) return { title: 'OnlyNail', path: '/pages/client/home/index' };
    if (work.id) api.client.works.recordShare(work.id, 'wechat_friend').catch(function () {});
    return {
      title: require('../../../utils/share-copy').buildWorkShareTitle(work),
      path: this.data.sharePath,
      imageUrl: this.data.imageUrls[0] || ''
    };
  },

  openShareSheet: function () {
    if (!this.data.sharePath) return;
    this.setData({ showShareSheet: true });
  },

  closeShareSheet: function () {
    this.setData({ showShareSheet: false });
  },

  onShareTimeline: function () {
    var work = this.data.work || {};
    if (!this.data.sharePath) return { title: '美甲作品', query: '' };
    if (work.id) api.client.works.recordShare(work.id, 'wechat_moments').catch(function () {});
    return {
      title: require('../../../utils/share-copy').buildWorkTimelineTitle(work),
      query: this.data.sharePath.split('?')[1].replace(/channel=[^&]*/, 'channel=wechat_moments'),
      imageUrl: this.data.imageUrls[0] || ''
    };
  },

  prepareSharePath: function () {
    if (this._sharePreparing) return;
    this.setData({ sharePath: '' });
    wx.hideShareMenu();
    if (!this.data.permissions.canShare) return;
    this._sharePreparing = true;
    return Promise.all([
      api.client.works.createShareGrant(this.workId),
      this.resolveInviteCode()
    ]).then(([grant, inviteCode]) => {
      if (!grant.public && !/^[a-f0-9]{48}$/.test(grant.token || '')) throw new Error('分享授权无效');
      if (!inviteCode) throw new Error('美甲师邀请信息不可用');
      const basePath = grant.public
        ? '/pages/client/public-work/index?id=' + this.workId
        : '/pages/client/public-work/index?shareToken=' + grant.token;
      const path = basePath + '&invite=' + encodeURIComponent(inviteCode) + '&source=work_share&channel=wechat_share';
      this.setData({ sharePath: path });
      wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] });
    }).catch(() => this.setData({ sharePath: '' })).finally(() => { this._sharePreparing = false; });
  },

  // ── 图片轮播 / 预览 ──────────────────────

  onImageSwiperChange: function (e) {
    var index = e.detail.current;
    if (index !== this.data.currentImageIndex) {
      this.setData({ currentImageIndex: index });
    }
  },

  previewImage: function (e) {
    var url = e.currentTarget.dataset.url;
    wx.previewImage({
      current: url,
      urls: this.data.imageUrls
    });
  },

  // ── 点赞 / 收藏 ──────────────────────────

  toggleLike: function () {
    if (this.data.liking) return;
    var self = this;
    var work = self.data.work;
    self.setData({ liking: true });
    api.client.works.like(work.id).then(function (res) {
      work.isLiked = res.liked;
      work.likeCount = Math.max(0, (work.likeCount || 0) + (res.liked ? 1 : -1));
      self.setData({ work: work });
      wx.showToast({ title: res.liked ? '点赞成功' : '去掉点赞成功', icon: 'none' });
    }).catch(function (err) {
      wx.showToast({ title: err.message || '操作失败', icon: 'none' });
    }).finally(function () { self.setData({ liking: false }); });
  },

  toggleFavorite: function () {
    if (this.data.favoriting) return;
    var self = this;
    var work = self.data.work;
    self.setData({ favoriting: true });
    api.client.works.favorite(work.id).then(function (res) {
      work.isFavorited = res.favorited;
      work.favoriteCount = Math.max(0, (work.favoriteCount || 0) + (res.favorited ? 1 : -1));
      self.setData({ work: work });
      wx.showToast({ title: res.favorited ? '收藏成功' : '取消收藏成功', icon: 'none' });
    }).catch(function (err) {
      wx.showToast({ title: err.message || '操作失败', icon: 'none' });
    }).finally(function () { self.setData({ favoriting: false }); });
  }
});
