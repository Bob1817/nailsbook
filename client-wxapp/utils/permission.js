/**
 * 权限检查工具
 *
 * 用于游客美甲师的权限校验：
 * - 游客可以浏览（GET），但不能写操作（POST/PUT/PATCH/DELETE）
 * - 激活后（设置密码）即可解除限制
 */

/**
 * 获取当前是否为未登录游客
 */
function isTourist() {
  const token = wx.getStorageSync('token');
  return !token;
}

/**
 * 检查是否为游客美甲师：已登录美甲师即为合法美甲师，不存在游客美甲师
 */
function isTouristTechnician() {
  return false;
}

/**
 * 游客拦截：已登录美甲师不予拦截
 */
function guardTourist(actionName) {
  return false;
}

/**
 * 轻量游客提示
 */
function toastIfTourist(actionName) {
  return false;
}

module.exports = {
  isTourist,
  isTouristTechnician,
  guardTourist,
  toastIfTourist
};
