const api = require('../../../services/api');
const TYPES = ['使用问题', '功能建议', '预约相关', '账号问题', '其他'];
const STATUS = {
  pending: { text: '待处理', className: 'pending' },
  processing: { text: '处理中', className: 'processing' },
  resolved: { text: '已回复', className: 'resolved' }
};
function formatDate(value) {
  if (!value) return '';
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}
function normalize(item) {
  const status = STATUS[item.status] || STATUS.pending;
  const attachmentUrls = Array.isArray(item.attachmentUrls) ? item.attachmentUrls : [];
  return {
    ...item,
    attachmentUrls,
    statusText: status.text,
    statusClass: status.className,
    dateText: formatDate(item.createdAt),
    replyDateText: formatDate(item.repliedAt)
  };
}
Page({
  data: {
    list: [], loading: true, loadError: false, showCreate: false, selected: null,
    types: TYPES, typeIndex: 0, title: '', content: '', attachmentUrls: [], uploading: false,
    titleMax: 30, contentMax: 500, submitting: false
  },
  onLoad(options) {
    if (options && options.action === 'account-deletion') {
      wx.redirectTo({ url: '/pages/account-deletion/index' });
      return;
    }
    this.load();
  },
  onPullDownRefresh() { this.load().finally(() => wx.stopPullDownRefresh()); },
  async load() {
    this.setData({ loading: true, loadError: false });
    try {
      const result = await api.client.feedback.list();
      this.setData({ list: (result.list || []).map(normalize), loading: false });
      if ((result && result.unreadCount > 0) || (result.list || []).some(i => i.replyContent && !i.replyReadAt)) {
        api.client.feedback.markAllRead().catch(() => {});
      }
      wx.setStorageSync('client_profile_unread_count', 0);
    } catch (err) {
      this.setData({ loading: false, loadError: true });
    }
  },
  openCreate() { this.setData({ showCreate: true }); },
  closeCreate() { if (!this.data.submitting && !this.data.uploading) this.setData({ showCreate: false }); },
  stopBubble() {},
  onTitleInput(e) { this.setData({ title: e.detail.value }); },
  onContentInput(e) { this.setData({ content: e.detail.value }); },
  onTypeChange(e) { this.setData({ typeIndex: Number(e.detail.value) }); },
  chooseScreenshots() {
    if (this.data.uploading || this.data.submitting) return;
    const remaining = 4 - this.data.attachmentUrls.length;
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
            const result = await api.upload.image(f.tempFilePath, 'client');
            if (result && result.url) uploaded.push(result.url);
          }
          this.setData({ attachmentUrls: this.data.attachmentUrls.concat(uploaded).slice(0, 4) });
        } catch (err) {
          wx.showToast({ title: (err && err.message) || '截图上传失败', icon: 'none' });
        } finally {
          wx.hideLoading();
          this.setData({ uploading: false });
        }
      }
    });
  },
  removeScreenshot(e) {
    const idx = Number(e.currentTarget.dataset.index);
    this.setData({ attachmentUrls: this.data.attachmentUrls.filter((_, i) => i !== idx) });
  },
  previewImage(e) {
    const url = e.currentTarget.dataset.url;
    const urls = e.currentTarget.dataset.urls || this.data.attachmentUrls;
    if (url) wx.previewImage({ current: url, urls: Array.isArray(urls) && urls.length ? urls : [url] });
  },
  async openDetail(e) {
    const id = e.currentTarget.dataset.id;
    const cached = this.data.list.find((item) => String(item.id) === String(id));
    this.setData({ selected: cached || null });
    try {
      const detail = await api.client.feedback.detail(id);
      this.setData({ selected: normalize(detail) });
    } catch (err) {}
  },
  closeDetail() { this.setData({ selected: null }); },
  async submit() {
    if (this.data.submitting || this.data.uploading) return;
    const title = this.data.title.trim();
    const content = this.data.content.trim();
    if (!title || !content) {
      wx.showToast({ title: !title ? '请输入问题标题' : '请输入问题内容', icon: 'none' });
      return;
    }
    this.setData({ submitting: true });
    try {
      await api.client.feedback.create({
        title,
        type: TYPES[this.data.typeIndex],
        content,
        attachmentUrls: this.data.attachmentUrls
      });
      this.setData({ showCreate: false, title: '', content: '', attachmentUrls: [], typeIndex: 0, submitting: false });
      wx.showToast({ title: '反馈已提交', icon: 'success' });
      await this.load();
    } catch (err) {
      this.setData({ submitting: false });
      wx.showToast({ title: (err && err.message) || '提交失败', icon: 'none' });
    }
  }
});
