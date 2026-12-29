'use strict';
// Two independent browser contexts and an in-memory API contract. No real network or credentials.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {blank,validate}=require('../src/engine.js');
const files=['content','year','quarter1','quarter2','quarter3','quarter4','engine','merge','art','labs','storage','ui','record','guides','learn','examples','seminars','annual','app'];
const app=new vm.Script("'use strict';const DEFAULT_NAME='', GUIDES=[];\n"+files.map(f=>
 fs.readFileSync(path.join(__dirname,'../src/'+f+'.js'),'utf8')).join('\n;\n'));
const DB='cyber-academy:v1';
const copy=x=>JSON.parse(JSON.stringify(x));
const tick=()=>new Promise(resolve=>setImmediate(resolve));

class Element {
 constructor(){
  this.listeners={};this.children=new Map();this.elements={};this.classList={remove(){},toggle(){}};
  this.innerHTML='';this.textContent='';this.isConnected=true;this.open=false;
 }
 querySelector(selector){
  if(!this.children.has(selector))this.children.set(selector,new Element());
  return this.children.get(selector);
 }
 addEventListener(event,fn){(this.listeners[event]??=[]).push(fn)}
 async fire(type,target=this){
  for(const handler of this.listeners[type]||[])await handler({target,preventDefault(){}});
 }
 showModal(){this.open=true}
 close(){this.open=false;this.onclose?.()}
 replaceChildren(){this.innerHTML='';this.children.clear()}
 reset(){this.elements={}}
 focus(){}
 append(){}
 click(){}
 remove(){}
 closest(){return null}
}
function fixture(initial=null){
 const backend={profile:{id:'student-1',revision:0,state:initial},calls:[],archives:new Map()};
 backend.fetch=async(url,options)=>{
  const {headers,method}=options,body=options.body?JSON.parse(options.body):null;
  assert.equal(options.credentials,'same-origin');
  assert.equal(options.redirect,'error');
  assert.equal(headers['X-Academy'],'1');
  const call={url,method,headers,body};
  backend.calls.push(call);
  const reply=(data,status=200)=>({ok:status<400,status,json:async()=>copy(data)});
  if(backend.hook){
   const result=await backend.hook(call,reply);
   if(result)return result;
  }
  const p=backend.profile;
  if(url==='/api/login'){backend.logged=true;return reply(p)}
  if(!backend.logged)return reply({},401);
  if(headers['X-Academy-Profile']&&headers['X-Academy-Profile']!==p.id)return reply({},403);
  if(url==='/api/progress'&&method==='GET')return reply(p);
  if(url==='/api/progress'&&method==='PUT'){
   if(body.id!==p.id)return reply({},403);
   if(body.revision!==p.revision)return reply({},409);
   validate(body.state);
   if(body.source)backend.archives.set(p.revision,{state:p.state,source:validate(body.source)});
   p.state=body.state;
   return reply({revision:++p.revision});
  }
  if(url==='/api/backups')return reply({backups:[...backend.archives.keys()].map(revision=>({revision,created:Date.UTC(2027,0,1)}))});
  if(url.startsWith('/api/backups/'))return reply(backend.archives.get(Number(url.split('/').at(-1))));
  if(url==='/api/mcp/revoke'&&method==='POST')return reply({});
  throw Error('Unexpected route '+url);
 };
 return backend;
}
async function boot(backend,old=null,mode='supabase'){
 const document=new Element(),window=new Element(),storage=new Map();
 if(old)storage.set(DB,JSON.stringify(old));
 const node=s=>document.querySelector(s);
 document.body=new Element();
 document.createElement=()=>new Element();
 document.getElementById=id=>node('#'+id);
 const modal=node('.rec-import');
 node('meta[name="academy-server"]').content=mode;
 window.scrollTo=()=>{};
 let timer,download;
 window.setInterval=(fn,ms)=>{assert.equal(ms,45000);timer=fn};
 class FileURL extends URL {
  static createObjectURL(blob){download=blob;return 'blob:fixture'}
  static revokeObjectURL(){}
 }
 const localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
 const context=vm.createContext({document,window,localStorage,fetch:backend.fetch,URL:FileURL,Blob,crypto,TextEncoder,AbortSignal,
  setTimeout:fn=>fn(),clearTimeout(){},location:{reload:()=>{}}},{codeGeneration:{strings:false,wasm:false}});
 await app.runInContext(context,{timeout:3000});
 const run=script=>vm.runInContext(script,context);
 async function click(action,record=false){
  const el=new Element();
  el.dataset=record?{record:action}:{do:action};
  el.closest=s=>s===(record?'[data-record]':'button[data-do]')?el:null;
  await document.fire('click',el);
 }
 async function login(){
  await click('go:profile');
  const form=new Element();
  form.id='loginForm';
  form.elements={email:{value:' user@example.invalid '},password:{value:' spaced test '},key:{value:' test fixture '}};
  await document.fire('submit',form);
  assert.deepEqual(form.elements,{});
 }
 async function file(snapshot){
  const input=node('#rec-file');
  input.id='rec-file';input.files=[{name:'<img>.json',size:1234,text:async()=>JSON.stringify(snapshot)}];
  await document.fire('change',input);
 }
 return {window,document,storage,node,run,click,login,modal,file,record:k=>click(k,true),snapshot:()=>copy(run('state')),
  timer:()=>timer?.(),download:async()=>JSON.parse(await download.text()),
  action:key=>modal.querySelector('[data-record="'+key+'"]').onclick(),view:()=>node('#page').innerHTML};
}

