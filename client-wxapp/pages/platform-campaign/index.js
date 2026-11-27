const api = require('../../services/api');

function formatDate(val) {
  if (!val) return '';
  const d = new Date(val);
  if (isNaN(d.getTime())) return '';
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day} ${h}:${min}`;
}

Page({
  data: {
    campaignId: 0,
    loading: true,
    error: '',
    campaign: null,
    periodText: '长期有效',
    hasAction: false,
    actionLabel: '立即参与活动'
  },

  onLoad(options) {
    const id = Number(options && options.id);
    if (!id) {
      this.setData({ loading: false, error: '活动参数无效' });
      return;
    }
    this.setData({ campaignId: id });
    this.loadCampaign();
  },

  async loadCampaign() {
    const id = this.data.campaignId;
    if (!id) return;
    this.setData({ loading: true, error: '' });
    try {
      const detail = await api.public.platformCampaigns.detail(id);
      let periodText = '长期有效';
      if (detail.startTime || detail.endTime) {
        const start = detail.startTime ? formatDate(detail.startTime) : '即日起';
        const end = detail.endTime ? formatDate(detail.endTime) : '长期';
        periodText = `${start} 至 ${end}`;
      }
      const actionUrl = String(detail.actionUrl || '').trim();
      const hasAction = !!(actionUrl && (actionUrl.startsWith('/pages/') || /^https?:\/\//.test(actionUrl)));
      const actionLabel = detail.actionType === 'internal_link' ? '前往活动页面' : '立即参与活动';
      this.setData({
        loading: false,
        campaign: detail,
        periodText,
        hasAction,
        actionLabel
      });
    } catch (err) {
      this.setData({
        loading: false,
        error: (err && err.message) || '活动不存在或已下线'
      });
    }
  },

  handleAction() {
    const campaign = this.data.campaign;
    if (!campaign || !campaign.actionUrl) return;
    api.public.platformCampaigns.recordClick(campaign.id).catch(() => {});
    const url = String(campaign.actionUrl).trim();
    if (url.startsWith('/pages/')) {
      wx.navigateTo({
        url,
        fail: () => {
          wx.reLaunch({ url });
        }
      });
      return;
    }
    if (/^https?:\/\//.test(url)) {
      wx.setClipboardData({
        data: url,
        success: () => {
          wx.showToast({ title: '活动链接已复制，请在浏览器打开', icon: 'none' });
        }
      });
    }
  }
});
