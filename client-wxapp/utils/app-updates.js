const request = require('./request');

// 重启仅在浏览页面允许；编辑页保留草稿，完成操作回首页后再提醒。
const SAFE_ROUTES = ['pages/client/home/index', 'pages/technician/home/index', 'pages/update-notes/index'];
const EDIT_ROUTES = /(?:create-order|quick-quote|work-edit|homepage-settings|service-forms|shop-management|address-edit|quote-booking|quote-confirm)\/index$/;
function createUpdater(platform, pages, fetchNotices, now = () => Date.now()) {
  let manager, initialized=false, foreground=false, ready=false, failed=false, deferred=false, dialog=false, timer=null;
  let notices=[], requestKey='', requestedAt=0, reminderAt=0, noticeTimer=null;
  const REMINDER_KEY='scheduled_app_update';
  const listeners=new Set();
  function state() {return {ready,failed,supported:!!manager,version:version(),reminderAt};}
  function notify() {listeners.forEach(listener=>listener(state()));}
  function clearReminder() { reminderAt=0;platform.setStorageSync(REMINDER_KEY,null);notify(); }
  function role() { return platform.getStorageSync('role') === 'technician' ? 'technician' : 'client'; }
  function version() { try { return platform.getAccountInfoSync().miniProgram.version || ''; } catch (_) { return ''; } }
  function safe() {
    const stack=pages() || [], top=stack[stack.length-1];
    if (!top || !SAFE_ROUTES.includes(top.route)) return false;
    return !stack.some(page => {
      const data=page.data || {};
      return EDIT_ROUTES.test(page.route || '') || page._dirty || data.saving || data.submitting || data.uploading || data.photoUploading || data.choosingOrigin || data.choosingLocation || data.editingUpdateSchedule;
    });
  }
  function stop() { if(timer)clearTimeout(timer);timer=null; }
  function schedule() {
    stop();
    if(foreground && !deferred && (ready || failed || notices.length || reminderAt)) {
      const delay=reminderAt>now() && !notices.length && !failed ? Math.min(reminderAt-now(),60000) : 4000;
      timer=setTimeout(check,delay);
    }
  }
  function pollNotices() {
    if(noticeTimer)clearTimeout(noticeTimer);
    if(foreground)noticeTimer=setTimeout(()=>{void loadNotices(true);pollNotices();},60000);
  }
  function restart() {
    if (!foreground || !ready || !manager) return false;
    if (!safe()) { platform.showToast({title:'请先完成或保存当前编辑，再返回首页更新',icon:'none'});return false; }
    manager.applyUpdate();return true;
  }
  function check() {
    stop();
    if (!foreground || deferred || dialog) return;
    if (!safe()) return schedule();
    if (ready && (!reminderAt || reminderAt<=now())) {
      if(reminderAt)clearReminder();
      dialog=true;
      platform.showModal({ title:'新版本已准备好',content:'重启小程序即可使用新版。请确认当前内容已保存。',confirmText:'立即重启',cancelText:'稍后更新',
        success:res=>{ if(res.confirm)restart();else deferred=true; },complete:()=>{dialog=false;schedule();} });
      return;
    }
    if(reminderAt && reminderAt<=now() && !ready) {
      clearReminder();failed=false;dialog=true;
      platform.showModal({title:'已到预约更新时间',content:'当前没有可立即使用的新版，当前版本可继续使用。微信后续准备好新版时会再次提醒你确认更新。',showCancel:false,complete:()=>{dialog=false;schedule();}});
      return;
    }
    if (failed) {
      failed=false;dialog=true;
      platform.showModal({title:'新版下载未完成',content:'当前版本仍可使用。请检查网络，稍后关闭并重新进入小程序。',showCancel:false,complete:()=>{dialog=false;schedule();}});
      return;
    }
    const current=version(), targetRole=role();
    const notice=notices.find(n=>n.version===current && n.important && !platform.getStorageSync('release_seen_'+targetRole+'_'+current));
    notices=[];
    if (!notice) return schedule();
    dialog=true;
    platform.showModal({title:'本次更新 · '+notice.version,content:notice.title+'\n'+notice.content.slice(0,240),confirmText:'查看详情',cancelText:'我知道了',
      success:res=>{ platform.setStorageSync('release_seen_'+targetRole+'_'+current,true);if(res.confirm)platform.navigateTo({url:'/pages/update-notes/index'}); },
      complete:()=>{dialog=false;schedule();} });
  }
  async function loadNotices(force=false) {
    const v=version();if(!/^\d+\.\d+\.\d+$/.test(v))return;
    const key=role()+':'+v;
    if(!force && requestKey===key && now()-requestedAt<60000)return;
    requestKey=key;requestedAt=now();
    try { const result=await fetchNotices({role:role(),version:v});if(key!==role()+':'+version())return;notices=Array.isArray(result)?result:[];schedule(); }
    catch(_){requestKey='';}
  }
  return {
    init() {
      if(initialized)return;initialized=true;
      const saved=platform.getStorageSync(REMINDER_KEY);
      if(saved && saved.version===version() && Number.isFinite(saved.at) && saved.at>0)reminderAt=saved.at;
      else if(saved)clearReminder();
      if(typeof platform.getUpdateManager!=='function')return;
      try{manager=platform.getUpdateManager()||null;}catch(_){manager=null;}
      if(!manager||typeof manager.onCheckForUpdate!=='function'){manager=null;return;}
      manager.onCheckForUpdate(()=>{});
      manager.onUpdateReady(()=>{ready=true;failed=false;notify();schedule();});
      manager.onUpdateFailed(()=>{failed=true;notify();schedule();});
    },
    onShow() {foreground=true;this.init();void loadNotices();schedule();pollNotices();},
    onHide() {foreground=false;stop();if(noticeTimer)clearTimeout(noticeTimer);noticeTimer=null;},
    state,
    subscribe(listener) {listeners.add(listener);return ()=>listeners.delete(listener);},
    promptUpdate() { if(!ready){platform.showToast({title:'新版准备完成后会提醒你',icon:'none'});return;}clearReminder();deferred=false;check(); },
    scheduleUpdate(at) {
      if(!manager || !Number.isFinite(at) || at<=now()) {platform.showToast({title:'请选择未来的提醒时间',icon:'none'});return false;}
      reminderAt=at;deferred=false;platform.setStorageSync(REMINDER_KEY,{version:version(),at});notify();schedule();return true;
    },
    cancelSchedule() {clearReminder();deferred=true;stop();},
    check,
  };
}
const updater=createUpdater(wx,()=>getCurrentPages(),params=>request.get('/api/public/releases',params,{needAuth:false,silent:true}));
module.exports={createUpdater,updater};
