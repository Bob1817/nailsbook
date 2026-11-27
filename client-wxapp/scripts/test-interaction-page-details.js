const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
function component(name, wx = {}) {
  let definition;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../components', name, 'index.js'), 'utf8'), {
    Component: value => { definition = value; }, require: () => ({}), wx
  });
  return definition;
}
const picker = component('booking-time-picker');
const changes = [];
const context = {
  data: {serviceDate:'2026-11-20',startTime:'10:00',_ready:true,paused:false,calendarDays:[{dateStr:'2026-11-21'}],calendarYear:2026,calendarMonth:10},
  setData(value){Object.assign(this.data,value);}, _updateCalendar(){}, _refreshTimeSlots(){}, _emitChange(...args){changes.push(args);}
};
picker.methods.onSelectDate.call(context,{currentTarget:{dataset:{date:'2026-11-20'}}});
assert.equal(context.data.startTime,'10:00');
assert.equal(changes.length,0);
picker.methods.onSelectDate.call(context,{currentTarget:{dataset:{date:'2026-11-21'}}});
assert.equal(context.data.startTime,'');
assert.deepEqual(changes[0],['2026-11-21','',false]);
let preview; const notices=[];
const work=component('work-detail-view',{previewImage:options=>{preview=options;},showToast:options=>notices.push(options.title)});
const view={properties:{imageUrls:['one','two']}};
work.methods.previewImage.call(view,{currentTarget:{dataset:{url:'two'}}});
assert.equal(preview.current,'two'); assert.equal(preview.urls.join(','),'one,two');
preview.fail(); assert.equal(notices.length,1);
preview=null;
work.methods.previewImage.call(view,{currentTarget:{dataset:{url:'removed'}}});
assert.equal(preview,null); assert.equal(notices.length,2);
console.log('页面交互：重复日期保留时段、换日清空、图片定位与失败反馈通过');
