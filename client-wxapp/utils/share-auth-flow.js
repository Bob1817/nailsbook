const { currentSession } = require('./entry-navigation');
const ACTION_KEY = 'share_auth_action';
const allowed = ['like', 'favorite', 'comment', 'view_wechat', 'chat'];

function isClient() {
  const session = currentSession();
  return !!session.token && session.role === 'client';
}
function isTechnician() {
  const session = currentSession();
  return !!session.token && session.role === 'technician';
}
function explainClientOnly() {
  wx.showModal({ title: '当前为美甲师账号', content: '此操作需要客户账号。你可以继续浏览，或退出后使用客户账号登录。', showCancel: false, confirmText: '继续浏览' });
}
function rememberAction(target, action) {
  wx.removeStorageSync(ACTION_KEY);
  if (allowed.includes(action)) wx.setStorageSync(ACTION_KEY, { target, action, expiresAt: Date.now() + 15 * 60 * 1000 });
}
function consumeAction(target) {
  const saved = wx.getStorageSync(ACTION_KEY);
  if (!saved) return '';
  if (saved.expiresAt <= Date.now()) { wx.removeStorageSync(ACTION_KEY); return ''; }
  const session = currentSession();
  if (!session.token || session.role !== 'client' || saved.target !== target) return '';
  wx.removeStorageSync(ACTION_KEY);
  return allowed.includes(saved.action) ? saved.action : '';
}
function browsingPath(path) {
  const parts = String(path || '').split('?');
  let route = parts[0];
  const query = (parts[1] || '').split('&').filter(Boolean).filter(pair =>
    !['book', 'autoAccept', 'justBooked', 'action', 'owner', 'preview'].includes(pair.split('=')[0]));
  if (route === '/pages/client/quote-booking/index') route = '/pages/client/quote-confirm/index';
  const candidate = route + (query.length ? '?' + query.join('&') : '');
  return require('./account-navigation').isPublicClientPath(candidate) ? candidate : '/pages/client/home/index';
}
function cancelLogin(path) {
  wx.removeStorageSync('post_auth_redirect');
  wx.removeStorageSync('work_share_registration');
  wx.removeStorageSync(ACTION_KEY);
  return browsingPath(path);
}
function cacheBindings(response) {
  const bindings = response.technicians || response.bindings || [];
  if (bindings.length) wx.setStorageSync('client_bindings', bindings);
  else wx.removeStorageSync('client_bindings');
  const id = b => Number(b.techId || b.technicianId || b.technician?.id || b.id);
  const active = bindings.filter(b => (b.bindingStatus || (b.technician ? b.status : 'active') || 'active') === 'active');
  const selected = active.find(b => b.isDefault);
  const previous = Number(wx.getStorageSync('defaultTechId'));
  if (selected) wx.setStorageSync('defaultTechId', id(selected));
  else if (!active.some(b => id(b) === previous)) wx.removeStorageSync('defaultTechId');
}
function confirmTechnicianToClientModal() {
  return new Promise((resolve) => {
    wx.showModal({
      title: '账号角色转换确认',
      content: '该手机号码已经注册了美甲师账号，是否将美甲师账号转换成客户账号？\n\n如果注销美甲师账号，账号中所有的配置和作品信息将被清空，无法恢复。确认后将注销该美甲师账号并为您绑定目标美甲师。',
      confirmText: '确认转换',
      confirmColor: '#B42332',
      cancelText: '取消',
      success: (res) => resolve(Boolean(res && res.confirm)),
      fail: () => resolve(false)
    });
  });
}

module.exports = { isClient, isTechnician, explainClientOnly, rememberAction, consumeAction, browsingPath, cancelLogin, cacheBindings, confirmTechnicianToClientModal };
