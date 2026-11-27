const releaseConfig = require('../../../config');
const { getSyncVersionLabel, resolveSystemVersion } = require('../../../utils/app-version');

Page({
  data: {
    version: getSyncVersionLabel(),
    currentYear: new Date().getFullYear(),
    operatorName: releaseConfig.operatorName || '上线前配置',
    filingNumber: releaseConfig.filingNumber || '完成备案后配置',
    privacyContact: releaseConfig.privacyContact || '上线前配置',
    showCsModal: false
  },
  openContactCs() {
    this.setData({ showCsModal: true });
  },
  closeContactCs() {
    this.setData({ showCsModal: false });
  },
  copyOfficialAccount() {
    wx.setClipboardData({
      data: 'NailBook',
      success: () => {
        wx.showModal({
          title: '官方服务号已复制',
          content: '已复制官方绑定服务号「NailBook」。请前往微信搜一搜搜索并关注，作为官方退路通道，随时接收客服回复与长效提醒。',
          showCancel: false,
          confirmText: '我知道了'
        });
      }
    });
  },
  onOaLoad(e) {
    console.log('official-account loaded', e);
  },
  onOaError(e) {
    console.log('official-account load error', e);
  },
  async onLoad() {
    try {
      const dynamic = await getApp().loadLaunchConfig();
      this.setData({
        operatorName: dynamic.operatorName || this.data.operatorName,
        filingNumber: dynamic.filingNumber || this.data.filingNumber,
        privacyContact: dynamic.privacyContact || this.data.privacyContact
      });
    } catch (err) {}
    this.refreshSystemVersion();
  },
  onShow() {
    this.refreshSystemVersion();
  },
  async refreshSystemVersion() {
    try {
      const version = await resolveSystemVersion();
      if (version) this.setData({ version });
    } catch (err) {}
  },
  openUpdates() { wx.navigateTo({url:'/pages/update-notes/index'}); },
  goArtistRegister() {
    wx.navigateTo({ url: '/pages/register/index?role=technician' });
  },
  openAgreement(e) {
    wx.navigateTo({ url: `/pages/client/agreement/index?type=${e.currentTarget.dataset.type}` });
  }
});
