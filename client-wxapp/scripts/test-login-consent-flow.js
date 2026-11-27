const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
for (const route of ['login', 'client/login', 'technician/login']) {
  let definition;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../pages', route, 'index.js'), 'utf8'), {
    require: () => ({}), getApp: () => ({}), Page: p => { definition = p; }
  });
  const page = { ...definition, data: { privacyAgreed: false, showConsentDialog: false }, setData(v) { Object.assign(this.data, v); } };
  page.onQuickLoginTap();
  assert.equal(page.data.showConsentDialog, true);
  assert.equal(page.data.privacyAgreed, false);
  page.closeConsentDialog();
  assert.equal(page.data.showConsentDialog, false);
  page.onPrivacyAgreementChange({ detail: { value: ['agree'] } });
  page.onQuickLoginTap();
  assert.equal(page.data.showConsentDialog, false);
  page.openConsentDialog();
  page.continueConsentLogin();
  assert.equal(page.data.showConsentDialog, false);
  page.data.privacyAgreed = false;
  page.openConsentDialog();
  page.continueConsentLogin();
  assert.equal(page.data.showConsentDialog, true);
  const wxml = fs.readFileSync(path.join(__dirname, '../pages', route, 'index.wxml'), 'utf8');
  assert(wxml.includes("open-type=\"{{privacyAgreed ? 'getPhoneNumber' : ''}}\""));
}
console.log('三个登录入口：未同意弹窗、取消、明确勾选及已同意直达授权检查通过');
