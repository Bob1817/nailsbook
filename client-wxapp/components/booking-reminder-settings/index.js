const api = require('../../services/api');
const { requestBookingReminder, prepareBookingReminderStatus, getBookingReminderResultState } = require('../../utils/wechat-subscription');
const categories = [['bookingStatus', '报价与状态变化'], ['bookingEvent', '预约确认'], ['dayBefore', '前一天提醒'], ['hourBefore', '一小时前提醒']];
Component({
  data: { items: [], loading: false, requesting: '', error: '', notice: '', mainSwitchOff: false },
  lifetimes: { attached() { this.loadStatus(); } },
  pageLifetimes: { show() { this.loadStatus(); } },
  methods: {
    async loadStatus() {
      if (this.data.loading) return;
      this.setData({ loading: true, error: '' });
      try {
        const response = await api.client.wechatSubscriptions.status();
        this._status = await prepareBookingReminderStatus('client', response.data || response);
        const items = categories.map(([key, label]) => {
          const state = this._status.templateStatuses?.[key] || {};
          const configured = !!this._status.templates?.[key];
          const count = Number(state.availableCount || 0);
          return { key, label, configured, text: !configured ? '服务尚未配置' : state.status === 'ban' ? '微信权限已关闭' : count > 0 ? `已记录 ${count} 次可用授权` : '需要补充授权' };
        });
        this.setData({ items });
        if (typeof wx.getSetting === 'function') wx.getSetting({ withSubscriptions: true,
          success: result => this.setData({ mainSwitchOff: result.subscriptionsSetting?.mainSwitch === false }) });
      } catch (_) { this.setData({ error: '提醒状态加载失败，请重试' }); }
      finally { this.setData({ loading: false }); }
    },
    async subscribe(e) {
      if (this.data.requesting) return;
      const key = e.currentTarget.dataset.key;
      if (!categories.some(item => item[0] === key)) return;
      this.setData({ requesting: key, notice: '' });
      try {
        // An explicit top-up must remain possible even if local counters are stale.
        const status = { ...this._status, templateStatuses: {} };
        const result = await requestBookingReminder('client', status, [key]);
        const state = getBookingReminderResultState(result);
        const notice = state === 'accepted' ? '已记录本次授权，可用于一条对应提醒'
          : state === 'record_failed' ? '微信已授权，但保存失败，请重试'
          : state === 'rejected' ? '未开启提醒，你仍可在预约页查看进展'
          : ['banned', 'settings_disabled'].includes(state) ? '请在微信设置中开启接收订阅消息后重试'
          : ['missing', 'configuration_error'].includes(state) ? '提醒服务暂不可用，请稍后重试'
          : '连接微信失败，请稍后重试';
        this.setData({ notice });
        await this.loadStatus();
      } finally { this.setData({ requesting: '' }); }
    },
    openSettings() { wx.openSetting({ withSubscriptions: true, success: () => this.loadStatus() }); },
    copyOfficialAccount() {
      wx.setClipboardData({
        data: 'NailBook',
        success: () => {
          wx.showModal({
            title: '官方服务号已复制',
            content: '已复制官方绑定服务号「NailBook」。请前往微信搜一搜搜索并关注，开启长效服务变动通知。',
            showCancel: false,
            confirmText: '我知道了'
          });
        }
      });
    }
  }
});
