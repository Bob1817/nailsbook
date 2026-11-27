const colors = require('../../../utils/colors');
const api = require('../../../services/api');
const location = require('../utils/location');
const { homeSettings, formIssues } = require('../utils/service-forms');
const { handleAcceptingError } = require('../../../utils/accepting-guard');
const { DAY_KEYS, DAY_LABELS } = require('../../../utils/workSchedule');

Page({
  data: { colors, loading:true, loadFailed:false, saving:false, editor:'', homeAreaText:'', homeFeeText:'', homeTimeText:'', acceptingMode:false, shopService:false, homeService:false,
    feeMode:'free', fixedFee:'0', feeModes:['免费', '固定费用', '阶梯费用'], shopChoices:[], shops:[], region:[], origin:null, tiers:[{ key:'initial', maxKm:'', fee:'' }], days:[], dayOptions:DAY_KEYS.map(key => ({ key, label:DAY_LABELS[key], selected:false })),
    startTime:'', endTime:'', shopIssues:[], homeIssues:[], error:'', status:'inactive', choosingOrigin:false },
  onLoad(options) { this._unloaded = false; this.setData({ acceptingMode:options && options.mode === 'accept' }); },
  onShow() { this._active = true; this.load(); },
  onHide() { this._active = false; },
  onUnload() { this._active = false; this._unloaded = true; },
  async load() {
    if (this._loading) return;
    this._loading = true;
    try {
      let user = await api.technician.auth.getUserInfo();
      const patchPayload = {};
      let needsPatch = false;
      if (user.shopService && formIssues(user, 'shop').length) {
        patchPayload.shopService = false;
        needsPatch = true;
      }
      if (user.homeService && formIssues(user, 'home').length) {
        patchPayload.homeService = false;
        needsPatch = true;
      }
      if (needsPatch) {
        const result = await api.technician.auth.updateServiceType(patchPayload);
        user = { ...user, ...result, ...patchPayload };
        wx.setStorageSync('userInfo', user);
        wx.setStorageSync('technician_userInfo', user);
      }
      if (!this._active) return;
      this._user = user;
      const c = homeSettings(user.homeServiceSettings);
      const updates = { loading:false, loadFailed:false, shops:(user.shopAddresses || []).filter(s => s.enabled !== false && s.bookingSelected === true), status:user.status, shopService:!!user.shopService, homeService:!!user.homeService };
      if (!this._dirty) Object.assign(updates, {
        feeMode:!c.tiers || !c.tiers.length || (c.tiers.length === 1 && c.tiers[0].feeFen === 0 && c.tiers[0].maxKm === 200) ? 'free' : c.tiers.length === 1 && c.tiers[0].maxKm === 200 ? 'fixed' : 'tiers',
        fixedFee:c.tiers && c.tiers.length === 1 ? String(c.tiers[0].feeFen / 100) : '0',
        region:c.city ? [c.province, c.city, c.district || '全部'] : [], origin:c.origin || null,
        tiers:c.tiers && c.tiers.length ? c.tiers.map((t, index) => ({ key:'saved-'+index, maxKm:String(t.maxKm), fee:String(t.feeFen / 100) })) : [{ key:'initial', maxKm:'', fee:'' }],
        days:c.days || [], startTime:c.startTime || '', endTime:c.endTime || '' });
      updates.shopChoices = (user.shopAddresses || []).filter(shop => shop.enabled !== false).map((shop, index) => ({
        ...shop, selectionKey: JSON.stringify([shop.name, shop.detailAddress || shop.address]),
        selected: this._selectedShopKeys ? this._selectedShopKeys.has(JSON.stringify([shop.name, shop.detailAddress || shop.address])) : shop.bookingSelected === true,
        index
      }));
      this.setData(updates);
      this.refresh();
    } catch (error) { if (this._active) this.setData({ loading:false, loadFailed:true, error:error.message || '服务形式加载失败' }); }
    finally { this._loading = false; }
  },
  config() {
    const d = this.data;
    return { province:d.region[0] || '', city:d.region[1] || '', district:d.region[2] === '全部' ? '' : (d.region[2] || ''),
      origin:d.origin || undefined, tiers:d.feeMode !== 'tiers' ? [{ maxKm:200, feeFen:d.feeMode === 'free' ? 0 : (d.fixedFee === '' ? NaN : Math.round(Number(d.fixedFee) * 100)) }] : d.tiers.map(t => ({ maxKm:t.maxKm === '' ? NaN : Number(t.maxKm), feeFen:t.fee === '' ? NaN : Math.round(Number(t.fee) * 100) })),
      days:d.days, startTime:d.startTime, endTime:d.endTime };
  },
  refresh() {
    const user = { ...this._user, homeServiceSettings:this.config() };
    if (this.data.editor === 'shop') user.shopAddresses = this.data.shopChoices.filter(shop => shop.selected).map(shop => ({ ...shop, bookingSelected:true }));
    const saved = homeSettings(this._user && this._user.homeServiceSettings);
    this.setData({ shopIssues:formIssues(user, 'shop'), homeIssues:formIssues(user, 'home'),
      dayOptions:DAY_KEYS.map(key => ({ key, label:DAY_LABELS[key], selected:this.data.days.includes(key) })),
      homeAreaText:[saved.province, saved.city, saved.district].filter(Boolean).join(' '),
      homeFeeText:saved.tiers && saved.tiers.length === 1 && saved.tiers[0].maxKm === 200 ? (saved.tiers[0].feeFen === 0 ? '上门费用：免费' : '上门费用：¥' + (saved.tiers[0].feeFen / 100).toFixed(2) + '/单') : (saved.tiers || []).map((t,i,tiers) => (i ? tiers[i-1].maxKm + '–' : '0–') + t.maxKm + 'km：¥' + (t.feeFen / 100).toFixed(2)).join('；'),
      homeFeeDisplay:saved.tiers && saved.tiers.length === 1 && saved.tiers[0].maxKm === 200 ? (saved.tiers[0].feeFen === 0 ? '免费（0元）' : '¥' + (saved.tiers[0].feeFen / 100).toFixed(2) + '/单') : (saved.tiers || []).map((t,i,tiers) => (i ? tiers[i-1].maxKm + '–' : '0–') + t.maxKm + 'km：¥' + (t.feeFen / 100).toFixed(2)).join('；'),
      homeTimeText:((saved.days || []).length === 7 ? '周一至周日' : (saved.days || []).length === 5 && !saved.days.includes('sat') && !saved.days.includes('sun') ? '周一至周五' : (saved.days || []).map(key => DAY_LABELS[key]).join('、')) + ((saved.days || []).length && (saved.startTime || saved.endTime) ? ' ' : '') + ((saved.startTime || saved.endTime) ? ((saved.startTime || '') + '–' + (saved.endTime || '')) : '') });
  },
  onShopSwitch(e) { if (this.data.saving) return; if (e.detail.value) { if (!this.data.shops.length) return this.openEditor('shop'); return this.persist('shop', true); } return this.disable('shop'); },
  onHomeSwitch(e) {
    if (this.data.saving) return;
    if (e.detail.value) {
      if (formIssues(this._user, 'home').length) {
        this.setData({ homeService: false });
        return this.openEditor('home');
      }
      return this.persist('home', true);
    }
    return this.disable('home');
  },
  editShop() { this.openEditor('shop'); },
  editHome() { this.openEditor('home'); },
  openEditor(type) {
    if (this.data.saving) return;
    this._dirty = false;
    this._selectedShopKeys = null;
    this.setData({ shopChoices: ((this._user && this._user.shopAddresses) || []).filter(shop => shop.enabled !== false).map((shop, index) => ({
      ...shop, index, selectionKey: JSON.stringify([shop.name, shop.detailAddress || shop.address]), selected: shop.bookingSelected === true
    })) });
    this.setData({ editor:type, error:'' });
    this.refresh();
  },
  cancelEdit() {
    if (this.data.saving || this.data.choosingOrigin) return;
    this._dirty = false;
    this._selectedShopKeys = null;
    this.setData({ editor:'', error:'' });
    this.load();
  },
  disable(type) {
    wx.showModal({ title:type === 'shop' ? '关闭到店美甲？' : '关闭上门美甲？', content:'关闭后客户无法新预约此服务形式，已有预约不受影响。',
      success:res => { if (res.confirm) this.persist(type, false); } });
  },
  changeFeeMode(e) { this._dirty = true; this.setData({ feeMode:['free','fixed','tiers'][Number(e.detail.value)] }); this.refresh(); },
  changeFixedFee(e) { this._dirty = true; this.setData({ fixedFee:e.detail.value }); this.refresh(); },
  changeRegion(e) { this._dirty = true; this.setData({ region:e.detail.value }); this.refresh(); },
  changeDays(e) { this._dirty = true; this.setData({ days:e.detail.value }); this.refresh(); },
  changeTime(e) { this._dirty = true; this.setData({ [e.currentTarget.dataset.field]:e.detail.value }); this.refresh(); },
  changeTier(e) {
    this._dirty = true;
    const tiers = this.data.tiers.map((t, i) => i === Number(e.currentTarget.dataset.index) ? { ...t, [e.currentTarget.dataset.field]:e.detail.value } : t);
    this.setData({ tiers }); this.refresh();
  },
  addTier() { if (this.data.tiers.length >= 10) return; this._dirty = true; this._tierId=(this._tierId || 0)+1; this.setData({ tiers:[...this.data.tiers, { key:'added-'+this._tierId, maxKm:'', fee:'' }] }); this.refresh(); },
  removeTier(e) { if (this.data.tiers.length <= 1) return; this._dirty = true; this.setData({ tiers:this.data.tiers.filter((_, i) => i !== Number(e.currentTarget.dataset.index)) }); this.refresh(); },
  chooseOrigin() {
    if (this.data.saving || this.data.choosingOrigin) return;
    this.setData({ choosingOrigin:true });
    location.selectLocation(this.data.origin, res => {
      if (this._unloaded) return;
      this._dirty = true;
      this.setData({ origin:{ latitude:res.latitude, longitude:res.longitude, address:res.address || res.name } }); this.refresh();
    }, () => { if (!this._unloaded) this.setData({ choosingOrigin:false }); });
  },
  toggleShopChoice(e) {
    if (this.data.saving) return;
    const index = Number(e.currentTarget.dataset.index);
    const shopChoices = this.data.shopChoices.map((shop, i) => i === index ? { ...shop, selected: !shop.selected } : shop);
    this._selectedShopKeys = new Set(shopChoices.filter(shop => shop.selected).map(shop => shop.selectionKey));
    this._dirty = true;
    this.setData({ shopChoices });
    this.refresh();
  },
  addShop() { wx.navigateTo({ url:'/pages/technician/shop-management/index?add=1' }); },
  manageShops() { wx.navigateTo({ url:'/pages/technician/shop-management/index' }); },
  manageSchedule() { wx.navigateTo({ url:'/pages/technician/profile/index?editSchedule=1' }); },
  async save() {
    if (this.data.saving || this.data.choosingOrigin || this.data.loading || this.data.loadFailed || !this.data.editor) return;
    this.refresh();
    const type = this.data.editor;
    const issues = type === 'shop' ? this.data.shopIssues : this.data.homeIssues;
    if (issues.length) { this.setData({ error:issues[0] }); return wx.showToast({ title:issues[0], icon:'none' }); }
    return this.persist(type, type === 'shop' ? this.data.shopService : true, type === 'shop');
  },
  async persist(type, enabled, saveShops = false) {
    if (this.data.saving || this.data.loading || this.data.loadFailed) return;
    const flag = type === 'shop' ? 'shopService' : 'homeService';
    const payload = { [flag]:enabled };
    if (type === 'shop' && saveShops) {
      const selected = new Set(this.data.shopChoices.filter(shop => shop.selected).map(shop => shop.selectionKey));
      payload.shopAddresses = (this._user.shopAddresses || []).map(shop => ({ ...shop,
        bookingSelected: shop.enabled !== false && selected.has(JSON.stringify([shop.name, shop.detailAddress || shop.address])) }));
    }
    if (type === 'home' && enabled) payload.homeServiceSettings = this.config();
    this.setData({ saving:true, error:'' });
    try {
      const result = await api.technician.auth.updateServiceType(payload);
      this._user = { ...this._user, ...payload, ...result, [flag]:enabled };
      this._selectedShopKeys = null;
      this.setData({ shops: (this._user.shopAddresses || []).filter(shop => shop.enabled !== false && shop.bookingSelected === true) });
      wx.setStorageSync('userInfo', this._user); wx.setStorageSync('technician_userInfo', this._user);
      if (this._unloaded) return;
      this._dirty = false;
      this.setData({ [flag]:enabled, status:this._user.status, editor:'' });
      this.refresh();

      // 全部服务形式关闭时，自动关闭美甲师接单状态
      const nextShop = type === 'shop' ? enabled : !!this.data.shopService;
      const nextHome = type === 'home' ? enabled : !!this.data.homeService;
      if (!nextShop && !nextHome) {
        if (this._user && this._user.status === 'active') {
          try {
            const statusRes = await api.technician.auth.updateStatus('inactive');
            this._user = { ...this._user, ...statusRes, status: 'inactive' };
          } catch (_) {
            this._user = { ...this._user, status: 'inactive' };
          }
          wx.setStorageSync('userInfo', this._user);
          wx.setStorageSync('technician_userInfo', this._user);
          this.setData({ status: 'inactive' });
        }
        wx.showToast({ title: '服务形式已全关闭，已暂停接单', icon: 'none' });
        return;
      }

      wx.showToast({ title:saveShops ? '已保存到店店铺' : enabled ? '已保存并开启' : '已关闭', icon:'success' });
    } catch (error) { if (!this._unloaded) this.setData({ error:error.message || '保存失败，请重试' }); }
    finally { if (!this._unloaded) this.setData({ saving:false }); }
  },
  async activate() {
    if (this.data.saving || this.data.loading || this.data.loadFailed) return;
    const user = this._user || {};
    const issues = [...(user.shopService ? formIssues(user,'shop') : []), ...(user.homeService ? formIssues(user,'home') : [])];
    if (!user.shopService && !user.homeService) issues.unshift('请先配置并开启至少一种服务形式');
    if (issues.length) {
      this.setData({ error: issues[0] });
      wx.showToast({ title: issues[0], icon: 'none' });
      if (user.homeService && formIssues(user, 'home').length) {
        this.openEditor('home');
      } else if (user.shopService && formIssues(user, 'shop').length) {
        this.openEditor('shop');
      }
      return;
    }
    this.setData({ saving:true, error:'' });
    try {
      await api.technician.auth.updateStatus('active', { shopService:!!user.shopService, homeService:!!user.homeService });
      this._user.status = 'active';
      wx.setStorageSync('userInfo', this._user);
      wx.setStorageSync('technician_userInfo', this._user);
      this.setData({ status: 'active' });
      wx.showToast({ title:'已开启接单', icon:'success', duration: 2500 });
      setTimeout(() => wx.navigateBack(), 600);
    } catch (error) {
      const msg = error.message || '开启接单失败，请重试';
      if (!this._unloaded) this.setData({ error: msg });
      await handleAcceptingError(error, wx);
    }
    finally { if (!this._unloaded) this.setData({ saving:false }); }
  }
});
