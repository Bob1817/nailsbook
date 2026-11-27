const api = require('../../../services/api');
const location = require('../utils/location');
const { normalizeGuidanceSection } = require('../../../utils/shop-guidance');
const { parseShopScene } = require('../../../utils/work-share-scene') || {};
const { buildShopChatTitle, buildShopTimelineTitle } = require('../../../utils/share-copy') || {};

const TABS = [
  { key: 'metro', label: '地铁' },
  { key: 'bus', label: '公交' },
  { key: 'driving', label: '开车' }
];

Page({
  data: {
    shopView: false,
    hoursExpanded: false,
    hoursSummary: '',
    technicianAvatar: '',
    technicianBio: '',
    shopPhotos: [],
    businessHours: [],
    shopPhone: '',
    tencentMapUrl: '',
    amapUrl: '',
    tabs: TABS,
    activeTab: 0,
    activeMode: 'metro',
    activeBlocks: [],
    shopName: '',
    shopAddress: '',
    technicianName: '',
    guidance: null,
    shopLocation: null,
    shopMarkers: [],
    mapFailed: false,
    hasContent: false,
    loading: true,
    loadFailed: false,
    showShareSheet: false,
    shareShopData: null,
    shopSharePath: '',
    isSinglePageMode: false
  },

  onLoad(options) {
    if (options.scene && typeof parseShopScene === 'function') {
      const parsed = parseShopScene(options.scene);
      if (parsed && parsed.techId) options = { ...options, techId: parsed.techId, view: options.view || 'shop' };
    }
    const launch = typeof wx.getLaunchOptionsSync === 'function' ? wx.getLaunchOptionsSync() : {};
    this.setData({
      shopView: options.view === 'shop',
      isSinglePageMode: !!(launch && launch.scene === 1154)
    });
    this._techId = options.techId;
    this._shopName = decodeURIComponent(options.shopName || '');
    this._address = decodeURIComponent(options.address || '');
    this.loadGuidance();
  },

  async loadGuidance() {
    if (!this._techId) {
      this.setData({ loading: false, loadFailed: true });
      return;
    }
    this.setData({ loading: true, loadFailed: false });
    try {
      const result = await api.public.artists.shopGuidance(this._techId, {
        shopName: this._shopName,
        address: this._address
      });
      const shop = result.shop || {};
      const rawGuidance = result.guidance || {};
      const g = {
        ...rawGuidance,
        metro: normalizeGuidanceSection(rawGuidance.metro, 'metro'),
        bus: normalizeGuidanceSection(rawGuidance.bus, 'bus'),
        driving: normalizeGuidanceSection(rawGuidance.driving, 'driving')
      };
      const sectionHas = (s) => s && s.blocks.length > 0;

      // 构建带 hasContent 标记的 tabs
      const tabs = TABS.map(t => ({
        ...t,
        hasContent: !!sectionHas(g[t.key])
      }));

      // 找到第一个有内容的 tab
      const firstWithContent = tabs.findIndex(t => t.hasContent);

      const activeTab = firstWithContent >= 0 ? firstWithContent : 0;
      const activeMode = tabs[activeTab].key;
      const point = location.coordinates(shop);
      const hours = shop.businessHours || [];
      const today = new Date().getDay();
      const todayHours = hours.find(day => day.weekday === today);
      const sameHours = hours.length === 7 && hours.every(day =>
        day.closed === hours[0].closed && day.start === hours[0].start && day.end === hours[0].end);
      const summary = sameHours
        ? (hours[0].closed ? '每日休息' : '每天 ' + hours[0].start + '–' + hours[0].end)
        : todayHours ? (todayHours.closed ? '今日休息' : '今日 ' + todayHours.start + '–' + todayHours.end) : '营业时间请咨询';
      this.setData({
        loading: false,
        hasContent: true,
        hoursSummary: summary,
        technicianAvatar: result.technicianAvatar || '',
        technicianBio: result.technicianBio || '',
        guidance: g,
        shopPhotos: shop.photos || [],
        businessHours: (shop.businessHours || []).map(day => ({
          ...day, label: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][day.weekday]
        })),
        shopPhone: shop.phone || '',
        tencentMapUrl: shop.tencentMapUrl || '',
        amapUrl: shop.amapUrl || '',
        shopName: shop.name || '',
        shopAddress: [shop.province, shop.city, shop.district, shop.detailAddress].filter(Boolean).join(''),
        technicianName: result.technicianName || '',
        shopArtist: result.artist ? {
          ...result.artist,
          avatarUrl: result.technicianAvatar || result.artist.avatarUrl || ''
        } : {
          id: this._techId || '',
          name: result.technicianName || '店铺美甲师',
          avatarUrl: result.technicianAvatar || '',
          bio: result.technicianBio || ''
        },
        tabs,
        activeTab,
        activeMode,
        activeBlocks: g[activeMode].blocks,
        mapFailed: false,
        shopMarkers: point ? [{ id: 1, ...point, width: 28, height: 36, title: shop.name || '店铺' }] : [],
        shopLocation: point ? {
          ...point,
          name: shop.name || '',
          address: [shop.province, shop.city, shop.district, shop.detailAddress].filter(Boolean).join('')
        } : null,
        shareShopData: {
          techId: this._techId,
          name: shop.name || '',
          address: [shop.province, shop.city, shop.district, shop.detailAddress].filter(Boolean).join(''),
          hoursSummary: summary,
          coverUrl: (shop.photos && shop.photos[0]) || result.technicianAvatar || '',
          technicianName: result.technicianName || '',
          technicianAvatar: result.technicianAvatar || '',
          technicianBio: result.technicianBio || '',
          shopView: this.data.shopView
        },
        shopSharePath: `/pages/client/shop-guidance/index?view=${this.data.shopView ? 'shop' : 'guidance'}&techId=${this._techId}&shopName=${encodeURIComponent(shop.name || this._shopName || '')}&address=${encodeURIComponent([shop.province, shop.city, shop.district, shop.detailAddress].filter(Boolean).join('') || this._address || '')}`
      });
    } catch (err) {
      this.setData({ loading: false, loadFailed: true });
    }
  },

  onMapError() {
    this.setData({ mapFailed: true });
  },

  toggleHours() {
    this.setData({ hoursExpanded: !this.data.hoursExpanded });
  },

  openArtistHome() {
    wx.navigateTo({ url: '/pages/client/artist-home/index?id=' + encodeURIComponent(this._techId) + '&source=shop_page' });
  },

  previewShopPhoto(e) {
    wx.previewImage({ current: e.currentTarget.dataset.url, urls: this.data.shopPhotos });
  },

  callShop() {
    if (this.data.shopPhone) wx.makePhoneCall({ phoneNumber: this.data.shopPhone });
  },

  copyAddress() {
    wx.setClipboardData({ data: this.data.shopAddress });
  },

  copyMapLink(e) {
    const key = e.currentTarget.dataset.platform;
    const url = key === 'amap' ? this.data.amapUrl : this.data.tencentMapUrl;
    if (!url) return;
    wx.setClipboardData({ data: url, success: () => wx.showModal({
      title: '门店链接已复制',
      content: '可粘贴给客户，或在浏览器中打开对应地图的门店详情。',
      showCancel: false
    }) });
  },

  openGuidance() {
    wx.navigateTo({
      url: '/pages/client/shop-guidance/index?view=guidance&techId=' + encodeURIComponent(this._techId) +
        '&shopName=' + encodeURIComponent(this._shopName || this.data.shopName || '') +
        '&address=' + encodeURIComponent(this._address || this.data.shopAddress || '')
    });
  },

  switchTab(e) {
    const activeTab = parseInt(e.currentTarget.dataset.idx);
    const activeMode = this.data.tabs[activeTab].key;
    this.setData({ activeTab, activeMode, activeBlocks: this.data.guidance[activeMode].blocks });
  },

  previewImage(e) {
    const idx = parseInt(e.currentTarget.dataset.idx);
    const images = this.data.activeBlocks.filter((block) => block.type === 'image').map((block) => block.url);
    const current = this.data.activeBlocks[idx].url;
    wx.previewImage({
      current,
      urls: images
    });
  },

  navigateToShop() {
    location.openLocation(this.data.shopLocation || { name:this.data.shopName, address:this.data.shopAddress });
  },

  goHome: require('../../../utils/entry-navigation').goHome,

  openShareSheet() {
    if (!this.data.hasContent) return;
    this.setData({ showShareSheet: true });
  },

  closeShareSheet() {
    this.setData({ showShareSheet: false });
  },

  onShareAppMessage() {
    const title = typeof buildShopChatTitle === 'function'
      ? buildShopChatTitle(this.data.shopName, this.data.technicianName, this.data.shopView)
      : `${this.data.shopName || this.data.technicianName || '美甲工作室'}${this.data.shopView ? '｜店铺信息' : '｜到店指引'}`;
    return {
      title,
      path: `/pages/client/shop-guidance/index?view=${this.data.shopView ? 'shop' : 'guidance'}&techId=${this._techId}&shopName=${encodeURIComponent(this.data.shopName || this._shopName || '')}&address=${encodeURIComponent(this.data.shopAddress || this._address || '')}`,
      imageUrl: (this.data.shopPhotos && this.data.shopPhotos[0]) || this.data.technicianAvatar || ''
    };
  },

  onShareTimeline() {
    const title = typeof buildShopTimelineTitle === 'function'
      ? buildShopTimelineTitle(this.data.shopName, this.data.shopAddress, this.data.technicianName, this.data.shopView)
      : `${this.data.shopName || this.data.technicianName || '美甲工作室'}${this.data.shopView ? '｜店铺信息' : '｜到店指引'}`;
    return {
      title,
      query: `view=${this.data.shopView ? 'shop' : 'guidance'}&techId=${this._techId}&shopName=${encodeURIComponent(this.data.shopName || this._shopName || '')}&address=${encodeURIComponent(this.data.shopAddress || this._address || '')}`,
      imageUrl: (this.data.shopPhotos && this.data.shopPhotos[0]) || this.data.technicianAvatar || ''
    };
  }
});
