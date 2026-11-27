const api = require('../../../services/api');

Page({
  data: {
    nickname: '',
    wechat: '',
    phone: '',
    saving: false
  },

  onLoad() {
    this._pageActive = true;
    const userInfo = wx.getStorageSync('userInfo') || wx.getStorageSync('client_userInfo');
    this.setData({
      nickname: userInfo?.nickname || '',
      wechat: userInfo?.wechat || '',
      phone: userInfo?.phone ? String(userInfo.phone).replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2') : '未绑定'
    });
  },

  onShow() {
    this._pageActive = true;
    if (this._saveFinishedWhileHidden) {
      this.setData({ saving: false });
      this._saveFinishedWhileHidden = false;
    }
  },
  onHide() { this._pageActive = false; },
  onUnload() {
    this._pageActive = false;
    if (this._navTimer) clearTimeout(this._navTimer);
  },

  onNicknameInput(e) {
    this.setData({ nickname: String(e.detail.value || '').slice(0, 20) });
  },

  onWechatInput(e) {
    this.setData({ wechat: String(e.detail.value || '').slice(0, 64) });
  },

  async saveProfile() {
    if (this.data.saving) return;
    const nickname = String(this.data.nickname || '').trim();
    const wechat = String(this.data.wechat || '').trim();
    if (!nickname) {
      wx.showToast({ title: '请输入名称', icon: 'none' });
      return;
    }
    if (nickname.length > 20) {
      wx.showToast({ title: '名称最多20个字', icon: 'none' });
      return;
    }

    this.setData({ saving: true });
    wx.showLoading({ title: '保存中...' });

    try {
      await api.client.profile.update({ nickname, wechat: wechat || null });
      wx.hideLoading();
      if (!this._pageActive) return;
      const userInfo = wx.getStorageSync('userInfo') || {};
      userInfo.nickname = nickname;
      userInfo.wechat = wechat || null;
      wx.setStorageSync('userInfo', userInfo);
      wx.setStorageSync('client_userInfo', userInfo);

      wx.showToast({ title: '保存成功', icon: 'success' });
      this._navTimer = setTimeout(() => {
        if (this._pageActive) wx.navigateBack();
      }, 1200);
    } catch (err) {
      wx.hideLoading();
      if (!this._pageActive) return;
      wx.showToast({ title: err.message || '保存失败', icon: 'none' });
    } finally {
      if (this._pageActive) this.setData({ saving: false });
      else this._saveFinishedWhileHidden = true;
    }
  }
});
