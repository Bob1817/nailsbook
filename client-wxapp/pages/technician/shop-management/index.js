const uiColors = require('../../../utils/colors');
const api = require('../../../services/api');
const location = require('../utils/location');

// 营业时间默认配置
const DEFAULT_BUSINESS_HOURS = [
  { weekday: 1, start: '10:00', end: '21:00', closed: false },
  { weekday: 2, start: '10:00', end: '21:00', closed: false },
  { weekday: 3, start: '10:00', end: '21:00', closed: false },
  { weekday: 4, start: '10:00', end: '21:00', closed: false },
  { weekday: 5, start: '10:00', end: '21:00', closed: false },
  { weekday: 6, start: '10:00', end: '21:00', closed: false },
  { weekday: 0, start: '10:00', end: '21:00', closed: true }
];

const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const TIME_OPTIONS = [];
for (let h = 8; h <= 23; h++) {
  TIME_OPTIONS.push(`${String(h).padStart(2, '0')}:00`);
  TIME_OPTIONS.push(`${String(h).padStart(2, '0')}:30`);
}

Page({
  data: {
    shops: [],
    loading: true,
    loadFailed: false,
    showAddModal: false,
    editShop: null,
    // 表单字段
    name: '',
    region: [],
    regionText: '',
    detailAddress: '',
    latitude: '',
    longitude: '',
    locationText: '', choosingLocation:false,
    tencentMapUrl: '',
    amapUrl: '',
    phone: '',
    enabled: false,
    guidanceEnabled: false,
    businessHours: [],
    shopPhotos: [],
    photoUploading: false,
    // 营业时间编辑
    showBusinessHours: false,
    editingDayIndex: -1,
    timeOptions: TIME_OPTIONS,
    weekdayNames: WEEKDAY_NAMES,
    saving: false
  },

  onLoad(options) {
    this._unloaded = false;
    this._fromSetup = options.from === 'setup';
    this.loadShops();
    if (options.add === '1') this.openAdd();
  },

  onUnload() { this._unloaded = true; },

  async loadShops() {
    this.setData({ loading: true, loadFailed: false });
    try {
      const userInfo = await api.technician.auth.getUserInfo();
      const shops = (userInfo.shopAddresses || []).map(shop => ({
        ...shop,
        hasMapLocation: !!location.coordinates(shop),
        enabled: shop.enabled !== false,
        businessHours: shop.businessHours || JSON.parse(JSON.stringify(DEFAULT_BUSINESS_HOURS))
      }));
      this._techId = userInfo.id;
      this._technician = userInfo;
      wx.setStorageSync('technician_userInfo', userInfo);
      this.setData({ shops, loading: false, loadFailed: false });
    } catch (err) {
      this.setData({ loading: false, loadFailed: true });
    }
  },

  openShopPage(e) {
    const shop = e.currentTarget.dataset.shop;
    const view = e.currentTarget.dataset.view || 'shop';
    if (!shop || !this._techId) return;
    wx.navigateTo({
      url: '/pages/client/shop-guidance/index?view=' + view + '&techId=' + encodeURIComponent(this._techId) +
        '&shopName=' + encodeURIComponent(shop.name || '') + '&address=' + encodeURIComponent(shop.detailAddress || '')
    });
  },

  openShareSheet(e) {
    const shop = e.currentTarget.dataset.shop;
    const shopIndex = e.currentTarget.dataset.index;
    if (!shop || !shop.enabled || !this._techId) return;
    this._sharingShop = shop;
    const fullAddress = [shop.province, shop.city, shop.district, shop.detailAddress].filter(Boolean).join('');
    const shopSharePath = '/pages/client/shop-guidance/index?view=shop&techId=' + encodeURIComponent(this._techId) +
      '&shopName=' + encodeURIComponent(shop.name || '') + '&address=' + encodeURIComponent(shop.detailAddress || '');
    const hours = shop.businessHours || [];
    const todayHours = hours.find(day => day.weekday === new Date().getDay());
    const sameHours = hours.length === 7 && hours.every(day =>
      day.closed === hours[0].closed && day.start === hours[0].start && day.end === hours[0].end);
    const hoursSummary = sameHours
      ? (hours[0].closed ? '每日休息' : '每天 ' + hours[0].start + '–' + hours[0].end)
      : todayHours ? (todayHours.closed ? '今日休息' : '今日 ' + todayHours.start + '–' + todayHours.end) : '营业时间请咨询';
    const technician = this._technician || {};
    this.setData({
      showShareSheet: true,
      shopSharePath,
      shareShopData: {
        techId: this._techId,
        shopIndex: typeof shopIndex === 'number' ? shopIndex : undefined,
        name: shop.name || '',
        address: fullAddress || shop.detailAddress || '',
        hoursSummary,
        coverUrl: (shop.photos && shop.photos[0]) || technician.avatarUrl || '',
        technicianName: technician.name || '',
        technicianAvatar: technician.avatarUrl || '',
        technicianBio: technician.bio || '',
        shopView: true
      }
    });
  },

  closeShareSheet() {
    this.setData({ showShareSheet: false });
  },

  onShareAppMessage(e) {
    const shop = (e && e.target && e.target.dataset.shop) || this._sharingShop;
    if (!shop || !this._techId) return { title: 'OnlyNail', path: '/pages/client/home/index' };
    const { buildShopChatTitle } = require('../../../utils/share-copy');
    return {
      title: buildShopChatTitle(shop.name, '', true),
      path: '/pages/client/shop-guidance/index?view=shop&techId=' + encodeURIComponent(this._techId) +
        '&shopName=' + encodeURIComponent(shop.name || '') + '&address=' + encodeURIComponent(shop.detailAddress || ''),
      imageUrl: (shop.photos && shop.photos[0]) || ''
    };
  },

  openAdd() {
    this.setData({
      showAddModal: true,
      editShop: null,
      name: '',
      region: [],
      regionText: '',
      detailAddress: '',
      latitude: '',
      longitude: '',
      locationText: '',
      tencentMapUrl: '',
      amapUrl: '',
      phone: '',
      enabled: false,
      guidanceEnabled: false,
      shopPhotos: [],
      businessHours: JSON.parse(JSON.stringify(DEFAULT_BUSINESS_HOURS))
    });
  },

  openEdit(e) {
    const shop = e.currentTarget.dataset.shop;
    const region = [];
    if (shop.province) region.push(shop.province);
    if (shop.city) region.push(shop.city);
    if (shop.district) region.push(shop.district);
    this.setData({
      showAddModal: true,
      editShop: shop,
      name: shop.name || '',
      region,
      regionText: region.join(' '),
      detailAddress: shop.detailAddress || '',
      latitude: shop.latitude || '',
      longitude: shop.longitude || '',
      locationText: shop.latitude ? '已定位，点击重新选择' : '',
      tencentMapUrl: shop.tencentMapUrl || '',
      amapUrl: shop.amapUrl || '',
      phone: shop.phone || '',
      enabled: shop.enabled !== false,
      guidanceEnabled: !!(shop.guidance && shop.guidance.enabled),
      shopPhotos: Array.isArray(shop.photos) ? shop.photos.slice() : [],
      businessHours: shop.businessHours || JSON.parse(JSON.stringify(DEFAULT_BUSINESS_HOURS))
    });
  },

  closeModal() {
    if (this.data.saving || this.data.photoUploading || this.data.choosingLocation) return;
    this.setData({ showAddModal: false, editShop: null });
    wx.nextTick(() => wx.pageScrollTo({ scrollTop: 0, duration: 0 }));
  },

  onNameInput(e) { this.setData({ name: e.detail.value }); },
  onDetailAddressInput(e) { this.setData({ detailAddress: e.detail.value, latitude:'', longitude:'', locationText:'' }); },
  onMapLinkInput(e) {
    this.setData({ [e.currentTarget.dataset.field]: e.detail.value });
  },

  onPhoneInput(e) { this.setData({ phone: e.detail.value }); },

  chooseShopPhotos() {
    if (this.data.photoUploading) return;
    const remain = 6 - (this.data.shopPhotos || []).length;
    if (remain <= 0) return wx.showToast({ title: '最多 6 张环境照片', icon: 'none' });
    wx.chooseMedia({
      count: remain,
      mediaType: ['image'],
      sizeType: ['compressed'],
      success: async (res) => {
        this.setData({ photoUploading: true });
        wx.showLoading({ title: '上传中...' });
        try {
          const uploaded = [];
          for (const file of res.tempFiles || []) {
            const path = file.tempFilePath || file.path;
            if (!path) continue;
            const result = await api.upload.image(path, 'technician');
            if (result && result.url) uploaded.push(result.url);
          }
          if (!uploaded.length) throw new Error('上传失败');
          this.setData({ shopPhotos: [...(this.data.shopPhotos || []), ...uploaded].slice(0, 6) });
        } catch (err) {
          wx.showToast({ title: err.message || '环境照片上传失败', icon: 'none' });
        } finally {
          wx.hideLoading();
          this.setData({ photoUploading: false });
        }
      }
    });
  },

  removeShopPhoto(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    const shopPhotos = (this.data.shopPhotos || []).filter((_, i) => i !== idx);
    this.setData({ shopPhotos });
  },

  previewShopPhoto(e) {
    const { name, address, idx } = e.currentTarget.dataset;
    const shop = (this.data.shops || []).find((s) => s.name === name && s.detailAddress === address);
    const urls = (shop && shop.photos || []).filter(Boolean);
    if (!urls.length) return;
    const current = urls[Math.min(Number(idx) || 0, urls.length - 1)];
    // 全屏预览，支持左右滑动切换上一张/下一张
    wx.previewImage({ urls, current });
  },

  onRegionChange(e) {
    const region = e.detail.value;
    this.setData({
      region,
      regionText: region.join(' '), latitude:'', longitude:'', locationText:''
    });
  },

  chooseShopLocation() {
    if (this.data.saving || this.data.choosingLocation) return;
    if (this.data.region.length < 2) return wx.showToast({ title:'请先选择店铺所在省市区', icon:'none' });
    this.setData({ choosingLocation:true });
    const editingShop = this.data.editShop;
    location.selectLocation(this.data, result => {
      if (this._unloaded || !this.data.showAddModal || this.data.editShop !== editingShop) return;
      this.setData({ latitude:String(result.latitude), longitude:String(result.longitude),
        detailAddress:location.detailForRegion(result.address || result.name, this.data.region), locationText:result.name || '地图位置已确认' });
    }, () => { if (!this._unloaded) this.setData({ choosingLocation:false }); });
  },

  viewShopLocation(e) {
    const shop = e.currentTarget.dataset.shop;
    if (!shop) return;
    location.openLocation({ ...shop, address:[shop.province, shop.city, shop.district, shop.detailAddress || shop.address, shop.doorInfo].filter(Boolean).join('') });
  },

  toggleEnabled(e) {
    this.setData({ enabled: e.detail.value });
  },

  // 地址指引开关
  toggleGuidanceEnabled(e) {
    this.setData({ guidanceEnabled: e.detail.value });
  },

  // 打开指引内容编辑页
  async openGuidanceEdit(e) {
    const ds = e.currentTarget.dataset || {};
    const editShop = this.data.editShop;
    // 表单内入口：用当前正在编辑的店铺；列表卡片入口：用 data 传入的 name/address
    const name = ds.name || (editShop && editShop.name) || this.data.name;
    const address = ds.address || (editShop && editShop.detailAddress) || this.data.detailAddress;
    if (!name || !address) {
      wx.showToast({ title: '请先保存店铺地址', icon: 'none' });
      return;
    }
    // 表单内入口先持久化公开开关，避免内容保存后仍因服务端 enabled=false 而不展示。
    if (this.data.showAddModal) {
      if (!editShop) {
        wx.showToast({ title: '请先保存店铺，再编辑指引', icon: 'none' });
        return;
      }
      const shops = this.data.shops.map((shop) => {
        if (shop.name !== editShop.name || shop.detailAddress !== editShop.detailAddress) return shop;
        return {
          ...shop,
          guidance: { ...(shop.guidance || {}), enabled: true }
        };
      });
      wx.showLoading({ title: '正在开启指引…' });
      try {
        await api.technician.auth.updateServiceType({

          shopAddresses: shops
        });
        this.setData({ shops, guidanceEnabled: true });
      } catch (err) {
        wx.hideLoading();
        wx.showToast({ title: err.message || '开启指引失败', icon: 'none' });
        return;
      }
      wx.hideLoading();
    }
    wx.navigateTo({
      url: `/pages/technician/shop-guidance-edit/index?name=${encodeURIComponent(name)}&address=${encodeURIComponent(address)}`
    });
  },

  // 营业时间相关
  toggleBusinessHours() {
    this.setData({ showBusinessHours: !this.data.showBusinessHours });
  },

  toggleDayClosed(e) {
    const idx = e.currentTarget.dataset.idx;
    const businessHours = [...this.data.businessHours];
    businessHours[idx].closed = !businessHours[idx].closed;
    this.setData({ businessHours });
  },

  onStartTimeChange(e) {
    const idx = e.currentTarget.dataset.idx;
    const timeIdx = parseInt(e.detail.value);
    const businessHours = [...this.data.businessHours];
    businessHours[idx].start = TIME_OPTIONS[timeIdx];
    this.setData({ businessHours });
  },

  onEndTimeChange(e) {
    const idx = e.currentTarget.dataset.idx;
    const timeIdx = parseInt(e.detail.value);
    const businessHours = [...this.data.businessHours];
    businessHours[idx].end = TIME_OPTIONS[timeIdx];
    this.setData({ businessHours });
  },

  async save() {
    if (this.data.saving || this.data.photoUploading || this.data.choosingLocation) return;
    const { name, region, detailAddress, latitude, longitude, phone, enabled, businessHours, guidanceEnabled, editShop, shops } = this.data;
    if (!name.trim()) { wx.showToast({ title: '请输入店铺名称', icon: 'none' }); return; }
    if (region.length === 0) { wx.showToast({ title: '请选择省市区', icon: 'none' }); return; }
    if (!detailAddress.trim()) { wx.showToast({ title: '请输入详细地址', icon: 'none' }); return; }
    this.setData({ saving: true });
    wx.showLoading({ title: '保存中...' });

    try {
      // 保留已有指引内容，仅更新 enabled
      const existingGuidance = (editShop && editShop.guidance) ? editShop.guidance : {};
      const guidance = { ...existingGuidance, enabled: guidanceEnabled };

      const shopData = {
        name: name.trim(),
        province: region[0] || '',
        city: region[1] || '',
        district: region[2] || '',
        detailAddress: detailAddress.trim(),
        latitude,
        longitude,
        tencentMapUrl: this.data.tencentMapUrl.trim(),
        amapUrl: this.data.amapUrl.trim(),
        phone: phone.trim(),
        enabled,
        businessHours,
        guidance,
        photos: (this.data.shopPhotos || []).filter(Boolean).slice(0, 6)
      };

      let newShops = [...shops];
      if (editShop) {
        newShops = newShops.map(s => {
          if (s.name === editShop.name && s.detailAddress === editShop.detailAddress) {
            return { ...s, ...shopData };
          }
          return s;
        });
      } else {
        newShops.push(shopData);
      }



      await api.technician.auth.updateServiceType({

        shopAddresses: newShops
      });

      const res = await api.technician.auth.getUserInfo();
      const userInfo = wx.getStorageSync('userInfo') || {};
      Object.assign(userInfo, res);
      wx.setStorageSync('userInfo', userInfo);
      this._techId = userInfo.id;
      wx.setStorageSync('technician_userInfo', userInfo);

      wx.hideLoading();
      wx.showToast({ title: '保存成功', icon: 'success' });
      this.setData({ showAddModal: false });
      this.loadShops();

      if (!editShop && this._fromSetup) {
        setTimeout(() => wx.navigateBack(), 1500);
      }
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: err.message || '保存失败', icon: 'none' });
    } finally {
      this.setData({ saving: false });
    }
  },

  async toggleShopEnabled(e) {
    const { name, address } = e.currentTarget.dataset;
    const shops = [...this.data.shops];
    const shop = shops.find(s => s.name === name && s.detailAddress === address);
    if (!shop) return;

    shop.enabled = !shop.enabled;


    try {
      wx.showLoading({ title: '保存中...' });
      await api.technician.auth.updateServiceType({

        shopAddresses: shops
      });

      const res = await api.technician.auth.getUserInfo();
      const userInfo = wx.getStorageSync('userInfo') || {};
      Object.assign(userInfo, res);
      wx.setStorageSync('userInfo', userInfo);
      this._techId = userInfo.id;
      wx.setStorageSync('technician_userInfo', userInfo);

      wx.hideLoading();
      wx.showToast({ title: shop.enabled ? '已启用' : '已关闭', icon: 'success' });
      this.loadShops();
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: err.message || '操作失败', icon: 'none' });
      this.loadShops();
    }
  },

  deleteShop(e) {
    const { name, address } = e.currentTarget.dataset;
    wx.showModal({
      title: '删除店铺',
      content: `确定删除"${name}"吗？`,
      confirmColor: uiColors.danger,
      success: async (res) => {
        if (!res.confirm) return;
        try {
          const newShops = this.data.shops.filter(s => !(s.name === name && s.detailAddress === address));


          await api.technician.auth.updateServiceType({

            shopAddresses: newShops
          });

          const userRes = await api.technician.auth.getUserInfo();
          const userInfo = wx.getStorageSync('userInfo') || {};
          Object.assign(userInfo, userRes);
          wx.setStorageSync('userInfo', userInfo);
          this._techId = userInfo.id;
      wx.setStorageSync('technician_userInfo', userInfo);

          wx.showToast({ title: '已删除', icon: 'success' });
          this.loadShops();
        } catch (err) {
          wx.showToast({ title: err.message || '删除失败', icon: 'none' });
        }
      }
    });
  }
});
