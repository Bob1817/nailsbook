const { supportWechat = '' } = require('../../config');
const sceneUtils = require('../../utils/work-scenes') || {};
const parseScenes = typeof sceneUtils.parseScenes === 'function'
  ? sceneUtils.parseScenes
  : (value) => Array.isArray(value) ? value : String(value || '').split(/[,，、\s]+/).map(s => s.trim()).filter(Boolean);


function formatFenYuan(fen) {
  const yuan = Number(fen || 0) / 100;
  return Number.isInteger(yuan) ? String(yuan) : yuan.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

const MIN_RECOMMEND_CARD_WIDTH_PX = 170;
const WIDE_BREAKPOINT_PX = 520;

function getViewportWidth() {
  try {
    if (typeof wx !== 'undefined' && wx.getWindowInfo) return wx.getWindowInfo().windowWidth || 375;
  } catch (e) {}
  try {
    if (typeof wx !== 'undefined' && wx.getSystemInfoSync) return wx.getSystemInfoSync().windowWidth || 375;
  } catch (e) {}
  return 375;
}

function buildRecommendedColumns(list) {
  const items = Array.isArray(list) ? list : [];
  if (!items.length) return [];
  const winWidth = Math.min(getViewportWidth(), 1120);
  const padding = winWidth >= WIDE_BREAKPOINT_PX ? 16 : 32 * (winWidth / 750);
  const gap = winWidth >= WIDE_BREAKPOINT_PX ? 10 : 16 * (winWidth / 750);
  const available = Math.max(0, winWidth - padding * 2);

  let columns = 2;
  for (let count = 5; count >= 2; count -= 1) {
    if (available - gap * (count - 1) >= count * MIN_RECOMMEND_CARD_WIDTH_PX) {
      columns = count;
      break;
    }
  }

  const cols = Array.from({ length: columns }, (_, index) => ({ id: `col-${index}`, items: [], height: 0 }));
  items.forEach((item) => {
    const ratio = (item.coverWidth > 0 && item.coverHeight > 0)
      ? Math.min(1.6, Math.max(0.7, item.coverHeight / item.coverWidth))
      : 1.25;
    let target = cols[0];
    for (let i = 1; i < cols.length; i += 1) {
      if (cols[i].height < target.height) target = cols[i];
    }
    target.items.push(item);
    target.height += ratio + 0.45;
  });
  return cols.filter((col) => col.items.length > 0).map(({ id, items: colItems }) => ({ id, items: colItems }));
}

Component({
  options: {
    multipleSlots: true
  },
  properties: {
    work: { type: Object, value: {} },
    imageUrls: { type: Array, value: [] },
    loading: { type: Boolean, value: false },
    loadFailed: { type: Boolean, value: false },
    loadErrorText: { type: String, value: '' },
    loadErrorDescription: { type: String, value: '' },
    canRetryLoad: { type: Boolean, value: false },
    isAuthor: { type: Boolean, value: false },
    isOwnerView: { type: Boolean, value: false },
    showBookSame: { type: Boolean, value: true },
    canShare: { type: Boolean, value: true },
    useShareSheet: { type: Boolean, value: false },
    isSinglePageMode: { type: Boolean, value: false },
    sharePath: { type: String, value: '' },
    isLoggedIn: { type: Boolean, value: false },
    canRetryShare: { type: Boolean, value: false },
    isClientView: { type: Boolean, value: false },
    visitorInfo: { type: Object, value: null },
    shopInfo: { type: Object, value: null },
    recommendedWorks: { type: Array, value: [] },
    recommendShowArtist: { type: Boolean, value: false }
  },
  data: {
    supportWechat: String(supportWechat).trim(),
    currentImageIndex: 0,
    wideViewport: false,
    shopEnvIndex: 0,
    displayDuration: '',
    displayScenes: [],
    displayOutfit: '',
    displayDesignIdea: '',
    serviceLines: [],
    recommendedCols: [],
    artistName: '',
    artistAvatar: '',
    artistMetaLine: '',
    artistBio: '',
    topButtonStyle: 'top: 44px;',
    topNavStyle: 'top: 44px; max-width: calc(100vw - 132px);',
    navSolid: false,
    navHeight: 96,
    hasHistory: false
  },
  observers: {
    work(work) {
      this.syncWorkMeta(work, this.properties && this.properties.visitorInfo, this.properties && this.properties.shopInfo);
    },
    visitorInfo(visitorInfo) {
      this.syncWorkMeta(this.properties && this.properties.work, visitorInfo, this.properties && this.properties.shopInfo);
    },
    shopInfo(shopInfo) {
      this.setData({ shopEnvIndex: 0 });
      this.syncWorkMeta(this.properties && this.properties.work, this.properties && this.properties.visitorInfo, shopInfo);
    },
    recommendedWorks(list) {
      this.setData({ recommendedCols: buildRecommendedColumns(list) });
    }
  },
  lifetimes: {
    detached() {
      this._readingGeneration = (this._readingGeneration || 0) + 1;
    },
    attached() {
      this._viewportWidth = getViewportWidth();
      this.setData({ wideViewport: this._viewportWidth >= 700 });
      this.syncTopNavMetrics();
    }
  },
  pageLifetimes: {
    show() {
      const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
      this.setData({ hasHistory: pages.length > 1 });
    },
    resize() {
      this.syncTopNavMetrics();
      this.updateScroll(this._scrollTop || 0);
      const width = getViewportWidth();
      if (width === this._viewportWidth) return;
      const anchor = this._readingAnchor;
      const generation = this._readingGeneration = (this._readingGeneration || 0) + 1;
      this._viewportWidth = width;
      this.setData({ wideViewport: width >= 700 });
      const rec = this.properties && this.properties.recommendedWorks;
      if (Array.isArray(rec) && rec.length) {
        this.setData({ recommendedCols: buildRecommendedColumns(rec) });
      }
      if (anchor && wx.nextTick) wx.nextTick(() => this.restoreReadingAnchor(anchor, generation));
    }
  },
  methods: {
    captureReadingAnchor() {
      if (!this.createSelectorQuery || this._readingQueryPending || getViewportWidth() !== this._viewportWidth) return;
      if (!(this._scrollTop > 0)) { this._readingAnchor = null; return; }
      this._readingQueryPending = true;
      const generation = this._readingGeneration || 0;
      this.createSelectorQuery().selectAll('.reading-anchor').boundingClientRect(rects => {
        this._readingQueryPending = false;
        if (generation !== (this._readingGeneration || 0)) return;
        const visible = (rects || []).filter(rect => rect.bottom > this.data.navHeight && rect.height > 0);
        // 推荐区优先定位具体作品，避免分栏后只回到整块列表顶部。
        const cards = visible.filter(rect => String(rect.dataset.anchor).startsWith('work-'));
        const candidates = cards.length && cards.some(rect => rect.top <= this.data.navHeight) ? cards : visible;
        candidates.sort((a, b) => Math.abs(a.top - this.data.navHeight) - Math.abs(b.top - this.data.navHeight));
        const rect = candidates[0];
        if (rect) this._readingAnchor = { key: rect.dataset.anchor, offset: rect.top - this.data.navHeight };
      }).exec();
    },
    restoreReadingAnchor(anchor, generation) {
      if (!this.createSelectorQuery || !wx.pageScrollTo || generation !== this._readingGeneration) return;
      this.createSelectorQuery().selectAll('.reading-anchor').boundingClientRect(rects => {
        if (generation !== this._readingGeneration) return;
        const rect = (rects || []).find(item => item.dataset.anchor === anchor.key);
        if (!rect) return;
        const scrollTop = Math.max(0, (this._scrollTop || 0) + rect.top - this.data.navHeight - anchor.offset);
        wx.pageScrollTo({ scrollTop, duration: 0 });
      }).exec();
    },
    syncTopNavMetrics() {
      try {
        const menu = wx.getMenuButtonBoundingClientRect();
        const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
        const maxNavWidth = menu && Number(menu.left) > 48 ? Math.max(120, Math.floor(menu.left - 28)) : 0;
        const topStyle = `top:${menu.top}px;`;
        this.setData({
          navHeight: menu.top + 52,
          topButtonStyle: topStyle,
          topNavStyle: maxNavWidth ? `${topStyle}max-width:${maxNavWidth}px;` : `${topStyle}max-width:calc(100vw - 132px);`,
          hasHistory: pages.length > 1
        });
      } catch (e) {}
    },
    updateScroll(scrollTop) {
      this._scrollTop = scrollTop;
      this.captureReadingAnchor();
      const windowInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      // 主图与信息区顺序衔接，滚至导航下沿时显示白底；双栏宽屏下首屏即留出导航栏避让
      const threshold = Number(windowInfo.windowWidth) >= 700
        ? 12
        : windowInfo.windowHeight * 0.55 - this.data.navHeight;
      const navSolid = scrollTop > Math.max(0, threshold);
      if (navSolid !== this.data.navSolid) this.setData({ navSolid });
    },
    syncWorkMeta(work, visitorInfo, shopInfo) {
      work = work || {};
      const minutes = Math.round(Number(work.totalDurationMinutes) || 0);
      const hours = Math.floor(minutes / 60);
      const remainder = minutes % 60;
      const displayDuration = minutes > 0
        ? `约${hours ? hours + '小时' : ''}${remainder ? remainder + '分钟' : ''}`
        : String(work.durationText || '').replace(/^预计\s*/, '');
      const displayScenes = Array.isArray(work.scenes) && work.scenes.length
        ? work.scenes
        : parseScenes(work.suitableScene);
      const displayOutfit = String(work.outfitSuggestion || '').trim();
      const rawIdea = String(work.designIdea || '').trim();
      const rawDesc = String(work.description || '').trim();
      const displayDesignIdea = rawIdea && rawIdea !== rawDesc ? rawIdea : '';
      const serviceLines = Array.isArray(work.serviceLines)
        ? work.serviceLines.map((line) => {
            const qty = Math.max(1, Number(line && line.quantity) || 1);
            const fen = Number((line && (line.subtotalFen || line.unitPriceFen)) || 0);
            const duration = Number(line && line.durationMinutes) || 0;
            return {
              name: (line && (line.name || line.nameSnapshot)) || '美甲服务',
              quantity: qty,
              durationText: duration > 0 ? `${duration}分钟起` : '',
              priceText: fen > 0 ? '¥' + formatFenYuan(fen) : ''
            };
          }).filter((item) => item.name)
        : [];
      const artistName = String(
        (shopInfo && shopInfo.artistName) ||
        (visitorInfo && visitorInfo.name) ||
        (work.technician && work.technician.name) ||
        work.technicianName ||
        ''
      ).trim();
      const artistAvatar = String(
        (shopInfo && shopInfo.artistAvatar) ||
        (visitorInfo && visitorInfo.avatarUrl) ||
        (work.technician && work.technician.avatarUrl) ||
        work.technicianAvatarUrl ||
        ''
      ).trim();
      const artistCity = String((shopInfo && shopInfo.city) || (visitorInfo && visitorInfo.city) || (work.technician && work.technician.city) || '').trim();
      const expYears = Number((shopInfo && shopInfo.experienceYears) || (visitorInfo && visitorInfo.experienceYears) || (work.technician && work.technician.experienceYears) || 0);
      const specialtiesText = String((shopInfo && shopInfo.specialtiesText) || (work.technician && work.technician.specialtiesText) || '').trim();
      const artistMetaLine = [
        artistCity,
        expYears > 0 ? `从业${expYears}年` : '',
        specialtiesText
      ].filter(Boolean).join(' · ');
      const artistBio = String((shopInfo && shopInfo.bio) || (visitorInfo && visitorInfo.bio) || '').trim();
      const acceptingBookings = !((shopInfo && shopInfo.acceptingBookings === false) || (visitorInfo && visitorInfo.acceptingBookings === false));
      const artistCard = {
        id: (work.technician && work.technician.id) || (visitorInfo && visitorInfo.id) || work.technicianId || '',
        name: artistName,
        avatarUrl: artistAvatar,
        metaLine: artistMetaLine,
        bio: artistBio,
        acceptingBookings,
        phone: (shopInfo && shopInfo.phone) || (visitorInfo && visitorInfo.phone) || '',
        wechat: (visitorInfo && visitorInfo.wechat) || (work.technician && work.technician.wechat) || ''
      };
      const fallbackShop = (!shopInfo || !shopInfo.hasShopContent) && visitorInfo && visitorInfo.shops && visitorInfo.shops[0]
        ? visitorInfo.shops[0]
        : null;
      const shopCard = shopInfo && shopInfo.hasShopContent
        ? {
            shopName: shopInfo.shopName || '',
            address: shopInfo.address || '',
            businessHours: shopInfo.businessHours || '',
            phone: shopInfo.phone || '',
            wechat: (visitorInfo && visitorInfo.wechat) || (work.technician && work.technician.wechat) || '',
            environmentPhotos: shopInfo.environmentPhotos || [],
            hasGuidance: Boolean(shopInfo.hasGuidance),
            hasShopPage: Boolean(shopInfo.hasShopPage)
          }
        : (fallbackShop
          ? {
              shopName: fallbackShop.name || '',
              address: fallbackShop.address || '',
              environmentPhotos: [],
              hasGuidance: false,
              hasShopPage: false
            }
          : null);
      const quotePromotion = work._promotionDiscountAmount > 0 && work.promotion
        ? { title: work.promotion.title, discountAmount: work._promotionDiscountAmount }
        : null;
      const quoteDiffFen = work._priceDiffType === 'discount'
        ? -(Number(work._priceDiffFen) || 0)
        : (work._priceDiffType === 'surcharge' ? (Number(work._priceDiffFen) || 0) : 0);
      this.setData({
        displayDuration,
        displayScenes,
        displayOutfit,
        displayDesignIdea,
        serviceLines,
        artistName,
        artistAvatar,
        artistMetaLine,
        artistBio,
        artistCard,
        shopCard,
        quotePromotion,
        quoteDiffFen
      });
    },
    copySupportWechat() {
      if (!this.data.supportWechat) return;
      wx.setClipboardData({
        data: this.data.supportWechat,
        success: () => wx.showToast({ title: '微信号已复制', icon: 'none' }),
        fail: () => wx.showToast({ title: '复制失败，请长按微信号复制', icon: 'none' })
      });
    },
    onSupportError() { wx.showToast({ title: '客服暂不可用，请稍后再试', icon: 'none' }); },
    emit(e) {
      const eventName = e.currentTarget.dataset.event;
      if (!eventName) return;
      this.triggerEvent(eventName, e.detail || {});
    },
    retryShare() {
      if (this.properties.isAuthor || (this.properties.useShareSheet && this.properties.canShare)) {
        this.triggerEvent('share');
        return;
      }
      if (!this.properties.canShare && this.properties.canRetryShare) this.triggerEvent('shareretry');
    },
    onSwiperChange(e) { this.setData({ currentImageIndex: e.detail.current }); },
    onShopEnvChange(e) { this.setData({ shopEnvIndex: Number(e && e.detail && e.detail.current) || 0 }); },
    previewShopPhoto(e) {
      const shopInfo = this.properties.shopInfo || {};
      const urls = (shopInfo.environmentPhotos || []).filter((url) => typeof url === 'string' && url.trim());
      const current = (e && e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.url) || urls[0];
      if (!urls.length || !current) return;
      wx.previewImage({ current, urls });
    },
    navigateToShop(e) {
      const shopInfo = this.properties.shopInfo;
      if (shopInfo && (shopInfo.latitude || shopInfo.longitude || shopInfo.address)) {
        if (shopInfo.latitude || shopInfo.longitude) {
          wx.openLocation({
            latitude: Number(shopInfo.latitude),
            longitude: Number(shopInfo.longitude),
            name: shopInfo.shopName || '工作室',
            address: shopInfo.address || '',
            scale: 18
          });
          return;
        }
        wx.setClipboardData({
          data: shopInfo.address,
          success: () => wx.showToast({ title: '已复制店铺地址，可前往地图导航', icon: 'none' })
        });
        return;
      }
      const index = e && e.currentTarget && e.currentTarget.dataset ? e.currentTarget.dataset.index : 0;
      const shops = (this.data.visitorInfo && this.data.visitorInfo.shops) || [];
      const shop = shops[index];
      if (!shop) return;
      const lat = parseFloat(shop.latitude) || 0;
      const lng = parseFloat(shop.longitude) || 0;
      if (!lat && !lng) { wx.showToast({ title: '暂无导航信息', icon: 'none' }); return; }
      wx.openLocation({ latitude: lat, longitude: lng, name: shop.name || '工作室', address: shop.address || '', scale: 18 });
    },
    callShop() {
      const phone = (this.properties.shopInfo && this.properties.shopInfo.phone) || '';
      if (!phone) return wx.showToast({ title: '暂无联系电话', icon: 'none' });
      wx.makePhoneCall({ phoneNumber: phone });
    },
    openGuidance() { this.triggerEvent('guidance'); },
    openShopHome() { this.triggerEvent('shop'); },
    previewImage(e) {
      const urls = (this.properties.imageUrls || []).filter(url => typeof url === 'string' && url.trim());
      const current = e.currentTarget.dataset.url;
      if (!urls.length || !urls.includes(current)) {
        wx.showToast({ title: '图片暂不可用，请刷新后重试', icon: 'none' });
        return;
      }
      wx.previewImage({
        current,
        urls,
        fail: () => wx.showToast({ title: '图片打开失败，请重试', icon: 'none' })
      });
    },
    manageWork() {
      const work = this.properties.work || {};
      this.triggerEvent('manage', {
        id: work.id,
        visible: work.isVisible !== false,
        pinned: !!work.isPinned,
        featured: !!work.isFeatured,
        heroSlot: work.heroSlot || null
      });
    },
    bookSame() { this.triggerEvent('book'); },
    editWork() { this.triggerEvent('edit'); },
    onRecommendTap(e) {
      const work = (e && e.detail) || {};
      if (!work.id) return;
      this.triggerEvent('recommendtap', { id: work.id, work });
    },
    onRecommendArtistTap(e) {
      const techId = e && e.detail && e.detail.id;
      this.triggerEvent('artist', techId ? { id: techId } : {});
    },
    viewMoreRecommended() {
      this.triggerEvent('moreworks');
    }
  }
});
