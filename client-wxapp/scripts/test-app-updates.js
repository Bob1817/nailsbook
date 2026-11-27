const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let factory;
const source=fs.readFileSync(require('node:path').join(__dirname,'../utils/app-updates.js'),'utf8');
const mod={exports:{}};
vm.runInNewContext(source,{module:mod,require:()=>({}),wx:{},getCurrentPages:()=>[],setTimeout:()=>1,clearTimeout(){}});
factory=mod.exports.createUpdater;
function setup(clock=()=>Date.now()){
 const store={},handlers={},modals=[],nav=[],applied=[],requests=[];let stack=[{route:'pages/client/home/index',data:{}}];
 const wx={getStorageSync:k=>store[k],setStorageSync:(k,v)=>store[k]=v,getAccountInfoSync:()=>({miniProgram:{version:'1.2.0'}}),
 getUpdateManager:()=>({onCheckForUpdate:f=>handlers.check=f,onUpdateReady:f=>handlers.ready=f,onUpdateFailed:f=>handlers.failed=f,applyUpdate:()=>applied.push(true)}),
 showModal:o=>modals.push(o),showToast(){},navigateTo:o=>nav.push(o)};
 let records=[];
 const updater=factory(wx,()=>stack,async params=>{requests.push(params);return records;},clock);
 return {wx,store,handlers,modals,nav,applied,requests,updater,setStack:s=>stack=s,setRecords:r=>records=r};
}
(async()=>{
 const s=setup();s.updater.init();s.updater.init();s.updater.onShow();s.handlers.ready();
 s.setStack([{route:'pages/technician/quick-quote/index',data:{}}]);s.updater.check();assert.equal(s.modals.length,0,'填写报价时延后');
 s.setStack([{route:'pages/client/home/index',data:{submitting:true}}]);s.updater.check();assert.equal(s.modals.length,0,'提交时不能弹窗');
 s.setStack([{route:'pages/client/home/index',data:{}}]);s.updater.check();assert.equal(s.modals.length,1);
 s.modals[0].success({confirm:false});s.modals[0].complete();s.updater.check();assert.equal(s.modals.length,1,'稍后后本次会话不重复');
 const r=setup();r.updater.onShow();r.handlers.ready();r.updater.check();r.modals[0].success({confirm:true});assert.equal(r.applied.length,1,'确认后才重启');
 const h=setup();h.updater.onShow();h.updater.onHide();h.handlers.ready();h.updater.check();assert.equal(h.modals.length,0,'后台不弹窗');
 const n=setup();n.setRecords([{id:1,version:'1.2.0',title:'新版',content:'更新内容',important:true}]);n.updater.onShow();await new Promise(setImmediate);n.updater.check();assert.equal(n.modals.length,1);
 n.modals[0].success({confirm:false});n.modals[0].complete();n.updater.check();assert.equal(n.modals.length,1,'公告每个角色只提醒一次');
 n.store.role='technician';n.updater.onHide();n.updater.onShow();await new Promise(setImmediate);n.updater.check();
 assert.equal(n.requests[n.requests.length-1].role,'technician','切换身份按角色重新请求');
 assert.equal(n.modals.length,2,'美甲师和客户的公告已读状态分离');
 const future=setup();future.setRecords([{id:2,version:'2.0.0',title:'未来版本',content:'未来',important:true}]);future.updater.onShow();await new Promise(setImmediate);future.updater.check();assert.equal(future.modals.length,0,'未来版本不能提示已更新');
 const repeat=setup();repeat.updater.onShow();repeat.handlers.ready();repeat.handlers.ready();repeat.updater.check();repeat.updater.check();assert.equal(repeat.modals.length,1,'更新事件重复触发不叠加弹窗');
 let instant=1000;
 const planned=setup(()=>instant);planned.updater.onShow();planned.handlers.ready();
 assert.equal(planned.updater.scheduleUpdate(2000),true);planned.updater.check();assert.equal(planned.modals.length,0,'预约时间前不能弹更新');
 instant=1999;planned.updater.check();assert.equal(planned.modals.length,0);
 instant=2000;planned.setStack([{route:'pages/update-notes/index',data:{editingUpdateSchedule:true}}]);planned.updater.check();assert.equal(planned.modals.length,0,'修改预约时间期间不打断');
 planned.setStack([{route:'pages/update-notes/index',data:{}}]);planned.updater.check();assert.equal(planned.modals.length,1,'到点提示确认');assert.equal(planned.applied.length,0,'到点不能自动重启');
 planned.modals[0].success({confirm:true});assert.equal(planned.applied.length,1);
 const waiting=setup(()=>instant);waiting.updater.onShow();waiting.updater.scheduleUpdate(3000);instant=3000;waiting.updater.check();
 assert.equal(waiting.modals[0].title,'已到预约更新时间');assert.equal(waiting.applied.length,0,'未下载新版不能重启');
 assert.equal(waiting.updater.state().reminderAt,0);
 instant=4000;const cancelled=setup(()=>instant);cancelled.updater.onShow();cancelled.handlers.ready();cancelled.updater.scheduleUpdate(5000);cancelled.updater.cancelSchedule();
 instant=5000;cancelled.updater.check();assert.equal(cancelled.modals.length,0,'取消后不再到点提示');assert.equal(cancelled.store.scheduled_app_update,null);
 const persistent=setup(()=>instant);persistent.updater.onShow();persistent.updater.scheduleUpdate(6000);
 const restored=factory(persistent.wx,()=>[{route:'pages/client/home/index',data:{}}],async()=>[],()=>instant);restored.onShow();assert.equal(restored.state().reminderAt,6000,'重启保留预约时间');
 persistent.wx.getAccountInfoSync=()=>({miniProgram:{version:'1.3.0'}});
 const updated=factory(persistent.wx,()=>[],async()=>[],()=>instant);updated.init();assert.equal(updated.state().reminderAt,0,'升级后清除旧版预约');
 const unsupported=factory({...n.wx,getUpdateManager:undefined},()=>[],async()=>[]);unsupported.init();assert.equal(unsupported.state().supported,false);
 const singlePageMode=factory({...n.wx,getUpdateManager:()=>undefined},()=>[],async()=>[]);singlePageMode.init();assert.equal(singlePageMode.state().supported,false);
 const f=setup();f.updater.onShow();f.handlers.failed();f.updater.check();assert.equal(f.modals.length,1);f.modals[0].complete();f.updater.check();assert.equal(f.modals.length,1,'失败只提醒一次');
 console.log('更新延后、提交保护、确认重启、后台保护、公告已读与兼容检查通过');
})().catch(e=>{console.error(e);process.exitCode=1});