test('автономная версия не делает запросов, локальный сервер принимает только ключ',async()=>{
 const api=fixture();
 const offline=await boot(api,null,'0');
 await offline.click('go:profile');
 assert.doesNotMatch(offline.view(),/loginForm/);
 assert.equal(api.calls.length,0);
 const local=await boot(api,null,'1');
 await local.login();
 assert.deepEqual(api.calls.at(-1).body,{key:'test fixture'});
 await local.click('go:profile');
 assert.match(local.view(),/Отозвать доступ ChatGPT/);
 assert.doesNotMatch(offline.view(),/Отозвать доступ/);
});

test('Supabase получает только учётные данные при входе, перенос требует подтверждения и оставляет обе копии',async()=>{
 const old={...blank(),diag:[0,1,2],days:['2027-01-02']};
 const prior={...blank(),diag:[1,2],days:['2027-01-03']};
 const api=fixture(prior),a=await boot(api,old);
 await a.click('go:profile');
 assert.match(a.view(),/name="email"/);
 assert.match(a.view(),/name="password"/);
 await a.login();
 assert.deepEqual(api.calls.at(-1).body,{email:'user@example.invalid',password:' spaced test '});
 assert.deepEqual(a.snapshot(),prior);
 assert.match(a.view(),/Из этого браузера/);
 await a.record('browser');
 assert.match(a.modal.innerHTML,/Ответы различаются/);
 a.action('cancel');
 assert.equal(api.profile.revision,0);
 await a.record('browser');
 await a.action('apply');
 assert.deepEqual(api.archives.get(0),{state:prior,source:old});
 assert.deepEqual(a.snapshot().days,['2027-01-02','2027-01-03']);
 assert.deepEqual(a.snapshot(),api.profile.state);
 assert.deepEqual([...a.storage.entries()],[[DB,JSON.stringify(old)]]);
 await a.record('archives');
 assert.match(a.modal.innerHTML,/servercopy-0/);
 await a.record('servercopy-0');
 assert.deepEqual(await a.download(),prior);
 await a.record('sourcecopy-0');
 assert.deepEqual(await a.download(),old);
});

test('JSON с другой площадки проверяется, имя экранируется, пустой профиль получает все данные',async()=>{
 const api=fixture();api.logged=true;
 const a=await boot(api),source={...blank(),hours:4,diag:[0,1,2]};
 await a.click('go:progress');
 await a.file({...source,version:2});
 assert.equal(a.modal.open,false);
 await a.file(source);
 assert.doesNotMatch(a.modal.innerHTML,/<img>/);
 assert.match(a.modal.innerHTML,/&lt;img&gt;/);
 await a.action('apply');
 assert.deepEqual(api.profile.state,source);
 assert.deepEqual(api.archives.get(0),{state:null,source});
 assert.equal(a.storage.size,0);
});

