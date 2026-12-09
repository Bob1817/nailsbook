const shareAuth = require('../../../utils/share-auth-flow');
const api = require('../../../services/api');
const location = require('../utils/location');
const { normalizeWork } = require('../../../utils/normalize-work');
const { getLayout, buildColumns } = require('../utils/waterfall');
const bookingEngine = require('../../../utils/booking-time-engine');
const { buildArtistShareTitle, buildArtistTimelineTitle } = require('../../../utils/share-copy');
const { parseArtistScene } = require('../../../utils/work-share-scene') || {};
const { buildClientLoginUrl } = require('../../../utils/artist-navigation');
const { trackConversion } = require('../../../utils/conversion-tracking');
const { getArtistTierName, normalizeTierKey } = require('../../../utils/subscription');

function resolveAssetUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed) || /^data:/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/static/')) return trimmed;
  const app = typeof getApp === 'function' ? getApp() : null;
  const base = String((app && app.globalData && app.globalData.apiBaseUrl) || '').replace(/\/$/, '');
  return base ? `${base}${trimmed.startsWith('/') ? '' : '/'}${trimmed}` : trimmed;
}

const QUALIFICATION_TYPE_LABEL = {
  education: '教育经历',
  training: '培训经历',
  certificate: '证书资质',
  certification: '行业认证',
  award: '获奖记录'
};

function mergeFeaturedComments(reviews, homepageComments) {
  const serviceReviews = (reviews || []).map((item) => ({ ...item, key: `review-${item.id}` }));
  const profileComments = (homepageComments || []).map((item) => ({
    ...item,
    key: `comment-${item.id}`,
    clientName: item.clientName || '匿名用户',
    clientAvatarUrl: item.clientAvatarUrl || '',
    rating: 0
  }));
  return serviceReviews.concat(profileComments).filter((item) => item.content).slice(0, 10);
}

function buildAvailabilitySummary(artist, bookingSettings) {
  if (artist.acceptingBookings === false) return { text: '已暂停接单', available: false };
  if (!bookingSettings) return { text: '', available: false };

  const dailyBookingLimit = Number(bookingSettings.dailyBookingLimit) || 2;
  const bookingCounts = bookingSettings.bookingCounts || {};
  const closedDates = (bookingSettings.days || [])
    .filter((day) => !day.accepting)
    .map((day) => day.serviceDate);
  const today = new Date();

  for (let offset = 0; offset < 21; offset += 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    const serviceDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const remaining = dailyBookingLimit - Number(bookingCounts[serviceDate] || 0);
    const isClosed = closedDates.includes(serviceDate)
      || !bookingEngine.activeScheduleForDate(artist.serviceSchedule, serviceDate);
    if (isClosed || remaining <= 0) continue;

    if (offset === 0) {
      return {
        text: remaining <= 3 ? `仅剩 ${remaining} 名额` : '今日可约',
        available: true
      };
    }
    return {
      text: offset === 1
        ? '明日可约'
        : (offset === 2 ? '后日可约' : `${date.getMonth() + 1}月${date.getDate()}日可约`),
      available: true
    };
  }
  return { text: '暂无可约档期', available: false };
}

