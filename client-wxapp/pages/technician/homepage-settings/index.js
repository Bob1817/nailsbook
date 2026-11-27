const api = require('../../../services/api');
const { syncSessionAvatar } = require('../../../utils/avatar');
const SPECIALTY_OPTIONS = ['韩系温柔风', '轻奢法式', '简约日式', '高级手绘', '氛围感晕染', '新中式', '婚礼美甲', '极简风', '甜酷风', '问题甲护理'];
const RULE_TEMPLATE = Object.freeze({
  hygieneStandards:'每位顾客服务前后都会清洁操作台面；可重复使用的工具按流程完成清洁与消毒，直接接触皮肤的一次性耗材原则上单客使用。',
  materialStandards:'使用正规渠道采购的美甲产品与耗材。服务开始前会沟通所用产品和操作步骤，如有特殊需求可提前说明。',
  allergyNotice:'如有皮肤敏感、过敏史、甲面损伤或其他需要注意的情况，请在预约前主动告知；服务过程中如有不适，请立即提出并暂停操作。',
  latePolicy:'如可能迟到，请尽早联系说明。迟到 15 分钟以内将根据当天排期尽量保留服务；超过 15 分钟可能需要缩短项目、调整款式或另行改期。',
  cancellationPolicy:'如需取消或改期，请尽量提前 24 小时联系。临时变更将根据当天排期协商处理，已产生的定制材料或其他实际费用另行沟通。',
  aftercarePolicy:'服务完成后请按护理建议使用双手并避免长时间接触刺激性物质。如在约定保障期内出现非人为开裂或脱落，请及时联系并提供照片，确认情况后安排补修。'
});