test('обновления между сеансами, конфликт офлайн-версий и повторное объединение',async()=>{
 const api=fixture();api.logged=true;
 const a=await boot(api),b=await boot(api);
 await a.record('load-4');await tick();
 await b.timer();
 assert.equal(b.snapshot().hours,4);
 await a.record('load-10');await tick();
 await b.click('go:progress');
 await b.record('load-4');await tick();
 assert.equal(b.run('conflict'),'revision');
 assert.equal(b.run('dirty'),true);
 assert.equal(api.profile.state.hours,10);
 await b.record('compare');
 assert.match(b.modal.innerHTML,/Расписание различается/);
 await b.action('apply');
 assert.equal(b.run('dirty'),false);
 assert.equal(api.profile.state.hours,4);
 assert.equal(api.archives.get(2).state.hours,10);
 assert.equal(api.archives.get(2).source.hours,4);
 await a.window.fire('focus');
 assert.equal(a.snapshot().hours,4);
});

test('смена владельца при сравнении или отзыве блокирует запись в чужой профиль',async()=>{
 const api=fixture();api.logged=true;
 const old={...blank(),hours:10};
 const a=await boot(api,old);
 await a.click('go:progress');
 await a.record('browser');
 api.profile={id:'student-2',revision:0,state:null};
 await a.action('apply');
 assert.equal(a.run('conflict'),'session');
 assert.equal(api.profile.state,null);
 assert.equal(api.archives.size,0);
 assert.equal(a.storage.get(DB),JSON.stringify(old));
 await a.record('load-4');await tick();
 assert.equal(api.profile.state,null);
 const b=await boot(api);
 await b.click('go:profile');
 await b.click('revoke');
 assert.equal(b.node('#modal').open,true);
 api.profile={id:'student-3',revision:0,state:null};
 await b.click('confirmRevoke');
 assert.equal(b.run('conflict'),'session');
 assert.doesNotMatch(b.node('#notice').textContent,/отозван/);
 assert.equal(api.calls.at(-1).headers['X-Academy-Profile'],'student-2');
});

test('отзыв доступа выполняется только после подтверждения',async()=>{
 const api=fixture();api.logged=true;
 const a=await boot(api);
 await a.click('go:profile');
 assert.match(a.view(),/Отозвать доступ ChatGPT/);
 await a.click('revoke');
 assert.equal(api.calls.length,1);
 await a.click('confirmRevoke');
 const call=api.calls.at(-1);
 assert.equal(call.url,'/api/mcp/revoke');
 assert.equal(call.method,'POST');
 assert.deepEqual(call.body,{});
 assert.match(a.node('#notice').textContent,/отозван/);
});

test('изменение на другом устройстве после предварительного просмотра не затирается',async()=>{
 const api=fixture();api.logged=true;
 const a=await boot(api),b=await boot(api);
 await a.click('go:progress');
 await a.file({...blank(),hours:4});
 await b.record('load-10');await tick();
 await a.action('apply');
 assert.equal(api.profile.state.hours,10);
 assert.equal(api.archives.size,0);
 assert.equal(a.snapshot().hours,6);
 assert.match(a.node('#rec-message').textContent,/изменилась/);
 await a.timer();
 assert.equal(a.snapshot().hours,10);
});

test('потеря соединения при переносе не подменяет активный прогресс',async()=>{
 const initial={...blank(),diag:[1,2,3]};
 const api=fixture(initial);api.logged=true;
 const a=await boot(api);
 await a.click('go:progress');
 await a.file({...blank(),hours:4});
 api.hook=async({method})=>{if(method==='PUT')throw Error('disconnected')};
 await a.action('apply');
 assert.deepEqual(api.profile.state,initial);
 assert.deepEqual(a.snapshot(),initial);
 assert.equal(api.archives.size,0);
 assert.equal(a.run('transferring'),false);
 assert.match(a.node('#rec-message').textContent,/не подтверждено/);
});

test('редактирование во время отправки сохраняется следующей версией без потери',async()=>{
 const api=fixture();api.logged=true;
 const a=await boot(api);
 let release;
 api.hook=({method})=>{
  if(method==='PUT'&&!release)return new Promise(resolve=>{release=resolve});
 };
 await a.record('load-4');await tick();
 await a.record('load-10');await tick();
 assert.equal(a.run('dirty'),true);
 assert.equal(api.profile.revision,0);
 release();await tick();
 assert.equal(api.profile.revision,2);
 assert.equal(api.profile.state.hours,10);
 assert.equal(a.run('dirty'),false);
 assert.deepEqual(api.calls.filter(c=>c.method==='PUT').map(c=>c.body.revision),[0,1]);
});

