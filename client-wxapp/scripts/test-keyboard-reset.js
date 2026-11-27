const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

function mountComponent(rel, wxStub, props = {}) {
  let def;
  vm.runInNewContext(read(rel), {
    Component: (v) => { def = v; },
    require: () => ({}),
    wx: wxStub,
    getCurrentPages: () => [{}],
    setTimeout,
    clearTimeout,
    console
  });
  const ctx = {
    properties: { ...props },
    data: JSON.parse(JSON.stringify(def.data || {})),
    events: [],
    setData(patch) { Object.assign(this.data, patch); },
    triggerEvent(name, detail) { this.events.push({ name, detail }); },
    createSelectorQuery() { return { select() { return { boundingClientRect() { return { exec() {} }; } }; } }; }
  };
  for (const [k, fn] of Object.entries(def.methods || {})) ctx[k] = fn.bind(ctx);
  if (def.lifetimes?.attached) def.lifetimes.attached.call(ctx);
  if (def.lifetimes?.ready) def.lifetimes.ready.call(ctx);
  return { def, ctx };
}

(async () => {
  // 1. 确认 work-detail-view 已移除评论输入框与手动键盘抬升逻辑
  const workWxml = read('components/work-detail-view/index.wxml');
  assert.ok(!workWxml.includes('adjust-position="{{false}}"'), 'work-detail-view 已移除评论输入，不应保留手动键盘调节');

  // 2. technician/chat-detail 同类手动抬升输入框排查校验
  const techChatWxml = read('pages/technician/chat-detail/index.wxml');
  assert.ok(techChatWxml.includes('bindblur="onInputBlur"'), '美甲师聊天输入框必须绑定 bindblur 兜底重置');
  assert.ok(!/<view class="input-bar[^"]*"[^>]*style="bottom:/.test(techChatWxml), 'input-bar 不应与 .page 重复叠加 bottom 样式');

  let techPage;
  let techKeyboardCb = null;
  let techRemovedCb = null;
  const techWx = {
    setNavigationBarTitle() {},
    showToast() {},
    nextTick(fn) { fn(); },
    getStorageSync() { return {}; },
    getSystemInfoSync() { return { statusBarHeight: 20 }; },
    getMenuButtonBoundingClientRect() { return { top: 24, height: 32 }; },
    onWindowResize() {},
    offWindowResize() {},
    onKeyboardHeightChange(fn) { techKeyboardCb = fn; },
    offKeyboardHeightChange(fn) { techRemovedCb = fn; }
  };
  vm.runInNewContext(read('pages/technician/chat-detail/index.js'), {
    Page: (v) => { techPage = v; },
    require: (name) => name.includes('chat-images')
      ? { imageMethods: () => ({ restoreImageOutbox() {} }) }
      : name.includes('wechat-subscription')
        ? {
            isSubscriptionCategoryMissing: () => false,
            prepareBookingReminderStatus: async () => ({}),
            requestConsultationReply: async () => ({}),
            shouldShowConsultationReminder: () => false
          }
        : { chat: { technician: { conversations: async () => [], messages: async () => ({ messages: [] }), markRead: async () => ({}), sendMessage: async () => ({}) } }, client: {}, technician: { wechatSubscriptions: { status: async () => ({}) } } },
    wx: techWx,
    setTimeout,
    clearTimeout,
    setInterval: () => 1,
    clearInterval() {},
    Date,
    console
  });
  const techCtx = { ...techPage, data: JSON.parse(JSON.stringify(techPage.data)), setData(p) { Object.assign(this.data, p); } };
  techCtx.onLoad({ clientId: '1' });
  assert.equal(typeof techKeyboardCb, 'function', '美甲师聊天页必须注册全局键盘监听');
  techCtx.onKeyboardChange({ detail: { height: 310 } });
  assert.equal(techCtx.data.keyboardHeight, 310);
  techKeyboardCb({ height: 0 });
  assert.equal(techCtx.data.keyboardHeight, 0, '全局键盘收起后聊天输入栏必须回到底部');
  techCtx.onKeyboardChange({ detail: { height: 310 } });
  techCtx.onInputBlur();
  assert.equal(techCtx.data.keyboardHeight, 0, '聊天输入框失焦后必须回到底部');
  techCtx.onKeyboardChange({ detail: { height: 310 } });
  techCtx.onHide();
  assert.equal(techCtx.data.keyboardHeight, 0, '离开聊天页时必须重置键盘高度');
  techCtx.onUnload();
  assert.equal(techRemovedCb, techKeyboardCb, '聊天页卸载时必须取消键盘监听');

  // 3. bottom-action-bar 页面隐藏兜底恢复校验
  let barKeyboardCb = null;
  const { def: barDef, ctx: bar } = mountComponent('components/bottom-action-bar/index.js', {
    nextTick(fn) { fn(); },
    onKeyboardHeightChange(fn) { barKeyboardCb = fn; },
    offKeyboardHeightChange() {}
  });
  barKeyboardCb({ height: 280 });
  assert.equal(bar.data.keyboardVisible, true);
  barDef.pageLifetimes.hide.call(bar);
  assert.equal(bar.data.keyboardVisible, false, '页面隐藏后 bottom-action-bar 应重置键盘遮挡态');

  // 4. 全量扫描所有使用 adjust-position="{{false}}" 的页面/组件，确保无遗漏
  const filesWithManualKeyboard = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.wxml') && read(path.relative(root, full)).includes('adjust-position="{{false}}"')) {
        filesWithManualKeyboard.push(path.relative(root, full));
      }
    }
  }
  walk(path.join(root, 'pages'));
  walk(path.join(root, 'components'));
  assert.deepEqual(
    filesWithManualKeyboard.sort(),
    ['pages/technician/chat-detail/index.wxml'],
    '若新增手动接管键盘位置的页面，需同步纳入键盘收起回归检查'
  );

  console.log('键盘弹出与收起回落位置检查全部通过');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