Page({
  data: {
    technicianId:'', name:'', wechat:'', avatarUrl:'', bio:'', city:'', serviceArea:'', saving:false,
    heroImageUrl:'', tagline:'', experienceYears:0, specialties:[], selectedSpecialtyMap:{}, specialtyOptions:SPECIALTY_OPTIONS, certificationTitle:'',
    artistIntroduction:'', aestheticPhilosophy:'', publicationStatus:'draft', faqs:[],
    exclusiveServiceNote:'', privacyNote:'', serviceProcess:[], timeline:[],
    shops:[], featuredShopKey:'', featuredShopName:'',
    shareTitle:'', shareDescription:'', shareCoverUrl:'', transportationNotes:'', hygieneStandards:'',
    materialStandards:'', allergyNotice:'', latePolicy:'', cancellationPolicy:'', aftercarePolicy:'',
    featuredReviewIds:[], reviews:[], services:[], featuredServiceIds:[], works:[], worksLoading:true, heroUploading:false,
    socialMedia: {
      wechat: '',
      xiaohongshu: { name: '', account: '' },
      douyin: { name: '', account: '' },
      weibo: { name: '', account: '' }
    },
    defaultSelectionApplied:false, completionPercent:0, completionItems:[]
  },
  async onLoad(options) {
    this._targetSection=(options && options.section) || 'profile';
    const user = wx.getStorageSync('technician_userInfo') || wx.getStorageSync('userInfo') || {};
    this.setData({ technicianId:user.id || '', name:user.name || '', avatarUrl:user.avatarUrl || '', bio:user.bio || '', city:user.city || '', serviceArea:user.serviceArea || '' });
    this.refreshCompletion();
    try {
      const results = await Promise.all([
        api.technician.works.list(),
        api.technician.brandProfile.get().catch(() => ({})),
        user.id ? api.public.brands.reviews(user.id,{page:1,pageSize:20}).catch(() => ({items:[]})) : Promise.resolve({items:[]}),
        api.technician.auth.getUserInfo().catch(() => user),
        api.technician.services.list().catch(() => [])
      ]);
      const res = results[0];
      const brand = results[1] || {};
      const profile = results[3] || user || {};
      const serviceItems = (Array.isArray(results[4]) ? results[4] : ((results[4] && results[4].data) || []))
        .filter((item) => item.isBookable !== false && !item.archivedAt)
        .map((item) => {
          const priceText = formatServicePrice(item);
          const durationText = item.durationMinutes ? `${item.durationMinutes} 分钟` : '';
          return {
            id: String(item.publicId || item.id),
            name: item.name || '未命名服务',
            metaText: [priceText, durationText].filter(Boolean).join(' · ')
          };
        });
      const homepageDefaultsPending = brand.featuredServiceIds == null;
      const featuredServiceIds = Array.isArray(brand.featuredServiceIds)
        ? brand.featuredServiceIds.map(String)
        : serviceItems.slice(0, 6).map((item) => item.id);
      const services = serviceItems.map((item) => ({
        ...item,
        selected: featuredServiceIds.indexOf(item.id) !== -1
      }));
      const shops = (profile.shopAddresses || []).map((shop) => ({
        key: `${shop.name || ''}||${shop.detailAddress || ''}`,
        name: shop.name || '未命名店铺',
        address: shop.detailAddress || '',
        enabled: shop.enabled !== false,
        photoCount: Array.isArray(shop.photos) ? shop.photos.filter(Boolean).length : 0
      }));
      const savedShop = shops.find((shop) => shop.key === brand.featuredShopKey);
      const defaultShop = shops.find((shop) => shop.enabled && shop.address) || shops.find((shop) => shop.enabled);
      const featuredShop = savedShop || defaultShop || null;
      const featuredShopKey = featuredShop ? featuredShop.key : '';
      const featuredShopName = featuredShop ? featuredShop.name : '';
      const publicWorks = (res.list || res.data || res || []).filter((item) => (
        item.isVisible &&
        (item.visibilityScope || 'public') === 'public' &&
        (item.publicationStatus || 'approved') === 'approved'
      ));
      const hasFeaturedWorks = publicWorks.some((item) => item.isFeatured);
      const works = publicWorks.map((item, index) => ({
        id: item.id,
        title: item.title || '未命名作品',
        coverUrl: item.coverUrl || (item.imageUrls && item.imageUrls[0]) || '',
        selected: !!item.isFeatured || (homepageDefaultsPending && !hasFeaturedWorks && index < 6),
        persistedSelected: !!item.isFeatured,
      }));
      const featuredReviewIds = Array.isArray(brand.featuredReviewIds) ? brand.featuredReviewIds.map(String) : [];
      const styleTags = (user.styleTags || brand.specialties || []).slice(0, 5);
      const ruleValues = {};
      const hasSavedRules = Object.keys(RULE_TEMPLATE).some((field) => String(brand[field] || '').trim());
      Object.keys(RULE_TEMPLATE).forEach((field) => {
        ruleValues[field] = brand[field] || (!hasSavedRules ? RULE_TEMPLATE[field] : '');
      });
      const rawSocial = brand.socialMedia || user.socialMedia || {};
      const wechatVal = brand.wechat || rawSocial.wechat || '';
      const normalizePairedSocial = (val) => {
        if (val && typeof val === 'object') {
          return {
            name: String(val.name || '').trim(),
            account: String(val.account || '').trim()
          };
        }
        if (typeof val === 'string' && val.trim()) {
          return { name: '', account: val.trim() };
        }
        return { name: '', account: '' };
      };
      const socialMedia = {
        wechat: wechatVal,
        xiaohongshu: normalizePairedSocial(rawSocial.xiaohongshu),
        douyin: normalizePairedSocial(rawSocial.douyin),
        weibo: normalizePairedSocial(rawSocial.weibo)
      };
      this.setData({
        works,
        heroImageUrl:brand.heroImageUrl || brand.shareCoverUrl || '', tagline:brand.tagline || '',
        experienceYears:Number(brand.experienceYears) > 0 ? Math.min(30, Math.round(Number(brand.experienceYears))) : 0,
        specialties:styleTags,
        selectedSpecialtyMap:styleTags.reduce((map,item,index)=>{map[item]=index+1;return map;},{}),
        certificationTitle:brand.certificationTitle || '',
        wechat:wechatVal,
        socialMedia,
        artistIntroduction:brand.artistIntroduction || user.bio || '', aestheticPhilosophy:brand.aestheticPhilosophy || '',
        publicationStatus:brand.publicationStatus || 'draft', faqs:brand.faqs || [],
        exclusiveServiceNote:brand.exclusiveServiceNote || '', privacyNote:brand.privacyNote || '',
        serviceProcess:Array.isArray(brand.serviceProcess) ? brand.serviceProcess : [],
        timeline:Array.isArray(brand.timeline) ? brand.timeline : [],
        shops,
        featuredShopKey,
        featuredShopName,
        shareTitle:brand.shareTitle || '', shareDescription:brand.shareDescription || '', shareCoverUrl:brand.shareCoverUrl || '',
        transportationNotes:brand.transportationNotes || '',
        ...ruleValues,
        featuredReviewIds,
        services,
        featuredServiceIds,
        defaultSelectionApplied:homepageDefaultsPending && !!(featuredServiceIds.length || featuredShopKey || works.some((item) => item.selected)),
        reviews:(results[2].items || []).map((review) => ({ ...review, selected:featuredReviewIds.indexOf(String(review.id)) !== -1 }))
      });
      this.refreshCompletion();
    } catch (err) {
      wx.showToast({ title: err.message || '作品加载失败', icon: 'none' });
    } finally {
      this.setData({ worksLoading: false });
      const topMap={hero:0,profile:330,styles:650,introduction:900,service:1460,works:1850,reviews:2300};
      setTimeout(()=>wx.pageScrollTo({scrollTop:topMap[this._targetSection] || 0,duration:280}),180);
    }
  },
  refreshCompletion() {
    const items = [
      { key:'wechat', label:'沟通微信号', hint:'客户添加微信前联系你', done:!!String(this.data.wechat || '').trim(), target:330 },
      { key:'identity', label:'主页形象', hint:'头像与主页名称', done:!!(this.data.avatarUrl && String(this.data.name || '').trim()), target:330 },
      { key:'profile', label:'专业介绍', hint:'自我介绍与服务区域', done:!!(String(this.data.artistIntroduction || '').trim() && this.data.city && this.data.serviceArea), target:650 },
      { key:'service', label:'服务项目', hint:'至少展示一项可预约服务', done:(this.data.featuredServiceIds || []).length > 0, url:'/pages/technician/services/index' },
      { key:'shop', label:'服务地点', hint:'选择主页展示店铺', done:!!this.data.featuredShopKey, url:'/pages/technician/shop-management/index' },
      { key:'works', label:'精选作品', hint:'至少展示一个公开作品', done:(this.data.works || []).some((item) => item.selected), url:'/pages/technician/works/index' },
      { key:'publish', label:'公开主页', hint:'完成后开启公开展示', done:this.data.publicationStatus === 'published', target:0 }
    ];
    const doneCount = items.filter((item) => item.done).length;
    this.setData({ completionItems:items, completionPercent:Math.round(doneCount / items.length * 100) });
  },
  openCompletionItem(e) {
    const item = this.data.completionItems.find((entry) => entry.key === e.currentTarget.dataset.key);
    if (!item) return;
    if (item.url) return wx.navigateTo({ url:item.url });
    wx.pageScrollTo({ scrollTop:item.target || 0, duration:280 });
  },
  onInput(e) {
    const field = e.currentTarget.dataset.field;
    const value = e.detail.value;
    const updates = { [field]: value };
    if (field === 'wechat') {
      updates.socialMedia = { ...this.data.socialMedia, wechat: value };
    }
    this.setData(updates);
    this.refreshCompletion();
  },
  onSocialInput(e) {
    const { field, platform, part } = (e && e.currentTarget && e.currentTarget.dataset) || {};
    const value = e.detail.value;
    if (platform && part) {
      const current = this.data.socialMedia[platform] || { name: '', account: '' };
      const socialMedia = {
        ...this.data.socialMedia,
        [platform]: { ...current, [part]: value }
      };
      this.setData({ socialMedia });
      return;
    }
    if (!field) return;
    const socialMedia = { ...this.data.socialMedia, [field]: value };
    const updates = { socialMedia };
    if (field === 'wechat') {
      updates.wechat = value;
    }
    this.setData(updates);
    if (field === 'wechat') this.refreshCompletion();
  },
  applyRuleTemplate() {
    const updates={};
    Object.keys(RULE_TEMPLATE).forEach((field) => {
      if (!String(this.data[field] || '').trim()) updates[field]=RULE_TEMPLATE[field];
    });
    if (!Object.keys(updates).length) return wx.showToast({ title:'当前规则内容已完整', icon:'none' });
    this.setData(updates);
    wx.showToast({ title:'已补全空白规则', icon:'success' });
  },
  onFeaturedShopChange(e) {
    const idx = Number(e.detail.value);
    const shop = this.data.shops[idx];
    this.setData({
      featuredShopKey: shop ? shop.key : '',
      featuredShopName: shop ? shop.name : ''
    });
    this.refreshCompletion();
  },
  onStoryListInput(e) {
    const { list, index, field } = e.currentTarget.dataset;
    const key = list === 'process' ? 'serviceProcess' : 'timeline';
    const items = (this.data[key] || []).map((item, i) => {
      if (i !== Number(index)) return item;
      return { ...item, [field]: e.detail.value };
    });
    this.setData({ [key]: items });
  },
  addStoryItem(e) {
    const list = e.currentTarget.dataset.list;
    const key = list === 'process' ? 'serviceProcess' : 'timeline';
    const items = (this.data[key] || []).slice();
    if (list === 'process') {
      if (items.length >= 6) return wx.showToast({ title: '最多 6 步流程', icon: 'none' });
      items.push({ step: items.length + 1, title: '', description: '' });
    } else {
      if (items.length >= 10) return wx.showToast({ title: '最多 10 条历程', icon: 'none' });
      items.push({ year: '', description: '' });
    }
    this.setData({ [key]: items });
  },
  removeStoryItem(e) {
    const { list, index } = e.currentTarget.dataset;
    const key = list === 'process' ? 'serviceProcess' : 'timeline';
    const items = (this.data[key] || []).filter((_, i) => i !== Number(index))
      .map((item, i) => list === 'process' ? { ...item, step: i + 1 } : item);
    this.setData({ [key]: items });
  },
  onCityChange(e) { const v=e.detail.value; this.setData({ city:v[0]===v[1]?v[1]:v[0]+' '+v[1] }); this.refreshCompletion(); },
  onServiceAreaChange(e) { const v=e.detail.value; this.setData({ serviceArea:v[0]===v[1]?v[1]+' '+v[2]:v.join(' ') }); this.refreshCompletion(); },
  onExperienceInput(e) {
    const digits=String(e.detail.value || '').replace(/\D/g,'');
    const value=digits ? Math.max(1,Math.min(30,Number(digits))) : '';
    this.setData({ experienceYears:value });
    return String(value);
  },
  toggleSpecialty(e) {
    const value=e.currentTarget.dataset.value;
    const selected=this.data.specialties.slice();
    const index=selected.indexOf(value);
    if(index >= 0) selected.splice(index,1);
    else if(selected.length < 5) selected.push(value);
    else return wx.showToast({title:'最多展示 5 项擅长风格',icon:'none'});
    this.setData({ specialties:selected, selectedSpecialtyMap:selected.reduce((map,item,index)=>{map[item]=index+1;return map;},{}) });
  },
  chooseAvatar() {
    wx.chooseMedia({ count:1, mediaType:['image'], success:async(res) => {
      wx.showLoading({ title:'上传中' });
      try { const uploaded=await api.upload.image(res.tempFiles[0].tempFilePath,'technician'); this.setData({ avatarUrl:uploaded.url }); this.refreshCompletion(); }
      catch (err) { wx.showToast({ title:err.message || '上传失败', icon:'none' }); }
      finally { wx.hideLoading(); }
    }});
  },
  chooseHero() {
    if (this.data.heroUploading) return;
    const onSelected = async (res) => {
      const filePath = res && res.tempFiles && res.tempFiles[0] && (res.tempFiles[0].tempFilePath || res.tempFiles[0].path);
      if (!filePath) return wx.showToast({ title:'未能读取所选图片', icon:'none' });
      this.setData({ heroUploading:true });
      wx.showLoading({ title:'上传中...' });
      try {
        const uploaded = await api.upload.image(filePath, 'technician');
        this.setData({ heroImageUrl:uploaded.url, shareCoverUrl:uploaded.url });
      } catch (err) {
        wx.showToast({ title:err.message || '背景图上传失败', icon:'none' });
      } finally {
        wx.hideLoading();
        this.setData({ heroUploading:false });
      }
    };
    const onChooseFail = (err) => {
      if (!String(err && err.errMsg || '').includes('cancel')) {
        wx.showToast({ title:'无法打开图片选择器', icon:'none' });
      }
    };
    if (typeof wx.chooseMedia === 'function') {
      wx.chooseMedia({ count:1, mediaType:['image'], sourceType:['album','camera'], sizeType:['compressed'], success:onSelected, fail:onChooseFail });
      return;
    }
    wx.chooseImage({ count:1, sourceType:['album','camera'], sizeType:['compressed'], success:(res) => onSelected({ tempFiles:(res.tempFilePaths || []).map((path) => ({ tempFilePath:path })) }), fail:onChooseFail });
  },
  toggleReview(e) {
    const id=String(e.currentTarget.dataset.id);
    let ids=this.data.featuredReviewIds.slice();
    const index=ids.indexOf(id);
    if(index >= 0) ids.splice(index,1); else if(ids.length < 3) ids.push(id); else return wx.showToast({title:'最多展示3条评论',icon:'none'});
    this.setData({ featuredReviewIds:ids, reviews:this.data.reviews.map((item)=>({ ...item, selected:ids.indexOf(String(item.id))!==-1 })) });
  },
  toggleHomepageService(e) {
    const id=String(e.currentTarget.dataset.id);
    const ids=this.data.featuredServiceIds.slice();
    const index=ids.indexOf(id);
    if(index >= 0) ids.splice(index,1);
    else if(ids.length < 6) ids.push(id);
    else return wx.showToast({title:'主页最多展示 6 项服务',icon:'none'});
    this.setData({
      featuredServiceIds:ids,
      services:this.data.services.map((item)=>({ ...item, selected:ids.indexOf(item.id)!==-1 }))
    });
    this.refreshCompletion();
  },
  openSection(e) { const url=e.currentTarget.dataset.url; if(url) wx.navigateTo({url}); },
  togglePublication() { this.setData({ publicationStatus:this.data.publicationStatus === 'published' ? 'draft' : 'published' }); this.refreshCompletion(); },
  preview() { if(this.data.technicianId) wx.navigateTo({url:'/pages/client/artist-home/index?id='+this.data.technicianId+'&preview=1&owner=1'}); },
  async toggleHomepageWork(e) {
    const id = e.currentTarget.dataset.id;
    const item = this.data.works.find((work) => String(work.id) === String(id));
    if (!item) return;
    const selectedCount = this.data.works.filter((work) => work.selected).length;
    if (!item.selected && selectedCount >= 6) return wx.showToast({ title:'主页最多精选 6 个作品', icon:'none' });
    const nextSelected = !item.selected;
    if (nextSelected === item.persistedSelected) {
      this.setData({ works: this.data.works.map((work) => String(work.id) === String(id) ? { ...work, selected:nextSelected } : work) });
      this.refreshCompletion();
      return;
    }
    try {
      await api.technician.works.toggleFeatured(id);
      this.setData({ works: this.data.works.map((work) => String(work.id) === String(id) ? { ...work, selected:nextSelected, persistedSelected:nextSelected } : work) });
      this.refreshCompletion();
    } catch (err) { wx.showToast({ title:err.message || '设置失败', icon:'none' }); }
  },
  goHeroRecommendations() { wx.navigateTo({ url:'/pages/technician/hero-recommendations/index' }); },
  goWorks() { wx.navigateTo({ url:'/pages/technician/works/index' }); },
  async save() {
    if (this.data.saving || this.data.heroUploading) return;
    if (this.data.publicationStatus === 'published' && !String(this.data.wechat || '').trim()) {
      wx.showToast({ title:'请填写客户沟通微信号', icon:'none' });
      return;
    }
    const pairedPlatforms = [
      { key: 'xiaohongshu', label: '小红书' },
      { key: 'douyin', label: '抖音' },
      { key: 'weibo', label: '微博' }
    ];
    const normalizedPaired = {};
    for (const item of pairedPlatforms) {
      const entry = this.data.socialMedia[item.key] || {};
      const name = String(entry.name || '').trim();
      const account = String(entry.account || '').trim();
      if ((name && !account) || (!name && account)) {
        wx.showToast({ title: `请完整填写${item.label}主页昵称和账号，或全部留空`, icon: 'none' });
        return;
      }
      normalizedPaired[item.key] = name && account ? { name, account } : '';
    }
    this.setData({ saving:true });
    try {
      const pendingDefaultWorks=this.data.works.filter((work)=>work.selected && !work.persistedSelected);
      if (pendingDefaultWorks.length) {
        await Promise.all(pendingDefaultWorks.map((work)=>api.technician.works.toggleFeatured(work.id)));
        this.setData({ works:this.data.works.map((work)=>work.selected ? { ...work, persistedSelected:true } : work) });
      }
      const cleanWechat = (this.data.socialMedia.wechat || this.data.wechat || '').trim();
      const cleanSocialMedia = {
        wechat: cleanWechat,
        xiaohongshu: normalizedPaired.xiaohongshu,
        douyin: normalizedPaired.douyin,
        weibo: normalizedPaired.weibo
      };
      const profilePayload={
        socialMedia: cleanSocialMedia
      };
      if (this.data.avatarUrl) profilePayload.avatarUrl=this.data.avatarUrl;
      const brandPayload={
        wechat: cleanWechat,
        socialMedia: cleanSocialMedia,
        brandName:this.data.name.trim() || undefined, tagline:this.data.tagline.trim(), heroImageUrl:this.data.heroImageUrl || undefined,
        experienceYears:Number(this.data.experienceYears) > 0 ? Math.min(30, Math.round(Number(this.data.experienceYears))) : 0,
        specialties:this.data.specialties.slice(0,5),
        certificationTitle:this.data.certificationTitle.trim(), featuredReviewIds:this.data.featuredReviewIds.map(Number).filter(Boolean),
        featuredServiceIds:this.data.featuredServiceIds,
        city:this.data.city, publicServiceArea:this.data.serviceArea, artistIntroduction:this.data.artistIntroduction.trim(),
        aestheticPhilosophy:this.data.aestheticPhilosophy.trim(), transportationNotes:this.data.transportationNotes,
        hygieneStandards:this.data.hygieneStandards, materialStandards:this.data.materialStandards, allergyNotice:this.data.allergyNotice,
        latePolicy:this.data.latePolicy, cancellationPolicy:this.data.cancellationPolicy, aftercarePolicy:this.data.aftercarePolicy,
        exclusiveServiceNote:this.data.exclusiveServiceNote, privacyNote:this.data.privacyNote,
        serviceProcess:this.data.serviceProcess.filter((item)=>String(item.title || '').trim() || String(item.description || '').trim()),
        timeline:this.data.timeline.filter((item)=>String(item.year || '').trim() || String(item.description || '').trim()),
        featuredShopKey:this.data.featuredShopKey,
        shareTitle:this.data.shareTitle || this.data.name.trim(), shareDescription:this.data.shareDescription || this.data.tagline,
        shareCoverUrl:this.data.shareCoverUrl || this.data.heroImageUrl || undefined, publicationStatus:this.data.publicationStatus,
        faqs:this.data.faqs
      };
      const updates=[api.technician.brandProfile.update(brandPayload)];
      if (Object.keys(profilePayload).length) updates.push(api.technician.auth.updateProfile(profilePayload));
      await Promise.all(updates);
      const savedUser=wx.getStorageSync('technician_userInfo') || wx.getStorageSync('userInfo') || {};
      savedUser.socialMedia={ ...(savedUser.socialMedia || {}), ...cleanSocialMedia };
      wx.setStorageSync('technician_userInfo',savedUser); wx.setStorageSync('userInfo',savedUser);
      if (profilePayload.avatarUrl) {
        const user=wx.getStorageSync('technician_userInfo') || wx.getStorageSync('userInfo') || {};
        user.avatarUrl=profilePayload.avatarUrl;
        wx.setStorageSync('technician_userInfo',user); wx.setStorageSync('userInfo',user);
        syncSessionAvatar('technician', profilePayload.avatarUrl);
      }
      const pages=getCurrentPages();
      const previousPage=pages.length > 1 ? pages[pages.length-2] : null;
      if (previousPage && previousPage.route === 'pages/client/artist-home/index') {
        previousPage._reloadOnShow=true;
        wx.navigateBack({delta:1});
      } else {
        wx.redirectTo({url:'/pages/client/artist-home/index?id='+this.data.technicianId+'&preview=1&owner=1'});
      }
    } catch (err) { wx.showToast({ title:err.message || '保存失败', icon:'none' }); }
    finally { this.setData({ saving:false }); }
  }
});

function formatServicePrice(service) {
  const min = service.priceMinFen != null ? Number(service.priceMinFen) / 100 : Number(service.price || 0);
  const max = service.priceMaxFen != null ? Number(service.priceMaxFen) / 100 : 0;
  if (service.priceType === 'range' && max > min) return `¥${min}–${max}`;
  return min > 0 ? `¥${min}起` : '到店沟通';
}
