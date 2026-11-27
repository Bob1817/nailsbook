/**
 * 微信小程序全链路错误与异常监控
 *
 * 自动收集：
 * 1. 运行时未捕获的 JS 语法与执行报错 (App.onError)
 * 2. 未 catch 的 Promise rejection (App.onUnhandledRejection)
 * 3. HTTP >= 500 严重接口异常或网络断连 (request.js)
 * 4. 终端环境（手机机型、操作系统、微信版本、基础库版本、网络状态）
 * 5. 发生报错时的页面路径与参数、当前登录用户身份
 *
 * 具备 10 秒内存防抖与孤立静默上报，绝不干扰正常业务运行。
 */

const recentErrorFingerprints = new Map();
const THROTTLE_WINDOW_MS = 10000;

function getDeviceInfo() {
  try {
    if (typeof wx !== 'undefined' && wx.getSystemInfoSync) {
      const info = wx.getSystemInfoSync();
      return {
        brand: info.brand,
        model: info.model,
        system: info.system,
        platform: info.platform,
        version: info.version,
        SDKVersion: info.SDKVersion,
        screenWidth: info.screenWidth,
        screenHeight: info.screenHeight
      };
    }
  } catch {}
  return null;
}

function getNetworkType() {
  try {
    if (typeof wx !== 'undefined' && wx.getNetworkTypeSync) {
      const res = wx.getNetworkTypeSync();
      return res && res.networkType ? res.networkType : '';
    }
  } catch {}
  return '';
}

function getCurrentPageRoute() {
  try {
    if (typeof getCurrentPages === 'function') {
      const pages = getCurrentPages();
      if (pages && pages.length) {
        const top = pages[pages.length - 1];
        let route = top.route || '';
        if (top.options && Object.keys(top.options).length) {
          const query = Object.entries(top.options)
            .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
            .join('&');
          route += `?${query}`;
        }
        return route;
      }
    }
  } catch {}
  return '';
}

function getUserContext() {
  let userRole = '';
  let userId = null;
  try {
    if (typeof wx !== 'undefined' && wx.getStorageSync) {
      userRole = wx.getStorageSync('role') || '';
      if (userRole === 'technician') {
        userId = wx.getStorageSync('technicianId') || null;
      } else if (userRole === 'client') {
        userId = wx.getStorageSync('clientId') || wx.getStorageSync('userId') || null;
      }
    }
  } catch {}
  return { userRole, userId };
}

function getApiBaseUrl() {
  let apiBase = 'https://api.lunails.cn';
  try {
    if (typeof getApp === 'function') {
      const app = getApp();
      apiBase = (app && app.globalData && app.globalData.apiBaseUrl) || apiBase;
    }
  } catch {}
  return apiBase;
}

function reportError(errorInfo) {
  if (!errorInfo) return;

  try {
    const errorType = errorInfo.errorType || 'js_error';
    const rawMessage = errorInfo.message || errorInfo.errMsg || 'Unknown error';
    const message = typeof rawMessage === 'object' ? JSON.stringify(rawMessage) : String(rawMessage);
    const route = errorInfo.route || getCurrentPageRoute();

    // 内存指纹防抖：10 秒内相同的错误类型 + 消息 + 路由不重复上报
    const fingerprint = `${errorType}_${message.slice(0, 80)}_${route}`;
    const now = Date.now();
    const lastReportTime = recentErrorFingerprints.get(fingerprint) || 0;
    if (now - lastReportTime < THROTTLE_WINDOW_MS) {
      return;
    }
    recentErrorFingerprints.set(fingerprint, now);

    // 清理较旧的指纹防止内存堆积
    if (recentErrorFingerprints.size > 100) {
      for (const [k, v] of recentErrorFingerprints.entries()) {
        if (now - v > THROTTLE_WINDOW_MS) recentErrorFingerprints.delete(k);
      }
    }

    const { userRole, userId } = getUserContext();
    const deviceInfo = getDeviceInfo();
    if (deviceInfo && (deviceInfo.platform === 'devtools' || deviceInfo.brand === 'devtools')) {
      return;
    }
    const networkType = getNetworkType();
    const apiBase = getApiBaseUrl();

    const payload = {
      source: 'mini_program',
      errorType,
      message: message.slice(0, 3000),
      stack: errorInfo.stack ? String(errorInfo.stack).slice(0, 6000) : undefined,
      route: route || undefined,
      method: errorInfo.method || undefined,
      statusCode: errorInfo.statusCode || undefined,
      userRole: userRole || undefined,
      userId: userId ? Number(userId) : undefined,
      deviceInfo: deviceInfo ? JSON.stringify(deviceInfo) : undefined,
      networkType: networkType || undefined
    };

    if (typeof wx !== 'undefined' && wx.request) {
      wx.request({
        url: `${apiBase}/api/public/error-reports`,
        method: 'POST',
        header: { 'Content-Type': 'application/json' },
        data: payload,
        timeout: 5000,
        fail: () => {} // 静默失败
      });
    }
  } catch (e) {
    // 监控自身绝不能抛出二次异常
    console.warn('[ErrorMonitor] report failed', e);
  }
}

module.exports = {
  reportError,
  getDeviceInfo,
  getUserContext,
  getCurrentPageRoute
};
