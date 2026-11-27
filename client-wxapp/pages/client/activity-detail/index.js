const api = require('../../../services/api');
const { openTechnicianWechatContact } = require('../../../utils/contact-helper');

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}.${m}.${day}`;
}

Page({
  data: {
    id: null,
    activity: null,
    technician: null,
    contentBlocks: [],
    loading: true,
    loadFailed: false,
    validPeriodText: '',
    isExpired: false
  },

  onLoad(options) {
    const id = Number(options && options.id);
    if (!id) {
      this.setData({ loadFailed: true, loading: false });
      return;
    }
    this.setData({ id });
    this.loadActivity(id);
  },

  async loadActivity(id) {
    this.setData({ loading: true, loadFailed: false });
    try {
      const res = await api.client.activities.detail(id);
      const activity = res || {};
      const technician = activity.technician || {};

      let validPeriodText = '长期有效';
      let isExpired = false;
      const now = Date.now();

      if (activity.startTime && activity.endTime) {
        validPeriodText = `${formatDate(activity.startTime)} - ${formatDate(activity.endTime)}`;
        isExpired = new Date(activity.endTime).getTime() < now;
      } else if (activity.endTime) {
        validPeriodText = `截止至 ${formatDate(activity.endTime)}`;
        isExpired = new Date(activity.endTime).getTime() < now;
      } else if (activity.startTime) {
        validPeriodText = `从 ${formatDate(activity.startTime)} 开始`;
      }

      this.setData({
        activity,
        technician,
        contentBlocks: Array.isArray(activity.contentBlocks) ? activity.contentBlocks : [],
        validPeriodText,
        isExpired,
        loading: false
      });
    } catch (err) {
      this.setData({ loading: false, loadFailed: true });
    }
  },

  previewImage(e) {
    const current = e.currentTarget.dataset.url;
    const urls = [];
    if (this.data.activity && this.data.activity.coverUrl) {
      urls.push(this.data.activity.coverUrl);
    }
    (this.data.contentBlocks || []).forEach(b => {
      if (b.type === 'image' && b.url && !urls.includes(b.url)) {
        urls.push(b.url);
      }
    });
    if (current) {
      wx.previewImage({ current, urls: urls.length ? urls : [current] });
    }
  },

  viewTechnicianHome() {
    const techId = this.data.technician && this.data.technician.id;
    if (techId) {
      wx.navigateTo({ url: `/pages/client/artist-home/index?id=${techId}` });
    }
  },

  contactTechnician() {
    const tech = this.data.technician || {};
    openTechnicianWechatContact({
      name: tech.name,
      phone: tech.phone,
      wechat: tech.wechat || (tech.socialMedia && tech.socialMedia.wechat)
    });
  },

  bookNow() {
    const techId = this.data.technician && this.data.technician.id;
    if (techId) {
      wx.navigateTo({
        url: `/pages/client/create-order/index?techId=${techId}&source=activity_${this.data.id}`
      });
    }
  },

  onShareAppMessage() {
    const act = this.data.activity || {};
    return {
      title: act.title || '美甲特惠活动',
      path: `/pages/client/activity-detail/index?id=${this.data.id}`,
      imageUrl: act.coverUrl || ''
    };
  }
});
