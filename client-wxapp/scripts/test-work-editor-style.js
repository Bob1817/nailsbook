const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = path.join(__dirname, '../pages/technician/work-edit');
const wxml = fs.readFileSync(path.join(base, 'index.wxml'), 'utf8');
const wxss = fs.readFileSync(path.join(base, 'index.wxss'), 'utf8');
const controls = [...wxml.matchAll(/<form-field\b[^>]*>/g)];
assert(controls.length >= 6);
for (const [control] of controls) assert(control.includes('outlined'));
assert(!/<(?:input|textarea)\b/.test(wxml), '编辑页输入统一使用 form-field');
assert.equal(JSON.parse(fs.readFileSync(path.join(base, 'index.json'), 'utf8')).usingComponents['form-field'], '/components/form-field/index');
assert(wxml.includes('class="btn-save booking-action"'));
assert(wxml.includes('class="grant-remove semantic-danger booking-action"'));
assert(wxss.includes("@import '../../../styles/booking-actions.wxss'"));
assert(/\.input\s*\{[^}]*height: var\(--input-height\);[^}]*min-height: 44px/s.test(wxss));
assert(/\.picker-field\s*\{[^}]*var\(--input-height\)[^}]*var\(--input-radius\)/s.test(wxss));
for (const name of ['img-remove', 'service-stepper-button']) {
  assert(new RegExp(`\\.${name}\\s*\\{[^}]*width:\\s*44px;[^}]*height:\\s*44px`, 's').test(wxss));
}
assert(wxml.includes('aria-label="移除第{{index + 1}}张作品图片"'));
assert(wxss.includes('env(safe-area-inset-bottom)'));
const editJs = fs.readFileSync(path.join(base, 'index.js'), 'utf8');
assert(!/canComment:\s*(?:true|grant\.canComment)/.test(editJs), '作品上传页不应再保留或开启评论权限');
assert(wxml.indexOf('作品介绍') < wxml.indexOf('class="more-content"'), '作品介绍、设计思路等详情字段应直接展示于主流程而非折叠在更多设置中');
console.log('作品编辑表单、按钮、图片移除与步进触控契约通过（视觉验收另记）');

let field;
global.Component = definition => { field = definition; };
require('../components/form-field/index');
delete global.Component;
const events = [];
const instance = { data: { focused: false }, setData(patch) { Object.assign(this.data, patch); }, triggerEvent(name, detail) { events.push({ name, detail }); } };
field.methods.onFocus.call(instance, { detail: { height: 280 } });
assert.equal(instance.data.focused, true);
field.methods.onInput.call(instance, { detail: { value: '新设计说明' } });
assert.deepEqual(events[1], { name: 'input', detail: { value: '新设计说明' } });
field.methods.onBlur.call(instance, { detail: { value: '新设计说明' } });
assert.equal(instance.data.focused, false);
console.log('PASS shared form field focus, blur and input forwarding');
