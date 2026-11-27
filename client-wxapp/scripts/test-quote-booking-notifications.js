const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

(async () => {
  for (const outcome of [{ reminder: 'accept' }, { reminder: 'reject' }, { error: 'offline', stage: 'record' }]) {
    let page, resolveAuthorization;
    const calls = [], categories = [];
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../pages/client/quote-booking/index.js'), 'utf8'), {
      Page: value => { page = value; },
      require: name => name.includes('wechat-subscription') ? {
        requestBookingReminder: (role, status, selected) => {
          categories.push([role, ...selected]);
          return new Promise(resolve => { resolveAuthorization = resolve; });
        },
      } : name.includes('services/api') ? { client: { bookingQuotes: { book: async () => calls.push('book') } } } : {},
      wx: { showToast() {}, redirectTo: () => calls.push('redirect') },
    });
    const context = { token: 'quote', data: { quote: { serviceType: '到店美甲', version: 1 }, startTime: '10:00', serviceDate: '2099-01-01' }, setData(data) { Object.assign(this.data, data); } };
    const submission = page.submit.call(context);
    await page.submit.call(context);
    assert.deepEqual(calls, [], '授权登记完成前不提交预约，避免通知先于额度到账');
    assert.deepEqual(categories, [['client', 'bookingEvent']], '一次点击只申请预约成功模板，连点不重复申请');
    resolveAuthorization(outcome);
    await submission;
    assert.deepEqual(calls, ['book', 'redirect'], '拒绝或登记失败不阻断预约');
  }
  console.log('报价预约：场景订阅、等待登记、连点保护和拒绝/登记失败继续预约检查通过');
})().catch(error => { console.error(error); process.exitCode = 1; });
