const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
function setup(){
 let page,resolve,reject;let saves=0,back=0,alert=0,clear=0,scroll='';const notices=[];
 const wx={showToast:x=>notices.push(x.title),showLoading(){},hideLoading(){},navigateBack(){back++;},enableAlertBeforeUnload(){alert++;},disableAlertBeforeUnload(){clear++;},pageScrollTo:x=>{scroll=x.selector;}};
 const api={client:{addresses:{create:()=>{saves++;return new Promise((a,b)=>{resolve=a;reject=b;});}}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../pages/client/address-edit/index.js'),'utf8'),{Page:x=>{page=x;},require:name=>name.includes('services/api')?api:{coordinates:x=>x.latitude!=null},wx,setTimeout:fn=>{fn();return 1;},clearTimeout(){}});
 page={...page,data:JSON.parse(JSON.stringify(page.data)),setData:x=>Object.assign(page.data,x)};page.onLoad({});
 return {page,resolve:x=>resolve(x),reject:x=>reject(x),state:()=>({saves,back,alert,clear,scroll,notices})};
}
(async()=>{
 const x=setup(),p=x.page;
 p.onInput({currentTarget:{dataset:{field:'contactName'}},detail:{value:'客户'}});
 assert.equal(x.state().alert,1);
 assert.equal(p.validate(),false);assert.equal(x.state().scroll,'#field-contactPhone');assert(p.data.errors.contactPhone);
 Object.assign(p.data,{contactPhone:'13800000000',province:'浙江',city:'杭州',detailAddress:'测试地址',latitude:30,longitude:120});
 const failed=p.handleSubmit();await p.handleSubmit();assert.equal(x.state().saves,1);
 x.reject(Error('网络异常'));await failed;assert.equal(p.data.contactName,'客户');assert.equal(p.data.submitting,false);
 const saved=p.handleSubmit();p.onHide();x.resolve({id:1});await saved;
 assert.equal(x.state().back,0);assert.equal(x.state().clear,1);
 p.onShow();assert.equal(x.state().back,1);await p.handleSubmit();assert.equal(x.state().saves,2);
 const y=setup();Object.assign(y.page.data,p.data,{submitting:false});const pending=y.page.handleSubmit();y.page.onHide();y.reject(Error('后台保存失败'));await pending;y.page.onShow();assert.equal(y.page.data.submitting,false);assert(y.state().notices.includes('后台保存失败'));
 console.log('地址表单：退出保护、字段定位、失败保留、重复保存拦截及后台结果恢复通过');
})().catch(e=>{console.error(e);process.exitCode=1;});
