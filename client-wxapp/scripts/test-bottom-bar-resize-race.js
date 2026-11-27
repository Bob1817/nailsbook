const assert = require('node:assert/strict');
let definition;
global.Component = value => { definition = value; };
require('../components/bottom-action-bar/index');
let tick;
let measureCallback;
global.wx = { nextTick: callback => { tick = callback; } };
const instance = {
  _mounted: true,
  data: { fixed: true, keyboardVisible: false, height: 76 },
  setData(value) { Object.assign(this.data, value); },
  createSelectorQuery() {
    return { select() { return this; }, boundingClientRect(callback) { measureCallback = callback; return this; }, exec() {} };
  },
  ...definition.methods
};
instance.measure();
tick();
instance.data.keyboardVisible = true;
measureCallback({ height: 12 });
assert.equal(instance.data.height, 76, '键盘弹出后旧测量结果不得覆盖占位高度');
instance.data.keyboardVisible = false;
definition.pageLifetimes.resize.call(instance);
tick();
measureCallback({ height: 92 });
assert.equal(instance.data.height, 92, '键盘收起或窗口变化后重新测量底栏');
delete global.wx;
delete global.Component;
console.log('PASS bottom bar resize/keyboard measurement race');
