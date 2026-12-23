let page='home',article=0,displayName=DEFAULT_NAME;
try{displayName=localStorage.getItem(DB+':display')?.slice(0,28)??DEFAULT_NAME}catch{}
const screens={guide:()=>guidePage(article),home:homePage,track:roadmapPage,map:mapPage,dict:dictPage,progress:progressPage,profile:profilePage,lesson:lessonPage,review:reviewPage,exam:examPage,diag:()=>testPage(true),test:()=>testPage(false),result:()=>results(false),net:()=>freeLab('Сетевой симулятор'),linux:()=>freeLab('Linux Lab')};
function freeLab(title){return `<h1>${title}</h1><p class="muted">Свободная практика · Синтетический стенд. Зачёт доступен внутри урока.</p><div id="lab"></div>`}
function go(dest){
 if(!Object.hasOwn(screens,dest))return;
 if(dest==='test'&&count(state)<12||dest==='result'&&!state.exams.length)dest='exam';
 if(dest==='review')reviewNote=null;
 page=dest;render();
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
 else if(count(state)===12)go('exam');
 else openLesson(count(state));
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-do]');
 if(!b||b.disabled)return;
 const [cmd,value]=b.dataset.do.split(':'),n=Number(value),u=state.units[state.index];
 switch(cmd){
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
 case 'pull':await pull();render();break;
 case 'logout':
  if(dirty){notice('Перед выходом сохраните изменения на сервере или экспортируйте копию и обновите страницу.');break}
  try{await api('logout','POST',{});location.reload()}catch{notice('Выход не подтверждён. Проверьте подключение.')}break;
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
  const form=e.target;form.querySelector('button').disabled=true;
  try{attach(await api('login','POST',{key:form.elements.key.value.trim()}))}
  catch(err){notice(err===401?'Ключ не подошёл. Проверьте введённые символы.':err===429?'Слишком много попыток. Повторите через минуту.':'Вход не подтверждён. Проверьте адрес сервера и соединение.')}
  finally{form.reset();form.querySelector('button').disabled=false}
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
