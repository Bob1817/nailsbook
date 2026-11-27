const uiColors = require('../../../utils/colors');
const api = require('../../../services/api');

Page({
  data: {
    applications: [],
    loading: true,
    loadFailed: false,
    processingId: null,
    quotaSheetShow: false,
    quotaSheetResource: 'customers',
    quotaSheetLimit: 0,
    quotaSheetUsed: 0,
    quotaSheetPlanName: '免费版',
    quotaSheetMessage: ''
  },

  onLoad() { this.loadApplications(); },
  onPullDownRefresh() {
    this.loadApplications().finally(() => wx.stopPullDownRefresh());
  },

  onUnload() {
    this._requestId = (this._requestId || 0) + 1;
  },

  async loadApplications() {
    const requestId = this._requestId = (this._requestId || 0) + 1;
    this.setData({ loading: true, loadFailed: false });
    try {
      const result = await api.technician.auth.bindingApplications();
      if (requestId !== this._requestId) return;
      const applications = (Array.isArray(result) ? result : (result.items || [])).map(item => ({
        ...item,
        initial: String(item.name || '客').charAt(0)
      }));
      this.setData({ applications });
    } catch (error) {
      if (requestId !== this._requestId) return;
      this.setData({ loadFailed: true });
    } finally {
      if (requestId === this._requestId) this.setData({ loading: false });
    }
  },

  approve(e) {
    const id = Number(e.currentTarget.dataset.id);
    const name = e.currentTarget.dataset.name || '该客户';
    wx.showModal({
      title: '通过绑定申请',
      content: `确认将${name}添加为你的客户吗？`,
      confirmText: '确认通过',
      success: (result) => { if (result.confirm) this.submit(id, 'approve'); }
    });
  },

  reject(e) {
    const id = Number(e.currentTarget.dataset.id);
    wx.showModal({
      title: '拒绝绑定申请',
      content: '可填写拒绝原因',
      editable: true,
      placeholderText: '原因（选填）',
      confirmText: '确认拒绝',
      confirmColor: uiColors.danger,
      success: (result) => {
        if (result.confirm) this.submit(id, 'reject', result.content || '');
      }
    });
  },

  async submit(id, action, reason) {
    if (this.data.processingId) return;
    this.setData({ processingId: id });
    try {
      if (action === 'approve') await api.technician.auth.approveBinding(id);
      else await api.technician.auth.rejectBinding(id, reason);
      wx.showToast({ title: action === 'approve' ? '已通过' : '已拒绝', icon: 'success' });
      this.setData({ applications: this.data.applications.filter(item => item.id !== id) });
    } catch (error) {
      if (error && (error.code === 'QUOTA_EXCEEDED' || (error.message && error.message.includes('额度已用完')))) {
        this.setData({
          quotaSheetShow: true,
          quotaSheetResource: error.resource || 'customers',
          quotaSheetLimit: error.limit || 0,
          quotaSheetUsed: error.used || 0,
          quotaSheetPlanName: error.planName || '免费版',
          quotaSheetMessage: error.message || ''
        });
        return;
      }
      wx.showToast({ title: error.message || '操作失败', icon: 'none' });
    } finally {
      this.setData({ processingId: null });
    }
  },

  closeQuotaSheet() {
    this.setData({ quotaSheetShow: false });
  }
});
