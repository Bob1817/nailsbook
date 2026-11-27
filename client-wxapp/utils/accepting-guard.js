/**
 * 美甲师开启接单前置条件检查与引导弹窗治理模块
 */

function getWx() {
  if (typeof wx !== 'undefined') return wx;
  if (typeof global !== 'undefined' && global.wx) return global.wx;
  return null;
}

function parseJsonSafe(val, fallback) {
  if (!val) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val) || fallback;
  } catch (_) {
    return fallback;
  }
}

function checkAcceptingReadiness(userInfo) {
  const user = userInfo || {};
  const shopOn = !!user.shopService;
  const homeOn = !!user.homeService;

  // 1. 服务形式必须开启至少一种
  if (!shopOn && !homeOn) {
    return {
      ready: false,
      missingKey: 'service_forms',
      title: '尚未配置服务形式',
      content: '开启接单需要先开启至少一种服务形式（到店美甲或上门美甲）。是否立即前往配置？',
      confirmText: '去配置',
      route: '/pages/technician/service-forms/index?mode=accept'
    };
  }

  // 2. 服务项目与价格：必须至少有一项启用的常规服务
  const rawItems = user.serviceItems;
  const items = Array.isArray(rawItems) ? rawItems : parseJsonSafe(rawItems, []);
  const validService = items.some(item =>
    item &&
    item.isActive !== false &&
    typeof item.name === 'string' &&
    item.name.trim() &&
    Number.isFinite(Number(item.price)) &&
    Number(item.price) >= 0 &&
    Number(item.durationMinutes) > 0
  );
  if (!validService) {
    return {
      ready: false,
      missingKey: 'services',
      title: '尚未添加服务项目',
      content: '开启接单需要至少添加一项常规服务项目与价格。是否立即前往添加？',
      confirmText: '去添加',
      route: '/pages/technician/services/index?action=create'
    };
  }

  // 3. 到店美甲开启且明确有门店列表但无选中可用门店时，前置引导
  if (shopOn && !homeOn && Array.isArray(user.shopAddresses) && user.shopAddresses.length > 0) {
    const hasActiveShop = user.shopAddresses.some(s =>
      s && s.enabled !== false && s.bookingSelected === true &&
      String(s.name || '').trim() && String(s.detailAddress || s.address || '').trim()
    );
    if (!hasActiveShop) {
      return {
        ready: false,
        missingKey: 'shop_address',
        title: '尚未配置门店地址',
        content: '开启到店美甲需要配置并勾选至少一个启用的门店。是否立即前往配置？',
        confirmText: '去配置',
        route: '/pages/technician/shop-management/index'
      };
    }
  }

  return { ready: true };
}

async function promptMissingGuidance(guidance, customWx) {
  const wxApi = customWx || getWx();
  if (!guidance || guidance.ready || !wxApi) return true;
  const res = await wxApi.showModal({
    title: guidance.title,
    content: guidance.content,
    confirmText: guidance.confirmText || '去配置',
    cancelText: '暂不开启',
    confirmColor: '#1D1D1F'
  });
  if (res && res.confirm && guidance.route) {
    wxApi.navigateTo({ url: guidance.route });
  }
  return false;
}

async function handleAcceptingError(err, customWx) {
  const wxApi = customWx || getWx();
  const msg = String(err && (err.message || err.errMsg) || '开启接单前置条件尚未满足');
  let title = '接单配置待完善';
  let content = msg;
  let route = '/pages/technician/accepting-setup/index';
  let confirmText = '去完善';

  if (msg.includes('门店') || msg.includes('店铺') || msg.includes('地址')) {
    title = '尚未配置门店地址';
    content = '开启到店接单需要配置并启用至少一个门店地址。是否立即前往配置？';
    route = '/pages/technician/shop-management/index';
    confirmText = '去配置';
  } else if (msg.includes('服务项目') || msg.includes('价格') || msg.includes('时长')) {
    title = '尚未添加服务项目';
    content = '开启接单需要至少添加一项常规服务项目与价格。是否立即前往添加？';
    route = '/pages/technician/services/index?action=create';
    confirmText = '去添加';
  } else if (msg.includes('工作时间') || msg.includes('排期') || msg.includes('方案')) {
    title = '尚未配置工作时间';
    content = '开启接单需要配置并启用有效的工作时间方案。是否立即前往配置？';
    route = '/pages/technician/service-time/index';
    confirmText = '去配置';
  } else if (msg.includes('服务方式') || msg.includes('服务形式') || msg.includes('上门')) {
    title = '尚未完善服务形式';
    content = msg + '。是否立即前往配置？';
    route = '/pages/technician/service-forms/index?mode=accept';
    confirmText = '去配置';
  } else {
    content = msg + '。是否前往接单配置向导完善对应条件？';
    route = '/pages/technician/accepting-setup/index';
  }

  if (wxApi && wxApi.showModal) {
    const res = await wxApi.showModal({
      title,
      content,
      confirmText,
      cancelText: '暂不开启',
      confirmColor: '#1D1D1F'
    });
    if (res && res.confirm && route) {
      wxApi.navigateTo({ url: route });
    }
  } else if (wxApi && wxApi.showToast) {
    wxApi.showToast({ title: msg, icon: 'none', duration: 2500 });
  }
  return false;
}

module.exports = {
  checkAcceptingReadiness,
  promptMissingGuidance,
  handleAcceptingError
};
