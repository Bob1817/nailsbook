/**
 * 非 IM 联系方式助手：通过复制微信号、拨打电话、查看主页/档案或发起预约完成联系，
 * 避免使用自建即时聊天窗口触发微信小程序社交类目审核。
 */

function getWx() {
  if (typeof wx !== 'undefined') return wx;
  if (typeof global !== 'undefined' && global.wx) return global.wx;
  return null;
}

function copyText(text, successTitle) {
  var wxInst = getWx();
  if (!text || !wxInst) return;
  if (wxInst.setClipboardData) {
    wxInst.setClipboardData({
      data: String(text),
      success: function () {
        if (wxInst.showToast) {
          wxInst.showToast({ title: successTitle || '已复制', icon: 'success' });
        }
      }
    });
  }
}

function openTechnicianContact(options) {
  var wxInst = getWx();
  if (!wxInst) return;
  var opts = options || {};
  var wechat = String(opts.wechat || '').trim();
  var phone = String(opts.phone || '').trim();
  var techId = opts.techId;
  var allowBook = Boolean(opts.allowBook);
  var onBook = typeof opts.onBook === 'function' ? opts.onBook : null;

  var actions = [];
  if (wechat) {
    actions.push({
      label: '复制微信号：' + wechat,
      run: function () { copyText(wechat, '微信号已复制'); }
    });
  }
  if (phone) {
    actions.push({
      label: '拨打电话：' + phone,
      run: function () { if (wxInst.makePhoneCall) wxInst.makePhoneCall({ phoneNumber: phone }); }
    });
    actions.push({
      label: '复制手机号',
      run: function () { copyText(phone, '手机号已复制'); }
    });
  }
  if (techId) {
    actions.push({
      label: '查看美甲师主页',
      run: function () {
        if (wxInst.navigateTo) wxInst.navigateTo({ url: '/pages/client/artist-home/index?id=' + encodeURIComponent(techId) });
      }
    });
  }
  if (allowBook && (onBook || techId)) {
    actions.push({
      label: '发起预约',
      run: function () {
        if (onBook) {
          onBook();
        } else if (wxInst.navigateTo) {
          wxInst.navigateTo({ url: '/pages/client/create-order/index?techId=' + encodeURIComponent(techId) });
        }
      }
    });
  }

  if (!actions.length) {
    if (wxInst.showToast) wxInst.showToast({ title: '美甲师暂未提供联系方式', icon: 'none' });
    return;
  }

  if (wxInst.showActionSheet) {
    wxInst.showActionSheet({
      itemList: actions.map(function (item) { return item.label; }),
      success: function (res) {
        var picked = actions[res.tapIndex];
        if (picked && typeof picked.run === 'function') picked.run();
      }
    });
  } else if (actions.length > 0) {
    var homeAction = actions.find(function (a) { return a.label && a.label.indexOf('主页') >= 0; }) || actions[0];
    if (homeAction && typeof homeAction.run === 'function') homeAction.run();
  }
}

function openClientContact(options) {
  var wxInst = getWx();
  if (!wxInst) return;
  var opts = options || {};
  var phone = String(opts.phone || '').trim();
  var customerId = opts.customerId;

  var actions = [];
  if (phone) {
    actions.push({
      label: '拨打客户电话：' + phone,
      run: function () { if (wxInst.makePhoneCall) wxInst.makePhoneCall({ phoneNumber: phone }); }
    });
    actions.push({
      label: '复制客户手机号',
      run: function () { copyText(phone, '手机号已复制'); }
    });
  }
  if (customerId) {
    actions.push({
      label: '查看客户档案',
      run: function () {
        if (wxInst.navigateTo) wxInst.navigateTo({ url: '/pages/technician/customer-detail/index?id=' + encodeURIComponent(customerId) });
      }
    });
  }

  if (!actions.length) {
    if (wxInst.showToast) wxInst.showToast({ title: '客户暂未留存联系方式', icon: 'none' });
    return;
  }

  if (wxInst.showActionSheet) {
    wxInst.showActionSheet({
      itemList: actions.map(function (item) { return item.label; }),
      success: function (res) {
        var picked = actions[res.tapIndex];
        if (picked && typeof picked.run === 'function') picked.run();
      }
    });
  } else if (actions.length > 0) {
    var firstAction = actions[0];
    if (firstAction && typeof firstAction.run === 'function') firstAction.run();
  }
}

function showWechatCopyPrompt(target, title, content, fallbackToast) {
  var wxInst = getWx();
  if (!target || !wxInst) return;
  var showPrompt = function () {
    if (wxInst.showModal) {
      wxInst.showModal({
        title: title || '微信沟通',
        content: content,
        showCancel: false,
        confirmText: '我知道了'
      });
    } else if (wxInst.showToast) {
      wxInst.showToast({ title: fallbackToast || '已复制', icon: 'success' });
    }
  };

  if (wxInst.setClipboardData) {
    wxInst.setClipboardData({
      data: String(target),
      success: showPrompt,
      fail: function () {
        if (wxInst.showToast) {
          wxInst.showToast({ title: '复制失败，请稍后重试', icon: 'none' });
        }
      }
    });
  } else {
    showPrompt();
  }
}

function openTechnicianWechatContact(options) {
  var wxInst = getWx();
  if (!wxInst) return;
  var opts = options || {};
  var wechat = String(opts.wechat || '').trim();
  var phone = String(opts.phone || '').trim();

  var target = wechat || phone;
  if (!target) {
    if (wxInst.showToast) {
      wxInst.showToast({ title: '美甲师暂未留存微信号或手机号', icon: 'none' });
    }
    return;
  }

  var modalContent = wechat
    ? ('已自动复制美甲师微信号：' + wechat + '\n请打开微信搜索该微信号添加好友咨询。')
    : ('美甲师暂未填写微信号，已自动复制手机号：' + phone + '\n请打开微信搜索该手机号添加好友咨询。');

  showWechatCopyPrompt(target, '微信咨询', modalContent, wechat ? '微信号已复制' : '手机号已复制');
}

function openClientWechatContact(options) {
  var wxInst = getWx();
  if (!wxInst) return;
  var opts = options || {};
  var wechat = String(opts.wechat || '').trim();
  var phone = String(opts.phone || '').trim();

  var target = wechat || phone;
  if (!target) {
    if (wxInst.showToast) {
      wxInst.showToast({ title: '客户暂未留存微信号或手机号', icon: 'none' });
    }
    return;
  }

  var modalContent = wechat
    ? ('已自动复制客户微信号：' + wechat + '\n请打开微信搜索该微信号添加好友沟通。')
    : ('客户暂未填写微信号，已自动复制客户手机号：' + phone + '\n请打开微信搜索该手机号添加好友沟通。');

  showWechatCopyPrompt(target, '微信沟通', modalContent, wechat ? '微信号已复制' : '手机号已复制');
}

module.exports = {
  openTechnicianContact: openTechnicianContact,
  openClientContact: openClientContact,
  openTechnicianWechatContact: openTechnicianWechatContact,
  openClientWechatContact: openClientWechatContact
};
