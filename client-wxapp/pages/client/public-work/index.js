const shareAuth = require('../../../utils/share-auth-flow');
const api = require('../../../services/api');
const { parseWorkScene } = require('../../../utils/work-share-scene');
const { trackConversion } = require('../../../utils/conversion-tracking');
const { normalizeWork, normalizeWorkDetail } = require('../../../utils/normalize-work');
const { buildClientLoginUrl } = require('../../../utils/artist-navigation');
const { rememberShareRegistration } = require('../../../utils/work-share-registration');
const { buildWorkShareTitle, buildWorkTimelineTitle } = require('../../../utils/share-copy');
const { silentWechatLogin } = require('../../../utils/wechat-auth');
const { goHome } = require('../../../utils/entry-navigation');
const privacy = require('../../../utils/privacy');
const detailContext = require('../utils/work-detail-context') || {};
const buildShopInfo = typeof detailContext.buildShopInfo === 'function' ? detailContext.buildShopInfo : () => null;
const buildRecommendedWorks = typeof detailContext.buildRecommendedWorks === 'function' ? detailContext.buildRecommendedWorks : () => [];
const extractWorksList = typeof detailContext.extractWorksList === 'function' ? detailContext.extractWorksList : () => [];

Page({
  onPageScroll(e) {
    const detail = this.selectComponent('#work-detail');
    if (detail) detail.updateScroll(e.scrollTop);
  },
  data: {
    work: { imageUrls: [] },
    sharePath: '',
    shopInfo: null,
    recommendedWorks: [],
    errorDescription: '',
    loading: true,
    error: false,
    errorMessage: '',
    canRetry: false,
    imageIndex: 0,
    binding: false,
    bindingArtist: false,
    wechatQuickReady: true,
    visitorInfo: null,
    isLoggedIn: false,
    isOwnerView: false,
    showContactModal: false,
    showShareSheet: false,
    isSinglePageMode: false
  },

  onLoad(options) {
    const launch = typeof wx.getLaunchOptionsSync === 'function' ? wx.getLaunchOptionsSync() : {};
    this.setData({ isSinglePageMode: !!(launch && launch.scene === 1154) });
    this.shareChannel = options.channel === 'wechat_moments' ? 'wechat_moments' : 'wechat_share';
    this.entrySource = options.source || 'work_share';
    if (options.scene) options = parseWorkScene(options.scene) || {};
    this.inviteCode = options.invite ? decodeURIComponent(options.invite) : '';
    wx.hideShareMenu();
    if (!options.shareToken && !options.id) {
      this.setData({ loading: false, error: true, errorMessage: '分享链接无效', errorDescription: '链接信息不完整，请返回浏览，或请分享者重新发送作品链接。', canRetry: false });
      return;
    }
    const token = wx.getStorageSync('token') || wx.getStorageSync('client_token') || wx.getStorageSync('technician_token');
    this.setData({ isLoggedIn: !!token });
    this.syncWechatCapability();
    this._techId = null; // 缓存美甲师 ID，登录绑定时使用
    this.resumeBooking = options.book === '1';
    if (options.shareToken) {
      this.shareToken = options.shareToken;
      this.loadWork();
    } else if (options.id) {
      this.workId = options.id;
      this.loadWork();
    }
  },

  async loadWork() {
    this.setData({ loading: true, error: false, errorMessage: '', errorDescription: '', canRetry: false });
    try {
      const rawWork = this.shareToken
        ? await api.public.works.shared(this.shareToken)
        // 分享落地不依赖已有绑定：普通 ID 仅取公开作品，私密作品只认令牌。
        : await api.public.works.detail(this.workId);

      // 公开接口的历史数据可能将图片列表序列化为 JSON 字符串；
      // 详情组件需要数组，否则字符串会被当作可遍历列表而无法正确展示图片。
      const imageSource = rawWork.imageUrls != null ? rawWork.imageUrls : rawWork.images;
      let imageUrls = Array.isArray(imageSource) ? imageSource : [];
      if (typeof imageSource === 'string') {
        try {
          const parsedImages = JSON.parse(imageSource);
          imageUrls = Array.isArray(parsedImages) ? parsedImages : [];
        } catch (e) {
          imageUrls = imageSource ? [imageSource] : [];
        }
      }
      if (!imageUrls.length && rawWork.coverUrl) imageUrls = [rawWork.coverUrl];
      rawWork.imageUrls = imageUrls;

      // 拉取美甲师最新详情（与美甲师主页同一接口），确保 city/experienceYears/specialtiesText 完全同步
      let techSnapshot = null;
      let visitorInfo = {
        ...(rawWork.technician || {}),
        shops: rawWork.shops || []
      };
      const techId = rawWork.technicianId || (rawWork.technician && (rawWork.technician.id || rawWork.technician.technicianId));
      this._techId = techId || null;
      const workInviteCode = (rawWork.technician && rawWork.technician.invitationCode) || '';
      // 作品接口返回的所属美甲师是可信归属，不能让分享链接中的任意 invite 覆盖它。
      this.inviteCode = workInviteCode;
      const app = getApp();
      const role = wx.getStorageSync('role') || (app.globalData && app.globalData.role);
      const currentTechnician = wx.getStorageSync('technician_userInfo') || wx.getStorageSync('userInfo') || (app.globalData && app.globalData.userInfo) || {};
      const currentTechnicianId = currentTechnician.id || currentTechnician.technicianId;
      const isOwnerView = role === 'technician' && currentTechnicianId && String(currentTechnicianId) === String(techId);
      let artistRes = null;
      let brandRes = null;
      let worksRes = null;
      if (techId) {
        try {
          const contextResults = await Promise.all([
            api.public.artists.detail(String(techId)).catch(() => null),
            api.public.brands && api.public.brands.profile
              ? api.public.brands.profile(String(techId)).catch(() => null)
              : Promise.resolve(null),
            api.public.works && api.public.works.list
              ? api.public.works.list({ techId: String(techId), limit: 12 })
                .catch(() => (api.public.brands && api.public.brands.works ? api.public.brands.works(String(techId), { page: 1, pageSize: 12, imageSize: 'thumbnail' }).catch(() => null) : null))
              : (api.public.brands && api.public.brands.works ? api.public.brands.works(String(techId), { page: 1, pageSize: 12, imageSize: 'thumbnail' }).catch(() => null) : Promise.resolve(null))
          ]);
          artistRes = contextResults[0];
          brandRes = contextResults[1];
          worksRes = contextResults[2];
          const artist = (artistRes && (artistRes.artist || artistRes)) || {};
          if (artist && artist.id) {
            visitorInfo = {
              ...visitorInfo,
              id: artist.id,
              name: artist.name,
              avatarUrl: artist.avatarUrl,
              city: artist.city || '',
              bio: artist.bio || '',
              wechat: (artist.socialMedia && artist.socialMedia.wechat) || artist.wechat || '',
              wechatQrCodeUrl: (artist.socialMedia && artist.socialMedia.wechatQrCodeUrl) || '',
              protectWechat: Boolean(
                (artist.socialMedia && artist.socialMedia.protectWechat) ||
                artist.protectWechat
              ),
              acceptingBookings: artist.acceptingBookings !== false,
              invitationCode: artist.invitationCode || workInviteCode,
              shops: (artist.shopAddresses || []).filter(shop => shop && shop.enabled !== false).map(shop => ({
                name: shop.name || '服务店铺',
                address: [shop.province, shop.city, shop.district, shop.detailAddress].filter(Boolean).join(' '),
                businessHours: shop.businessHours || null,
                latitude: shop.latitude,
                longitude: shop.longitude
              }))
            };
            this.inviteCode = artist.invitationCode || workInviteCode;
            artist.styleTags = (artist.styleTags || artist.specialties || []).slice(0, 5);
            artist.specialtiesText = artist.specialtiesText || (artist.styleTags.length ? artist.styleTags.slice(0, 2).join(' · ') : '');
            techSnapshot = {
              id: String(artist.id),
              technicianId: String(artist.id),
              name: artist.name,
              avatarUrl: artist.avatarUrl,
              city: artist.city || '',
              experienceYears: Number(artist.experienceYears) || 0,
              specialtiesText: artist.specialtiesText || '',
              specialties: artist.styleTags || [],
              styleTags: artist.styleTags || []
            };
          }
        } catch (e) {
          // 美甲师详情拉取失败时，用作品自带的 technician 做 fallback
        }
      }
      // 如果没拉到美甲师详情，用作品自带的 technician 对象做快照
      if (!techSnapshot && rawWork.technician) {
        const t = rawWork.technician;
        techSnapshot = {
          id: String(t.id || techId || ''),
          name: t.name || rawWork.technicianName || '美甲师',
          avatarUrl: t.avatarUrl || rawWork.technicianAvatarUrl || '',
          city: t.city || '',
          experienceYears: Number(t.experienceYears) || 0,
          specialtiesText: t.specialtiesText || '',
          specialties: t.specialties || t.styleTags || [],
          styleTags: t.styleTags || t.specialties || []
        };
      }

      const work = normalizeWorkDetail({
        ...rawWork,
        ...normalizeWork(rawWork, techSnapshot, { index: 0 })
      });
      delete work.comments;
      work.dateStr = this.formatDate(rawWork.createdAt);

      const isLoggedIn = !!this.data.isLoggedIn;
      if (visitorInfo) {
        visitorInfo.wechatDisplay = (visitorInfo.protectWechat && !isLoggedIn)
          ? '******已开启隐私保护'
          : (visitorInfo.wechat || '');
      }

      const shopInfo = buildShopInfo(artistRes, brandRes, rawWork.shops || [], rawWork);
      let rawWorksList = extractWorksList(worksRes);
      if (!rawWorksList.filter((item) => item && item.id != null && String(item.id) !== String(work.id)).length && api.public.brands && api.public.brands.works && techId) {
        const fallbackBrandWorks = await api.public.brands.works(String(techId), { page: 1, pageSize: 12, imageSize: 'thumbnail' }).catch(() => null);
        rawWorksList = extractWorksList(fallbackBrandWorks);
      }
      const recommendedWorks = buildRecommendedWorks(rawWorksList, work.id, techSnapshot, 6, shopInfo);

      this.setData({
        work: work,
        visitorInfo,
        shopInfo,
        recommendedWorks,
        isOwnerView: !!isOwnerView,
        sharePath: this.shareToken ? '/pages/client/public-work/index?shareToken=' + this.shareToken : '/pages/client/public-work/index?id=' + work.id,
        loading: false,
        error: false
      });
      if (this.inviteCode) wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] });
      else wx.hideShareMenu();
      if (!this._viewTracked) {
        this._viewTracked = true;
        trackConversion({ eventType: 'work_view', workId: work.id, technicianId: techId, channel: this.shareChannel || 'wechat_share', touchpoint: 'work_share', shareToken: this.shareToken });
      }
      const action = shareAuth.consumeAction(this.publicWorkPath(false));
      if (action === 'view_wechat') this.setData({ showContactModal: true, isLoggedIn: true,
        visitorInfo: { ...this.data.visitorInfo, wechatDisplay: this.data.visitorInfo?.wechat || '' } });
      if (this.resumeBooking) {
        this.resumeBooking = false;
        this.bookSameStyle();
      }
    } catch (err) {
      console.error('Failed to load work:', err);
      const unavailable = [403, 404, 410].includes(Number(err.statusCode || err.code));
      this.setData({ loading: false, error: true,
        errorMessage: unavailable ? '暂时无法查看这件作品' : '作品暂时无法加载',
        errorDescription: unavailable ? '作品可能已下架、分享已失效，或当前链接没有访问权限。你可以返回浏览其他作品。' : '请检查网络连接后重试。如果仍无法打开，请联系平台客服协助反馈。',
        canRetry: !unavailable });
    }
  },

  formatDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },

  onSwiperChange(e) {
    this.setData({ imageIndex: e.detail.current });
  },

  previewImage(e) {
    const url = e.currentTarget.dataset.url;
    wx.previewImage({
      current: url,
      urls: this.data.work.imageUrls
    });
  },

  goBack() {
    if (getCurrentPages().length > 1) {
      wx.navigateBack({ fail: () => this.goHome() });
      return;
    }
    this.goHome();
  },

  goHome() {
    if (typeof goHome === 'function') {
      try {
        goHome();
        return;
      } catch (_) {}
    }
    wx.reLaunch({ url: '/pages/client/home/index' });
  },

  goToLogin() {
    wx.navigateTo({
      url: buildClientLoginUrl(this.publicWorkPath(false), {
        source: 'work_share',
        inviteCode: this.inviteCode
      })
    });
  },

  // 联系美甲师：统一展示微信咨询名片弹层（复制微信号或预约同款）
  contactArtist() {
    const techId = this._techId;
    if (!techId) return wx.showToast({ title: '美甲师信息不完整', icon: 'none' });
    const app = getApp();
    const token = (app && app.globalData && app.globalData.token) || wx.getStorageSync('token') || wx.getStorageSync('client_token');
    const role = (app && app.globalData && app.globalData.role) || wx.getStorageSync('role');
    const isLoggedIn = !!(token && role === 'client');
    const visitorInfo = this.data.visitorInfo;
    if (visitorInfo) {
      visitorInfo.wechatDisplay = (visitorInfo.protectWechat && !isLoggedIn)
        ? '******已开启隐私保护'
        : (visitorInfo.wechat || '');
    }
    this.setData({ showContactModal: true, isLoggedIn, visitorInfo });
  },

  closeContactModal() {
    this.setData({ showContactModal: false });
  },

  loginToViewWechat() {
    if (shareAuth.isTechnician()) return shareAuth.explainClientOnly();
    const techId = this._techId;
    if (!techId) return wx.showToast({ title: '美甲师信息不完整', icon: 'none' });
    this.closeContactModal();
    const returnPath = this.publicWorkPath(false);
    wx.navigateTo({
      url: buildClientLoginUrl(returnPath, {
        source: 'work_share',
        inviteCode: this.inviteCode, action: 'view_wechat'
      })
    });
  },

  copyArtistWechat() {
    const visitorInfo = this.data.visitorInfo || {};
    const app = getApp();
    const token = (app && app.globalData && app.globalData.token) || wx.getStorageSync('token') || wx.getStorageSync('client_token');
    const role = (app && app.globalData && app.globalData.role) || wx.getStorageSync('role');
    const isLoggedIn = !!(token && role === 'client');
    if (visitorInfo.protectWechat && !isLoggedIn) {
      return this.loginToViewWechat();
    }
    const wechat = visitorInfo.wechat || '';
    if (!wechat) {
      return wx.showToast({ title: '美甲师暂未填写微信号，可直接预约同款', icon: 'none' });
    }
    wx.setClipboardData({
      data: wechat,
      success: () => {
        wx.showToast({ title: '微信号已复制', icon: 'none' });
      }
    });
  },

  bookSameStyleFromModal() {
    this.closeContactModal();
    this.bookSameStyle();
  },

  async syncWechatCapability() {
    try {
      const app = typeof getApp === 'function' ? getApp() : null;
      if (!app || typeof app.loadCapabilities !== 'function') return;
      const capabilities = await app.loadCapabilities();
      if (capabilities && capabilities.wechatLogin === false) {
        this.setData({ wechatQuickReady: false });
      }
    } catch (_) {}
  },

  async resolveArtistInviteCode() {
    if (this.inviteCode) return this.inviteCode;
    const visitorInvite = this.data.visitorInfo && this.data.visitorInfo.invitationCode;
    if (visitorInvite) {
      this.inviteCode = visitorInvite;
      return visitorInvite;
    }
    const workInvite = this.data.work && ((this.data.work.technician && this.data.work.technician.invitationCode) || this.data.work.invitationCode);
    if (workInvite) {
      this.inviteCode = workInvite;
      return workInvite;
    }
    if (!this._techId) return '';
    try {
      const artistRes = await api.public.artists.detail(String(this._techId));
      const artist = artistRes.artist || artistRes || {};
      if (artist && artist.invitationCode) {
        this.inviteCode = artist.invitationCode;
        return artist.invitationCode;
      }
    } catch (_) {}
    return '';
  },

  async onBindArtistTap() {
    if (this.data.bindingArtist) return;
    if (shareAuth.isTechnician()) return shareAuth.explainClientOnly();
    const techId = this._techId;
    if (!techId) return wx.showToast({ title: '美甲师信息不完整', icon: 'none' });
    if (shareAuth.isClient()) {
      await this.bindArtistForLoggedClient();
      return;
    }
    if (!this.data.wechatQuickReady) {
      const inviteCode = await this.resolveArtistInviteCode();
      this.closeContactModal();
      wx.navigateTo({
        url: buildClientLoginUrl(this.publicWorkPath(false), {
          source: 'work_share',
          inviteCode,
          quickBookingTechId: techId
        })
      });
    }
  },

  async bindArtistForLoggedClient() {
    const techId = this._techId;
    if (!techId || this.data.bindingArtist) return;
    this.setData({ bindingArtist: true });
    wx.showLoading({ title: '正在绑定美甲师…', mask: true });
    try {
      const inviteCode = await this.resolveArtistInviteCode();
      if (!inviteCode) throw new Error('暂未获取到该美甲师邀请码');
      const res = await api.client.profile.bindQuickBooking(Number(techId), inviteCode);
      shareAuth.cacheBindings(res && res.technicians ? res : await api.auth.getUserInfo('client'));
      this.setData({ showContactModal: false, isLoggedIn: true });
      wx.hideLoading();
      wx.showToast({ title: '已绑定该美甲师', icon: 'success' });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: (err && err.message) || '绑定失败，请重试', icon: 'none' });
    } finally {
      this.setData({ bindingArtist: false });
    }
  },

  async bindArtistByWechatPhone(e) {
    if (this.data.bindingArtist) return;
    if (shareAuth.isTechnician()) return shareAuth.explainClientOnly();
    const techId = this._techId;
    if (!techId) return wx.showToast({ title: '美甲师信息不完整', icon: 'none' });
    const phoneCode = e && e.detail && e.detail.code;
    if (!phoneCode) {
      wx.showToast({ title: '需要授权手机号才能快捷注册并绑定', icon: 'none' });
      return;
    }
    this.setData({ bindingArtist: true });
    wx.showLoading({ title: '正在注册并绑定…', mask: true });
    try {
      const inviteCode = await this.resolveArtistInviteCode();
      if (!inviteCode) throw new Error('暂未获取到该美甲师邀请码');
      await privacy.requireWechatPrivacyAuthorization();
      let wechatSessionToken = wx.getStorageSync('wechat_session_token');
      if (!wechatSessionToken) {
        const loginRes = await silentWechatLogin();
        wechatSessionToken = (loginRes && loginRes.wechatSessionToken) || wx.getStorageSync('wechat_session_token');
      }
      if (!wechatSessionToken) throw new Error('微信登录凭证获取失败，请重试');
      let res = await api.auth.completeWechatClient({
        wechatSessionToken,
        phoneCode,
        inviteCode,
        source: 'invite',
        quickBookingTechId: Number(techId)
      });
      if (res && res.needsTechnicianConversion) {
        wx.hideLoading();
        const confirmed = await shareAuth.confirmTechnicianToClientModal();
        if (!confirmed) return;
        wx.showLoading({ title: '正在转换账号...', mask: true });
        res = await api.auth.completeWechatClient({
          wechatSessionToken,
          conversionToken: res.conversionToken,
          inviteCode,
          source: 'invite',
          quickBookingTechId: Number(techId),
          targetRole: 'client',
          confirmTechnicianConversion: true
        });
      }
      if (res && res.role === 'technician') {
        wx.hideLoading();
        return shareAuth.explainClientOnly();
      }
      if (!res || !res.authenticated || !res.accessToken) {
        throw new Error((res && res.message) || '快捷注册或绑定失败，请重试');
      }
      const app = typeof getApp === 'function' ? getApp() : null;
      const userInfo = res.client || res.userInfo || {};
      if (app && typeof app.setLogin === 'function') {
        app.setLogin('client', res.accessToken, userInfo, ['client']);
      } else {
        wx.setStorageSync('role', 'client');
        wx.setStorageSync('token', res.accessToken);
        wx.setStorageSync('client_token', res.accessToken);
      }
      if (res.refreshToken) wx.setStorageSync('client_refreshToken', res.refreshToken);
      wx.removeStorageSync('wechat_session_token');
      shareAuth.cacheBindings(res);
      const cachedBindings = wx.getStorageSync('client_bindings') || [];
      const alreadyBound = cachedBindings.some((item) => {
        const t = item.technician || item;
        return Number(t.id || item.techId || item.technicianId) === Number(techId);
      });
      if (!alreadyBound) {
        await api.client.profile.bindQuickBooking(Number(techId), inviteCode);
        try {
          shareAuth.cacheBindings(await api.auth.getUserInfo('client'));
        } catch (_) {}
      }
      this.setData({ showContactModal: false, isLoggedIn: true });
      wx.hideLoading();
      wx.showToast({ title: alreadyBound ? '已登录并绑定美甲师' : '已注册并绑定美甲师', icon: 'success' });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: (err && err.message) || '注册绑定失败，请重试', icon: 'none' });
    } finally {
      this.setData({ bindingArtist: false });
    }
  },

  browseMoreArtistWorks() {
    this.closeContactModal();
    this.viewMoreWorks();
  },

  // 公开作品和美甲师主页允许游客继续浏览；账户操作再要求登录。
  viewMoreWorks() {
    const techId = this._techId;
    if (!techId) return wx.showToast({ title: '美甲师信息不完整', icon: 'none' });
    const invite = this.inviteCode ? '&invite=' + encodeURIComponent(this.inviteCode) : '';
    wx.navigateTo({ url: `/pages/client/artist-home/index?id=${techId}&source=${encodeURIComponent(this.entrySource || 'work_share')}${invite}` });
  },

  async bookSameStyle() {
    const work = this.data.work;
    if (!work || !work.id || this.data.binding || this._bookingOpening) return;
    if (this.data.isOwnerView) {
      this.editWork();
      return;
    }
    this._bookingOpening = true;
    try {
      trackConversion({ eventType: 'booking_intent', workId: work.id, technicianId: work.technicianId || (work.technician || {}).id, channel: this.shareChannel || 'wechat_share', touchpoint: 'work_share', shareToken: this.shareToken });
      const techId = work.technicianId || (work.technician || {}).id;
      if (!techId) return wx.showToast({ title: '作品美甲师信息不完整', icon: 'none' });
      if (this.data.visitorInfo && this.data.visitorInfo.acceptingBookings === false) {
        return wx.showToast({ title: '这位美甲师暂未接单', icon: 'none' });
      }
      if (shareAuth.isTechnician()) {
        return shareAuth.explainClientOnly();
      }
      const launch = typeof wx.getLaunchOptionsSync === 'function' ? wx.getLaunchOptionsSync() : {};
      if (launch && launch.scene === 1154) {
        wx.showModal({ title: '进入小程序预约', content: '请点击页面底部“前往小程序”，进入后点击“预约同款”完成授权与绑定。', showCancel: false });
        return;
      }
      if (!shareAuth.isClient()) {
        const redirect = this.publicWorkPath(true);
        rememberShareRegistration({
          shareWorkId: Number(work.id),
          shareToken: this.shareToken,
          shareChannel: this.shareChannel
        }, redirect);
        wx.navigateTo({
          url: buildClientLoginUrl(redirect, {
            source: 'work_share',
            inviteCode: this.inviteCode,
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
      const inviteQuery = this.inviteCode ? '&invite=' + encodeURIComponent(this.inviteCode) : '';
      wx.navigateTo({ url: '/pages/client/create-order/index?workId=' + work.id + '&techId=' + techId + shareQuery + inviteQuery + '&source=work_share' });
    } catch (err) {
      wx.hideLoading();
      wx.showModal({ title: '预约准备未完成', content: (err.message || '暂时无法关联美甲师') + '。你仍可继续浏览，稍后再次点击预约重试。', showCancel: false, confirmText: '继续浏览' });
    } finally {
      this._bookingOpening = false;
    }
  },

  publicWorkPath(book) {
    const params = [];
    if (this.shareToken) params.push('shareToken=' + encodeURIComponent(this.shareToken));
    else params.push('id=' + encodeURIComponent((this.data.work || {}).id || this.workId));
    if (this.inviteCode) params.push('invite=' + encodeURIComponent(this.inviteCode));
    if (book) params.push('book=1');
    params.push('source=' + encodeURIComponent(this.entrySource || 'work_share'));
    params.push('channel=' + encodeURIComponent(this.shareChannel || 'wechat_share'));
    return '/pages/client/public-work/index?' + params.join('&');
  },

  editWork() {
    const work = this.data.work || {};
    const workId = work.id || this.workId;
    if (workId) {
      const url = `/pages/technician/work-edit/index?id=${workId}`;
      const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
      if (pages.length >= 10) {
        wx.redirectTo({ url });
      } else {
        wx.navigateTo({ url, fail: () => wx.redirectTo({ url }) });
      }
    }
  },

  goToArtist() {
    const work = this.data.work || {};
    const technicianId = work.technicianId || (work.technician && work.technician.id);
    if (technicianId) {
      const invite = this.inviteCode ? '&invite=' + encodeURIComponent(this.inviteCode) : '';
      wx.navigateTo({ url: `/pages/client/artist-home/index?id=${technicianId}&source=${encodeURIComponent(this.entrySource || 'work_share')}${invite}` });
    }
  },

  openShopHome() {
    const shopInfo = this.data.shopInfo || {};
    const techId = shopInfo.technicianId || this._techId;
    if (!techId || !shopInfo.hasShopPage) return;
    wx.navigateTo({
      url: `/pages/client/shop-guidance/index?view=shop&techId=${encodeURIComponent(techId)}&shopName=${encodeURIComponent(shopInfo.shopName || '')}&address=${encodeURIComponent(shopInfo.detailAddress || shopInfo.address || '')}`
    });
  },

  openGuidance() {
    const shopInfo = this.data.shopInfo || {};
    const techId = shopInfo.technicianId || this._techId;
    if (!techId) return;
    wx.navigateTo({
      url: `/pages/client/shop-guidance/index?techId=${encodeURIComponent(techId)}&shopName=${encodeURIComponent(shopInfo.shopName || '')}&address=${encodeURIComponent(shopInfo.address || '')}`
    });
  },

  openRecommendedWork(e) {
    const id = e && e.detail && e.detail.id;
    if (!id) return;
    const invite = this.inviteCode ? '&invite=' + encodeURIComponent(this.inviteCode) : '';
    const source = encodeURIComponent(this.entrySource || 'work_share');
    const channel = encodeURIComponent(this.shareChannel || 'wechat_share');
    wx.navigateTo({
      url: `/pages/client/public-work/index?id=${encodeURIComponent(id)}${invite}&source=${source}&channel=${channel}`
    });
  },

  onShareAppMessage() {
    const work = this.data.work || {};
    trackConversion({ eventType:'work_share_intent', workId:work.id, technicianId:work.technicianId || (work.technician || {}).id, channel:'wechat_share', touchpoint:'work_share', shareToken:this.shareToken });
    return {
      title: buildWorkShareTitle(work, this.data.visitorInfo),
      path: this.publicWorkPath(false),
      imageUrl: work.imageUrls && work.imageUrls[0]
    };
  },

  openShareSheet() {
    if (!this.data.sharePath) return;
    this.setData({ showShareSheet: true });
  },

  closeShareSheet() {
    this.setData({ showShareSheet: false });
  },

  onShareTimeline() {
    const work = this.data.work || {};
    trackConversion({ eventType:'work_share_intent', workId:work.id, technicianId:work.technicianId || (work.technician || {}).id, channel:'wechat_moments', touchpoint:'work_share', shareToken:this.shareToken });
    const fullPath = this.publicWorkPath(false);
    const queryString = fullPath.includes('?')
      ? fullPath.split('?')[1].replace(/channel=[^&]+/, 'channel=wechat_moments')
      : `id=${work.id || this.workId || ''}&channel=wechat_moments`;
    return {
      title: buildWorkTimelineTitle(work, this.data.visitorInfo),
      query: queryString,
      imageUrl: (work.imageUrls && work.imageUrls[0]) || ''
    };
  }
});
