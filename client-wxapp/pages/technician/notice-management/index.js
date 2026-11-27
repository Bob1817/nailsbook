const api = require('../../../services/api');

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${y}.${m}.${day} ${h}:${min}`;
}

const TABS = [
  { key: 'all', label: '全部' },
  { key: 'published', label: '已发布' },
  { key: 'scheduled', label: '待发送' },
  { key: 'draft', label: '草稿' }
];

Page({
  data: {
    tabs: TABS,
    currentTab: 'all',
    list: [],
    loading: true,
    loadFailed: false,
    coverageCount: 0
  },

  onShow() {
    this.loadData();
    this.loadCoverage();
  },

  onPullDownRefresh() {
    this.loadData().finally(() => wx.stopPullDownRefresh());
  },

  async loadCoverage() {
    try {
      const res = await api.technician.notices.coverageCount();
      this.setData({ coverageCount: res && res.coveredCount ? res.coveredCount : 0 });
    } catch (_) {}
  },

  async loadData() {
    this.setData({ loading: true, loadFailed: false });
    try {
      const res = await api.technician.notices.list({ status: this.data.currentTab });
      const rawList = res && (res.list || res.data || (Array.isArray(res) ? res : [])) || [];
      const list = rawList.map(item => {
        let statusLabel = '草稿';
        let statusClass = 'tag-draft';
        if (item.status === 'published') {
          statusLabel = '已发布';
          statusClass = 'tag-published';
        } else if (item.status === 'scheduled') {
          statusLabel = '定时发送中';
          statusClass = 'tag-scheduled';
        } else if (item.status === 'revoked') {
          statusLabel = '已撤回';
          statusClass = 'tag-revoked';
        }

        return {
          ...item,
          statusLabel,
          statusClass,
          displayTime: item.status === 'scheduled'
            ? `预计发送：${formatDate(item.scheduledAt)}`
            : (item.publishedAt ? `发布于：${formatDate(item.publishedAt)}` : `保存于：${formatDate(item.updatedAt)}`)
        };
      });

      this.setData({ list, loading: false });
    } catch (err) {
      this.setData({ loading: false, loadFailed: true });
    }
  },

  onTabChange(e) {
    const tab = e.currentTarget.dataset.tab;
    if (tab === this.data.currentTab) return;
    this.setData({ currentTab: tab });
    this.loadData();
  },

  createNotice() {
    wx.navigateTo({ url: '/pages/technician/notice-edit/index' });
  },

  editNotice(e) {
    const id = e.currentTarget.dataset.id;
    if (id) {
      wx.navigateTo({ url: `/pages/technician/notice-edit/index?id=${id}` });
    }
  },

  noop() {},

  deleteNotice(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    wx.showModal({
      title: '删除通知',
      content: '确定要删除此条通知记录吗？',
      confirmText: '确定删除',
      confirmColor: '#111111',
      success: async (res) => {
        if (res.confirm) {
          try {
            await api.technician.notices.delete(id);
            wx.showToast({ title: '已删除', icon: 'success' });
            this.loadData();
          } catch (err) {
            wx.showToast({ title: err.message || '删除失败', icon: 'none' });
          }
        }
      }
    });
  }
});
