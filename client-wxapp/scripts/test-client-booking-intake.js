const assert = require('node:assert/strict');
const {normalizeBindings}=require('../pages/client/utils/client-bindings');
const normalize=technician=>normalizeBindings([{technician:{id:7,...technician}}])[0];
for(const status of ['active','resting','busy','off_work']) {
  const item=normalize({status,acceptingBookings:true});
  assert.equal(item.canBook,true,`${status} 不能代替接单开关禁用入口`);
}
assert.equal(normalize({status:'active',bookingReady:false}).canBook,true,'时段与配置就绪度不应用来禁用卡片入口');
assert.equal(normalize({status:'active',acceptingBookings:false}).canBook,false);
assert.equal(normalize({status:'inactive'}).canBook,false,'关闭接单时不得预约');
assert.equal(normalize({status:'inactive'}).statusLabel,'暂停接单');
for(const status of ['disabled','deleted','banned']) assert.equal(normalize({status,acceptingBookings:true}).canBook,false,'不可用账号不得预约');
console.log('接单开关、工作状态和预约入口分离检查通过');
