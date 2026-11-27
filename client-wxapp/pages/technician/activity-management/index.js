const api = require('../../../services/api');

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}.${m}.${day}`;
}

const TABS = [
  { key: 'all', label: '全部' },
  { key: 'active', label: '进行中' },
  { key: 'scheduled', label: '待发布' },
  { key: 'ended', label: '已结束' },
  { key: 'draft', label: '草稿' }
];

Page({
  data: {
    tabs: TABS,
    currentTab: 'all',
    list: [],
    loading: true,
    loadFailed: false
  },

  onShow() {
    this.loadData();
  },

  onPullDownRefresh() {
    this.loadData().finally(() => wx.stopPullDownRefresh());
  },

  async loadData() {
    this.setData({ loading: true, loadFailed: false });
    try {
      const res = await api.technician.activities.list({ status: this.data.currentTab });
      const rawList = res && (res.list || res.data || (Array.isArray(res) ? res : [])) || [];
      const list = rawList.map(item => {
        let statusLabel = '草稿';
        let statusClass = 'tag-draft';

        if (item.displayStatus === 'active') {
          statusLabel = '进行中';
          statusClass = 'tag-active';
        } else if (item.displayStatus === 'scheduled') {
          statusLabel = '定时发布中';
          statusClass = 'tag-scheduled';
        } else if (item.displayStatus === 'ended' || item.isExpired) {
          statusLabel = '已结束';
          statusClass = 'tag-ended';
        } else if (item.displayStatus === 'offline') {
          statusLabel = '已下线';
          statusClass = 'tag-offline';
        }

        let validityText = '长期有效';
        if (item.startTime && item.endTime) {
          validityText = `${formatDate(item.startTime)} - ${formatDate(item.endTime)}`;
        } else if (item.endTime) {
          validityText = `截止至 ${formatDate(item.endTime)}`;
        } else if (item.startTime) {
          validityText = `从 ${formatDate(item.startTime)} 开始`;
        }

        return {
          ...item,
          statusLabel,
          statusClass,
          validityText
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

  noop() {},

  createActivity() {
    wx.navigateTo({ url: '/pages/technician/activity-edit/index' });
  },

  editActivity(e) {
    const id = e.currentTarget.dataset.id;
    if (id) {
      wx.navigateTo({ url: `/pages/technician/activity-edit/index?id=${id}` });
    }
  },

  async toggleHero(e) {
    const id = e.currentTarget.dataset.id;
    const value = e.detail.value;
    try {
      await api.technician.activities.setHero(id, value);
      wx.showToast({ title: value ? '已设为首页推荐' : '已取消首页推荐', icon: 'none' });
      const list = this.data.list.map(item => {
        if (item.id === id) return { ...item, recommendToHero: value };
        return item;
      });
      this.setData({ list });
    } catch (err) {
      wx.showToast({ title: err.message || '设置失败', icon: 'none' });
      this.loadData();
    }
  },

  async copyActivity(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    wx.showLoading({ title: '复制中...' });
    try {
      const res = await api.technician.activities.copy(id);
      wx.hideLoading();
      wx.showToast({ title: '已复制为新草稿', icon: 'success' });
      setTimeout(() => {
        if (res && res.id) {
          wx.navigateTo({ url: `/pages/technician/activity-edit/index?id=${res.id}` });
        } else {
          this.loadData();
        }
      }, 1000);
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: err.message || '复制失败', icon: 'none' });
    }
  },

  deleteActivity(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    wx.showModal({
      title: '删除/下线活动',
      content: '确定要下线或删除该活动吗？下线后将不再向客户展示。',
      confirmText: '确定',
      confirmColor: '#111111',
      success: async (res) => {
        if (res.confirm) {
          try {
            await api.technician.activities.delete(id);
            wx.showToast({ title: '已处理', icon: 'success' });
            this.loadData();
          } catch (err) {
            wx.showToast({ title: err.message || '操作失败', icon: 'none' });
          }
        }
      }
    });
  }
});
