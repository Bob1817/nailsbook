const { openTechnicianWechatContact } = require('../../utils/contact-helper');

function formatBusinessHours(hours) {
  if (!hours) return '';
  if (typeof hours === 'string') return hours.trim();
  if (!Array.isArray(hours) || !hours.length) return '';
  const open = hours.filter((item) => item && !item.closed);
  if (!open.length) return '';
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const days = open.map((item) => weekdays[Number(item.weekday)]).filter(Boolean);
  const start = open[0].start || '10:00';
  const end = open[0].end || '21:00';
  return days.length ? `${start} - ${end}（${days.join('、')}）` : `${start} - ${end}`;
}

Component({
  options: {
    multipleSlots: true
  },
  properties: {
    shop: { type: Object, value: {} },
    showImages: { type: Boolean, value: false },
    selectable: { type: Boolean, value: false },
    selected: { type: Boolean, value: false },
    readonly: { type: Boolean, value: false },
    showNavigation: { type: Boolean, value: false },
    showPhone: { type: Boolean, value: false },
    showWechat: { type: Boolean, value: false },
    showGuidance: { type: Boolean, value: false },
    showShopEntry: { type: Boolean, value: false },
    autoActions: { type: Boolean, value: false },
    cardStyle: { type: String, value: 'card' } // 'card' | 'flat' | 'embedded' | 'option'
  },
  data: {
    envIndex: 0,
    photos: [],
    shopName: '',
    addressText: '',
    businessHours: '',
    phoneText: '',
    wechatText: '',
    hasGuidance: false,
    hasShopPage: false
  },
  observers: {
    'shop, showGuidance, showShopEntry': function (shop, showGuidance, showShopEntry) {
      const s = shop || {};
      const rawPhotos = Array.isArray(s.environmentPhotos) ? s.environmentPhotos : [];
      const photos = rawPhotos
        .map((item) => (typeof item === 'string' ? item : (item && item.imageUrl) || ''))
        .filter((url) => typeof url === 'string' && url.trim());
      const shopName = String(s.shopName || s.name || s.title || '').trim();
      const addressText = String(s.address || s.detail || s.detailAddress || '').trim();
      const businessHours = formatBusinessHours(s.businessHours);
      const phoneText = String(s.phone || s.contact || '').trim();
      const wechatText = String(s.wechat || '').trim();
      const hasGuidance = Boolean(
        showGuidance && (s.hasGuidance || (s.guidance && s.guidance.enabled) || s.guidanceEnabled)
      );
      const hasShopPage = Boolean(showShopEntry && (s.hasShopPage !== false) && shopName);
      this.setData({
        envIndex: 0,
        photos,
        shopName,
        addressText,
        businessHours,
        phoneText,
        wechatText,
        hasGuidance,
        hasShopPage
      });
    }
  },
  methods: {
    onCardTap() {
      this.triggerEvent('cardtap', { shop: this.properties.shop || {} });
    },
    onEnvChange(e) {
      this.setData({ envIndex: Number(e && e.detail && e.detail.current) || 0 });
    },
    onPreviewPhoto(e) {
      const url = (e && e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.url) || this.data.photos[0];
      if (!url) return;
      this.triggerEvent('previewphoto', { url, urls: this.data.photos });
      wx.previewImage({ current: url, urls: this.data.photos });
    },
    onShopEntryTap() {
      this.triggerEvent('shopentry', { shop: this.properties.shop || {} });
    },
    onGuidanceTap() {
      this.triggerEvent('guidance', { shop: this.properties.shop || {} });
    },
    onNavigateTap() {
      const s = this.properties.shop || {};
      this.triggerEvent('navigate', { shop: s });
      if (!this.properties.autoActions) return;
      const lat = parseFloat(s.latitude) || 0;
      const lng = parseFloat(s.longitude) || 0;
      if (lat || lng) {
        wx.openLocation({
          latitude: lat,
          longitude: lng,
          name: this.data.shopName || '工作室',
          address: this.data.addressText || '',
          scale: 18
        });
      } else if (this.data.addressText) {
        wx.setClipboardData({
          data: this.data.addressText,
          success: () => wx.showToast({ title: '已复制店铺地址，可前往地图导航', icon: 'none' })
        });
      }
    },
    onCallTap() {
      const phone = this.data.phoneText;
      this.triggerEvent('call', { phone, shop: this.properties.shop || {} });
      if (!this.properties.autoActions) return;
      if (!phone) {
        wx.showToast({ title: '暂无联系电话', icon: 'none' });
        return;
      }
      wx.makePhoneCall({ phoneNumber: phone });
    },
    onWechatTap() {
      const wechat = this.data.wechatText;
      const phone = this.data.phoneText;
      this.triggerEvent('wechat', { wechat, phone, shop: this.properties.shop || {} });
      if (!this.properties.autoActions) return;
      openTechnicianWechatContact({
        wechat,
        phone,
        name: this.data.shopName
      });
    }
  }
});
