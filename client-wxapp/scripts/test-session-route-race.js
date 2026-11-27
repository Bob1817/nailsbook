const assert = require('node:assert/strict');
const requestPath = require.resolve('../utils/request');

async function scenario(refresh, nextToken, statusCode = 401) {
  const storage = { role: 'client', token: 'old', client_token: 'old', client_refreshToken: 'refresh-old' };
  const pending = [];
  let redirects = 0, clears = 0, logins = 0;
  const app = {
    globalData: { role: 'client', token: 'old' },
    clearInvalidAuth() { clears++; },
    setLogin() { logins++; }
  };
  global.getApp = () => app;
  global.getCurrentPages = () => [{ route: 'pages/login/index' }];
  global.wx = {
    getStorageSync: key => storage[key] || '',
    setStorageSync: (key, value) => { storage[key] = value; },
    removeStorageSync: key => { delete storage[key]; },
    request: options => pending.push(options),
    reLaunch: () => { redirects++; }
  };
  delete require.cache[requestPath];
  const api = require(requestPath);
  const result = api.get('/api/client/orders').catch(error => error);
  if (refresh) {
    pending.shift().success({ statusCode: 401, data: {} });
    assert.equal(pending.length, 1);
  }
  Object.keys(storage).forEach(key => delete storage[key]);
  app.globalData = nextToken ? { role: 'client', token: nextToken } : {};
  if (nextToken) Object.assign(storage, { role: 'client', token: nextToken, client_token: nextToken, client_refreshToken: 'refresh-new' });
  pending.shift().success({ statusCode, data: statusCode === 200 ? { accessToken: 'refreshed-old', refreshToken: 'stale-refresh' } : {} });
  await result;
  assert.equal(redirects, 0, '旧会话响应不得再次销毁页面并跳登录');
  assert.equal(clears, 0, '旧会话响应不得清理当前会话');
  assert.equal(logins, 0, '旧刷新响应不得恢复已退出的会话');
  assert.equal(pending.length, 0, '会话变化后不得重试旧请求');
  assert.equal(storage.client_token || '', nextToken);
}
(async () => {
  for (const nextToken of ['', 'new']) {
    await scenario(false, nextToken);
    await scenario(true, nextToken);
    await scenario(true, nextToken, 200);
  }
  for (const nextToken of ['', 'new']) {
    let app, pending, refreshes = 0;
    require('node:vm').runInNewContext(require('node:fs').readFileSync(require('node:path').join(__dirname, '../app.js'), 'utf8'), {
      App: value => { app = value; },
      require: () => ({ refreshAccessToken: async () => { refreshes++; } }),
      wx: { request: options => { pending = options; } }, console
    });
    app.getTokenExpiresAt = () => 0;
    Object.assign(app.globalData, { token: 'old', role: 'client' });
    const verification = app.verifyToken('old', 'client');
    Object.assign(app.globalData, { token: nextToken, role: nextToken ? 'client' : null });
    pending.success({ statusCode: 401 });
    assert.equal(await verification, false);
    assert.equal(refreshes, 0, '启动校验的旧401不得刷新新会话');
  }
  console.log('退出/重新登录：旧401、刷新失败和刷新成功均不会改变会话或重复跳转');
})().catch(error => { console.error(error); process.exitCode = 1; });
