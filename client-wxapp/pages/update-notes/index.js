const request=require('../../utils/request');
const {updater}=require('../../utils/app-updates');
Page({
  data:{editingUpdateSchedule:false,reminderAt:0,reminderText:'',scheduleDate:'',scheduleTime:'',today:'',loading:true,failed:false,notices:[],version:'',ready:false,supported:true},
  onLoad(){this._unsubscribe=updater.subscribe(state=>{this.setData({ready:state.ready,supported:state.supported});this.refreshSchedule();});},
  onUnload(){if(this._unsubscribe)this._unsubscribe();},
  onShow(){
    const planned=updater.state().reminderAt;
    const date=new Date(planned>Date.now()?planned:Date.now()+30*60000);
    const day=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    if(!this.data.editingUpdateSchedule)this.setData({today:day(new Date()),scheduleDate:day(date),scheduleTime:String(date.getHours()).padStart(2,'0')+':'+String(date.getMinutes()).padStart(2,'0')});
    this.load();
  },
  refreshSchedule(){const {reminderAt}=updater.state();this.setData({reminderAt,reminderText:reminderAt ? new Date(reminderAt).toLocaleString() : ''});},
  beginScheduleEdit(){this.setData({editingUpdateSchedule:true});},
  discardScheduleEdit(){this.setData({editingUpdateSchedule:false});this.onShow();},
  changeDate(e){this.setData({scheduleDate:e.detail.value,editingUpdateSchedule:true});},
  changeTime(e){this.setData({scheduleTime:e.detail.value,editingUpdateSchedule:true});},
  schedule(){
    const at=new Date(this.data.scheduleDate+'T'+this.data.scheduleTime+':00').getTime();
    if(updater.scheduleUpdate(at)){this.setData({editingUpdateSchedule:false});this.refreshSchedule();wx.showToast({title:'已预约更新提醒',icon:'success'});}
  },
  cancelSchedule(){this.setData({editingUpdateSchedule:false});updater.cancelSchedule();this.refreshSchedule();wx.showToast({title:'已取消提醒',icon:'none'});},
  async load(){
    const state=updater.state();this.refreshSchedule();this.setData({...state,loading:true,failed:false});
    const role=wx.getStorageSync('role')==='technician'?'technician':'client';
    try {const rows=await request.get('/api/public/releases',{role,...(state.version?{version:state.version}:{})},{needAuth:false,silent:true});
      this.setData({loading:false,notices:rows.map(row=>({...row,date:row.publishedAt.slice(0,10)}))});
    }catch(_){this.setData({loading:false,failed:true});}
  },
  update(){updater.promptUpdate();},
});
