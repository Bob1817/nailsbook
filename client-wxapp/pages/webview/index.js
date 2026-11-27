const DEFAULT_OFFICIAL_URL = 'https://lunails.cn';

function resolveAllowedUrl(rawUrl) {
  if (!rawUrl) return DEFAULT_OFFICIAL_URL;
  try {
    const decoded = decodeURIComponent(String(rawUrl));
    if (/^https:\/\/([a-z0-9-]+\.)*lunails\.cn(\/|$)/i.test(decoded)) {
      return decoded;
    }
  } catch (_) {}
  return DEFAULT_OFFICIAL_URL;
}

Page({
  data: {
    url: DEFAULT_OFFICIAL_URL,
    loadError: false
  },

  onLoad(options = {}) {
    const url = resolveAllowedUrl(options.url);
    let title = 'OnlyNail 官网';
    if (options.title) {
      try { title = decodeURIComponent(options.title); } catch (_) {}
    }
    wx.setNavigationBarTitle({ title });
    this.setData({ url, loadError: false });
  },

  onWebviewError() {
    this.setData({ loadError: true });
  },

  copyUrl() {
    wx.setClipboardData({
      data: this.data.url || DEFAULT_OFFICIAL_URL,
      success: () => wx.showToast({ title: '已复制官网地址', icon: 'success' })
    });
  }
});
