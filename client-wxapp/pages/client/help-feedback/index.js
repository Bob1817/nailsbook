const { openTechnicianWechatContact } = require('../../../utils/contact-helper');

Page({
  data: {
    faqs: [
      { q: '如何绑定美甲师？', a: '通过美甲师分享的邀请链接进入并完成注册即可自动绑定；已注册用户可在【我的】页面点击「绑定新美甲师」，输入美甲师提供的邀请码完成绑定。', open: false },
      { q: '如何发起预约？', a: '在【预约】页面新建预约，选择已绑定的美甲师、服务时间与地址后提交，等待美甲师报价确认即可。', open: false },
      { q: '定金是如何处理的？', a: '平台不内置线上支付，定金通过线下方式支付。支付后在预约中标记「已付定金」，仅作状态记录。', open: false },
      { q: '可以绑定多个美甲师吗？', a: '可以。你可以绑定多位美甲师，并在【我的】页面设置默认美甲师，预约时也可选择不同的美甲师。', open: false },
      { q: '如何取消预约？', a: '在预约详情页找到该预约，点击「取消预约」按钮即可。已确认的预约请提前联系美甲师沟通。', open: false }
    ]
  },

  toggleFaq(e) {
    const idx = e.currentTarget.dataset.idx;
    const faqs = this.data.faqs.map((item, i) => ({
      ...item,
      open: i === idx ? !item.open : item.open
    }));
    this.setData({ faqs });
  },

  goChat() {
    const bindings = wx.getStorageSync('client_bindings') || [];
    const defaultBinding = bindings.find(item => item && item.isDefault) || bindings[0] || null;
    const tech = (defaultBinding && (defaultBinding.technician || defaultBinding)) || {};
    const wechat = tech.wechat || (tech.socialMedia && tech.socialMedia.wechat) || '';
    const phone = tech.phone || '';
    if (!wechat && !phone) {
      wx.showToast({ title: '请先在“我的”中绑定美甲师', icon: 'none' });
      return;
    }
    openTechnicianWechatContact({ wechat, phone, name: tech.name || '美甲师' });
  },

  copyOfficialAccount() {
    wx.setClipboardData({
      data: 'NailBook',
      success: () => {
        wx.showModal({
          title: '官方服务号已复制',
          content: '已复制官方绑定服务号「NailBook」。请在微信搜一搜搜索关注，即便关闭小程序也可查收长效预约提醒与在线客服回复。',
          showCancel: false,
          confirmText: '我知道了'
        });
      }
    });
  }
});
