const api = require('../../../services/api');

function getTodayDate() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getNextMonthDate() {
  const d = new Date(Date.now() + 30 * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

Page({
  data: {
    id: null,
    isEdit: false,
    title: '',
    coverUrl: '',
    recommendToHero: true,
    startDate: getTodayDate(),
    endDate: getNextMonthDate(),
    contentBlocks: [],
    isScheduled: false,
    scheduledDate: getTodayDate(),
    scheduledTime: '10:00',
    uploadingCover: false,
    uploadingBlockImage: false,
    submitting: false,
    loading: false
  },

  onLoad(options) {
    const id = Number(options && options.id);
    if (id) {
      this.setData({ id, isEdit: true });
      this.loadActivity(id);
    }
  },

  async loadActivity(id) {
    this.setData({ loading: true });
    try {
      const act = await api.technician.activities.detail(id);
      let startDate = this.data.startDate;
      let endDate = this.data.endDate;

      if (act.startTime) {
        const sd = new Date(act.startTime);
        if (!isNaN(sd.getTime())) {
          startDate = `${sd.getFullYear()}-${String(sd.getMonth() + 1).padStart(2, '0')}-${String(sd.getDate()).padStart(2, '0')}`;
        }
      }
      if (act.endTime) {
        const ed = new Date(act.endTime);
        if (!isNaN(ed.getTime())) {
          endDate = `${ed.getFullYear()}-${String(ed.getMonth() + 1).padStart(2, '0')}-${String(ed.getDate()).padStart(2, '0')}`;
        }
      }

      let blocks = [];
      try {
        blocks = JSON.parse(act.contentBlocks || '[]');
      } catch (_) {}

      this.setData({
        title: act.title || '',
        coverUrl: act.coverUrl || '',
        recommendToHero: act.recommendToHero !== false,
        startDate,
        endDate,
        contentBlocks: Array.isArray(blocks) ? blocks : [],
        isScheduled: act.status === 'scheduled',
        loading: false
      });
    } catch (err) {
      this.setData({ loading: false });
      wx.showToast({ title: '加载活动失败', icon: 'none' });
    }
  },

  navigateToHistory() {
    wx.navigateTo({ url: '/pages/technician/activity-management/index' });
  },

  onTitleInput(e) {
    this.setData({ title: e.detail.value });
  },

  onStartDateChange(e) {
    this.setData({ startDate: e.detail.value });
  },

  onEndDateChange(e) {
    this.setData({ endDate: e.detail.value });
  },

  onToggleHero(e) {
    this.setData({ recommendToHero: e.detail.value });
  },

  onToggleScheduled(e) {
    this.setData({ isScheduled: e.detail.value });
  },

  onScheduledDateChange(e) {
    this.setData({ scheduledDate: e.detail.value });
  },

  onScheduledTimeChange(e) {
    this.setData({ scheduledTime: e.detail.value });
  },

  chooseCoverImage() {
    if (this.data.uploadingCover) return;
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: async (res) => {
        const tempFilePath = res.tempFiles && res.tempFiles[0] && res.tempFiles[0].tempFilePath;
        if (!tempFilePath) return;

        this.setData({ uploadingCover: true });
        wx.showLoading({ title: '正在上传封面...' });
        try {
          const uploadRes = await api.upload.image(tempFilePath, 'technician');
          const coverUrl = uploadRes && (uploadRes.url || uploadRes.data && uploadRes.data.url);
          this.setData({ coverUrl, uploadingCover: false });
          wx.hideLoading();
        } catch (err) {
          this.setData({ uploadingCover: false });
          wx.hideLoading();
          wx.showToast({ title: err.message || '上传封面失败', icon: 'none' });
        }
      }
    });
  },

  // 富文本块操作
  addTextBlock() {
    const blocks = [...this.data.contentBlocks];
    blocks.push({
      type: 'text',
      title: '',
      content: ''
    });
    this.setData({ contentBlocks: blocks });
  },

  addImageBlock() {
    if (this.data.uploadingBlockImage) return;
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: async (res) => {
        const tempFilePath = res.tempFiles && res.tempFiles[0] && res.tempFiles[0].tempFilePath;
        if (!tempFilePath) return;

        this.setData({ uploadingBlockImage: true });
        wx.showLoading({ title: '正在上传插图...' });
        try {
          const uploadRes = await api.upload.image(tempFilePath, 'technician');
          const url = uploadRes && (uploadRes.url || uploadRes.data && uploadRes.data.url);
          const blocks = [...this.data.contentBlocks];
          blocks.push({
            type: 'image',
            url,
            caption: ''
          });
          this.setData({ contentBlocks: blocks, uploadingBlockImage: false });
          wx.hideLoading();
        } catch (err) {
          this.setData({ uploadingBlockImage: false });
          wx.hideLoading();
          wx.showToast({ title: err.message || '上传图片失败', icon: 'none' });
        }
      }
    });
  },

  onBlockTitleInput(e) {
    const idx = e.currentTarget.dataset.index;
    const blocks = [...this.data.contentBlocks];
    if (blocks[idx]) {
      blocks[idx].title = e.detail.value;
      this.setData({ contentBlocks: blocks });
    }
  },

  onBlockContentInput(e) {
    const idx = e.currentTarget.dataset.index;
    const blocks = [...this.data.contentBlocks];
    if (blocks[idx]) {
      blocks[idx].content = e.detail.value;
      this.setData({ contentBlocks: blocks });
    }
  },

  onBlockCaptionInput(e) {
    const idx = e.currentTarget.dataset.index;
    const blocks = [...this.data.contentBlocks];
    if (blocks[idx]) {
      blocks[idx].caption = e.detail.value;
      this.setData({ contentBlocks: blocks });
    }
  },

  moveBlockUp(e) {
    const idx = e.currentTarget.dataset.index;
    if (idx <= 0) return;
    const blocks = [...this.data.contentBlocks];
    const temp = blocks[idx];
    blocks[idx] = blocks[idx - 1];
    blocks[idx - 1] = temp;
    this.setData({ contentBlocks: blocks });
  },

  moveBlockDown(e) {
    const idx = e.currentTarget.dataset.index;
    const blocks = [...this.data.contentBlocks];
    if (idx >= blocks.length - 1) return;
    const temp = blocks[idx];
    blocks[idx] = blocks[idx + 1];
    blocks[idx + 1] = temp;
    this.setData({ contentBlocks: blocks });
  },

  removeBlock(e) {
    const idx = e.currentTarget.dataset.index;
    const blocks = this.data.contentBlocks.filter((_, i) => i !== idx);
    this.setData({ contentBlocks: blocks });
  },

  async submitActivity(isDraft = false) {
    if (this.data.submitting) return;

    const title = (this.data.title || '').trim();
    const coverUrl = this.data.coverUrl;

    if (!title) {
      return wx.showToast({ title: '请输入活动标题', icon: 'none' });
    }
    if (!coverUrl && !isDraft) {
      return wx.showToast({ title: '请上传活动主图', icon: 'none' });
    }

    const startDateObj = new Date(`${this.data.startDate}T00:00:00`);
    const endDateObj = new Date(`${this.data.endDate}T23:59:59`);
    if (startDateObj.getTime() > endDateObj.getTime()) {
      return wx.showToast({ title: '开始时间不能晚于结束时间', icon: 'none' });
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
      coverUrl,
      recommendToHero: this.data.recommendToHero,
      startTime: startDateObj.toISOString(),
      endTime: endDateObj.toISOString(),
      contentBlocks: JSON.stringify(this.data.contentBlocks || []),
      isDraft,
      isScheduled: !isDraft && this.data.isScheduled,
      scheduledAt
    };

    this.setData({ submitting: true });
    try {
      if (this.data.isEdit && this.data.id) {
        await api.technician.activities.update(this.data.id, payload);
      } else {
        await api.technician.activities.create(payload);
      }

      const msg = isDraft ? '草稿已保存' : (this.data.isScheduled ? '已设置定时发布' : '活动发布成功');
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
    this.submitActivity(true);
  },

  publishNow() {
    this.submitActivity(false);
  }
});
