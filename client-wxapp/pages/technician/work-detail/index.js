const uiColors = require('../../../utils/colors');
const api = require('../../../services/api');
const { normalizeWorkDetail } = require('../../../utils/normalize-work');
const { trackConversion } = require('../../../utils/conversion-tracking');
const { goHome } = require('../../../utils/entry-navigation');
const shareAuth = require('../../../utils/share-auth-flow');
const { buildClientLoginUrl } = require('../../../utils/artist-navigation');
const { rememberShareRegistration } = require('../../../utils/work-share-registration');
const detailContext = require('../utils/work-detail-context') || {};
const buildTechSnapshot = typeof detailContext.buildTechSnapshot === 'function' ? detailContext.buildTechSnapshot : () => null;
const buildShopInfo = typeof detailContext.buildShopInfo === 'function' ? detailContext.buildShopInfo : () => null;
const buildRecommendedWorks = typeof detailContext.buildRecommendedWorks === 'function' ? detailContext.buildRecommendedWorks : () => [];
const extractWorksList = typeof detailContext.extractWorksList === 'function' ? detailContext.extractWorksList : () => [];

function canShareWork(work) {
  return work.publicationStatus === 'approved'
    && work.isVisible !== false
    && work.visibilityScope === 'public'
    && work.assetStatus === 'public'
    && work.publicAuthorizationStatus === 'authorized'
    && !work.archivedAt;
}

function getMarketingState(work) {
  if (canShareWork(work)) {
    return {
      available: true,
      title: '作品营销与获客分发',
      description: '生成朋友圈海报和小红书素材，客户扫码预约后自动绑定到你的账号。',
      actionText: '生成素材',
      disabled: false
    };
  }
  if (work.archivedAt) {
    return { available: false, title: '获客助手暂不可用', description: '该作品已归档，恢复后才能用于公开获客。', actionText: '已归档', disabled: true };
  }
  if (work.publicationStatus === 'pending') {
    return { available: false, title: '获客助手审核中', description: '作品审核通过并公开后，即可生成获客素材。', actionText: '审核中', disabled: true };
  }
  if (work.publicationStatus === 'rejected') {
    return { available: false, title: '完善作品后开启获客', description: '作品审核未通过，请根据审核意见修改后重新提交。', actionText: '查看并修改', disabled: false };
  }
  if (work.publicationStatus !== 'approved') {
    return { available: false, title: '发布作品后开启获客', description: '作品需要先提交并通过审核，才能生成公开分发素材。', actionText: '完善作品', disabled: false };
  }
  if (work.isVisible === false) {
    return { available: false, title: '公开作品后开启获客', description: '该作品当前已隐藏，公开展示后才能用于获客分发。', actionText: '去公开', disabled: false };
  }
  if (work.visibilityScope !== 'public') {
    return { available: false, title: '公开作品后开启获客', description: '该作品仅指定客户可见，调整为公开作品后才能分发。', actionText: '调整范围', disabled: false };
  }
  if (work.assetStatus !== 'public') {
    return { available: false, title: '完善公开素材', description: '作品图片尚未完成公开处理，请检查并重新保存作品。', actionText: '检查作品', disabled: false };
  }
  return { available: false, title: '完善公开授权', description: '作品的公开展示授权尚未完成，完善后即可生成获客素材。', actionText: '完善授权', disabled: false };
}

function formatTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const now = new Date();
  const diff = now - d;
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前';
  if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前';
  if (diff < 604800000) return Math.floor(diff / 86400000) + '天前';
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return `${m}月${day}日`;
}

