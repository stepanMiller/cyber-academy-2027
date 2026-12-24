const $=q=>document.querySelector(q);
const DB='cyber-academy:v1', backend=$('meta[name="academy-server"]').content;
const remoteURL='https://udgmhccvfntfvmtvumhy.supabase.co/functions/v1/academy';
const hosted=typeof location==='object'&&location.origin==='https://stepanmiller.github.io'&&location.pathname.startsWith('/cyber-academy-2027/')&&backend==='0';
const cloudMode=backend==='supabase'||hosted, serverMode=cloudMode||backend==='1';
const SESSION_DB='cyber-academy:session:v1';
let remoteTokens=null,remoteRotation=null;
if(hosted)try{remoteTokens=JSON.parse(sessionStorage.getItem(SESSION_DB))}catch{}
function sessionUpdate(t){
 remoteTokens=t?{id:t.id,access_token:t.access_token,refresh_token:t.refresh_token,expires:t.expires}:null;
 try{if(t)sessionStorage.setItem(SESSION_DB,JSON.stringify(remoteTokens));else sessionStorage.removeItem(SESSION_DB)}catch{}
}
async function edgeApi(path,method,body){
 async function request(url,verb,data,token){
  const headers={'Content-Type':'application/json','X-Academy':'1'};
  if(token)headers.Authorization='Bearer '+token;
  if(account)headers['X-Academy-Profile']=account.id;
  const r=await fetch(remoteURL+'/api/'+url,{method:verb,headers,body:data&&JSON.stringify(data),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw r.status;
  return r.json();
 }
 if(path==='login'){
  const t=await request(path,method,body);
  readProfile(t);sessionUpdate(t);
  return {id:t.id,revision:t.revision,state:t.state};
 }
 if(!remoteTokens||account&&account.id!==remoteTokens.id)throw 401;
 try{
  if(!remoteTokens.expires||remoteTokens.expires*1000<Date.now()+60000){
   if(!remoteRotation){
    const before=remoteTokens;
    remoteRotation=request('refresh','POST',{refresh_token:before.refresh_token}).then(t=>{
     if(before!==remoteTokens||t.id!==before.id)throw 401;
     sessionUpdate(t);
    }).finally(()=>{remoteRotation=null});
   }
   await remoteRotation;
  }
  const result=await request(path,method,body,remoteTokens.access_token);
  if(path==='logout')sessionUpdate(null);
  return result;
 }catch(err){if(err===401)sessionUpdate(null);throw err}
}
let state=blank(), account=null, epoch=0, dirty=false, writing=false, conflict=false, localOk=true, frozen=false;
const dayKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const notice=(s='')=>{$('#notice').textContent=s};
let reading=false, transferring=false, browserCopy=null, later;
function save(active=false,debounce=false){
 if(active&&!state.days.includes(dayKey()))state.days=[...state.days.slice(-4999),dayKey()];
 if(account){dirty=true;epoch++;clearTimeout(later);status();if(debounce)later=setTimeout(push,1400);else push();return}
 if(frozen)return;
 try{
  const serialized=JSON.stringify(state);
  const old=localStorage.getItem(DB);
  if(old&&old!==serialized)localStorage.setItem(DB+':prev',old);
  localStorage.setItem(DB,serialized);
 }catch{localOk=false;notice('Запись в браузер недоступна. Экспортируйте прогресс перед закрытием.')}
}
function loadLocal(){
 try{
  const raw=localStorage.getItem(DB);
  if(raw)state=parseCopy(raw);
  else {localStorage.setItem(DB,JSON.stringify(state))}
 }catch{
  try{
   state=parseCopy(localStorage.getItem(DB+':prev'));
   if(serverMode){frozen=true;localOk=false;browserCopy=JSON.stringify(state)}
   else localStorage.setItem(DB,JSON.stringify(state));
   notice('Удалось восстановить предыдущую локальную копию. Сделайте экспорт.');
  }catch{localOk=false;frozen=true;notice('Хранилище недоступно или копия повреждена. До импорта изменения останутся в памяти.')}
 }
}
function downloadCopy(data,name){
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
 link.download=name+'-'+dayKey()+'-'+Date.now()+'.json';
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
}
function exportState(){downloadCopy(state,'progress')}
async function api(path,method='GET',body){
 if(hosted)return edgeApi(path,method,body);
 const headers={'Content-Type':'application/json','X-Academy':'1'};
 if(account)headers['X-Academy-Profile']=account.id;
 const r=await fetch('/api/'+path,{method,headers,credentials:'same-origin',cache:'no-store',redirect:'error',body:body&&JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw r.status;
 return r.status===204?null:r.json();
}
function syncLabel(){
 if(conflict==='session')return 'Нужен вход';
 if(!account)return localOk?'На устройстве':'В памяти';
 return conflict?'Конфликт версий':transferring?'Перенос данных':dirty?'Не сохранено':'На сервере';
}
function status(){
 if($('#sync'))$('#sync').textContent=syncLabel();
 if(account&&$('#server-version'))$('#server-version').textContent=syncLabel()+' · Версия '+account.revision;
 if($('#merge-conflict'))$('#merge-conflict').hidden=conflict!=='revision';
}
function blocked(err){
 if(err===401||err===403)conflict='session';
 else if(err===409&&conflict!=='session')conflict='revision';
 if(conflict==='session'&&account&&!dirty){
  // Hide the previous owner's data when the cookie expires or switches tabs.
  // Do not let this temporary view overwrite the browser's pre-login profile.
  account=null;epoch++;state=blank();frozen=true;localOk=false;
  go('profile');
  const message='Сеанс изменился или истёк. Для просмотра результатов войдите заново.';
  notice(message);
  return message;
 }
 status();
 if(conflict==='session')return 'Сеанс изменился или истёк. Сохраните свои изменения через «Скачать JSON» и обновите страницу для входа.';
 if(conflict==='revision')return 'На сервере другая версия. В разделе «Прогресс» выберите «Сравнить версии». Изменения на этом устройстве пока в памяти.';
 return '';
}
function readProfile(result){
 if(typeof result?.id!=='string'||!result.id||!Number.isSafeInteger(result.revision)||result.revision<0)throw Error('Некорректный профиль');
 return result.state===null?blank():parseCopy(JSON.stringify(result.state));
}
async function putProgress(owner,revision,snapshot,extras={}){
 const r=await api('progress','PUT',{id:owner.id,revision,state:snapshot,...extras});
 if(account!==owner||r?.id!==undefined&&r.id!==owner.id)throw 401;
 if(r?.revision!==revision+1)throw 409;
 return r.revision;
}
async function push(){
 if(writing||transferring||conflict||!dirty||!account)return;
 const owner=account;
 writing=true;status();
 try{
  while(dirty&&account===owner&&!conflict){
   const now=epoch;
   owner.revision=await putProgress(owner,owner.revision,state);
   if(epoch===now)dirty=false;
  }
  if(!conflict)notice();
 }catch(err){
  if(account===owner)notice(blocked(err)||'Нет подтверждения сервера. Страница хранит изменения в памяти. Повторите отправку в разделе «Прогресс».');
 }finally{writing=false;status()}
}
function attach(result,dest='home'){
 const data=readProfile(result);
 account={id:result.id,revision:result.revision};
 clearTimeout(later);epoch++;
 state=data;conflict=dirty=false;notice();go(dest);
}
async function pull(manual=false){
 if(!account||reading||writing||transferring||dirty||conflict){
  if(manual)notice(blocked()||'Подождите завершения записи или повторите отправку в разделе «Прогресс».');
  return;
 }
 const before=epoch,owner=account;
 const busy=()=>account!==owner||before!==epoch||dirty||transferring||conflict||$('dialog[open]')?.open;
 if(busy())return;
 reading=true;
 try{
  const r=await api('progress');
  if(busy())return;
  if(r.id!==owner.id)throw 401;
  if(r.revision>owner.revision){
   // Do not drop unsent text in a trainer or a form when a background check finishes.
   if(!manual&&document.activeElement?.matches('input,textarea,select')){
    notice('На другом устройстве есть обновление. Завершите ввод и проверьте версии в профиле.');
    return;
   }
   attach(r,['profile','progress'].includes(page)?page:'home');
   notice('Загружено продолжение с другого устройства.');
  }else if(manual)notice('На устройстве актуальная версия.');
 }catch(err){if(!busy())notice(blocked(err)||'Не удалось проверить обновления на сервере.')}
 finally{reading=false}
}
// Hold a proposal in memory until confirmation. The server archives both originals
// in the same transaction as the revision-checked update.
function currentProposal(p){
 return p.owner===account&&p.epoch===epoch&&!writing&&!transferring&&
  p.before===JSON.stringify(state)&&p.conflict===conflict&&
  (p.conflict==='revision'||!dirty&&!conflict)&&p.owner.revision===p.revision;
}
async function proposeMerge(source,resolve){
 if(!account||writing||transferring||conflict==='session'||(resolve?conflict!=='revision':dirty||conflict))throw Error('Профиль занят');
 const p={owner:account,revision:account.revision,before:JSON.stringify(state),epoch,conflict,source};
 const remote=await api('progress');
 if(!currentProposal(p))throw Error('Профиль изменился');
 if(remote.id!==p.owner.id)throw 401;
 const original=readProfile(remote);
 if(remote.revision<p.revision)throw Error('Устаревшая версия');
 return {...p,original,serverRevision:remote.revision,...AcademyMerge.merge(source,original)};
}
async function applyMerge(p){
 if(!currentProposal(p))throw Error('Профиль изменился');
 transferring=true;status();
 try{
  const revision=await putProgress(p.owner,p.serverRevision,p.state,{source:p.source});
  if(epoch!==p.epoch||JSON.stringify(state)!==p.before)throw 409;
  attach({id:p.owner.id,revision,state:p.state},'progress');
  notice('Прогресс объединён. Обе исходные версии доступны в разделе «Архив переносов».');
 }finally{transferring=false;status()}
}
function syncWhenActive(){
 if(account&&!document.hidden&&!conflict&&!transferring)return dirty?push():pull();
}
if(serverMode){
 window.addEventListener('online',syncWhenActive);
 window.addEventListener('focus',syncWhenActive);
 document.addEventListener('visibilitychange',()=>document.hidden?push():syncWhenActive());
 window.setInterval(syncWhenActive,45000);
}
window.addEventListener('beforeunload',e=>{if(dirty||transferring){e.preventDefault();e.returnValue=''}});
window.addEventListener('storage',e=>{
 if(!account&&e.key===DB&&e.newValue&&e.newValue!==JSON.stringify(state)){
  frozen=true;localOk=false;status();notice('В другой вкладке есть изменения. Обновите страницу или сохраните свою версию через экспорт.');
 }
});
