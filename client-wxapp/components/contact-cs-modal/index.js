const api = require('../../services/api');

function resolveAuthRole(propRole) {
  const app = typeof getApp === 'function' ? getApp() : null;
  const currentRole = (app && app.globalData && app.globalData.role) || wx.getStorageSync('role') || propRole;
  const targetRole = propRole === 'technician' || propRole === 'client' ? propRole : currentRole;
  if (targetRole === 'technician') {
    const token = wx.getStorageSync('technician_token') || (currentRole === 'technician' ? (app && app.globalData && app.globalData.token) || wx.getStorageSync('token') : '');
    if (token) return 'technician';
  }
  if (targetRole === 'client') {
    const token = wx.getStorageSync('client_token') || (currentRole === 'client' ? (app && app.globalData && app.globalData.token) || wx.getStorageSync('token') : '');
    if (token) return 'client';
  }
  return '';
}

Component({
  properties: {
    show: {
      type: Boolean,
      value: false,
      observer(val) {
        if (val) this.initData();
      }
    },
    source: {
      type: String,
      value: 'about_page'
    },
    defaultPhone: {
      type: String,
      value: ''
    },
    defaultName: {
      type: String,
      value: ''
    },
    role: {
      type: String,
      value: 'guest'
    }
  },
  data: {
    phone: '',
    content: '',
    contentTrimmed: false,
    attachments: [],
    uploading: false,
    canUploadImage: false,
    submitting: false
  },
  methods: {
    initData() {
      const authRole = resolveAuthRole(this.properties.role);
      this.setData({
        phone: this.properties.defaultPhone || wx.getStorageSync('userPhone') || '',
        content: '',
        contentTrimmed: false,
        attachments: [],
        uploading: false,
        canUploadImage: !!authRole,
        submitting: false
      });
    },
    onPhoneInput(e) {
      this.setData({ phone: (e.detail.value || '').trim() });
    },
    onContentInput(e) {
      const content = e.detail.value || '';
      this.setData({
        content,
        contentTrimmed: !!content.trim()
      });
    },
    chooseAttachments() {
      const authRole = resolveAuthRole(this.properties.role);
      if (!authRole) {
        wx.showToast({ title: '登录后可上传问题截图', icon: 'none' });
        return;
      }
      if (this.data.uploading || this.data.submitting) return;
      const remaining = 4 - this.data.attachments.length;
      if (remaining <= 0) {
        wx.showToast({ title: '最多上传 4 张截图', icon: 'none' });
        return;
      }
      wx.chooseMedia({
        count: remaining,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        success: async (res) => {
          const files = (res && res.tempFiles) || [];
          if (!files.length) return;
          this.setData({ uploading: true });
          wx.showLoading({ title: '上传截图中...' });
          try {
            const uploaded = [];
            for (const f of files) {
              const result = await api.upload.image(f.tempFilePath, authRole);
              if (result && result.url) uploaded.push(result.url);
            }
            this.setData({
              attachments: this.data.attachments.concat(uploaded).slice(0, 4)
            });
          } catch (err) {
            wx.showToast({ title: (err && err.message) || '截图上传失败', icon: 'none' });
          } finally {
            wx.hideLoading();
            this.setData({ uploading: false });
          }
        }
      });
    },
    removeAttachment(e) {
      const index = Number(e.currentTarget.dataset.index);
      const next = this.data.attachments.filter((_, i) => i !== index);
      this.setData({ attachments: next });
    },
    previewAttachment(e) {
      const url = e.currentTarget.dataset.url;
      if (!url) return;
      wx.previewImage({ current: url, urls: this.data.attachments });
    },
    onClose() {
      if (this.data.submitting || this.data.uploading) return;
      this.triggerEvent('close');
    },
    preventBubble() {},
    copyOfficialAccount() {
      wx.setClipboardData({
        data: 'NailBook',
        success: () => {
          wx.showModal({
            title: '官方服务号已复制',
            content: '已复制官方绑定服务号「NailBook」。请前往微信搜一搜关注，即便退出小程序，您也能在服务号随时查收客服回复与重要提醒。',
            showCancel: false,
            confirmText: '我知道了'
          });
        }
      });
    },
    async onSubmit() {
      const content = this.data.content.trim();
      if (!content || this.data.submitting || this.data.uploading) return;

      this.setData({ submitting: true });
      const phone = this.data.phone.trim();
      const attachmentUrls = this.data.attachments || [];
      const authRole = resolveAuthRole(this.properties.role);
      const shortTitle = `[客服咨询] ${content.replace(/\s+/g, ' ').slice(0, 22)}`;

      try {
        if (authRole === 'technician') {
          await api.technician.feedback.create({
            title: shortTitle,
            type: '客服咨询',
            content,
            attachmentUrls,
            contactPhone: phone || undefined
          });
        } else if (authRole === 'client') {
          await api.client.feedback.create({
            title: shortTitle,
            type: '客服咨询',
            content,
            attachmentUrls,
            contactPhone: phone || undefined
          });
        } else {
          await api.public.customerService.sendMessage({
            content,
            phone,
            name: this.properties.defaultName,
            source: this.properties.source,
            role: this.properties.role,
            attachmentUrls
          });
        }
        wx.showToast({ title: '已同步至平台客服', icon: 'success' });
        this.setData({ content: '', contentTrimmed: false, attachments: [], submitting: false });
        this.triggerEvent('submitted');
        setTimeout(() => {
          this.triggerEvent('close');
        }, 450);
      } catch (err) {
        this.setData({ submitting: false });
        wx.showToast({
          title: (err && err.message) || '发送失败，请稍后重试',
          icon: 'none'
        });
      }
    }
  }
});
