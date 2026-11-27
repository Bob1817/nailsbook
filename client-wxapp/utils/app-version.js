const request = require('./request');

const VERSION_CACHE_KEY = 'app_latest_release_version';

function formatVersionLabel(raw) {
  const text = String(raw || '').trim();
  if (!text) return '';
  if (/^[vV]\d/.test(text)) return 'v' + text.slice(1);
  if (/^\d/.test(text)) return 'v' + text;
  return text;
}

function getMiniProgramAccountInfo() {
  try {
    if (typeof wx !== 'undefined' && typeof wx.getAccountInfoSync === 'function') {
      const info = wx.getAccountInfoSync();
      return (info && info.miniProgram) || {};
    }
  } catch (_) {}
  return {};
}

function getCachedReleaseVersion() {
  try {
    if (typeof wx !== 'undefined' && typeof wx.getStorageSync === 'function') {
      return String(wx.getStorageSync(VERSION_CACHE_KEY) || '').trim();
    }
  } catch (_) {}
  return '';
}

function setCachedReleaseVersion(version) {
  try {
    if (version && typeof wx !== 'undefined' && typeof wx.setStorageSync === 'function') {
      wx.setStorageSync(VERSION_CACHE_KEY, String(version).trim());
    }
  } catch (_) {}
}

function getSyncVersionLabel() {
  const mp = getMiniProgramAccountInfo();
  if (mp.version) return formatVersionLabel(mp.version);
  const cached = getCachedReleaseVersion();
  if (cached) return formatVersionLabel(cached);
  if (mp.envVersion === 'trial') return '体验版';
  return '开发版';
}

function resolveSystemVersion(role) {
  const mp = getMiniProgramAccountInfo();
  if (mp.version) {
    const label = formatVersionLabel(mp.version);
    setCachedReleaseVersion(mp.version);
    return Promise.resolve(label);
  }
  let targetRole = role;
  if (!targetRole) {
    try {
      targetRole = (typeof wx !== 'undefined' && wx.getStorageSync && wx.getStorageSync('role') === 'technician')
        ? 'technician'
        : 'client';
    } catch (_) {
      targetRole = 'client';
    }
  }
  return request.get('/api/public/releases', { role: targetRole }, { needAuth: false, silent: true })
    .then((rows) => {
      if (Array.isArray(rows) && rows.length > 0 && rows[0] && rows[0].version) {
        setCachedReleaseVersion(rows[0].version);
        return formatVersionLabel(rows[0].version);
      }
      return getSyncVersionLabel();
    })
    .catch(() => getSyncVersionLabel());
}

module.exports = {
  formatVersionLabel,
  getSyncVersionLabel,
  resolveSystemVersion
};
