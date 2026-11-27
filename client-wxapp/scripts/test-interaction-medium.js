const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
function load(file,extras={}){let definition;vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),{Component:x=>{definition=x;},Page:x=>{definition=x;},require:()=>({}),wx:{},setTimeout,clearTimeout,...extras});return definition;}
const card=load('components/work-card/index.js');const image={data:{imageError:true,imageLoaded:true},setData(x){Object.assign(this.data,x);}};card.methods.retryImage.call(image);assert.equal(image.data.imageError,false);assert.equal(image.data.imageLoaded,false);
let timers=new Map(),id=0;const cal=load('components/rest-day-calendar/index.js',{setTimeout:fn=>{timers.set(++id,fn);return id;},clearTimeout:id=>timers.delete(id)});
const events=[];const c={...cal.methods,data:{...cal.data,value:['2026-12-01'],show:true},setData(x){Object.assign(this.data,x);},triggerEvent:(...x)=>events.push(x)};
cal.observers.show.call(c,true);c.data.selected.push('2026-12-02');c.onClose();assert.equal(events[0][0],'close');assert.equal(c.data.value.length,1,'cancel never writes parent selection');
c.data.show=false;cal.observers.show.call(c,false);assert.equal(c.data.closing,true);c.onConfirm();assert.equal(events.length,1);
c.data.show=true;cal.observers.show.call(c,true);assert.equal(timers.size,0,'reopen cancels pending removal');assert.equal(c.data.selected.length,1);assert.equal(c.data.rendered,true);
for(const role of ['client','technician']){
 const scrolls=[];const page=load(`pages/${role}/works/index.js`,{wx:{pageScrollTo:x=>scrolls.push(x.scrollTop),getStorageSync:()=>null}});
 const p={...page,data:{...page.data,hasLoaded:true},loadWorks(){},setData(x){Object.assign(this.data,x);},applyFilter(){}};
 p.onPageScroll({scrollTop:820});p.onHide();p.onShow();assert.deepEqual(scrolls,[820]);
 if(role==='client'){p.data.targetTechId='7';p.data.keyword='红';p.clearFilters();assert.equal(p.data.keyword,'');assert.equal(p.data.targetTechId,'7','clear filters retains artist scope');}
}
console.log('中优先级交互：图片重试、弹层取消与重开、列表位置恢复和筛选边界通过');
