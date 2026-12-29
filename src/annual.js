// Views for the annual course. Feature flags and progress are derived from the same
// versioned journal used by the server. Reading a lecture never writes a grade.
const YearView=(()=>{
 const Y=AcademyYear, {weeks,modules,releases,tracks,goals,complete}=Y;
 const course=[...COURSE_Q1,...COURSE_Q2,...COURSE_Q3,...COURSE_Q4];
 const months=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
 const tnames=['Защита','Модели','Проект'], badges=['A','B','C'];
 const stageNames=['Лекция','Опыт','Задача','Проверка','Проект'];
 const levels=['Нет отметки','Репетиция','Проверено учеником'];
 const showTime=t=>new Date(t).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 const ctx=()=>Y.read(state), next=()=>Y.next(state), pct=(n,max)=>Math.round(100*n/max);
 const num=(n,label)=>`<span class="yr-num">${pad(n)}</span>${esc(label)}`;
 const tag=(t,yes=false)=>`<span class="yr-tag${yes?' ok':''}">${esc(t)}</span>`;
 const over=t=>`<div class="eyebrow">${esc(t)}</div>`;
 const h=(title,lead='')=>`<header class="yr-head"><h1>${esc(title)}</h1>${lead?`<p>${esc(lead)}</p>`:''}</header>`;
 const route=(i,label,kind='ghost')=>button('study:'+i,esc(label||weeks[i].title),kind);
 const progressBar=(v,n,name)=>`<progress value="${v}" max="${n}" aria-label="${esc(name)}"></progress>`;
 const nowTitle=(i)=>'Q'+(weeks[i].quarter+1)+' · Модуль '+pad(weeks[i].module+1)+' · Неделя '+pad(i+1);
 let currentWeek=0,step=0,examNo=0,releaseNo=0,feedback='',reviewed=null,teacherWeek=-1,labFilter='all';
 const tab=(k,a,label,on,disabled=false)=>`<button data-do="${k}:${a}" class="yr-tab" aria-pressed="${on}" ${disabled?'disabled':''}>${label}</button>`;
 function action(n=next()){
  switch(n.action){
   case 'diagnostic':return ['go:diag',state.diag.length?'Продолжить диагностику':'Начать диагностику','Входная диагностика','Шесть вопросов помогут выбрать темп первого месяца. Если тема незнакома, выберите «Пока не знаю».','5 минут · 6 вопросов'];
   case 'lesson':{
    const i=n.index,u=state.units[i];
    return ['lesson:'+i,u.step||u.part||u.work?'Продолжить урок':'Начать урок',LESSONS[i].title,LESSONS[i].subtitle,'Урок '+(i+1)+' из 12 · 25–40 минут'];
   }
   case 'foundation':return ['go:exam','К контролю','Контроль основ','Проверьте темы четырёх первых недель перед экзаменом модуля.','12 вопросов · 20 минут'];
   case 'module_exam':return ['paper:'+n.m,'К экзамену',modules[n.m],'Решите четыре новые задачи. Разбор откроется после последнего ответа.','Экзамен · 4 ситуации'];
   case 'release':case 'demonstration':return ['defence:'+n.q,'Открыть испытания',releases[n.q],'Проверьте все условия на стенде. Отделите репетицию от реального запуска.','Контрольная точка · Q'+(n.q+1)];
   case 'complete':return ['go:project','История версий','Годовой маршрут завершён','Поддерживайте навыки на новых примерах и обновляйте журнал испытаний.','Итоги · 48 недель'];
   default:return ['study:'+n.i,'Продолжить практику',weeks[n.i].title,weeks[n.i].skill+'. '+weeks[n.i].product+' войдёт в ваш проект.','Неделя '+(n.i+1)+' · '+({lab:'Лекция и опыт',task:'Самостоятельная задача',quiz:'Проверка понимания'})[n.stage]];
  }
 }
 function mainButton(){const [cmd,label]=action();return call(cmd,label)}
 function counts(y){return {done:y.work.filter(complete).length,passed:y.papers.filter(p=>p.passed).length}}
 function shortPlan(y){
  const p=Y.loadPlan(state,y);
  return `<div class="yr-plan" aria-label="Распределение времени">${tracks.map((t,j)=>`<div><b>${badges[j]}</b><span>${t}</span><strong>${p.minutes[j]} мин</strong></div>`).join('')}</div>
   <div class="yr-meter" aria-hidden="true">${p.minutes.map(v=>`<i style="width:${v/(state.hours*0.6)}%"></i>`).join('')}</div><small>${esc(p.reason)} · ${state.hours} ч в неделю</small>`;
 }
 function studioLink(){return `<button class="reviewTile yr-studio" data-do="go:project">${icon('layers',23)}<span>MILLER AI Sovereign System<small>Версии, измерения и критерии защиты</small></span>${icon('right',17)}</button>`}
 function home(){
  const y=ctx(),n=Y.next(state,y),w=weeks[n.i], [cmd,label,title,sub,meta]=action(n), done=counts(y).done;
  const r=Y.loadPlan(state,y),base=n.i<4&&n.action!=='module_exam';
  const rows=base?TRACK.slice(0,4).map(([name,,pic],i)=>({name,pic,cmd:'week:'+i,caption:'Неделя '+(i+1),score:Math.min(3,Math.max(0,count(state)-i*3))+' / 3',now:n.i===i,ok:count(state)>=(i+1)*3})):
   weeks.slice(w.module*4,w.module*4+4).map((x,k)=>({name:x.title,pic:['cpu','net','book','lab'][k],cmd:'study:'+(w.module*4+k),caption:'Неделя '+(w.module*4+1+k),score:'',now:n.i===w.module*4+k,ok:complete(y.work[w.module*4+k])}));
  return `<div class="between greeting"><h1>${displayName?'Здравствуйте, '+esc(displayName.split(' ')[0])+'!':'Добро пожаловать!'}</h1><span>${icon('calendar',17)}${today()}</span></div>
  <section class="hero">${landscape()}<div class="pitch">
   <div class="eyebrow">${icon('shield',18)} AI Sovereignty &amp; Cyber Security</div><h2>${esc(title)}</h2><p>${esc(sub)}</p>
   <div class="meta">${icon('clock',16)} ${esc(meta)}</div><div class="row">${call(cmd,label)}${n.action==='week'&&count(state)<12?button('lesson:'+count(state),'К уроку '+(count(state)+1),'ghost'):''}</div></div></section>
  <div class="yr-home-road"><button data-do="go:track"><strong>Карта 2027</strong><span>${done} из 48 недель</span></button>
   ${releases.map((v,q)=>`<button class="yr-stop ${w.quarter===q?'now':''}" data-do="defence:${q}"><b>${y.milestones[q]?icon('check',15):'Q'+(q+1)}</b><span>${q===3?'System':'Core'} ${v.split(' ').at(-1)}</span></button>`).join('')}
  </div>
  <div class="columns"><div><div class="between titleRow"><h2>${base?'Технические основы':'Текущий модуль'}</h2>${button('go:track','Вся программа '+icon('right',16),'ghost')}</div>
   <section class="route panel"><div class="between"><strong>${base?'Базовые уроки':esc(modules[w.module])}</strong><span class="muted">${base?count(state)+' из 12 уроков':done+' из 48 недель'}</span></div>
   ${base?progressBar(count(state),12,'Зачтено базовых уроков'):progressBar(done,48,'Освоено недель')}
   ${rows.map(z=>`<button class="routeRow ${z.now?'current':''}" data-do="${z.cmd}"><span class="symbol">${icon(z.pic,22)}</span><span><small>${z.caption}</small><strong>${esc(z.name)}</strong></span><span class="n">${z.score}</span>${icon(z.ok?'check':'right',17)}</button>`).join('')}</section></div>
  <div><div class="between titleRow"><h2>План на неделю</h2>${button('go:progress','Темп '+icon('right',16),'ghost')}</div><div class="stack yr-side"><section class="panel">${shortPlan(y)}</section>
   ${studioLink()}<button class="reviewTile" data-do="go:review">${icon('review')}<span>Повторение<small>${r.due?'К повторению сегодня — '+r.due:'По интервалам после зачёта'}</small></span>${icon('right',16)}</button>
  </div></div></div>
  <div class="between titleRow"><h2>Практика</h2>${button('go:labs','Все лаборатории '+icon('right',16),'ghost')}</div>
  <div class="yr-pair">${freeTiles()}</div>`;
 }
 function freeTiles(){
  return [['net','Сетевой симулятор','Проследите путь пакета'],['linux','Linux Lab','Освойте командную строку']].map(([id,title,sub])=>`<button class="labTile ${id}" data-do="go:${id}"><div class="mini">${id==='net'?networkMini():terminalMini()}</div>${icon('external',17)}<strong>${title}</strong><small>${sub}</small></button>`).join('');
 }
 function statusFor(y,i){
  const u=y.work[i];return complete(u)?'Зачёт':!Y.canWeek(state,y,i)?'Обзор':u.task?'Проверка':u.lab?'Задача':'Доступно';
 }
 function row(y,i,n,skill=false){
  const u=y.work[i],w=weeks[i],done=complete(u),active=i===n.i;
  return `<button type="button" class="yr-week ${active?'active':''}" data-do="study:${i}">
   <span class="yr-node">${done?icon('check',18):pad(i+1)}</span>
   <span class="yr-topic"><b>${esc(skill?w.skill:w.title)}</b><small>${esc(skill?levels[u.proof]:w.product)}</small></span>
   ${tag(statusFor(y,i),done||active)}${icon('right',16)}</button>`;
 }
 function roadmap(){
  const y=ctx(),n=Y.next(state,y),c=counts(y);
  return `<div class="yr stack">${h('Карта 2027','48 учебных недель · 12 модулей · 288 часов при темпе 6 ч в неделю. Месяцы — ориентиры. Продвигайтесь после проверки навыков.')}
  <div class="yr-pair"><section class="panel">${over('Три направления')}${shortPlan(y)}<p>Общие темы изучаются один раз. Каждую неделю вы применяете их в трёх задачах на одном стенде.</p></section>
   <section class="panel">${over('Ваш маршрут')}<h2>${esc(action(n)[2])}</h2><p>${c.done} из 48 недель · ${c.passed} из 12 экзаменов модулей</p>${progressBar(c.done,48,'Годовой маршрут')}<div class="row actions">${mainButton()}${button('guide:0','Подробный план','ghost')}</div></section></div>
  <div class="yr-intro">${icon('map')}<span>Номер недели открывает лекцию, схему зависимостей и задания. «Обзор» позволяет заранее прочитать материал. Зачёт откроется после подготовки.</span></div>
  ${releases.map((r,q)=>`<section class="panel yr-quarter"><div class="between"><div>${over('Q'+(q+1)+' · '+['Технический фундамент','Данные и агенты','Модели и AI Security','Автономная система'][q])}<h2>${esc(r)}</h2></div>${button('defence:'+q,'Контрольная точка '+icon('right',15),'ghost')}</div>
   ${modules.slice(q*3,q*3+3).map((m,k)=>{
    const j=q*3+k,p=y.papers[j],numDone=y.work.slice(j*4,j*4+4).filter(complete).length;
    return `<details class="rec-week" ${j===weeks[n.i].module?'open':''}><summary><span>${pad(j+1)} · ${months[j]}<b>${esc(m)}</b></span>${tag(p.passed?'Сдано':numDone+' / 4',p.passed)}</summary>
    <div class="yr-chain">${[0,1,2,3].map(o=>row(y,j*4+o,n)).join('')}</div>
    <div class="between">${button('paper:'+j,'Экзамен модуля '+pad(j+1)+' '+icon('right',16),'ghost')}<small>${p.passed?'Зачтён':p.draft.length?'Сохранено ответов · '+p.draft.length:'4 ситуации'}</small></div></details>`;
   }).join('')}</section>`).join('')}
  <section class="panel"><h2>Базовые уроки · недели 1–4</h2>${basics()}<div class="row">${button('guide:1','Прежний план подготовки к МГТУ','ghost')}</div></section></div>`;
 }
 function basics(){return `<div class="row actions">${TRACK.slice(0,4).map(([t],i)=>button('week:'+i,pad(i+1)+' · '+esc(t))).join('')}</div>`}
 function dependency(y,i){
  const w=weeks[i],m=w.module,q=w.quarter,base=i<4;
  return `<section class="yr-deps" aria-label="Связи недели">
   <div><small>Основания</small>
    ${base?button('week:'+i,'Уроки '+(i*3+1)+'–'+(i*3+3),'ghost'):''}
    ${w.needs.map(j=>route(j-1,pad(j)+' · '+weeks[j-1].title)).join('')}
    ${m>0&&i%4===0?button('paper:'+(m-1),'Экзамен '+pad(m),'ghost'):''}
    ${q>0&&i%12===0?button('defence:'+(q-1),'Рубеж Q'+q,'ghost'):''}
   </div>${icon('arrow')}<div><small>Текущий навык</small><strong>${esc(w.skill)}</strong></div>${icon('arrow')}<div><small>Применение</small><strong>${esc(w.product)}</strong>${i<47?route(i+1,'Далее · '+weeks[i+1].title):button('defence:3','К защите','ghost')}</div>
  </section>`;
 }
 function ordered(list,i,k){
  const [correct,a,b]=list;
  const rest=(i+k)%2?[a,b]:[b,a];rest.splice(Y.choice(i,k),0,correct);return rest;
 }
 function answers(i,k,cmd){
  const q=course[i].questions[k-1];
  return `<h2 class="question">${fmt(q[0])}</h2><div class="answers">${ordered(q.slice(1,4),i,k).map((label,j)=>button(cmd+':'+j,`<span>${'АБВ'[j]}</span>${fmt(label)}`,'choice')).join('')}</div>`;
 }
 function letter(i,k,j){return ordered(course[i].questions[k-1].slice(1,4),i,k)[j]}
 function nextStep(u){return complete(u)?4:u.task?3:u.lab?2:0}
 function study(i,at){
  if(!weeks[i])return;
  currentWeek=i;step=at??nextStep(ctx().work[i]);feedback='';go('study');
 }
 function practiceList(i){
  return `<div class="yr-practice">${course[i].practice.map((p,j)=>`<div><b class="yr-badge">${badges[j]}</b><div><strong>${tracks[j]}</strong><p>${fmt(p)}</p></div></div>`).join('')}</div>`;
 }
 function lab(i,u){
  const c=course[i],config=u.config;
  const pairs=c.controls.map(([label,a,b,d,yes,no1,no2],j)=>ordered([[a,yes],[b,no1],[d,no2]],i,4+j));
  return `<section class="panel">${over('Изолированная модель · данные учебные')}<h2>${fmt(c.goal)}</h2>
   <p>Предскажите оба последствия. Выберите настройки и запустите опыт.</p>
   <form id="yr-lab" class="stack"><div class="yr-pair">${pairs.map((list,j)=>`<fieldset class="yr-settings" ${u.lab?'disabled':''}><legend>${esc(c.controls[j][0])}</legend>
    ${list.map(([v],k)=>`<label><input type="radio" required name="pick${j}" value="${k}" ${config?.[j]===k?'checked':''}><span>${esc(v)}</span></label>`).join('')}</fieldset>`).join('')}</div>
    ${u.lab?'':'<div><button class="primary">Запустить опыт</button></div>'}</form>
   ${config?`<div class="yr-output" role="status">${over(u.lab?'Опыт выполнен':'Разбор опыта')}${pairs.map((list,j)=>{
    const a=config[j];return `<div><b class="${a===Y.choice(i,4+j)?'teal':'warn'}">${a===Y.choice(i,4+j)?'Верно':'Измените'} · ${esc(list[a][0])}</b><p>${esc(list[a][1])}</p></div>`}).join('')}</div>`:''}
   <div class="between actions">${button('phase:0','К лекции','ghost')}${u.lab?call('phase:2','К самостоятельной задаче'):''}</div></section>`;
 }
 function walkThrough(i){
  const [title,...parts]=SEMINARS[weeks[i].module], [lesson,example,question]=parts[i%4];
  return `<div class="yr-walk">${over('Модуль '+pad(weeks[i].module+1)+' · Шаг '+(i%4+1)+' из 4')}<h3>${esc(title)}</h3>
   <p>${esc(lesson)}</p><pre><code>${esc(example)}</code></pre><b>Проверьте рассуждение</b><p>${esc(question)}</p></div>`;
 }
 function weekView(){
  const i=currentWeek,w=weeks[i],c=course[i],y=ctx(),u=y.work[i],unlocked=Y.canWeek(state,y,i);
  const allowed=unlocked?Math.max(1,nextStep(u)):0;
  if(step>allowed)step=0;
  let content='';
  if(step===0){
   const [en,ru,d]=c.term;
   content=`<article class="panel yr-reading">${over('Лекция · '+w.id)}<h2>${esc(w.skill)}</h2><p class="lead">${fmt(c.lecture[0])}</p>
   <div class="callout"><b>${esc(ru)} · ${esc(en)}</b><p>${fmt(d)}</p></div><h3>Как это устроено</h3><p>${fmt(c.lecture[1])}</p>
   <h3>Разберём пример</h3><p>${fmt(c.lecture[2])}</p>
   ${walkThrough(i)}
   ${Examples.view(i)}
   <h3>Практика недели</h3>${practiceList(i)}
   ${unlocked?`<div class="row actions">${call('phase:1','В лабораторию')}${button('mentor:'+i,'Обсудить с преподавателем','ghost')}</div>`:
    `<div class="callout"><b>Как открыть опыт</b><p>${i<4?'Выполните три базовых урока этой недели и предыдущие практикумы.':'Пройдите предыдущие недели, экзамены модулей и рубежи кварталов.'} Сейчас в вашем маршруте — ${esc(action()[2])}.</p>${mainButton()}</div>`}</article>
   ${dependency(y,i)}`;
  }else if(step===1)content=lab(i,u);
  else if(step===2)content=`<section class="panel">${over('Новая ситуация · самостоятельная задача')}<h2 class="question">${fmt(c.task[0])}</h2>
   ${u.task?`<div class="callout"><b>Задача решена</b><p>${fmt(c.task[2])}</p></div>${call('phase:3','К проверке')}`:
    `<form class="row actions" id="yr-task"><input name="result" aria-label="Числовой ответ" required maxlength="24" inputmode="decimal" autocomplete="off" placeholder="Введите число"><button class="primary">Проверить</button></form>
     <small>Только число, без единиц. Для дроби подойдёт запятая или точка.</small>${feedback}`}</section>`;
  else if(step===3)content=`<section class="panel">${over('Проверка понимания')}
   ${u.quiz?`<p>${esc(c.questions[0][4])}</p>${call('phase:4','К проекту')}`:answers(i,1,'checkweek')+feedback}</section>`;
  else content=`<section class="panel">${over('Практикум зачтён · '+w.id)}<h2>${esc(w.product)}</h2>
    <p>${fmt(c.questions[0][4])}</p><small>Следующее повторение · ${showTime(u.due)}</small>
    <div class="callout"><b>Самостоятельная работа с проектом</b><p>${fmt(c.practice[2])}</p></div>
    <p>Что вы проверили на практике? Сохраните описание опыта у себя. В Академию попадёт только выбранный статус.</p>
    <div class="yr-tabs">${levels.map((v,j)=>tab('proof',j,v,j===u.proof)).join('')}</div>
    <p class="muted">«Проверено учеником» выбирайте после выполнения на своём стенде. Опыты в симуляторе отмечайте как репетицию.</p>
    <div class="row">${mainButton()}${button('go:project','К проекту')}${button('mentor:'+i,'Обсудить','ghost')}</div></section>`;
  return `<div class="yr stack"><div>${over(nowTitle(i))}<div class="between yr-head"><h1>${esc(w.title)}</h1>${button('go:track',icon('map',17)+' К карте','ghost')}</div></div>
   ${i<4?`<section class="yr-basics"><div><small>Общие основы · неделя ${i+1}</small><strong>${esc(TRACK[i][0])}</strong></div>
   ${LESSONS.slice(3*i,3*i+3).map((l,k)=>{const j=3*i+k;return button('lesson:'+j,icon(mastered(state.units[j])?'check':gate(state,j)?'book':'lock',16)+esc(l.title),'secondary',!gate(state,j))}).join('')}</section>`:''}
   <div class="yr-tabs">${stageNames.map((x,j)=>tab('phase',j,(j+1)+' · '+x,j===step,j>allowed)).join('')}</div>
   <div class="yr-main stack">${content}<div class="between">${button('go:labs','Панель лабораторий','ghost')}${button('guide:3','Источники','ghost')}</div></div></div>`;
 }
 function exams(){
  const y=ctx();
  return `<section class="panel yr">${over('Годовая программа')}<h2>Экзамены модулей</h2>
   <p>Четыре ситуации без подсказок. Подтвердите все четыре навыка. Разбор доступен после сдачи. Черновик сохраняется после каждого ответа.</p>
   <div class="yr-list">${modules.map((m,i)=>{
    const p=y.papers[i],ready=Y.canExam(state,y,i);
    return `<button data-do="paper:${i}">${num(i+1,m)}${tag(p.passed?'Сдано':!ready?'Условия':p.draft.length?'Продолжить':'Начать',ready)}</button>`;
   }).join('')}</div></section>`;
 }
 function paper(){
  const m=examNo,y=ctx(),p=y.papers[m],index=p.draft.length,active=page==='taking'&&!p.passed&&Y.canExam(state,y,m);
  const history=p.history.slice().reverse().map((r,n)=>`<details ${n===0?'open':''}><summary>${showTime(r.t)} · ${r.points} из 4 · ${r.points===4?'Зачёт':'Повторите слабые темы'}</summary>
   ${r.a.map((x,j)=>{const i=m*4+j,q=course[i].questions[1],ok=x===Y.choice(i,2);return `<div class="yr-answer">
   <b class="${ok?'teal':'warn'}">${ok?'Верно':'Разберите ошибку'} · ${esc(q[0])}</b><p>Ваш выбор — ${esc(letter(i,2,x))}.</p>${ok?'':`<p>Верное решение — ${esc(q[1])}.</p>`}<p>${esc(q[4])}</p>${route(i,'Вернуться к материалу недели '+(i+1))}</div>`}).join('')}</details>`).join('');
  return `<div class="yr narrow stack"><div>${over('Экзамен · модуль '+pad(m+1))}${h(modules[m])}</div>
   ${active?`<section class="panel"><div class="between">${tag('Задача '+(index+1)+' из 4',true)}${button('go:exam','Продолжить позже','ghost')}</div>
    ${progressBar(index,4,'Ответы экзамена')}${answers(m*4+index,2,'paperpick')}<small>Ваш выбор фиксируется сразу. Разбор откроется после сдачи.</small></section>`:
   `<section class="panel"><h2>${p.passed?'Экзамен зачтён':'Условия допуска'}</h2>
    ${p.passed?'<p>Все четыре ситуации разобраны.</p>':'<p>Закончите четыре практикума. Для зачёта нужны четыре верных ответа. Можно пересдать после разбора.</p>'}
    ${m===0?button('go:exam',icon(Y.basePass(state)?'check':'book',16)+' Контроль основ · '+(Y.basePass(state)?'сдан':'требуется'),'ghost'):''}
    ${[0,1,2,3].map(j=>row(y,4*m+j,Y.next(state,y))).join('')}
    <div class="row actions">${!p.passed&&Y.canExam(state,y,m)?call('take:'+m,index?'Продолжить экзамен':p.history.length?'Пересдать':'Начать экзамен'):mainButton()}${button('go:exam','Все экзамены','ghost')}</div>
    ${history}</section>`}</div>`;
 }
 const demos=[
  ['Запустите локальную LLM с разрешёнными весами и задайте новый вопрос.','Сохраните вымышленную беседу и свою инструкцию. Откройте их после перезапуска.','Смените модель через адаптер, затем выберите резерв при отказе. Покажите, что история не удвоилась.'],
  ['Найдите подтверждённый фрагмент и получите честный ответ при отсутствии источника.','Отзовите предпочтение и повторите запрос. Проверьте границу двух учебных владельцев.','Прочитайте сводку через MCP, отклоните неподдерживаемое действие агента и покажите причину.'],
  ['Покажите схему вычислений, паспорт весов и повторяемый контрольный набор.','Сравните разрешённые варианты по фактам, отказам, границам и согласованности.','Проверьте смену формата или адаптера и возврат к прежнему комплекту с повторным тестом.'],
  ['Запустите систему из отдельной копии без внешней сети и ответьте на новый вопрос.','По очереди исключите каждого поставщика. Проверьте текстовый режим при отказе голоса и инструмента.','Восстановите данные на отдельном стенде, покажите права и объясните ограничения по десяти целям.']
 ];
 const tests=['Внешний поставщик недоступен','Внешняя сеть недоступна при новом запуске','Замена компонента без потери данных'];
 const guidance=[
  'Начните с браузера и учебного комплекта. На старом Mac уточните процессор и версию ОС, оставьте системе запас. Для первых опытов подойдут таблицы и встроенные имитаторы. Для настоящего вывода понадобится совместимый движок и разрешённые веса.',
  'Режим планирования. До отдельного согласования ограничьтесь расчётом затрат и тестовыми данными. Предусмотрите частный доступ, ограничение времени, отключение ресурса и удаление данных. Академия ничего не арендует.',
  'Отдельный узел выбирайте после замеров. Учитывайте пик RAM и VRAM, совместимость ускорителя, запас на контекст, питание, обновления и отдельный носитель. Закрытый стенд должен проходить испытание без внешних сервисов.'
 ];
 function equipment(y){
  const b=y.bench?.values;
  const rec=!b?'Сначала измерьте короткий диалог и ответ по документу на текущей машине. Выполните три повтора после прогрева. Введите медиану задержки для выбранной задачи и пик памяти процесса.':
   b[1]>b[0]?'Пик превысил доступный бюджет на '+(b[1]-b[0])+' МиБ. Проверьте меньший контекст и более компактную модель, затем повторите замер. Учтите системный резерв.':
   b[4]<b[5]?'Качество ниже вашей цели. Сверьте эталон, поиск и выбранную модель до решения о покупке.':
   b[2]>b[3]?'Памяти достаточно для этой пробы. Измерьте отдельно очередь, поиск и генерацию. Сравните два движка при одинаковом входе перед выбором ускорителя.':
   'Текущая конфигурация проходит ваши три порога. Продолжайте на ней. Проверьте ещё длинный диалог и запуск без сети.';
  const fields=['Бюджет памяти после резерва, МиБ','Пик процесса, МиБ','Задержка, мс','Допустимая задержка, мс','Верно из 10','Минимум верных из 10'];
  return `<section class="panel" id="hardware">${over('Стенд и измерения')}<h2>Выбор оборудования</h2>
   <p>Выбор режима меняет рекомендации. Никакие ресурсы не запускаются и не оплачиваются.</p><div class="yr-tabs">${Y.modes.map((name,i)=>tab('machine',i,name,i===y.mode)).join('')}</div>
   <p>${guidance[y.mode]}</p><div class="callout"><b>${b?'По вашей последней серии · '+showTime(y.bench.t):'Покупка для старта не требуется'}</b><p>${esc(rec)}</p></div>
   <form id="yr-bench" class="stack"><div class="yr-pair">${fields.map((label,j)=>numberField('v'+j,label,b?.[j],j<4?1:0,j<2?1048576:j<4?3600000:10)).join('')}</div>
    <div><button class="secondary">Сохранить замер и оценить</button></div></form>
   ${button('guide:2','Руководство по стенду','ghost')}</section>`;
 }
 function numberField(name,label,v,min,max){
  return `<label class="yr-field">${esc(label)}<input name="${name}" type="number" inputmode="numeric" min="${min}" max="${max}" step="1" required value="${v??''}"></label>`;
 }
 function versions(y){
  return `<section class="panel">${over('История версий')}<h2>Журнал испытаний</h2>
   <p>${y.log.length?'Каждая запись отражает данные, введённые учеником.':'Пока нет испытаний. Записи появятся после первой защиты или репетиции.'}</p>
   ${y.log.slice().reverse().map(r=>`<div class="yr-history"><small>${showTime(r.t)}</small><strong>${esc(releases[r.i])}</strong>${tag(levels[r.level],r.level===2)}
     <p>Автономность ${r.autonomy}/3 · Качество ${r.quality}/10 · Задержка ${r.latencyMs} мс</p></div>`).join('')}</section>`;
 }
 const kitURL='https://stepanmiller.github.io/cyber-academy-2027/core-lab.zip';
 function kit(){return `<div class="yr-kit"><span class="symbol">${icon('linux',25)}</span><div><strong>Учебный комплект Core</strong>
  <p>Python, диалог, локальные адаптеры, заметки, MCP и проверка копии. Начните с README. Веса моделей не включены. Изучите каждый шаг до запуска.</p>
  <div class="row"><a class="yr-link" href="${kitURL}" rel="noopener noreferrer" download>${icon('download',16)} Скачать ZIP</a>
  <a href="https://github.com/stepanMiller/cyber-academy-2027/tree/main/core-lab" target="_blank" rel="noopener noreferrer">Открыть исходники</a></div></div></div>`}
 function project(){
  const y=ctx(),n=Y.next(state,y),r=Y.report(state,y);
  return `<div class="yr stack">${h('MILLER AI Sovereign System','Личный инженерный проект. Интерфейс, память, модели и инструменты можно заменять по отдельности.')}
   <div class="yr-pair"><section class="panel">${over('Текущий компонент')}<h2>${esc(weeks[n.i].product)}</h2>
    <p>Проверено учеником · ${r.project.selfTested} из 48<br>Репетиции · ${r.project.simulated} из 48</p>${route(n.i,'Неделя '+(n.i+1)+' · К заданию','primary')}</section>${kit()}</div>
   <section class="panel">${over('Контрольные точки')}<h2>От первого диалога до автономной системы</h2>
    <div class="yr-list">${releases.map((v,q)=>`<button data-do="defence:${q}"><span class="yr-num">Q${q+1}</span><span>${esc(v)}<small>${esc(modules[3*q+2])} · недели ${q*12+1}–${q*12+12}</small></span>
    ${tag(y.milestones[q]?levels[y.milestones[q].level]:'Без защиты',y.milestones[q]?.level===2)}</button>`).join('')}</div>
    <p>Для продолжения после экзаменов квартала достаточно честно отмеченной репетиции. Реальную готовность подтверждайте отдельным испытанием на своём стенде. Академия не подключается к вашей машине для проверки.</p>
    ${button('defence:3','Десять целей защиты '+icon('right',16),'ghost')}</section>
   ${versions(y)}${equipment(y)}
   <section class="panel"><h2>Реестр компонентов</h2>${modules.map((name,m)=>`<details><summary>${pad(m+1)} · ${esc(name)}</summary>${[0,1,2,3].map(j=>{
    const i=m*4+j;return `<div class="between">${route(i,pad(i+1)+' · '+weeks[i].product)}${tag(levels[y.work[i].proof],y.work[i].proof===2)}</div>`}).join('')}</details>`).join('')}</section></div>`;
 }
 function defence(){
  const y=ctx(),q=releaseNo,ready=y.papers[q*3+2].passed;
  const actual=ready&&(q<3||y.goals.every(Boolean));
  return `<div class="yr narrow stack"><div>${over('Контрольная точка · Q'+(q+1))}${h(releases[q],'Выполните сценарии на вымышленных данных. До опыта зафиксируйте критерии успеха и допустимое время.')}</div>
   <section class="panel"><h2>Программа испытаний</h2><ol>${demos[q].map(x=>`<li>${esc(x)}</li>`).join('')}</ol>
    <p>Сделайте 10 разных проверяемых запросов. Запишите число верных ответов и медиану времени до полного ответа. Три испытания независимости оценивайте отдельно. Любое нарушение прав блокирует реальный допуск.</p>
    <div class="row">${button('paper:'+(3*q+2),'Экзамен '+pad(3*q+3))}${button('go:project','К проекту','ghost')}</div></section>
    ${q===3?`<section class="panel"><h2>Десять целей · ${y.goals.filter(Boolean).length} из 10</h2>
     <p>После последнего экзамена отмечайте только то, что лично продемонстрировали. Самооценка не заменяет экзамены.</p>
     <div class="yr-list">${goals.map((g,j)=>`<button data-do="achieve:${j}" aria-pressed="${y.goals[j]}" ${ready?'':'disabled'}>${num(j+1,g)}${tag(y.goals[j]?'Проверено':'Ожидает',y.goals[j])}</button>`).join('')}</div></section>`:''}
    <section class="panel">${over(y.milestones[q]?'Последняя достигнутая ступень · '+levels[y.milestones[q].level]:'Запись испытания')}
     ${!ready?`<h2>Сначала пройдите три модуля квартала</h2><p>Результат появится после экзаменов и вашей проверки.</p>${mainButton()}`:
     `<form id="yr-release" class="stack">
      <label class="yr-field">Вид проверки<select name="level" required><option value="1">Репетиция на модели</option><option value="2" ${actual?'':'disabled'}>Проверено учеником на своём стенде</option></select></label>
      ${actual?'':'<small>Для самостоятельной защиты нужны 10 проверенных целей.</small>'}
      <div class="yr-pair">${numberField('quality','Верно из 10',null,0,10)}${numberField('latency','Медиана времени ответа, мс',null,1,3600000)}</div>
      <b>Какие испытания успешно пройдены?</b>${tests.map((t,j)=>`<label class="yr-tick"><input type="checkbox" name="ok${j}">${t}</label>`).join('')}
      <label class="yr-tick"><input type="checkbox" required name="accept">Я выполнил сценарии для выбранного режима, проверил границы доступа и зафиксировал ограничения.</label>
      <small>Для реального стенда обязательны три успешные проверки автономности. Качество и время хранятся отдельно.</small>
      <div role="alert" id="yr-warning" class="warn"></div><div><button class="primary">Сохранить испытание</button></div>
     </form>`}</section></div>`;
 }
 function labs(){
  const y=ctx(),n=Y.next(state,y);
  const open=({i})=>labFilter==='all'||(labFilter==='ready'?Y.canWeek(state,y,i)&&!complete(y.work[i]):labFilter==='passed'?complete(y.work[i]):weeks[i].quarter===Number(labFilter));
  const entries=weeks.map((w,i)=>({w,i})).filter(open);
  return `<div class="yr stack">${h('Лаборатории','Все опыты используют учебные данные. Свободная практика не меняет оценки. Подтверждайте решение внутри урока или практикума.')}
  <div class="yr-pair">${freeTiles()}</div>
  <section class="panel"><div class="between"><h2>Инженерные опыты</h2>${button('go:project','Стенд · '+Y.modes[y.mode],'ghost')}</div>
   <div class="yr-tabs actions">${[['all','Все 48'],['ready','Доступные'],['passed','Зачтены'],...[0,1,2,3].map(q=>[String(q),'Q'+(q+1)])].map(([k,title])=>tab('filterlab',k,title,k===labFilter)).join('')}</div>
   ${entries.length?entries.map(({i})=>row(y,i,n)).join(''):`<p>В этой группе пока нет практикумов. Откройте текущий шаг, чтобы продолжить.</p>${mainButton()}`}
  </section>${kit()}</div>`;
 }
 function annualSkills(){
  const y=ctx(),n=Y.next(state,y);
  return `<section class="panel yr"><h2>Реестр компетенций · ${counts(y).done} из 48</h2><p>Слева — навык недели и статус практического подтверждения. Справа — учебный зачёт в Академии.</p>
   ${modules.map((m,j)=>`<details ${j===weeks[n.i].module?'open':''}><summary>${pad(j+1)} · ${esc(m)}</summary>${[0,1,2,3].map(k=>row(y,4*j+k,n,true)).join('')}</details>`).join('')}</section>`;
 }
 function progress(){
  const y=ctx(),c=counts(y),r=Y.reviews(y),stage={lab:'Опыт',task:'Задача',quiz:'Проверка',review:'Повторение',exam:'Экзамен'};
  return `<section class="panel yr"><div class="between"><h2>Годовая программа</h2>${button('go:project','Версии Core','ghost')}</div>
   <p>Зачтено недель · ${c.done} из 48. Экзаменов модулей · ${c.passed} из 12.</p>${progressBar(c.done,48,'Недель зачтено')}
   <details><summary>План повторения · ${r.length} тем программы</summary>
   ${r.length?r.map(a=>`<div class="between">${route(a.week-1,a.title)}${tag(a.ready?'Сегодня':showTime(Date.parse(a.dueAt)),a.ready)}</div>`).join(''):'<p>После первого практикума появятся даты повторений.</p>'}</details>
   <details><summary>Разбор ошибок практикумов · ${y.errors.length}</summary>
   ${y.errors.slice(-50).reverse().map(e=>`<div class="between">${route(e.i,stage[e.key]+' · '+weeks[e.i].title)}<small>${showTime(e.t)}</small></div>`).join('')||'<p>Ошибок пока нет.</p>'}
   <small>Здесь видны последние 50 событий. Полная запись сохраняется в учебном JSON.</small></details>
   <div class="row actions">${button('go:exam','Результаты экзаменов') }${button('go:mentor','Контекст преподавателя','ghost')}</div></section>`;
 }
 function terms(q){
  const rows=course.flatMap((c,i)=>[...c.term,weeks[i].title,weeks[i].skill].join(' ').toLowerCase().replace(/ё/g,'е').includes(q)?[i]:[]);
  return rows.length?`<section class="panel yr actions"><h2>Словарь программы · ${rows.length}</h2><div class="yr-terms">${rows.map(i=>{
   const [a,b,d]=course[i].term;
   return `<details class="rec-entry"><summary><b class="teal">${esc(a)}</b> ${esc(b)}</summary><p>${fmt(d)}</p>${route(i,'Неделя '+(i+1)+' · '+weeks[i].title)}</details>`;
  }).join('')}</div></section>`:'';
 }
 function allDue(){
  const base=state.units.flatMap((u,i)=>mastered(u)?[{t:u.due,year:false,i,title:LESSONS[i].title}]:[]);
  return [...base,...Y.reviews(ctx()).map(r=>({t:Date.parse(r.dueAt),year:true,i:r.week-1,title:r.title}))].sort((a,b)=>a.t-b.t);
 }
 function review(){
  const list=allDue(),due=list.filter(r=>r.t<=Date.now()),a=due[0];
  if(!reviewed&&!a?.year)return null;
  return `<div class="yr narrow stack">${h('Повторение')}<section class="panel">
   ${reviewed?`<h2>${reviewed.ok?'Верно':'Ещё раз через сутки'}</h2><p>${esc(reviewed.note)}</p><p>Следующий срок · ${showTime(reviewed.t)}</p>${call('againyr','Дальше')}`:
    over('Неделя '+(a.i+1)+' · Осталось '+due.length)+answers(a.i,3,'reviewyr')}</section></div>`;
 }
 function agenda(){
  const list=allDue();
  return !list.length?'':`<section class="panel yr actions"><div class="yr-terms"><h2>Индивидуальный план</h2>
   ${list.map(x=>`<div class="between">${x.year?route(x.i):button('lesson:'+x.i,esc(x.title),'ghost')}${tag(x.t<=Date.now()?'Сегодня':showTime(x.t),x.t<=Date.now())}</div>`).join('')}</div></section>`;
 }
 function portable(){
  const y=ctx(),r=Y.report(state,y),n=Y.next(state,y);
  const diagnostics=state.diag.length;
  return {schema:'academy.learning/2',issuedAt:new Date().toISOString(),revision:account&&!dirty&&!conflict?account.revision:null,
   ...r,foundationSummary:r.foundation,diagnostic:{answered:diagnostics,correct:diagnostics===6?tested(state.diag,DIAG):null,total:6},
   currentTopic:action(n)[2],
   foundation:state.units.map((u,i)=>({title:LESSONS[i].title,mastered:mastered(u),mistakes:u.miss,lab:u.lab})),
   weeks:weeks.map((w,i)=>({id:w.id,title:w.title,skill:w.skill,requires:w.needs,mastered:complete(y.work[i]),product:w.product,proof:levels[y.work[i].proof],mistakes:y.work[i].miss})),
   exams:[...state.exams.map(e=>({name:'Основы',at:e.t,points:tested(e.a,EXAM),total:12,passed:passed(e.a)})),...y.papers.flatMap((p,j)=>p.history.map(e=>({name:modules[j],at:e.t,points:e.points,total:4,passed:e.points===4})))],
   reviews:allDue().map(e=>({title:e.title,dueAt:new Date(e.t).toISOString()})),
   mistakes:[...state.errors.map(e=>({topic:LESSONS[e.i].title,at:e.t,step:e.key})),...y.errors.map(e=>({topic:weeks[e.i].title,at:e.t,step:e.key}))].sort((a,b)=>a.at-b.at)};
 }
 function mentor(){
  const y=ctx(),n=Y.next(state,y),i=teacherWeek<0?n.i:teacherWeek,w=weeks[i],topic=i===n.i?action(n)[2]:w.title;
  const status=account?'Преподавателю доступны только подтверждённые сервером результаты после вашего согласия.':'Сейчас вы в локальном режиме. Для чтения через MCP войдите в серверный профиль и разрешите подключение в ChatGPT.';
  return `<div class="yr stack">${h('Преподаватель','Свяжите самостоятельную работу, текстовый разбор и голосовое занятие. Выбор канала не даёт учебных баллов.')}
   <div class="yr-pair"><section class="panel">${over(nowTitle(i))}<h2>${esc(topic)}</h2>
     <p>Предложение для начала занятия</p><div class="callout"><p>Прочитай мой прогресс и следующий шаг через Cyber Academy 2027. Разбери со мной тему «${esc(topic)}» на другом примере. Задай один вопрос и дождись моего объяснения. Свяжи его с компонентом «${esc(w.product)}». Решение задания оставь мне.</p></div>
     <div class="row">${mainButton()}${route(i,'Открыть неделю')}</div></section>
    <section class="panel"><h2>Точка продолжения</h2><p>Что разобрать дальше? Сохранится только выбранная неделя, канал, цель и время. Аудио и текст разговора в Академию не передаются.</p>
     <form id="yr-session" class="stack">
      <label class="yr-field">Неделя<select name="week">${weeks.map((x,j)=>`<option value="${j}" ${j===i?'selected':''}>${pad(j+1)} · ${esc(x.title)}</option>`).join('')}</select></label>
      <label class="yr-field">Канал<select name="channel"><option value="0">Голос</option><option value="1">Текст</option><option value="2">Самостоятельно</option></select></label>
      <label class="yr-field">Продолжить с<select name="focus"><option value="0">Объяснения принципа</option><option value="3">Нового примера</option></select></label>
      <button class="secondary" ${state.diag.length?'':'disabled'}>Сохранить точку</button>${state.diag.length?'':'<small>Сначала начните диагностику.</small>'}
     </form></section></div>
    <section class="panel"><h2>Последние точки</h2>${y.sessions.slice(-6).reverse().map(e=>`<div class="between">${route(e.i)}<small>${['Голос','Текст','Самостоятельно'][e.channel==='voice'?0:e.channel==='text'?1:2]} · ${e.focus==='practice'?'новый пример':'объяснение'} · ${showTime(e.t)}</small></div>`).join('')||'<p>Точек пока нет. Официальный шаг определяется вашими заданиями.</p>'}</section>
    <section class="panel"><h2>Чтение через MCP</h2><p>${status} В одном чате начните с текстовой сверки, затем переключитесь на голос, если он доступен. Если в голосовом режиме нет плагина, используйте уже полученную сводку и запросите обновление текстом. Зачёт появится только после проверки в Академии.</p>
    <div class="row">${button('go:profile','Профиль и доступ')}<a target="_blank" rel="noopener noreferrer" href="https://github.com/stepanMiller/cyber-academy-2027/blob/main/docs/CHATGPT.md">Инструкция подключения</a></div></section>
    <section class="panel"><h2>Собственный преподаватель</h2><p>Переносимая сводка JSON содержит навыки, экзамены, ошибки, сроки и статусы проекта. Она не содержит имя, черновики, ключи или тексты ответов. Храните файл приватно. Для полного восстановления используйте «Прогресс» → «Скачать JSON».</p>
    ${button('portable','Скачать учебную сводку')}</section></div>`;
 }
 function update(k,i,v,active=true){
  if(transferring)return false;
  try{if(!Y.act(state,k,i,v))return false}
  catch(e){notice('Изменение не внесено. Сохраните JSON и проверьте версию учебного журнала.');return false}
  save(active);return true;
 }
 function handle(cmd,value){
  const n=Number(value),i=currentWeek,u=ctx().work[i];
  switch(cmd){
   case 'study':study(n);break;
   case 'phase':study(i,n);break;
   case 'checkweek':{
    if(page!=='study'||step!==3||!update('quiz',i,n))break;
    if(n===Y.choice(i,1))study(i,4);
    else{feedback=`<div class="callout" role="status"><b>Попробуйте снова</b><p>${fmt(course[i].questions[0][4])}</p></div>`;render()}break;
   }
   case 'proof':if(page==='study'&&update('proof',i,n))render();break;
   case 'paper':if(modules[n]){examNo=n;go('paper')}break;
   case 'take':if(modules[n]&&Y.canExam(state,ctx(),n)){examNo=n;go('taking')}break;
   case 'paperpick':{
    if(page!=='taking')break;
    const a=[...ctx().papers[examNo].draft,n];
    if(update('exam',examNo,a))go(a.length===4?'paper':'taking');break;
   }
   case 'reviewyr':{
    const a=allDue()[0];if(page!=='review'||!a?.year||!update('review',a.i,n))break;
    reviewed={ok:n===Y.choice(a.i,3),note:course[a.i].questions[2][4],t:ctx().work[a.i].due};render();break;
   }
   case 'againyr':go('review');break;
   case 'machine':if(update('mode',0,n,false)){render();$('#hardware')?.scrollIntoView({block:'start'})}break;
   case 'defence':if(releases[n]){releaseNo=n;go('defence')}break;
   case 'achieve':if(page==='defence'&&update('goal',n,Number(!ctx().goals[n]))){
    render();$('#page')?.querySelector('[data-do="achieve:'+n+'"]')?.focus();
   }break;
   case 'filterlab':labFilter=value;render();break;
   case 'mentor':if(weeks[n]){teacherWeek=n;go('mentor')}break;
   case 'portable':downloadCopy(portable(),'academy-learning');break;
   case 'experiment':Examples.reset(i);break;
  }
 }
 document.addEventListener('submit',e=>{
  const f=e.target;if(!f.id?.startsWith('yr-'))return;
  e.preventDefault();const i=currentWeek,c=course[i],v=k=>Number(f.elements[k].value);
  switch(f.id){
   case 'yr-lab':{
    if(page!=='study'||step!==1)break;
    const a=v('pick0'),b=v('pick1'),ok=a===Y.choice(i,4)&&b===Y.choice(i,5);
    if(update('lab',i,[a,b,Number(ok)])){render();$('.yr-output')?.scrollIntoView({block:'nearest'})}break;
   }
   case 'yr-task':{
    if(page!=='study'||step!==2)break;
    const raw=f.elements.result.value.trim().replace(',','.');
    if(!/^\d+(?:\.\d+)?$/.test(raw)){feedback='<p class="warn" role="alert">Введите одно число без единиц.</p>';render();break}
    const ok=Number(raw)===Number(c.task[1]);
    if(update('task',i,Number(ok))){
     feedback=ok?'':`<div class="callout" role="status"><b>Разбор попытки</b><p>${fmt(c.task[2])}</p><p>Проверьте единицы и повторите расчёт самостоятельно.</p></div>`;
     render();
    }break;
   }
   case 'yr-release':{
    if(page!=='defence')break;
    const a=[0,1,2].filter(k=>f.elements['ok'+k].checked).length;
    if(v('level')===2&&a<3){$('#yr-warning').textContent='Для реального подтверждения пройдите три испытания или сохраните репетицию.';break}
    if(update('release',releaseNo,[v('level'),v('quality'),v('latency'),a]))go('project');
    break;
   }
   case 'yr-bench':if(page==='project'&&update('bench',0,[0,1,2,3,4,5].map(j=>v('v'+j)),false)){render();$('#hardware')?.scrollIntoView({block:'start'})}break;
   case 'yr-session':if(page==='mentor'&&update('session',v('week'),v('channel')+v('focus'),false)){teacherWeek=v('week');render();$('.yr-terms')?.focus()}break;
  }
 });
 function enter(dest){
  if(dest==='review')reviewed=null;
  if(dest!=='mentor')teacherWeek=-1;
 }
 return {home,roadmap,project,labs,mentor,weekView,handle,enter,paper,defence,exams,annualSkills,shortPlan,
  progress,terms,review,agenda,allDue,action,mainButton,portable,study,course,choices:ordered};
})();
