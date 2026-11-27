const api = require('../../../services/api');

function getTomorrowDate() {
  const d = new Date(Date.now() + 86400000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

Page({
  data: {
    id: null,
    isEdit: false,
    isPublished: false,
    title: '',
    content: '',
    isScheduled: false,
    scheduledDate: getTomorrowDate(),
    scheduledTime: '10:00',
    startDateMin: getTomorrowDate(),
    coverageCount: 0,
    submitting: false,
    loading: false
  },

  onLoad(options) {
    const id = Number(options && options.id);
    if (id) {
      this.setData({ id, isEdit: true });
      this.loadNotice(id);
    }
    this.loadCoverage();
  },

  async loadCoverage() {
    try {
      const res = await api.technician.notices.coverageCount();
      this.setData({ coverageCount: res && res.coveredCount ? res.coveredCount : 0 });
    } catch (_) {}
  },

  async loadNotice(id) {
    this.setData({ loading: true });
    try {
      const notice = await api.technician.notices.detail(id);
      let isScheduled = notice.status === 'scheduled';
      let scheduledDate = this.data.scheduledDate;
      let scheduledTime = this.data.scheduledTime;

      if (notice.scheduledAt) {
        const d = new Date(notice.scheduledAt);
        if (!isNaN(d.getTime())) {
          scheduledDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          scheduledTime = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        }
      }

      this.setData({
        title: notice.title || '',
        content: notice.content || '',
        isScheduled,
        scheduledDate,
        scheduledTime,
        isPublished: notice.status === 'published',
        loading: false
      });
    } catch (err) {
      this.setData({ loading: false });
      wx.showToast({ title: '加载通知失败', icon: 'none' });
    }
  },

  onTitleInput(e) {
    this.setData({ title: e.detail.value });
  },

  onContentInput(e) {
    this.setData({ content: e.detail.value });
  },

  onToggleScheduled(e) {
    this.setData({ isScheduled: e.detail.value });
  },

  onDateChange(e) {
    this.setData({ scheduledDate: e.detail.value });
  },

  onTimeChange(e) {
    this.setData({ scheduledTime: e.detail.value });
  },

  async submitNotice(isDraft = false) {
    if (this.data.submitting || this.data.isPublished) return;

    const title = (this.data.title || '').trim();
    const content = (this.data.content || '').trim();

    if (!title) {
      return wx.showToast({ title: '请输入通知标题', icon: 'none' });
    }
    if (!content && !isDraft) {
      return wx.showToast({ title: '请输入通知内容', icon: 'none' });
    }

    let scheduledAt = null;
    if (!isDraft && this.data.isScheduled) {
      const scheduledDateTime = new Date(`${this.data.scheduledDate}T${this.data.scheduledTime}:00`);
      if (isNaN(scheduledDateTime.getTime()) || scheduledDateTime.getTime() <= Date.now()) {
        return wx.showToast({ title: '定时时间必须晚于当前时间', icon: 'none' });
      }
      scheduledAt = scheduledDateTime.toISOString();
    }

    const payload = {
      title,
      content,
      isDraft,
      isScheduled: !isDraft && this.data.isScheduled,
      scheduledAt
    };

    this.setData({ submitting: true });
    try {
      if (this.data.isEdit && this.data.id) {
        await api.technician.notices.update(this.data.id, payload);
      } else {
        await api.technician.notices.create(payload);
      }

      const msg = isDraft ? '草稿已保存' : (this.data.isScheduled ? '已设置定时发送' : '通知已发送');
      wx.showToast({ title: msg, icon: 'success' });
      setTimeout(() => {
        wx.navigateBack();
      }, 1200);
    } catch (err) {
      wx.showToast({ title: err.message || '操作失败', icon: 'none' });
    } finally {
      this.setData({ submitting: false });
    }
  },

  saveAsDraft() {
    this.submitNotice(true);
  },

  publishNow() {
    this.submitNotice(false);
  }
});
