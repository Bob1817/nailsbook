const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
(async () => {
  let definition, finish, calls = 0;
  const status = { templates: { bookingEvent: 'event' }, templateStatuses: { bookingEvent: { availableCount: 3, enabled: true } } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../components/booking-reminder-settings/index.js'), 'utf8'), {
    Component: value => { definition = value; },
    require: name => name.includes('services/api') ? { client: { wechatSubscriptions: { status: async () => ({ data: status }) } } } : {
      prepareBookingReminderStatus: async (_, value) => value,
      getBookingReminderResultState: value => value,
      requestBookingReminder: (_, prepared, keys) => {
        calls++;
        assert.equal(Object.keys(prepared.templateStatuses).length, 0, '过期本地额度不应阻止主动补充授权');
        assert.equal(keys[0], 'bookingEvent');
        return new Promise(resolve => { finish = resolve; });
      },
    },
    wx: { getSetting: options => options.success({ subscriptionsSetting: { mainSwitch: false } }) },
  });
  const context = { data: { ...definition.data }, ...definition.methods, setData(value) { Object.assign(this.data, value); } };
  await context.loadStatus();
  assert.equal(context.data.mainSwitchOff, true);
  assert.equal(context.data.items.find(item => item.key === 'bookingEvent').text, '已记录 3 次可用授权');
  assert.equal(context.data.items.find(item => item.key === 'dayBefore').configured, false);
  for (const [result, expected] of [['accepted', '已记录本次授权'], ['record_failed', '保存失败'], ['rejected', '仍可在预约页查看'], ['settings_disabled', '微信设置']]) {
    const event = { currentTarget: { dataset: { key: 'bookingEvent' } } };
    const before = calls;
    const pending = context.subscribe(event);
    await context.subscribe(event);
    assert.equal(calls, before + 1, '连点只弹出一次授权');
    finish(result); await pending;
    assert.ok(context.data.notice.includes(expected));
    assert.equal(context.data.requesting, '');
  }
  const markup = fs.readFileSync(path.join(__dirname, '../pages/client/order-detail/index.wxml'), 'utf8');
  assert.ok(markup.indexOf('<booking-reminder-settings') < markup.indexOf('class="bottom-actions"'), '提醒入口位于正文与底部安全间距内');

  // 提醒卡片按钮布局契约：防止微信小程序 <button> 默认 184px 宽度挤压左侧文案
  const ordersCss = fs.readFileSync(path.join(__dirname, '../pages/client/orders/index.wxss'), 'utf8');
  assert.match(ordersCss, /\.booking-reminder-action\s*\{[^}]*width:\s*auto;[^}]*min-height:\s*44px;[^}]*white-space:\s*nowrap;/s, '客户预约页提醒按钮不得使用微信默认宽度');
  const techHomeCss = fs.readFileSync(path.join(__dirname, '../pages/technician/home/index.wxss'), 'utf8');
  assert.match(techHomeCss, /\.reminder-action\s*\{[^}]*width:\s*auto;[^}]*min-height:\s*44px;[^}]*white-space:\s*nowrap;/s, '美甲师首页提醒按钮不得使用微信默认宽度');
  const reminderSettingsCss = fs.readFileSync(path.join(__dirname, '../components/booking-reminder-settings/index.wxss'), 'utf8');
  assert.match(reminderSettingsCss, /\.action\{[^}]*width:auto;[^}]*min-height:44px;[^}]*white-space:nowrap/, '预约提醒设置按钮不得使用微信默认宽度');
  for (const role of ['client', 'technician']) {
    const chatCss = fs.readFileSync(path.join(__dirname, '../pages', role, 'chat-detail/index.wxss'), 'utf8');
    assert.match(chatCss, /\.reply-reminder-action\s*\{[^}]*flex-shrink:\s*0;[^}]*min-height:\s*44px;[^}]*white-space:\s*nowrap;/s, `${role} 聊天提醒按钮不得被文案挤压或折行`);
  }

  console.log('预约提醒设置：额度、缺失配置、总开关、重复点击及授权结果检查通过');
})().catch(error => { console.error(error); process.exitCode = 1; });
