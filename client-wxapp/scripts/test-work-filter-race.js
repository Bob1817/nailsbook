const assert=require('node:assert/strict');
const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
function setup(role){
  const pending=[];const list=()=>{const request=deferred();pending.push(request);return request.promise;};let definition;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,`../pages/${role}/works/index.js`),'utf8'),{
    Page:value=>{definition=value;},wx:{getStorageSync:()=>({})},console,
    require:name=>name.includes('services/api')?{client:{works:{list},likes:{list:async()=>[]}},technician:{works:{list}}}:name.includes('normalize-work')?{normalizeWork:value=>value}:name.includes('waterfall')?{getLayout:()=>({}),buildColumns:()=>[]}:{}
  });
  const page={...definition,data:JSON.parse(JSON.stringify(definition.data)),setData(value){Object.assign(this.data,value);}};
  return {page,pending};
}
(async()=>{
  for(const role of ['client','technician']){
    const {page,pending}=setup(role);
    const first=page.loadWorks();const latest=page.loadWorks();
    pending[1].resolve([{id:2,title:'新作品',tags:[],createdAt:'2026-11-10'}]);await latest;
    pending[0].resolve([{id:1,title:'旧作品',tags:[],createdAt:'2026-11-09'}]);await first;
    assert.equal(page.data.works[0].id,2,role+' stale success');
    assert.equal(page.data.hasLoaded,true);
    const refreshFailure=page.loadWorks();pending[2].reject(Error('refresh failure'));await refreshFailure;
    assert.equal(page.data.works[0].id,2,role+' preserves content on failure');
    assert.equal(page.data.hasLoaded,true);
    pending.splice(2,1);
    const failed=page.loadWorks();const next=page.loadWorks();
    pending[2].reject(Error('old failure'));await failed;
    assert.equal(page.data.loading,true);assert.equal(page.data.loadFailed,false);
    page.onUnload();const snapshot=JSON.stringify(page.data);
    pending[3].resolve([]);await next;assert.equal(JSON.stringify(page.data),snapshot);
  }
  const {page}=setup('client');page.data.works=[{id:1,likeCount:2},{id:2,likeCount:9}];page.data.sortBy='likes';
  page.data.sortDirs.likes='desc';page.sortWorks();assert.equal(page.data.works[0].id,2);
  page.data.sortDirs.likes='asc';page.sortWorks();assert.equal(page.data.works[0].id,1);
  console.log('作品筛选：升降序、旧成功/失败隔离及离页保护通过');
})().catch(error=>{console.error(error);process.exitCode=1;});
