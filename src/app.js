let page='home',article=0,displayName=DEFAULT_NAME;
try{displayName=localStorage.getItem(DB+':display')?.slice(0,28)??DEFAULT_NAME}catch{}
const screens={study:YearView.weekView,project:YearView.project,labs:YearView.labs,mentor:YearView.mentor,defence:YearView.defence,paper:YearView.paper,taking:YearView.paper,guide:()=>guidePage(article),home:homePage,track:roadmapPage,map:mapPage,dict:dictPage,progress:progressPage,profile:profilePage,lesson:lessonPage,review:reviewPage,exam:examPage,diag:()=>testPage(true),test:()=>testPage(false),result:()=>results(false),net:()=>freeLab('Сетевой симулятор'),linux:()=>freeLab('Linux Lab')};
function freeLab(title){return `<h1>${title}</h1><p class="muted">Свободная практика · Синтетический стенд. Зачёт доступен внутри урока.</p><div id="lab"></div>`}
function go(dest){
 if(!Object.hasOwn(screens,dest))return;
 if(dest==='test'&&count(state)<12||dest==='result'&&!state.exams.length)dest='exam';
 if(dest==='review')reviewNote=null;
 YearView.enter(dest);page=dest;render();
}
function render(){
 document.body.classList.remove('open');$('#modal').close();
 layout();
 const el=$('#page');el.innerHTML=screens[page]();
 if(page==='lesson'&&stage===1)renderLab(state.index);
 if(['net','linux'].includes(page))renderLab(page);
 document.title=(el.querySelector('h1')?.textContent||'Главная')+' · Cyber Academy 2027';
 el.focus({preventScroll:true});window.scrollTo(0,0);
}
function resume(){
 if(state.diag.length!==6)go('diag');
 else if(count(state)===12){
  const [cmd]=YearView.action(),[key,v]=cmd.split(':');
  if(key==='go')go(v);else YearView.handle(key,v);
 }
 else openLesson(count(state));
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-do]');
 if(!b||b.disabled)return;
 const [cmd,value]=b.dataset.do.split(':'),n=Number(value),u=state.units[state.index];
 switch(cmd){
 default:YearView.handle(cmd,value);break;
 case 'go':go(value);if(value==='dict')$('#rec-search')?.focus();break;
 case 'guide':article=n;go('guide');break;
 case 'week':week(n);break;
 case 'resume':resume();break;
 case 'menu':document.body.classList.toggle('open');break;
 case 'close':$('#modal').close();break;
 case 'lesson':openLesson(n);break;
 case 'part':partView=u.part=n;save(true);render();break;
 case 'step':setStage(n);break;
 case 'answer':submitTask(n);break;
 case 'hint':showHint=true;u.hints++;save(true);render();break;
 case 'solution':if(u.attempts[0]){u.seen=true;save(true);render()}break;
 case 'pick':submitTest(n);break;
 case 'repeat':{
  const i=pending()[0];if(i===undefined)return;
  const q=LESSONS[i].review,ok=grade(q,n);
  repeat(state,i,ok);reviewNote={q,ok};save(true);render();break;
 }
 case 'export':exportState();break;
 case 'retry':push();break;
 case 'pull':await pull(true);break;
 case 'revoke':
  if(!serverMode||!account||conflict==='session')break;
  popup('Отозвать доступ ChatGPT?',`<p>ChatGPT потеряет доступ к новым результатам академии. Уже прочитанные сведения могут остаться в чатах.</p>
    <div class="row">${button('close','Отмена')}${button('confirmRevoke','Отозвать доступ','primary')}</div>`);
  break;
 case 'confirmRevoke':{
  const owner=account;
  if(!serverMode||!owner||conflict==='session'||b.disabled)break;
  b.disabled=true;
  try{
   await api('mcp/revoke','POST',{});
   if(owner===account)notice('Доступ ChatGPT к учебным результатам отозван.');
  }catch(err){if(owner===account)notice(blocked(err)||'Сервер не подтвердил отзыв доступа. Повторите попытку.')}
  finally{$('#modal').close()}
  break;
 }
 case 'logout':
  if(!account||transferring||writing||dirty){notice('Перед выходом сохраните изменения на сервере или экспортируйте копию и обновите страницу.');break}
  if(conflict==='session'){location.reload();break}
  try{await api('logout','POST',{});location.reload()}catch(err){notice(blocked(err)||'Выход не подтверждён. Проверьте подключение.')}break;
 }
});
document.addEventListener('submit',async e=>{
 if(e.target.id==='displayForm'){
  e.preventDefault();displayName=e.target.elements.display.value.trim().slice(0,28);
  try{localStorage.setItem(DB+':display',displayName);notice('Имя сохранено в этом браузере.')}catch{notice('Имя доступно только до закрытия вкладки.')}
  render();
 }
 if(e.target.id==='taskForm'){e.preventDefault();submitTask(e.target.elements.answer.value)}
 if(e.target.id==='loginForm'){
  e.preventDefault();
  const form=e.target,submit=form.querySelector('button');
  if(!serverMode||account||submit.disabled)return;
  submit.disabled=true;
  const credentials=cloudMode?{email:form.elements.email.value.trim(),password:form.elements.password.value}:{key:form.elements.key.value.trim()};
  try{
   const result=await api('login','POST',credentials);
   const previous=JSON.stringify(state);
   if((frozen||!localOk)&&previous!==JSON.stringify(blank()))browserCopy=previous;
   const hasProgress=previous!==JSON.stringify(blank());
   attach(result,hasProgress?'progress':'home');
   if(hasProgress)notice('Вы вошли в профиль. Чтобы перенести данные, выберите «Из этого браузера» в разделе «Прогресс».');
  }catch(err){
   const invalid=cloudMode?'Проверьте почту и пароль.':'Ключ не подошёл. Проверьте введённые символы.';
   notice(err===401?invalid:err===429?'Слишком много попыток. Повторите через минуту.':'Вход не подтверждён. Проверьте адрес сервера и соединение.');
  }finally{form.reset();submit.disabled=false}
 }
});
document.addEventListener('input',e=>{
 if(e.target.closest('#taskForm')){state.units[state.index].input=e.target.value;save(false,true)}
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')document.body.classList.remove('open');
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!$('dialog[open]')){
  e.preventDefault();go('dict');$('#rec-search')?.focus();
 }
});
(async function start(){
 if(serverMode){
  try{const data=await api('progress');attach(data);return}
  catch(err){if(err!==401)notice('Нет соединения с профилем сервера. Открыта отдельная локальная версия.')}
 }
 loadLocal();render();
})();