test('запоздалая проверка не подменит состояние, изменённое во время чтения',async()=>{
 const api=fixture();api.logged=true;
 const a=await boot(api);
 let release;
 api.hook=({method},reply)=>{
  if(method==='GET')return new Promise(resolve=>{release=()=>resolve(reply({id:api.profile.id,revision:3,state:{...blank(),hours:4}}))});
 };
 const pending=a.timer();
 await a.record('load-10');await tick();
 assert.equal(api.profile.state.hours,10);
 release();await pending;
 assert.equal(a.snapshot().hours,10);
 assert.equal(a.run('account.revision'),1);
});

test('после истечения сессии подтверждённая серверная копия скрывается, локальная остаётся прежней',async()=>{
 const prior={...blank(),diag:[0,1,2]},old={...blank(),hours:4};
 const api=fixture(prior);api.logged=true;
 const a=await boot(api,old);
 assert.deepEqual(a.snapshot(),prior);
 api.logged=false;
 await a.timer();
 assert.equal(a.run('account'),null);
 assert.deepEqual(a.snapshot(),blank());
 assert.match(a.view(),/loginForm/);
 await a.record('load-10');
 assert.equal(a.storage.get(DB),JSON.stringify(old));
});

test('смена профиля при неподтверждённой записи сохраняет изменения для экспорта и блокирует повторы',async()=>{
 const api=fixture();api.logged=true;
 const a=await boot(api);
 api.profile={id:'other-student',revision:0,state:null};
 await a.record('load-4');await tick();
 assert.equal(a.run('dirty'),true);
 assert.equal(a.run('conflict'),'session');
 await a.click('export');
 assert.equal((await a.download()).hours,4);
 const calls=api.calls.length;
 await a.timer();
 await a.click('retry');
 assert.equal(api.calls.length,calls);
 assert.equal(api.profile.state,null);
});

test('после временной ошибки 503 изменения доставляются при восстановлении связи',async()=>{
 const api=fixture();api.logged=true;
 const a=await boot(api);
 api.hook=({method},reply)=>method==='PUT'?reply({},503):null;
 await a.record('load-4');await tick();
 assert.equal(a.run('dirty'),true);
 assert.equal(api.profile.state,null);
 api.hook=null;
 await a.window.fire('online');
 assert.equal(a.run('dirty'),false);
 assert.equal(api.profile.state.hours,4);
});

test('2.0 · два устройства, локальная диагностика, устная точка и конфликт практикумов',async()=>{
 const Y=require('../src/year.js');
 const old=blank();old.diag=[0,1,3,2,0,2];old.errors=[{i:3,key:'diag',t:80}];old.days=['2026-12-22'];
 old.units.slice(0,3).forEach(u=>Object.assign(u,{step:4,lab:true,task:true,quiz:true,due:9000000000000,attempts:[1,1,0]}));
 const api=fixture(old),a=await boot(api),b=await boot(api);
 await a.login();await b.login();
 assert.equal(api.profile.revision,0);
 a.run("YearView.handle('mentor','0');AcademyYear.act(state,'session',0,3);save(false)");
 await tick();await b.timer();
 assert.equal(Y.report(b.snapshot()).teacher.lastSessions[0].channel,'voice');
 assert.equal(Y.report(b.snapshot()).weeksCompleted,0);
 b.run("AcademyYear.act(state,'lab',0,[0,2,1]);save(true)");
 await tick();a.run("AcademyYear.act(state,'mode',0,2);save(false)");await tick();
 assert.equal(a.run('conflict'),'revision');
 await a.click('go:progress');await a.record('compare');await a.action('apply');await tick();await b.timer();
 assert.deepEqual(b.snapshot(),api.profile.state);
 const merged=Y.read(b.snapshot());assert.equal(merged.mode,2);assert.equal(merged.work[0].lab,true);
 assert.deepEqual(api.profile.state.diag,old.diag);assert.deepEqual(api.profile.state.errors,old.errors);
 assert.ok(api.profile.state.days.includes(old.days[0]));assert.deepEqual(api.profile.state.units,old.units);
 assert.equal(api.archives.size,1);
});