Page({
  data: {
    artistId: '',
    previewMode: false,
    isOwner: false,
    artist: {},
    works: [],
    workCols: [],
    reviews: [],
    qualifications: [],
    timeline: [],
    heroImageUrl: '',
    bannerImages: [],
    environmentPhotos: [],
    environmentHeroIndex: 0,
    standards: null,
    policies: null,
    studioPolicyItems: [],
    showStudioPolicyModal: false,
    exclusiveServiceNote: '',
    privacyNote: '',
    aestheticPhilosophy: '',
    brandIntroduction: '',
    brandTagline: '',
    isLiked: false,
    likeCount: 0,
    isFavorited: false,
    favoriteCount: 0,
    commentCount: 0,
    homepageComments: [],
    featuredComments: [],
    displayComments: [],
    availabilitySummary: '',
    hasAvailableSchedule: false,
    detailModal: '',
    showShareSheet: false,
    shareReady: false,
    artistSharePath: '',
    isSinglePageMode: false,
    showCommentComposer: false,
    commentDraft: '',
    commentSubmitting: false,
    isBound: false,
    entrySource: '',
    navBarHeight: 88,
    navScrolled: false,
    loading: true,
    loadFailed: false,
    showOwnerMenuSheet: false,
    showContactModal: false,
    showGuestBookModal: false,
    guestServiceType: '到店美甲',
    guestServiceDate: '',
    guestStartTime: '',
    guestPhone: '',
    guestName: '',
    guestAddress: '',
    guestNote: '',
    guestSubmitting: false,
    guestCanHome: false
  },

  onPageScroll(e) {
    const scrolled = (e && e.scrollTop > 120) || false;
    if (scrolled !== this.data.navScrolled) {
      this.setData({ navScrolled: scrolled });
    }
  },

  onResize() {
    this.updateLayout();
    this.syncNavBarHeight();
    const featuredWorks = (this.data.works || []).slice(0, 6);
    this.setData({
      workCols: buildColumns(featuredWorks, this._layout || getLayout({ paddingRpx: 40, gapRpx: 20 }))
    });
  },

  syncNavBarHeight() {
    try {
      const systemInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      const menuButton = wx.getMenuButtonBoundingClientRect();
      const navBarHeight = menuButton.top + menuButton.height + (menuButton.top - systemInfo.statusBarHeight);
      this.setData({ navBarHeight });
    } catch (err) {
      // 保留默认导航栏高度。
    }
  },

  updateLayout() {
    this._layout = getLayout({ paddingRpx: 40, gapRpx: 20 });
  },

  onLoad(options) {
    this.updateLayout();
    this.syncNavBarHeight();
    if (options.scene && typeof parseArtistScene === 'function') {
      const parsed = parseArtistScene(options.scene);
      if (parsed && parsed.id) options = { ...options, id: parsed.id };
    }
    const launch = typeof wx.getLaunchOptionsSync === 'function' ? wx.getLaunchOptionsSync() : {};
    const isSinglePageMode = !!(launch && launch.scene === 1154);
    const artistId = options.id || options.techId || '';
    const role = wx.getStorageSync('role') || (getApp().globalData && getApp().globalData.role);
    const user = wx.getStorageSync('technician_userInfo') || {};
    const isOwner = options.owner === '1' || (shareAuth.isTechnician() && user.id && String(user.id) === String(artistId));
    const entrySource = options.source || '';
    this.inviteCode = options.invite ? decodeURIComponent(options.invite) : '';
    this.resumeBooking = options.book === '1';
    wx.hideShareMenu();
    this.setData({
      artistId,
      previewMode: options.preview === '1' || isOwner,
      isOwner,
      entrySource,
      isSinglePageMode
    });
    this.loadHome().then(async () => {
      await this.restoreLoginAction();
      if (!this.resumeBooking) return;
      this.resumeBooking = false;
      this.bookArtist();
    });
  },

  showOwnerMenu() {
    if (!this.data.isOwner) return;
    this.setData({ showOwnerMenuSheet: true });
  },

  closeOwnerMenu() {
    this.setData({ showOwnerMenuSheet: false });
  },

  goHome: require('../../../utils/entry-navigation').goHome,

  handleOwnerMenuAction(event) {
    const action = event.currentTarget.dataset.action;
    this.closeOwnerMenu();
    if (action === 'edit') this.editOwnHomepage();
    if (action === 'export') {
      const poster = this.selectComponent('#artist-clean-poster');
      if (poster) poster.openCleanExport();
    }
    if (action === 'interactions') wx.navigateTo({ url: '/pages/technician/artist-interactions/index?type=like' });
  },

  editOwnHomepage() {
    wx.navigateTo({ url: '/pages/technician/homepage-settings/index' });
  },

  handleOwnerShareUnavailable() {
    wx.showToast({ title: '主页信息加载中，请稍后重试', icon: 'none' });
  },

  onShow() {
    if (this._reloadOnShow) {
      this._reloadOnShow = false;
      this.loadHome();
    }
    if (this.data.artistId && !this.data.previewMode) {
      this.loadRelationship();
    }
    this.refreshLoginState();
  },

  refreshLoginState() {
    const app = getApp();
    const token = (app && app.globalData && app.globalData.token) || wx.getStorageSync('token') || wx.getStorageSync('client_token');
    const role = (app && app.globalData && app.globalData.role) || wx.getStorageSync('role');
    const isClientLoggedIn = !!(token && role === 'client');
    const artist = this.data.artist;
    if (artist) {
      const wechatDisplay = (artist.protectWechat && !isClientLoggedIn)
        ? '******已开启隐私保护'
        : (artist.wechat || '');
      const socialMediaList = (artist.socialMediaList || []).map((item) => {
        if (item.platform === 'wechat') {
          return {
            ...item,
            account: wechatDisplay,
            copyText: (artist.protectWechat && !isClientLoggedIn) ? '' : (artist.wechat || ''),
            isMasked: Boolean(artist.protectWechat && !isClientLoggedIn)
          };
        }
        return item;
      });
      this.setData({
        isClientLoggedIn,
        'artist.wechatDisplay': wechatDisplay,
        'artist.socialMediaList': socialMediaList
      });
    } else {
      this.setData({ isClientLoggedIn });
    }
  },

  viewWork(e) {
    const id = (e.detail && e.detail.id) || e.currentTarget.dataset.id;
    if (!id) return;
    const source = this.data.entrySource || 'artist_home';
    const invite = this.inviteCode ? '&invite=' + encodeURIComponent(this.inviteCode) : '';
    wx.navigateTo({ url: '/pages/client/public-work/index?id=' + id + invite + '&source=' + encodeURIComponent(source) + '&channel=wechat_share' });
  },

  viewAllWorks() {
    const source = this.data.entrySource || 'artist_home';
    const invite = this.inviteCode ? '&invite=' + encodeURIComponent(this.inviteCode) : '';
    wx.navigateTo({ url: '/pages/client/works/index?techId=' + this.data.artistId + invite + '&source=' + encodeURIComponent(source) + '&mode=gallery' });
  },

  async loadHome() {
    if (!this.data.artistId) return this.setData({ loading: false, loadFailed: true });
    this.setData({ loading: true, loadFailed: false });
    try {
      const results = await Promise.all([
        api.public.artists.detail(this.data.artistId),
        api.public.brands.works(this.data.artistId, {
          page: 1,
          pageSize: 20,
          imageSize: 'thumbnail',
          content: (this.data.previewMode || this.data.isOwner) ? `owner_preview_${Date.now()}` : undefined
        }).catch(() => api.client.works.list(
          { techId: this.data.artistId },
          { silent: true }
        ).catch(() => null)),
        api.public.brands.profile(this.data.artistId, (this.data.previewMode || this.data.isOwner)
          ? { content: `owner_preview_${Date.now()}` }
          : undefined).catch(() => null),
        api.public.brands.comments(this.data.artistId, { page: 1, pageSize: 20 }).catch(() => null),
        api.public.bookingSettings(this.data.artistId).catch(() => null),
        this.data.isOwner ? api.technician.brandProfile.get().catch(() => null) : Promise.resolve(null)
      ]);
      const res = results[0];
      const worksRes = results[1];
      const brandRes = results[2];
      const commentsRes = results[3];
      const bookingSettings = results[4];
      const ownerBrandRaw = results[5];
      const artist = res.artist || res.technician || res || {};
      // 页面展示对象由公开接口按 artistId 确认，邀请码也必须以该对象的服务端值为准。
      this.inviteCode = artist.invitationCode || '';
      const publicBrand = (brandRes && (brandRes.brand || brandRes)) || {};
      // 美甲师本人预览时优先合并私有品牌配置（含草稿态与最新无缓存修改），避免未开启公开时编辑看起来不生效
      const brand = ownerBrandRaw ? {
        ...publicBrand,
        name: ownerBrandRaw.brandName || publicBrand.name,
        tagline: ownerBrandRaw.tagline !== undefined ? ownerBrandRaw.tagline : publicBrand.tagline,
        heroImageUrl: resolveAssetUrl(ownerBrandRaw.heroImageUrl || ownerBrandRaw.shareCoverUrl || publicBrand.heroImageUrl),
        experienceYears: ownerBrandRaw.experienceYears != null ? ownerBrandRaw.experienceYears : publicBrand.experienceYears,
        specialties: Array.isArray(ownerBrandRaw.specialties) ? ownerBrandRaw.specialties : publicBrand.specialties,
        certificationTitle: ownerBrandRaw.certificationTitle !== undefined ? ownerBrandRaw.certificationTitle : publicBrand.certificationTitle,
        city: ownerBrandRaw.city || publicBrand.city,
        introduction: ownerBrandRaw.artistIntroduction !== undefined ? ownerBrandRaw.artistIntroduction : publicBrand.introduction,
        aestheticPhilosophy: ownerBrandRaw.aestheticPhilosophy !== undefined ? ownerBrandRaw.aestheticPhilosophy : publicBrand.aestheticPhilosophy,
        exclusiveServiceNote: ownerBrandRaw.exclusiveServiceNote !== undefined ? ownerBrandRaw.exclusiveServiceNote : publicBrand.exclusiveServiceNote,
        privacyNote: ownerBrandRaw.privacyNote !== undefined ? ownerBrandRaw.privacyNote : publicBrand.privacyNote,
        timeline: Array.isArray(ownerBrandRaw.timeline) ? ownerBrandRaw.timeline : publicBrand.timeline,
        featuredShopKey: ownerBrandRaw.featuredShopKey || publicBrand.featuredShopKey,
        featuredServiceIds: ownerBrandRaw.featuredServiceIds !== undefined ? ownerBrandRaw.featuredServiceIds : publicBrand.featuredServiceIds,
        socialMedia: ownerBrandRaw.socialMedia || publicBrand.socialMedia,
        standards: {
          hygiene: ownerBrandRaw.hygieneStandards || (publicBrand.standards && publicBrand.standards.hygiene) || '',
          materials: ownerBrandRaw.materialStandards || (publicBrand.standards && publicBrand.standards.materials) || '',
          allergyNotice: ownerBrandRaw.allergyNotice || (publicBrand.standards && publicBrand.standards.allergyNotice) || ''
        },
        policies: {
          late: ownerBrandRaw.latePolicy || (publicBrand.policies && publicBrand.policies.late) || '',
          cancellation: ownerBrandRaw.cancellationPolicy || (publicBrand.policies && publicBrand.policies.cancellation) || '',
          aftercare: ownerBrandRaw.aftercarePolicy || (publicBrand.policies && publicBrand.policies.aftercare) || ''
        }
      } : publicBrand;
      // 基础信息
      // 个人昵称以美甲师公开资料为准，品牌名称不能覆盖个人身份。
      artist.name = String(artist.name || '').trim() || '美甲师';
      artist.initial = artist.name.charAt(0);
      artist.experienceYears = Number(brand.experienceYears) || 0;
      artist.isVerified = artist.isVerified || false;
      artist.isOnline = artist.status === 'active';
      artist.city = brand.city || artist.city || '';
      const rawTierCode = artist.artistTierCode || artist.planCode || (this.data.isOwner && (wx.getStorageSync('technician_artist_tier') || {}).code) || 'free';
      artist.artistTierCode = normalizeTierKey(rawTierCode);
      artist.artistTierTitle = artist.artistTierTitle || getArtistTierName(artist.artistTierCode, this.data.isOwner ? (wx.getStorageSync('technician_artist_tier') || {}).title : '');

      // 统计数据：仅使用真实来源，无则不展示
      const stats = res.stats || {};
      artist.workCount = Number(stats.workCount) || 0;
      const ratingNum = Number(stats.rating);
      artist.rating = (stats.rating === null || stats.rating === undefined || stats.rating === '' || Number.isNaN(ratingNum)) ? null : ratingNum;
      artist.reviewCount = Number(stats.reviewCount) || 0;
      const interactionCounts = brand.interactionCounts || {};
      const favoriteCount = Number(interactionCounts.favorites || 0);
      const likeCount = Number(interactionCounts.likes || 0);
      const commentCount = Number(interactionCounts.comments || 0);
      const homepageComments = ((commentsRes && (commentsRes.items || commentsRes.list)) || []).map((item) => ({
        ...item,
        timeAgo: formatTimeAgo(item.createdAt)
      }));

      // 专业标签：空数组不覆盖品牌配置里的擅长风格
      const brandSpecialties = Array.isArray(brand.specialties) ? brand.specialties.filter(Boolean) : [];
      const artistStyleTags = Array.isArray(artist.styleTags) ? artist.styleTags.filter(Boolean) : [];
      const styleTags = (brandSpecialties.length ? brandSpecialties : artistStyleTags).slice(0, 5);
      artist.styleTags = styleTags;
      artist.specialtiesText = styleTags.slice(0, 2).join(' · ') || '';
      artist.certificationTitle = brand.certificationTitle || '';

      // 个人简介 / 理念
      artist.bio = brand.introduction || artist.bio || '';
      artist.servicePhilosophy = artist.servicePhilosophy || '';
      const aestheticPhilosophy = brand.aestheticPhilosophy || '';
      const brandIntroduction = brand.introduction || '';
      const brandTagline = brand.tagline || '';

      const useHomepageDefaults = brand.featuredServiceIds == null;

      // 店铺：优先主页选定店铺；未配置时展示第一个已启用且地址完整的店铺
      const shops = artist.shopAddresses || [];
      const featuredShopKey = brand.featuredShopKey || '';
      let shop = null;
      if (featuredShopKey) {
        shop = shops.find((s) => `${s.name || ''}||${s.detailAddress || s.address || ''}` === featuredShopKey) || null;
      }
      if (!shop) {
        shop = shops.find((item) => item.enabled !== false && (item.detailAddress || item.address))
          || shops.find((item) => item.enabled !== false)
          || null;
      }
      if (!shop) shop = {};
      artist.shopName = shop.name || brand.name || '';
      artist._shopDetailAddress = shop.detailAddress || shop.address || '';
      artist.hasShopPage = !!shop.name;
      artist.shopAddress = formatAddress(shop) || '';
      artist.businessHours = formatBusinessHours(shop.businessHours) || '';
      artist.phone = shop.phone || '';
      artist.wechat = (artist.socialMedia && artist.socialMedia.wechat) || (res.artist && res.artist.socialMedia && res.artist.socialMedia.wechat) || artist.wechat || '';
      artist.protectWechat = Boolean(
        (artist.socialMedia && artist.socialMedia.protectWechat) ||
        (res.artist && res.artist.socialMedia && res.artist.socialMedia.protectWechat) ||
        artist.protectWechat ||
        (res.artist && res.artist.protectWechat)
      );
      const app = getApp();
      const token = (app && app.globalData && app.globalData.token) || wx.getStorageSync('token') || wx.getStorageSync('client_token');
      const role = (app && app.globalData && app.globalData.role) || wx.getStorageSync('role');
      const isClientLoggedIn = !!(token && role === 'client');
      artist.wechatDisplay = (artist.protectWechat && !isClientLoggedIn)
        ? '******已开启隐私保护'
        : (artist.wechat || '');

      const rawSocial = (artist.socialMedia && typeof artist.socialMedia === 'object')
        ? artist.socialMedia
        : ((res.artist && res.artist.socialMedia && typeof res.artist.socialMedia === 'object')
          ? res.artist.socialMedia
          : ((brand && brand.socialMedia && typeof brand.socialMedia === 'object') ? brand.socialMedia : {}));
      const socialMediaList = [];
      const wechatAccount = artist.wechatDisplay || rawSocial.wechat || artist.wechat || '';
      if (wechatAccount) {
        socialMediaList.push({
          platform: 'wechat',
          name: '微信',
          tag: '私域直约 · 来图核价',
          account: wechatAccount,
          copyText: (artist.protectWechat && !isClientLoggedIn) ? '' : (artist.wechat || rawSocial.wechat || ''),
          isMasked: Boolean(artist.protectWechat && !isClientLoggedIn),
          icon: '/static/icons/wechat.svg'
        });
      }
      const pushPairedSocial = (platform, name, tag, icon, rawVal) => {
        if (rawVal && typeof rawVal === 'object') {
          const title = String(rawVal.name || '').trim();
          const account = String(rawVal.account || '').trim();
          if (title && account) {
            socialMediaList.push({
              platform,
              name,
              tag,
              displayTitle: title,
              account,
              copyText: account,
              isMasked: false,
              icon
            });
          }
          return;
        }
        if (typeof rawVal === 'string' && rawVal.trim()) {
          const val = rawVal.trim();
          socialMediaList.push({
            platform,
            name,
            tag,
            displayTitle: '',
            account: val,
            copyText: val,
            isMasked: false,
            icon
          });
        }
      };
      pushPairedSocial('xiaohongshu', '小红书', '作品矩阵 · 种草灵感', '/static/icons/xiaohongshu.svg', rawSocial.xiaohongshu);
      pushPairedSocial('douyin', '抖音', '手绘过程 · 动态实拍', '/static/icons/douyin.svg', rawSocial.douyin);
      pushPairedSocial('weibo', '微博', '日常动态 · 档期播报', '/static/icons/weibo.svg', rawSocial.weibo);
      artist.socialMediaList = socialMediaList;

      artist._shopLatitude = parseFloat(shop.latitude) || 0;
      artist._shopLongitude = parseFloat(shop.longitude) || 0;
      artist._guidance = (shop.guidance && shop.guidance.enabled) ? shop.guidance : null;

      // 资质（公开 artist 接口）
      const qualifications = (res.qualifications || []).map((q) => ({
        id: q.id,
        type: q.type,
        typeLabel: QUALIFICATION_TYPE_LABEL[q.type] || '专业资质',
        title: String(q.title || '').trim(),
        detail: String(q.detail || '').trim(),
        organization: String(q.organization || '').trim(),
        year: String(q.year || '').trim(),
        isVerified: !!q.isVerified,
        imageUrl: q.imageUrl || ''
      }));

      // 成长时间线：仅真实数据（优先品牌配置）
      const timelineSource = (brand.timeline && brand.timeline.length) ? brand.timeline : (artist.timeline || []);
      const timeline = (timelineSource || []).map(item => ({
        year: String(item.year || '').trim(),
        desc: String(item.description || item.desc || '').trim()
      })).filter((item) => item.year || item.desc);

      // 品牌：环境、保障、规则、FAQ、一对一与流程
      // 工作室环境只展示所选店铺的实景照片
      const shopPhotos = (Array.isArray(shop.photos) ? shop.photos : [])
        .map((url) => ({
          imageUrl: url || '',
          caption: shop.name || '',
          sceneTag: '工作室'
        }))
        .filter((item) => item.imageUrl);
      const environmentPhotos = shopPhotos;
      const standardValues = brand.standards
        ? {
            hygiene: brand.standards.hygiene || '',
            materials: brand.standards.materials || '',
            allergyNotice: brand.standards.allergyNotice || ''
          }
        : null;
      const standards = standardValues && Object.values(standardValues).some(Boolean) ? standardValues : null;
      const policyValues = brand.policies
        ? {
            late: brand.policies.late || '',
            cancellation: brand.policies.cancellation || '',
            aftercare: brand.policies.aftercare || ''
          }
        : null;
      const policies = policyValues && Object.values(policyValues).some(Boolean) ? policyValues : null;
      const studioPolicyItems = [
        { key: 'hygiene', label: '卫生消毒', content: standards && standards.hygiene },
        { key: 'materials', label: '专业工具', content: standards && standards.materials },
        { key: 'allergyNotice', label: '过敏提示', content: standards && standards.allergyNotice },
        { key: 'late', label: '迟到说明', content: policies && policies.late },
        { key: 'cancellation', label: '取消规则', content: policies && policies.cancellation },
        { key: 'aftercare', label: '售后补修', content: policies && policies.aftercare }
      ].filter((item) => item.content);
      const exclusiveServiceNote = brand.exclusiveServiceNote || '';
      const privacyNote = brand.privacyNote || '';
      // 美甲师快照（统一注入到每个作品，确保作品卡/详情页/收藏列表口径与美甲师主页一致）
      const techSnapshot = {
        id: this.data.artistId,
        technicianId: this.data.artistId,
        name: artist.name,
        avatarUrl: artist.avatarUrl,
        city: artist.city,
        experienceYears: artist.experienceYears || 0,
        specialtiesText: artist.specialtiesText || '',
        specialties: artist.styleTags || [],
        styleTags: artist.styleTags || []
      };

      // 作品列表（统一口径：美甲师主页顶部信息 ↔ 作品卡 ↔ 作品详情页 完全一致）
      const isBound = !!this.data.isBound;
      const sourceWorks = worksRes
        ? (worksRes.items || worksRes.works || worksRes.list || worksRes.data || (Array.isArray(worksRes) ? worksRes : []))
        : (res.works || []);
      const savedFeaturedWorks = sourceWorks.filter((item) => item.isFeatured);
      const featuredSource = savedFeaturedWorks.length || !useHomepageDefaults
        ? savedFeaturedWorks
        : sourceWorks.slice(0, 6);
      const works = featuredSource.map((item, index) => normalizeWork(item, techSnapshot, {
        index: index,
        styleTags: techSnapshot.styleTags,
        isBound: isBound
      })).filter(item => item.coverUrl);

      // 未配置主页背景时，才以真实环境图 / 作品封面作为降级背景
      const bannerImages = [
        ...environmentPhotos.map((item) => item.imageUrl),
        ...works.map((item) => item.coverUrl)
      ].filter(Boolean).slice(0, 4);

      if (!artist.workCount) artist.workCount = works.length;

      // 评价列表
      const reviews = (res.featuredReviews || []).slice(0, 3).map(review => ({
        id: review.id,
        content: review.content,
        rating: review.rating || 5,
        clientName: review.client?.name || review.clientName || '匿名用户',
        clientAvatarUrl: review.client?.avatarUrl || review.clientAvatarUrl || '',
        initial: (review.client?.name || review.clientName || '匿').charAt(0),
        timeAgo: formatTimeAgo(review.createdAt)
      }));
      const featuredComments = mergeFeaturedComments(reviews, homepageComments);
      const availability = buildAvailabilitySummary(artist, bookingSettings);

      const featuredWorks = works.slice(0, 6);
      const shopCard = {
        shopName: artist.shopName || '',
        address: artist.shopAddress || '',
        businessHours: artist.businessHours || '',
        phone: artist.phone || '',
        wechat: artist.wechat || '',
        environmentPhotos,
        hasGuidance: Boolean(artist._guidance),
        hasShopPage: Boolean(artist.hasShopPage)
      };
      this.setData({
        artist,
        shopCard,
        isClientLoggedIn,
        works,
        workCols: buildColumns(featuredWorks, this._layout || getLayout({ paddingRpx: 40, gapRpx: 20 })),
        reviews,
        featuredComments,
        displayComments: featuredComments.slice(0, 2),
        availabilitySummary: availability.text,
        hasAvailableSchedule: availability.available,
        timeline,
        qualifications,
        heroImageUrl: resolveAssetUrl(brand.heroImageUrl || ''),
        bannerImages,
        environmentPhotos,
        environmentHeroIndex: 0,
        standards,
        policies,
        studioPolicyItems,
        exclusiveServiceNote,
        privacyNote,
        aestheticPhilosophy,
        brandIntroduction,
        brandTagline,
        brandShare: brand.share || null,
        likeCount,
        favoriteCount,
        commentCount,
        homepageComments,
        loading: false
      });
      this.setData({ shareReady: !!this.inviteCode });
      if (this.inviteCode) wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] });
      else wx.hideShareMenu();
      if (!this.data.isOwner && !this._viewTracked) {
        this._viewTracked = true;
        trackConversion({ eventType:'artist_view', technicianId:Number(artist.id || this.data.artistId), channel:this.data.entrySource || 'direct', touchpoint:'artist_home' });
      }
    } catch (err) {
      console.error('load artist home error:', err);
      this.setData({ loading: false, loadFailed: true });
    }
  },

  async loadRelationship() {
    const app = getApp();
    const role = app.globalData.role || wx.getStorageSync('role');
    if (!app.globalData.token || role !== 'client') {
      return;
    }
    try {
      const me = await api.auth.getUserInfo('client');
      const bindings = me.technicians || me.bindings || [];
      wx.setStorageSync('client_bindings', bindings);
      const isBound = bindings.some(b => String(b.id || b.technicianId) === String(this.data.artistId));
      const interaction = await api.client.artists.homepageInteractions(this.data.artistId);
      this.setData({
        isBound,
        isLiked: !!interaction.isLiked,
        isFavorited: !!interaction.isFavorited,
        likeCount: Number(interaction.likeCount || 0),
        favoriteCount: Number(interaction.favoriteCount || 0),
        commentCount: Number(interaction.commentCount || 0)
      });
    } catch (err) {
      // ignore
    }
  },

  openOwnInteractions(type) {
    const app = getApp();
    const role = wx.getStorageSync('role') || app.globalData.role;
    const user = wx.getStorageSync('technician_userInfo') || wx.getStorageSync('userInfo') || {};
    if (role !== 'technician' || !user.id || String(user.id) !== String(this.data.artistId)) return false;
    wx.navigateTo({ url: '/pages/technician/artist-interactions/index?type=' + type });
    return true;
  },

  async toggleLike() {
    if (this.openOwnInteractions('like')) return;
    if (!this.requireClientLogin('like')) return;
    try {
      const result = await api.client.artists.toggleHomepageLike(this.data.artistId);
      this.setData({ isLiked: result.liked, likeCount: Number(result.count || 0) });
      wx.vibrateShort && wx.vibrateShort({ type: 'light' });
    } catch (err) { wx.showToast({ title: err.message || '操作失败', icon: 'none' }); }
  },

  async toggleFavorite() {
    if (this.openOwnInteractions('favorite')) return;
    if (!this.requireClientLogin('favorite')) return;
    try {
      const result = await api.client.artists.toggleHomepageFavorite(this.data.artistId);
      this.setData({ isFavorited: result.favorited, favoriteCount: Number(result.count || 0) });
      wx.showToast({ title: result.favorited ? '已收藏' : '已取消收藏', icon: 'none' });
    } catch (err) { wx.showToast({ title: err.message || '操作失败', icon: 'none' }); }
  },

  openComments() {
    if (this.openOwnInteractions('comment')) return;
    if (!this.requireClientLogin('comment')) return;
    this.setData({ showCommentComposer: true });
  },
  openAboutDetail() { this.setData({ detailModal: 'about' }); },
  openCareerDetail() { this.setData({ detailModal: 'career' }); },
  openStudioDetail() { this.setData({ detailModal: 'studio' }); },
  openReviewDetail() { this.setData({ detailModal: 'reviews' }); },
  closeDetailModal() { this.setData({ detailModal: '' }); },
  closeComments() { if (!this.data.commentSubmitting) this.setData({ showCommentComposer: false }); },
  onCommentInput(e) { this.setData({ commentDraft: e.detail.value }); },
  async submitHomepageComment() {
    const content = this.data.commentDraft.trim();
    if (!content || this.data.commentSubmitting) return;
    this.setData({ commentSubmitting: true });
    try {
      await api.client.artists.addHomepageComment(this.data.artistId, content);
      const result = await api.public.brands.comments(this.data.artistId, { page: 1, pageSize: 20 });
      const homepageComments = (result.items || []).map((item) => ({ ...item, timeAgo: formatTimeAgo(item.createdAt) }));
      const featuredComments = mergeFeaturedComments(this.data.reviews, homepageComments);
      this.setData({
        homepageComments,
        featuredComments,
        displayComments: featuredComments.slice(0, 2),
        commentCount: Number(result.total || 0),
        commentDraft: '',
        showCommentComposer: false
      });
      wx.showToast({ title: '评论已发布', icon: 'success' });
    } catch (err) { wx.showToast({ title: err.message || '评论失败', icon: 'none' }); }
    finally { this.setData({ commentSubmitting: false }); }
  },

  async restoreLoginAction() {
    const action = shareAuth.consumeAction('/pages/client/artist-home/index?id=' + this.data.artistId);
    if (!action || this.data.loadFailed) return;
    if (['like', 'favorite'].includes(action)) {
      try {
        const state = await api.client.artists.homepageInteractions(this.data.artistId);
        this.setData({ isLiked: !!state.isLiked, isFavorited: !!state.isFavorited });
        if (action === 'like' && !state.isLiked) await this.toggleLike();
        if (action === 'favorite' && !state.isFavorited) await this.toggleFavorite();
      } catch (_) { wx.showToast({ title: '状态读取失败，请再次点击操作', icon: 'none' }); }
    } else if (action === 'comment') this.openComments();
    else if (action === 'view_wechat' || action === 'chat') this.contactArtist();
  },

  requireClientLogin(action) {
    if (shareAuth.isTechnician()) { shareAuth.explainClientOnly(); return false; }
    if (shareAuth.isClient()) return true;
    const target = '/pages/client/artist-home/index?id=' + this.data.artistId;
    wx.navigateTo({
      url: buildClientLoginUrl(target, {
        source: this.data.entrySource || 'artist_home',
        inviteCode: this.inviteCode, action
      })
    });
    return false;
  },

  async bookArtist() {
    if (this.data.isOwner) {
      wx.showToast({ title: '客户访问主页后可从这里发起预约', icon: 'none' });
      return;
    }
    if (this._bookingOpening) return;
    if (this.data.artist && this.data.artist.acceptingBookings === false) {
      wx.showToast({ title: '这位美甲师暂未接单', icon: 'none' });
      return;
    }
    if (shareAuth.isTechnician()) {
      shareAuth.explainClientOnly();
      return;
    }
    const launch = typeof wx.getLaunchOptionsSync === 'function' ? wx.getLaunchOptionsSync() : {};
    if (launch && launch.scene === 1154) {
      wx.showModal({ title: '进入小程序预约', content: '请点击页面底部“前往小程序”，进入后点击预约即可完成授权与绑定。', showCancel: false });
      return;
    }
    const source = this.data.entrySource || 'artist_home';
    if (!shareAuth.isClient()) {
      wx.showActionSheet({
        itemList: ['微信 / 账号登录预约（可查美甲档案）', '暂不登录，填手机号直接预约'],
        success: (res) => {
          if (res.tapIndex === 0) {
            const target = this.artistSharePath(true, source);
            wx.navigateTo({
              url: buildClientLoginUrl(target, {
                source,
                inviteCode: this.inviteCode,
                quickBookingTechId: this.data.artistId
              })
            });
          } else if (res.tapIndex === 1) {
            this.openGuestBookModal();
          }
        }
      });
      return;
    }
    this._bookingOpening = true;
    wx.showLoading({ title: '正在准备预约', mask: true });
    try {
      await this.loadRelationship();
      if (!this.data.isBound) {
        const inviteCode = this.inviteCode || (this.data.artist || {}).invitationCode || '';
        if (!inviteCode) throw new Error('该美甲师邀请信息暂不可用');
        await api.client.profile.bindQuickBooking(Number(this.data.artistId), inviteCode);
        const pendingMap = wx.getStorageSync('client_binding_pending') || {};
        delete pendingMap[String(this.data.artistId)];
        wx.setStorageSync('client_binding_pending', pendingMap);
        const profile = await api.auth.getUserInfo('client');
        shareAuth.cacheBindings(profile);
        this.setData({ isBound: true });
      }
      let quickMode = false;
      if (api.public && api.public.bookingSettings) {
        try {
          const settings = await api.public.bookingSettings(this.data.artistId);
          quickMode = !!settings.quickBookingEnabled;
        } catch (_) {}
      }
      wx.hideLoading();
      wx.navigateTo({
        url: '/pages/client/create-order/index?techId=' + this.data.artistId +
          (quickMode ? '&mode=quick' : '') +
          (this.inviteCode ? '&invite=' + encodeURIComponent(this.inviteCode) : '') +
          '&source=' + encodeURIComponent(source)
      });
    } catch (err) {
      wx.hideLoading();
      wx.showModal({ title: '预约准备未完成', content: (err.message || '暂时无法发起预约') + '。你仍可继续浏览，稍后再次点击预约重试。', showCancel: false, confirmText: '继续浏览' });
    } finally {
      this._bookingOpening = false;
    }
  },

  openGuestBookModal() {
    const artist = this.data.artist || {};
    this.setData({
      showGuestBookModal: true,
      guestServiceType: '到店美甲',
      guestServiceDate: '',
      guestStartTime: '',
      guestAddress: '',
      guestSubmitting: false,
      guestCanHome: Boolean(artist.homeService)
    });
  },

  closeGuestBookModal() {
    if (this.data.guestSubmitting) return;
    this.setData({ showGuestBookModal: false });
  },

  onGuestServiceTypeTap(e) {
    const type = e.currentTarget.dataset.type || '到店美甲';
    this.setData({ guestServiceType: type, guestStartTime: '' });
  },

  onGuestTimeChange(e) {
    const detail = e.detail || {};
    this.setData({
      guestServiceDate: detail.serviceDate || '',
      guestStartTime: detail.startTime || ''
    });
  },

  onGuestFieldInput(e) {
    const field = e.currentTarget.dataset.field;
    if (!field) return;
    this.setData({ [field]: (e.detail && e.detail.value) || '' });
  },

  async submitGuestBook() {
    if (this.data.guestSubmitting) return;
    const { guestServiceType, guestServiceDate, guestStartTime, guestPhone, guestName, guestAddress, guestNote, artist } = this.data;
    const phone = String(guestPhone || '').trim();
    const addr = String(guestAddress || '').trim();
    if (!guestServiceDate || !guestStartTime) {
      wx.showToast({ title: '请先选择预约日期和时间', icon: 'none' });
      return;
    }
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      wx.showToast({ title: '请输入正确的 11 位手机号', icon: 'none' });
      return;
    }
    if (guestServiceType === '上门美甲' && !addr) {
      wx.showToast({ title: '请填写上门服务详细地址', icon: 'none' });
      return;
    }
    this.setData({ guestSubmitting: true });
    wx.showLoading({ title: '正在提交预约...', mask: true });
    try {
      const res = await api.public.orders.guestBook({
        technicianId: Number(this.data.artistId),
        phone,
        clientName: String(guestName || '').trim() || undefined,
        serviceType: guestServiceType,
        address: guestServiceType === '上门美甲' ? addr : (artist.shopAddress || artist.shopName || undefined),
        serviceDate: guestServiceDate,
        startTime: guestStartTime,
        remark: String(guestNote || '').trim() || undefined
      });
      wx.hideLoading();
      this.setData({ guestSubmitting: false, showGuestBookModal: false });
      const orderNo = (res && res.orderNo) || '';
      wx.showModal({
        title: '免登录预约已提交',
        content: `预约号：${orderNo}\n时间：${guestServiceDate} ${guestStartTime}\n已通知美甲师确认档期，确认后生效。后续用同一手机号登录可自动关联你的预约档案。`,
        showCancel: false,
        confirmText: '知道了'
      });
    } catch (err) {
      wx.hideLoading();
      this.setData({ guestSubmitting: false });
      wx.showToast({ title: (err && err.message) || '预约提交失败，请重试', icon: 'none' });
    }
  },

  artistSharePath(book, source) {
    const params = [
      'id=' + encodeURIComponent(this.data.artistId),
      'source=' + encodeURIComponent(source || 'artist_share')
    ];
    if (this.inviteCode) params.push('invite=' + encodeURIComponent(this.inviteCode));
    if (book) params.push('book=1');
    return '/pages/client/artist-home/index?' + params.join('&');
  },

  openNavigation() {
    const artist = this.data.artist || {};
    location.openLocation({ latitude:artist._shopLatitude, longitude:artist._shopLongitude, name:artist.shopName || '工作室', address:artist.shopAddress || '' });
  },

  callPhone() {
    const phone = this.data.artist.phone;
    if (phone) {
      wx.makePhoneCall({ phoneNumber: phone });
    } else {
      wx.showToast({ title: '暂无联系电话', icon: 'none' });
    }
  },

  contactArtist() {
    const artist = this.data.artist || {};
    const techId = artist.id || this.data.artistId;
    if (!techId) return wx.showToast({ title: '美甲师信息不完整', icon: 'none' });
    const app = getApp();
    const token = (app && app.globalData && app.globalData.token) || wx.getStorageSync('token') || wx.getStorageSync('client_token');
    const role = (app && app.globalData && app.globalData.role) || wx.getStorageSync('role');
    const isClientLoggedIn = !!(token && role === 'client');
    const wechatDisplay = (artist.protectWechat && !isClientLoggedIn)
      ? '******已开启隐私保护'
      : (artist.wechat || '');
    this.setData({
      showContactModal: true,
      isClientLoggedIn,
      'artist.wechatDisplay': wechatDisplay
    });
  },

  closeContactModal() {
    this.setData({ showContactModal: false });
  },

  loginToViewWechat() {
    if (shareAuth.isTechnician()) return shareAuth.explainClientOnly();
    const artist = this.data.artist || {};
    const techId = artist.id || this.data.artistId;
    if (!techId) return wx.showToast({ title: '美甲师信息不完整', icon: 'none' });
    this.closeContactModal();
    const returnPath = `/pages/client/artist-home/index?id=${techId}`;
    const { buildClientLoginUrl } = require('../../../utils/artist-navigation');
    wx.navigateTo({
      url: buildClientLoginUrl(returnPath, {
        source: this.data.entrySource || 'artist_home',
        inviteCode: this.inviteCode, action: 'view_wechat'
      })
    });
  },

  copySocialItem(e) {
    const { platform, text, name, masked } = e.currentTarget.dataset;
    if (masked) {
      this.loginToViewWechat();
      return;
    }
    if (!text) {
      return wx.showToast({ title: '暂未填写该账号', icon: 'none' });
    }
    wx.setClipboardData({
      data: text,
      success: () => {
        wx.showToast({ title: `已复制${name || ''}账号`, icon: 'success' });
      }
    });
  },

  copyArtistWechat() {
    const artist = this.data.artist || {};
    const isClientLoggedIn = this.data.isClientLoggedIn;
    if (artist.protectWechat && !isClientLoggedIn) {
      return this.loginToViewWechat();
    }
    const wechat = artist.wechat || (artist.socialMedia && artist.socialMedia.wechat) || '';
    if (!wechat) {
      return wx.showToast({ title: '美甲师暂未填写微信号，可直接电话或发起预约', icon: 'none' });
    }
    wx.setClipboardData({
      data: wechat,
      success: () => {
        wx.showToast({ title: '微信号已复制', icon: 'none' });
      }
    });
  },

  callPhoneFromContactModal() {
    this.closeContactModal();
    this.callPhone();
  },

  bookFromContactModal() {
    this.closeContactModal();
    this.bookArtist();
  },

  previewEnvPhoto(e) {
    const urls = (this.data.environmentPhotos || []).map((p) => p.imageUrl).filter(Boolean);
    if (!urls.length) return;
    const idx = Number(e.currentTarget.dataset.idx) || 0;
    const current = urls[Math.min(idx, urls.length - 1)];
    // 全屏预览，支持左右滑动切换
    wx.previewImage({ urls, current });
  },

  onEnvironmentHeroChange(e) {
    this.setData({ environmentHeroIndex: Number(e.detail.current) || 0 });
  },

  openShopHome() {
    const artist = this.data.artist;
    if (!this.data.artistId || !artist.hasShopPage) return;
    wx.navigateTo({
      url: '/pages/client/shop-guidance/index?view=shop&techId=' + encodeURIComponent(this.data.artistId) +
        '&shopName=' + encodeURIComponent(artist.shopName || '') + '&address=' + encodeURIComponent(artist._shopDetailAddress || '')
    });
  },

  openGuidance() {
    var artist = this.data.artist;
    var techId = this.data.artistId;
    if (!techId) return;
    wx.navigateTo({
      url: '/pages/client/shop-guidance/index?techId=' + techId + '&shopName=' + encodeURIComponent(artist.shopName || '') + '&address=' + encodeURIComponent(artist.shopAddress || '')
    });
  },

  openStudioPolicies() {
    if (!this.data.studioPolicyItems.length) return;
    this.setData({ showStudioPolicyModal: true });
  },

  closeStudioPolicies() {
    this.setData({ showStudioPolicyModal: false });
  },

  onShareAppMessage() {
    const artist = this.data.artist || {};
    const share = this.data.brandShare || {};
    const title = buildArtistShareTitle(artist, share.title);
    trackConversion({ eventType:'artist_share_intent', technicianId:Number(artist.id || this.data.artistId), channel:'wechat_share', touchpoint:'artist_home' });
    return {
      title,
      path: this.artistSharePath(false, 'artist_share'),
      imageUrl: share.coverUrl || artist.avatarUrl || (this.data.bannerImages && this.data.bannerImages[0]) || ''
    };
  },

  openShareSheet() {
    if (!this.data.shareReady) return;
    this.setData({
      showShareSheet: true,
      artistSharePath: this.artistSharePath(false, 'artist_share')
    });
  },

  closeShareSheet() {
    this.setData({ showShareSheet: false });
  },

  onShareTimeline() {
    const artist = this.data.artist || {};
    const share = this.data.brandShare || {};
    const timelineTitle = typeof buildArtistTimelineTitle === 'function'
      ? buildArtistTimelineTitle(artist, share.title)
      : buildArtistShareTitle(artist, share.title);
    trackConversion({ eventType:'artist_share_intent', technicianId:Number(artist.id || this.data.artistId), channel:'wechat_moments', touchpoint:'artist_home' });
    return {
      title: timelineTitle,
      query: this.artistSharePath(false, 'artist_share').split('?')[1] + '&channel=wechat_moments',
      imageUrl: share.coverUrl || artist.avatarUrl || (this.data.bannerImages && this.data.bannerImages[0]) || ''
    };
  }
});

function formatAddress(address) {
  if (!address) return '';
  return [address.province, address.city, address.district, address.detailAddress || address.address]
    .filter(Boolean).join(' ');
}

function formatBusinessHours(hours) {
  if (!hours || !hours.length) return '';
  const open = hours.filter(item => !item.closed);
  if (!open.length) return '';
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const days = open.map(item => weekdays[Number(item.weekday)]).filter(Boolean);
  return open[0].start + ' - ' + open[0].end + '（' + days.join('、') + '）';
}

function formatTimeAgo(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now - date;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  
  if (minutes < 60) return minutes + '分钟前';
  if (hours < 24) return hours + '小时前';
  if (days < 7) return days + '天前';
  if (days < 30) return Math.floor(days / 7) + '周前';
  return Math.floor(days / 30) + '个月前';
}
