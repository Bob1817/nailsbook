const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
let component;
vm.runInNewContext(fs.readFileSync(path.join(root, 'components/action-button/index.js'), 'utf8'), { Component: value => { component = value; } });
for (const state of [{disabled:false,loading:false},{disabled:true,loading:false},{disabled:false,loading:true}]) {
  const events = [];
  component.methods.onTap.call({data:state,triggerEvent:(...args)=>events.push(args)}, {detail:{}});
  assert.equal(events.length, state.disabled || state.loading ? 0 : 1);
}
const template = fs.readFileSync(path.join(root, 'components/action-button/index.wxml'), 'utf8');
assert.match(template, /loading \? loadingLabel : label/);
assert.match(template, /disabled \|\| loading \? 'none'/);
for (const name of ['action-button','filter-trigger','nb-switch']) {
  const css = fs.readFileSync(path.join(root, `components/${name}/index.wxss`), 'utf8');
  assert.match(css, /prefers-reduced-motion/);
  assert.doesNotMatch(css, /transition:\s*all/);
}
console.log('交互标准：按钮可用/加载/禁用行为、加载文字与减少动态效果契约通过');
