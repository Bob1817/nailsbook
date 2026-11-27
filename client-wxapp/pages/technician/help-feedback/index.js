const api = require('../../../services/api');

const TYPES = ['使用问题', '功能建议', '预约相关', '订阅与账号', '其他'];
const STATUS = {
  pending: { text: '待处理', className: 'pending' },
  processing: { text: '处理中', className: 'processing' },
  resolved: { text: '已回复', className: 'resolved' }
};

function formatDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (isNaN(d.getTime())) return '';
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
    showCsModal: false,
    userPhone: '',
    userName: '',
    feedbackList: [],
    feedbackLoading: false,
    feedbackError: false,
    showFeedbackCreate: false,
    selectedFeedback: null,
    types: TYPES,
    typeIndex: 0,
    title: '',
    content: '',
    attachmentUrls: [],
    uploading: false,
    submitting: false,
    faqs: [
      { q: '如何设置服务项目和价格？', a: '在「服务管理」页面可以添加、编辑你的服务项目，设置价格和时长。', open: false },
      { q: '如何开启/关闭接单？', a: '在「我的」页面切换接单状态，或在首页快速切换。', open: false },
      { q: '客户预约后如何处理？', a: '在「预约管理」查看待处理预约，可进行报价、确认或取消操作。', open: false },
      { q: '邀请码在哪里找？', a: '在「我的」页面可查看和复制你的邀请码，分享给客户绑定使用。', open: false }
    ]
  },

  onLoad() {
    const info = wx.getStorageSync('technician_userInfo') || wx.getStorageSync('userInfo') || {};
    this.setData({
      userPhone: info.phone || '',
      userName: info.name || info.nickname || ''
    });
    this.loadFeedbackList();
  },

  onShow() {
    if (this._loadedOnce) {
      this.loadFeedbackList();
    }
    this._loadedOnce = true;
  },

  onPullDownRefresh() {
    this.loadFeedbackList().finally(() => wx.stopPullDownRefresh());
  },

  async loadFeedbackList() {
    this.setData({ feedbackLoading: true, feedbackError: false });
    try {
      const res = await api.technician.feedback.list();
      const list = Array.isArray(res && res.list) ? res.list : (Array.isArray(res) ? res : []);
      this.setData({ feedbackList: list.map(normalize), feedbackLoading: false });
      if ((res && res.unreadCount > 0) || list.some(i => i.replyContent && !i.replyReadAt)) {
        api.technician.feedback.markAllRead().catch(() => {});
      }
      wx.setStorageSync('technician_profile_unread_count', 0);
    } catch (err) {
      this.setData({ feedbackLoading: false, feedbackError: true });
    }
  },

  openContactCs() {
    this.setData({ showCsModal: true });
  },

  closeContactCs() {
    this.setData({ showCsModal: false });
  },

  openFeedbackCreate() {
    this.setData({ showFeedbackCreate: true });
  },

  closeFeedbackCreate() {
    if (this.data.submitting || this.data.uploading) return;
    this.setData({ showFeedbackCreate: false });
  },

  stopBubble() {},

  onTitleInput(e) {
    this.setData({ title: e.detail.value || '' });
  },

  onContentInput(e) {
    this.setData({ content: e.detail.value || '' });
  },

  onTypeChange(e) {
    this.setData({ typeIndex: Number(e.detail.value) || 0 });
  },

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
            const result = await api.upload.image(f.tempFilePath, 'technician');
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

  async submitFeedback() {
    if (this.data.submitting || this.data.uploading) return;
    const title = this.data.title.trim();
    const content = this.data.content.trim();
    if (!title || !content) {
      wx.showToast({ title: !title ? '请填写问题标题' : '请填写问题描述', icon: 'none' });
      return;
    }
    this.setData({ submitting: true });
    try {
      await api.technician.feedback.create({
        title,
        type: TYPES[this.data.typeIndex],
        content,
        attachmentUrls: this.data.attachmentUrls,
        contactPhone: this.data.userPhone || undefined
      });
      this.setData({
        showFeedbackCreate: false,
        title: '',
        content: '',
        attachmentUrls: [],
        typeIndex: 0,
        submitting: false
      });
      wx.showToast({ title: '反馈已提交给管理员', icon: 'success' });
      await this.loadFeedbackList();
    } catch (err) {
      this.setData({ submitting: false });
      wx.showToast({ title: (err && err.message) || '提交失败，请重试', icon: 'none' });
    }
  },

  async openFeedbackDetail(e) {
    const id = e.currentTarget.dataset.id;
    const cached = this.data.feedbackList.find((item) => String(item.id) === String(id));
    this.setData({ selectedFeedback: cached || null });
    try {
      const detail = await api.technician.feedback.detail(id);
      this.setData({ selectedFeedback: normalize(detail) });
    } catch (_) {}
  },

  closeFeedbackDetail() {
    this.setData({ selectedFeedback: null });
  },

  copyOfficialAccount() {
    wx.setClipboardData({
      data: 'NailBook',
      success: () => {
        wx.showModal({
          title: '官方服务号已复制',
          content: '已复制官方绑定服务号「NailBook」。请前往微信搜一搜关注，可随时获取产品更新动态与长效客服支持。',
          showCancel: false,
          confirmText: '我知道了'
        });
      }
    });
  },

  toggleFaq(e) {
    const idx = e.currentTarget.dataset.idx;
    const faqs = this.data.faqs.map((item, i) => ({ ...item, open: i === idx ? !item.open : item.open }));
    this.setData({ faqs });
  }
});
