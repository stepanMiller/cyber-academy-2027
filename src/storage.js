const $=q=>document.querySelector(q);
const DB='cyber-academy:v1', serverMode=$('meta[name="academy-server"]').content==='1';
let state=blank(), account=null, epoch=0, dirty=false, writing=false, conflict=false, localOk=true, frozen=false;
const dayKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const notice=(s='')=>{$('#notice').textContent=s};
let later; function save(active=false,debounce=false){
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
   localStorage.setItem(DB,JSON.stringify(state));
   notice('Удалось восстановить предыдущую локальную копию. Сделайте экспорт.');
  }catch{localOk=false;frozen=true;notice('Хранилище недоступно или копия повреждена. До импорта изменения останутся в памяти.')}
 }
}
function exportState(){
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));
 link.download='progress-'+dayKey()+'-'+Date.now()+'.json';
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
}
async function api(path,method='GET',body){
 const r=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json','X-Academy':'1'},credentials:'same-origin',cache:'no-store',redirect:'error',body:body&&JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw r.status;
 return r.status===204?null:r.json();
}
function syncLabel(){return account?(conflict?'Конфликт версий':dirty?'Не сохранено':'На сервере'):localOk?'На устройстве':'В памяти'}
function status(){if($('#sync'))$('#sync').textContent=syncLabel()}
async function push(){
 if(writing||conflict||!dirty||!account)return;
 writing=true;status();
 try{
  while(dirty){
   const now=epoch;
   const r=await api('progress','PUT',{id:account.id,revision:account.revision,state});
   account.revision=r.revision;
   if(epoch===now)dirty=false;
  }
  notice();
 }catch(err){
  conflict=[409,403,401].includes(err);
  notice(conflict?'Новая версия или смена сессии. Экспортируйте свои ответы в разделе «Прогресс», затем обновите страницу.':'Нет подтверждения сервера. Страница хранит изменения в памяти. Повторите отправку в разделе «Прогресс».');
 }finally{writing=false;status()}
}
function attach(result){
 const data=result.state?parseCopy(JSON.stringify(result.state)):blank();
 account={id:result.id,revision:result.revision};
 state=data;conflict=dirty=false;notice();go('home');
}
async function pull(){
 if(!account||writing||dirty)return;
 const before=epoch,owner=account;
 try{
  const r=await api('progress');
  if(account!==owner||before!==epoch||dirty)return;
  if(r.id!==owner.id)throw 401;
  if(r.revision!==owner.revision){attach(r);notice('Загружено продолжение с другого устройства.')}
  else notice();
 }catch(err){if(account)notice(err===401?'Сессия изменилась. Обновите страницу для входа.':'Не удалось проверить обновления на сервере.')}
}
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
window.addEventListener('online',()=>dirty?push():pull());
window.addEventListener('focus',pull);
window.addEventListener('storage',e=>{
 if(!account&&e.key===DB&&e.newValue&&e.newValue!==JSON.stringify(state)){
  frozen=true;localOk=false;status();notice('В другой вкладке есть изменения. Обновите страницу или сохраните свою версию через экспорт.');
 }
});

