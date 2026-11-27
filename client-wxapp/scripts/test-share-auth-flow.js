const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
function load(file, {role='',token='',storage={},api={}}={}) {
  let definition; const routes=[],modals=[];
  const app={globalData:{role,token},getTokenExpiresAt:()=>0,setLogin(role,token,userInfo){Object.assign(this.globalData,{role,token,userInfo});}};
  const wx={getStorageSync:k=>storage[k],setStorageSync:(k,v)=>storage[k]=v,removeStorageSync:k=>delete storage[k],navigateTo:o=>routes.push(o.url),redirectTo:o=>routes.push(o.url),reLaunch:o=>routes.push(o.url),showModal:o=>modals.push(o),showLoading(){},hideLoading(){},showToast(){},showShareMenu(){},hideShareMenu(){}};
  global.wx=wx;global.getApp=()=>app;
  const absolute=path.join(__dirname,'..',file); const local=createRequire(absolute);
  vm.runInNewContext(fs.readFileSync(absolute,'utf8'),{Page:p=>definition=p,wx,getApp:()=>app,console,getCurrentPages:()=>[],setTimeout,clearTimeout,
    require:n=>n.includes('services/api')?api:n.includes('conversion-tracking')?{trackConversion(){}}:local(n)});
  return {page:{...definition,data:{...definition.data},setData(v){Object.assign(this.data,v);}},app,wx,routes,modals,storage};
}
(async()=>{
  const flow=require('../utils/share-auth-flow');
  let x=load('pages/login/index.js',{storage:{post_auth_redirect:'old'}});
  x.page.redirect='/pages/client/artist-home/index?id=7&book=1&invite=KEEP';x.page.skipToGuestExplore();
  assert.equal(x.routes[0],'/pages/client/artist-home/index?id=7&invite=KEEP');assert.equal(x.storage.post_auth_redirect,undefined);
  assert.equal(flow.browsingPath('/pages/client/quote-booking/index?token=keep&autoAccept=1'),'/pages/client/quote-confirm/index?token=keep');
  assert.equal(flow.browsingPath('/pages/client/chat-detail/index?techId=7'),'/pages/client/home/index');
  x.storage.post_auth_redirect='stale';x.page.onUnload();assert.equal(x.storage.post_auth_redirect,undefined);
  x.storage.post_auth_redirect='register';x.page._authForwarding=true;x.page.onUnload();assert.equal(x.storage.post_auth_redirect,'register');
  x.page.onShow();x.page.onUnload();assert.equal(x.storage.post_auth_redirect,undefined);
  let bindings=0;
  x=load('pages/login/index.js',{api:{client:{profile:{bindQuickBooking:async()=>{bindings++;throw Error('expired');}}}}});
  x.page.quickBookingTechId=7;x.page.redirect='/pages/client/artist-home/index?id=7&book=1';
  await x.page._afterAuth({role:'client',accessToken:'test',client:{id:1,nickname:'测试',avatarUrl:'/a'},technicians:[]},'client');
  assert.equal(bindings,0);assert.equal(x.app.globalData.role,'client');assert.ok(x.routes[0].includes('artist-home'));
  flow.cacheBindings({technicians:[{id:7,isDefault:true},{id:8}]});assert.equal(x.storage.defaultTechId,7);
  flow.cacheBindings({technicians:[{id:8,isDefault:true}]});assert.equal(x.storage.defaultTechId,8);
  const target='/pages/client/artist-home/index?id=7';flow.rememberAction(target,'favorite');
  assert.equal(flow.consumeAction(target),'favorite');assert.equal(flow.consumeAction(target),'');
  flow.rememberAction(target,'comment');x.storage.share_auth_action.expiresAt=1;assert.equal(flow.consumeAction(target),'');
  flow.rememberAction(target,'view_wechat');flow.cancelLogin(target);assert.equal(flow.consumeAction(target),'');

  x=load('pages/client/quote-confirm/index.js',{role:'technician',token:'test',storage:{role:'technician'}});
  x.page.token='a'.repeat(48);await x.page.accept();assert.equal(x.routes.length,0);assert.equal(x.modals[0].title,'当前为美甲师账号');
  const quote={id:1,technicianId:7,status:'accepted_pending_schedule',clientUserId:99,lines:[],serviceType:'到店美甲',isMine:false,canSchedule:false};
  x=load('pages/client/quote-booking/index.js',{role:'client',token:'test',storage:{role:'client'},api:{client:{bookingQuotes:{detail:async()=>quote}}}});
  x.page.token='a'.repeat(48);await x.page.load();assert.ok(x.page.data.error.includes('不可预约'));assert.equal(x.page.data.quote,null);
  x=load('pages/client/quote-confirm/index.js',{api:{public:{bookingQuotes:{detail:async()=>({...quote,status:'booked'})}}}});
  x.page.token='a'.repeat(48);x.page.justBooked=true;x.page.loadCover=()=>{};await x.page.load();assert.equal(x.page.data.isInvalid,true);
  x=load('pages/client/quote-confirm/index.js',{api:{public:{bookingQuotes:{decline:async()=>({saved:true,status:'viewed'})}}}});
  x.page.token='a'.repeat(48);await x.page.selectReason({currentTarget:{dataset:{reason:'最近没空'}}});
  assert.equal(x.page.data.isInvalid,false);assert.equal(x.page.data.feedbackSent,true);assert.equal(x.page.data['quote.status'],undefined);
  x=load('pages/client/public-work/index.js',{storage:{}});x.page._techId=7;x.page.shareToken='private-token';x.page.shareChannel='wechat_share';
  x.page.loginToViewWechat();assert.ok(decodeURIComponent(x.routes[0]).includes('shareToken=private-token'));
  console.log('分享登录流程：取消清理、角色拦截、登录不绑定、默认关系同步、一次性动作、报价归属与暂缓反馈通过');
})().catch(error=>{console.error(error);process.exitCode=1;});