Page({
  onPageScroll(e) {
    const detail = this.selectComponent('#work-detail');
    if (detail) detail.updateScroll(e.scrollTop);
  },
  data: {
    sharePath: '',
    shareEligible: false,
    marketingState: {},
    work: {},
    imageUrls: [],
    shopInfo: null,
    recommendedWorks: [],
    loading: false,
    loadFailed: false,
    loadErrorText: '',
    canRetryLoad: false,
    currentImageIndex: 0,
    viewerOpen: false,
    viewerIndex: 0,
    viewerCloseTop: 48,
    socialLoading: false,
    showShareSheet: false,
    isAuthor: true,
    showBookSame: false
  },

  onLoad(options) {
    const launchOptions = (typeof wx.getLaunchOptionsSync === 'function') ? wx.getLaunchOptionsSync() : {};
    const isSinglePage = launchOptions.scene === 1154;
    const isMoments = options.channel === 'wechat_moments' || isSinglePage;
    this.isMomentsVisitor = isMoments;
    this.options = options || {};

    if (isMoments) {
      this.setData({ isAuthor: false, showBookSame: true });
    }

    if (options.channel === 'wechat_moments' && (options.id || options.shareToken) && !isSinglePage) {
      const publicParams = [];
      if (options.shareToken) publicParams.push('shareToken=' + encodeURIComponent(options.shareToken));
      else publicParams.push('id=' + encodeURIComponent(options.id));
      if (options.invite) publicParams.push('invite=' + encodeURIComponent(options.invite));
      publicParams.push('source=' + encodeURIComponent(options.source || 'work_share'));
      publicParams.push('channel=wechat_moments');
      try {
        wx.redirectTo({ url: '/pages/client/public-work/index?' + publicParams.join('&'), fail: () => this.setupAndLoad(options) });
        return;
      } catch (_) {}
    }
    this.setupAndLoad(options);
  },

  setupAndLoad(options) {
    try {
      const rect = wx.getMenuButtonBoundingClientRect();
      this.setData({ viewerCloseTop: rect.top });
    } catch (e) {}
    if (options.id || options.shareToken) {
      this.workId = options.id ? parseInt(options.id) : 0;
      this.shareToken = options.shareToken || '';
      this.loadWork();
    } else {
      this.setData({ loadFailed: true, loadErrorText: '作品参数无效', canRetryLoad: false });
    }
  },

  onShow() {
    if (this.workId) {
      this.loadWork();
    }
  },

  async loadWork() {
    if (this._loadingWork || (!this.workId && !this.shareToken)) return;
    this.setData({ sharePath: '' });
    wx.hideShareMenu();
    this._loadingWork = true;
    this.setData({ loading: true, loadFailed: false, loadErrorText: '', canRetryLoad: false });
    try {
      // 分享访客（朋友圈单页模式等）无美甲师登录态，只能走公开接口；
      // shareToken 是限时授权令牌，必须走 shared 通道，不能当作作品 ID。
      const loadPublicWork = () => (this.shareToken
        ? api.public.works.shared(this.shareToken)
        : api.public.works.detail(this.workId));
      let rawWork = null;
      if (this.isMomentsVisitor) {
        // 访客态禁止打鉴权接口：401 会触发全局跳登录，分享落地页直接丢失
        rawWork = await loadPublicWork().catch(() => null);
        if (!rawWork) throw new Error('作品暂时无法加载');
      } else {
        try {
          rawWork = await api.technician.works.detail(this.workId);
        } catch (authErr) {
          rawWork = await loadPublicWork();
          this.setData({ isAuthor: false, showBookSame: true });
        }
      }
      const work = normalizeWorkDetail(rawWork);
      if (typeof work.tags === 'string') {
        try { work.tags = JSON.parse(work.tags); } catch (_) {
          work.tags = work.tags.split(/[,，]/).map(s => s.trim()).filter(Boolean);
        }
      }
      work.tags = Array.isArray(work.tags) ? work.tags : [];
      if (work.sourceService) {
        work.sourceService.dateText = work.sourceService.completedAt
          ? formatTime(work.sourceService.completedAt)
          : '';
      }
      // mapWork 输出 imageUrls 数组；旧数据可能仍是 images（JSON 串）；都没有时退回封面。
      let imageUrls = Array.isArray(work.imageUrls) && work.imageUrls.length
        ? work.imageUrls.slice()
        : (work.images ? (typeof work.images === 'string' ? JSON.parse(work.images) : work.images) : []);
      if (imageUrls.length === 0 && work.coverUrl) imageUrls.push(work.coverUrl);

      const currentTech = wx.getStorageSync('technician_userInfo') || wx.getStorageSync('userInfo') || {};
      const currentTechId = currentTech.id || currentTech.technicianId;
      // 在美甲师端工作台内管理的作品，天然属于当前美甲师的资产
      const isAuthor = !this.isMomentsVisitor && (
        !currentTechId ||
        !work.technicianId ||
        Number(work.technicianId) === Number(currentTechId) ||
        (work.technician && Number(work.technician.id) === Number(currentTechId))
      );
      if (isAuthor && currentTechId) {
        work.technicianId = work.technicianId || currentTechId;
        if (!work.technician || !work.technician.id) {
          work.technician = { ...(work.technician || {}), id: currentTechId, name: currentTech.name || work.technicianName || '美甲师' };
        }
      }

      this.setData({
        work,
        imageUrls,
        isAuthor,
        showBookSame: !isAuthor,
        shopInfo: buildShopInfo(null, null, work.shops || [], work),
        shareEligible: canShareWork(work),
        marketingState: getMarketingState(work),
        loading: false,
        loadFailed: false
      });
      this.prepareSharePath();
      this.loadProductContext(work);
    } catch (err) {
      const authFailed = [401, 403].includes(Number(err.code || err.statusCode));
      this.setData({
        loading: false,
        loadFailed: true,
        loadErrorText: authFailed ? (err.message || '请重新登录后查看作品') : '作品暂时无法加载',
        canRetryLoad: !authFailed
      });
    } finally {
      this._loadingWork = false;
    }
  },

  async loadProductContext(work) {
    const profile = wx.getStorageSync('technician_userInfo') || wx.getStorageSync('userInfo') || {};
    const technicianId = work.technicianId || (work.technician && work.technician.id) || profile.id || profile.technicianId;
    if (!technicianId || !this.workId) return;
    const requestId = this._contextReq = (this._contextReq || 0) + 1;
    try {
      const results = await Promise.all([
        api.public.artists.detail(String(technicianId)).catch(() => null),
        api.public.brands && api.public.brands.profile
          ? api.public.brands.profile(String(technicianId)).catch(() => null)
          : Promise.resolve(null),
        this.data.isAuthor && !this.isMomentsVisitor
          ? api.technician.works.list({ page: 1, pageSize: 12 }).catch(() => null)
          : (api.public.works.list({ techId: String(technicianId), limit: 12 }).catch(() => null))
      ]);
      if (requestId !== this._contextReq || String(this.workId) !== String(work.id)) return;
      const artistRes = results[0];
      const brandRes = results[1];
      const worksRes = results[2];
      const techSnapshot = buildTechSnapshot(artistRes, brandRes, work);
      const shopInfo = buildShopInfo(artistRes, brandRes, work.shops || [], work);
      const recommendedWorks = buildRecommendedWorks(extractWorksList(worksRes), work.id, techSnapshot, 6, shopInfo);
      this.setData({ shopInfo, recommendedWorks });
    } catch (_) {}
  },

  async prepareSharePath() {
    if (this._sharePreparing) return;
    const work = this.data.work || {};
    const canSharePublicly = canShareWork(work);
    if (!canSharePublicly) {
      this.setData({ sharePath: '' });
      wx.hideShareMenu();
      return;
    }
    this._sharePreparing = true;
    try {
      // 服务端确认该作品当前可公开访问，不能把私密作品按普通 ID 分享。
      const publicWork = await api.public.works.detail(this.workId);
      const technicianId = work.technicianId || (work.technician || {}).id || publicWork.technicianId || (publicWork.technician || {}).id;
      if (!technicianId) throw new Error('作品所属美甲师信息缺失');
      const artistResult = await api.public.artists.detail(String(technicianId));
      const artist = artistResult.artist || artistResult || {};
      if (artist.id && String(artist.id) !== String(technicianId)) throw new Error('作品归属校验失败');
      const profile = wx.getStorageSync('userInfo') || wx.getStorageSync('technician_userInfo') || {};
      const profileId = profile.id || profile.technicianId;
      const profileMatches = !profileId || String(profileId) === String(technicianId);
      const inviteCode = artist.invitationCode
        || ((publicWork.technician || {}).invitationCode || '')
        || (profileMatches ? (profile.invitationCode || profile.inviteCode || '') : '');
      if (!inviteCode) throw new Error('美甲师邀请信息不可用');
      this.setData({
        sharePath: '/pages/client/public-work/index?id=' + this.workId
          + '&invite=' + encodeURIComponent(inviteCode)
          + '&source=work_share&channel=wechat_share'
      });
      wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] });
    } catch (err) {
      this.setData({ sharePath: '' });
    } finally {
      this._sharePreparing = false;
    }
  },

  onShareAppMessage() {
    if (!this.data.sharePath) return { title: 'OnlyNail', path: '/pages/client/home/index' };
    trackConversion({ eventType: 'work_share_intent', workId: this.data.work.id || this.workId, technicianId: this.data.work.technicianId || (this.data.work.technician || {}).id, channel: 'wechat_share', touchpoint: 'work_share' });
    return {
      title: require('../../../utils/share-copy').buildWorkShareTitle(this.data.work),
      path: this.data.sharePath,
      imageUrl: this.data.imageUrls[0] || ''
    };
  },

  onShareTimeline() {
    if (!this.data.sharePath) return { title: '美甲作品', query: '' };
    trackConversion({ eventType: 'work_share_intent', workId: this.data.work.id || this.workId, technicianId: this.data.work.technicianId || (this.data.work.technician || {}).id, channel: 'wechat_moments', touchpoint: 'work_share' });
    return {
      title: require('../../../utils/share-copy').buildWorkTimelineTitle(this.data.work),
      query: this.data.sharePath.split('?')[1].replace(/channel=[^&]*/, 'channel=wechat_moments'),
      imageUrl: this.data.imageUrls[0] || ''
    };
  },

  goBack() {
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
    if (pages.length > 1) {
      wx.navigateBack({ fail: () => goHome() });
      return;
    }
    goHome();
  },

  goHome() {
    goHome();
  },

  async bookSameStyle() {
    const work = this.data.work;
    if (!work || !work.id || this._bookingOpening) return;
    if (this.data.isAuthor) {
      this.editWork();
      return;
    }
    this._bookingOpening = true;
    try {
      trackConversion({
        eventType: 'booking_intent',
        workId: work.id,
        technicianId: work.technicianId || (work.technician || {}).id,
        channel: this.isMomentsVisitor ? 'wechat_moments' : 'work_share',
        touchpoint: 'work_share',
        shareToken: this.shareToken
      });
      const techId = work.technicianId || (work.technician || {}).id;
      if (!techId) return wx.showToast({ title: '作品美甲师信息不完整', icon: 'none' });
      if (work.acceptingBookings === false) {
        return wx.showToast({ title: '这位美甲师暂未接单', icon: 'none' });
      }
      if (shareAuth.isTechnician()) {
        return shareAuth.explainClientOnly();
      }
      const launch = typeof wx.getLaunchOptionsSync === 'function' ? wx.getLaunchOptionsSync() : {};
      if (launch && launch.scene === 1154) {
        wx.showModal({
          title: '进入小程序预约',
          content: '请点击页面底部“前往小程序”，进入后即可一键授权并预约该款式。',
          showCancel: false,
          confirmText: '我知道了'
        });
        return;
      }
      const redirect = this.shareToken
        ? `/pages/client/public-work/index?shareToken=${encodeURIComponent(this.shareToken)}&book=1`
        : `/pages/client/public-work/index?id=${encodeURIComponent(work.id)}&book=1`;
      if (!shareAuth.isClient()) {
        rememberShareRegistration({
          shareWorkId: Number(work.id),
          shareToken: this.shareToken,
          shareChannel: this.isMomentsVisitor ? 'wechat_moments' : 'work_share'
        }, redirect);
        const inviteCode = (work.technician && work.technician.invitationCode) || work.invitationCode || (this.options && this.options.invite) || '';
        wx.navigateTo({
          url: buildClientLoginUrl(redirect, {
            source: 'work_share',
            inviteCode,
            quickBookingTechId: techId
          })
        });
        return;
      }
      wx.showLoading({ title: '正在关联美甲师', mask: true });
      await api.client.profile.bindSharedWork(Number(work.id), this.shareToken);
      shareAuth.cacheBindings(await api.auth.getUserInfo('client'));
      wx.hideLoading();
      const shareQuery = this.shareToken ? '&shareToken=' + encodeURIComponent(this.shareToken) : '';
      const inviteCode = (work.technician && work.technician.invitationCode) || work.invitationCode || (this.options && this.options.invite) || '';
      const inviteQuery = inviteCode ? '&invite=' + encodeURIComponent(inviteCode) : '';
      wx.navigateTo({
        url: `/pages/client/create-order/index?workId=${work.id}&techId=${techId}${shareQuery}${inviteQuery}&source=work_share`
      });
    } catch (err) {
      wx.hideLoading();
      wx.showModal({
        title: '预约准备未完成',
        content: (err.message || '暂时无法关联美甲师') + '。你可以稍后再次点击预约重试。',
        showCancel: false,
        confirmText: '我知道了'
      });
    } finally {
      this._bookingOpening = false;
    }
  },

  editWork() {
    if (!this.workId) return;
    const url = `/pages/technician/work-edit/index?id=${this.workId}`;
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
    if (pages.length >= 10) {
      wx.redirectTo({ url });
    } else {
      wx.navigateTo({ url, fail: () => wx.redirectTo({ url }) });
    }
  },

  openShopHome() {
    const shopInfo = this.data.shopInfo || {};
    const technicianId = shopInfo.technicianId || this.data.work.technicianId || (this.data.work.technician && this.data.work.technician.id);
    if (!technicianId || !shopInfo.hasShopPage) return;
    wx.navigateTo({
      url: `/pages/client/shop-guidance/index?view=shop&techId=${encodeURIComponent(technicianId)}&shopName=${encodeURIComponent(shopInfo.shopName || '')}&address=${encodeURIComponent(shopInfo.detailAddress || shopInfo.address || '')}`
    });
  },

  openGuidance() {
    const shopInfo = this.data.shopInfo || {};
    const technicianId = shopInfo.technicianId || this.data.work.technicianId || (this.data.work.technician && this.data.work.technician.id);
    if (!technicianId) return;
    wx.navigateTo({
      url: `/pages/client/shop-guidance/index?techId=${encodeURIComponent(technicianId)}&shopName=${encodeURIComponent(shopInfo.shopName || '')}&address=${encodeURIComponent(shopInfo.address || '')}`
    });
  },

  openRecommendedWork(e) {
    const id = e && e.detail && e.detail.id;
    if (!id) return;
    wx.navigateTo({ url: `/pages/technician/work-detail/index?id=${encodeURIComponent(id)}` });
  },

  openSourceRecord() {
    const source = this.data.work && this.data.work.sourceService;
    if (source && source.orderId && source.recordId) {
      wx.navigateTo({ url: `/pages/technician/complete-service/index?id=${source.orderId}&mode=record` });
    }
  },

  openSourceOrder() {
    const source = this.data.work && this.data.work.sourceService;
    if (source && source.orderId) {
      wx.navigateTo({ url: `/pages/technician/order-detail/index?id=${source.orderId}` });
    }
  },

  showWorkActions(e) {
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
          if (res.tapIndex === 4) return this.editWork();
          if (res.tapIndex === 5) return this.confirmDeleteWork(id);
          const messages = [visible ? '作品已隐藏' : '作品已显示', pinned ? '已取消作品置顶' : '作品已置顶', featured ? '已移出主页精选' : '已加入主页精选'];
          wx.showToast({ title: messages[res.tapIndex], icon: 'success' });
          this.loadWork();
        } catch (err) {
          wx.showToast({ title: err.message || '操作失败', icon: 'none' });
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
      success: (res) => { if (res.confirm) this.deleteWork(id); }
    });
  },

  async deleteWork(id) {
    try {
      wx.showLoading({ title: '删除中...' });
      await api.technician.works.delete(id);
      wx.hideLoading();
      wx.showToast({ title: '已删除', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 400);
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: err.message || '删除失败', icon: 'none' });
    }
  },

  onImageScroll(e) {
    const scrollLeft = e.detail.scrollLeft;
    const width = e.detail.scrollWidth / this.data.imageUrls.length;
    const index = Math.round(scrollLeft / width);
    if (index !== this.data.currentImageIndex) {
      this.setData({ currentImageIndex: index });
    }
  },

  openViewer(e) {
    const index = e.currentTarget.dataset.index;
    this.setData({ viewerOpen: true, viewerIndex: index });
  },

  closeViewer() {
    this.setData({ viewerOpen: false });
  },

  onViewerSwiperChange(e) {
    const index = e.detail.current;
    if (index !== this.data.viewerIndex) {
      this.setData({ viewerIndex: index, currentImageIndex: index });
    }
  },

  async toggleLike() {
    if (this.data.socialLoading) return;
    this.setData({ socialLoading: true });
    try {
      const res = await api.technician.works.like(this.workId);
      const work = { ...this.data.work };
      work.isLiked = res.liked;
      work.likeCount = Math.max(0, (work.likeCount || 0) + (res.liked ? 1 : -1));
      this.setData({ work });
      wx.showToast({ title: res.liked ? '点赞成功' : '去掉点赞成功', icon: 'none' });
    } catch (err) {
      wx.showToast({ title: '操作失败', icon: 'none' });
    } finally {
      this.setData({ socialLoading: false });
    }
  },

  async toggleFavorite() {
    if (this.data.socialLoading) return;
    this.setData({ socialLoading: true });
    try {
      const res = await api.technician.works.favorite(this.workId);
      const work = { ...this.data.work };
      work.isFavorited = res.favorited;
      work.favoriteCount = Math.max(0, (work.favoriteCount || 0) + (res.favorited ? 1 : -1));
      this.setData({ work });
      wx.showToast({ title: res.favorited ? '收藏成功' : '取消收藏成功', icon: 'none' });
    } catch (err) {
      wx.showToast({ title: '操作失败', icon: 'none' });
    } finally {
      this.setData({ socialLoading: false });
    }
  },

  openMarketingSheet() {
    if (!this.data.shareEligible) {
      wx.showToast({ title: '作品未公开发布，暂无法营销分发', icon: 'none' });
      return;
    }
    this.setData({ showShareSheet: true });
  },

  handleMarketingAction() {
    const state = this.data.marketingState || {};
    if (state.disabled) return;
    if (state.available) {
      this.openMarketingSheet();
      return;
    }
    this.editWork();
  },

  closeMarketingSheet() {
    this.setData({ showShareSheet: false });
  }
});
