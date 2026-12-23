let partView=0,stage=0,feedback='',showHint=false,checkResult=null,reviewNote=null;
const sectionNames=['Теория','Лаборатория','Задача','Проверка','Итог'];
const mode=u=>u.seen?'После разбора':u.hints?'С подсказкой':u.miss?'После исправления':'Самостоятельно';
function stageMax(u){return mastered(u)?4:u.task?3:u.lab?2:u.step>0?1:0}
function openLesson(i){
 if(!gate(state,i))return go(state.diag.length===6?'track':'diag');
 state.index=i;
 const u=state.units[i];
 stage=u.step;partView=u.part;resetFeedback();save();go('lesson');
}
function resetFeedback(){feedback='';showHint=false}
function setStage(x){
 const u=state.units[state.index];
 if(x>stageMax(u)&&!(x===1&&partView===2))return;
 stage=x;
 if(!mastered(u))u.step=Math.max(x,u.step);
 resetFeedback();save(true);render();
}
const hintKind=u=>!u.task?0:!u.quiz?1:2;
const questionsOf=(l,k)=>[l.task,l.quiz,l.extra][k];
function choices(q,act,skip=false){
 return `<div class="answers">${[...q.options,...(skip?['Пока не знаю']:[])].map((o,n)=>button(act+':'+n,`<span>${n===4?'?':'АБВГ'[n]}</span>${fmt(o)}`,'choice')).join('')}</div>`;
}
function lessonPage(){
 const i=state.index,u=state.units[i],l=LESSONS[i],part=l.parts[partView],advanced=stageMax(u);
 let body='';
 if(stage===0)body=`<section class="panel theory"><div class="eyebrow">Часть ${partView+1} из 3</div><h2>${fmt(part.title)}</h2>
 ${!partView?`<p class="lead">${fmt(l.why)}</p>`:''}<p>${fmt(part.text)}</p>
 ${partView===2?`<div class="callout"><b>Пример из практики</b><p>${fmt(l.example)}</p></div><p>${fmt(l.recap)}</p>
 <a class="source" target="_blank" rel="noopener noreferrer" href="${esc(l.source[1])}">${icon('external',16)}${esc(l.source[0])}</a>`:`<div class="callout"><b>${partView?'Вспомните':'Термин · '+esc(l.term)}</b><p>${partView?fmt(l.recap):esc(l.translation)+' — '+fmt(l.definition)}</p></div>`}
 <div class="between actions">${partView?button('part:'+(partView-1),icon('back',17)+' Назад','ghost'):'<span></span>'}${partView<2?call('part:'+(partView+1),'Дальше'):call('step:1','В лабораторию')}</div></section>`;
 if(stage===1)body=`<div id="lab"></div><div id="labNext" class="between actions">${labFoot(u)}</div>`;
 if(stage===2||stage===3){
  const k=stage===2?0:u.quiz&&aided(u)?2:1,q=questionsOf(l,k),ok=[u.task,u.quiz,u.extra][k];
  const intro=['Самостоятельная задача','Проверка понимания','Новая ситуация · без подсказок'][k];
  body=`<section class="panel"><div class="eyebrow">${intro}</div><h2 class="question">${fmt(q.q)}</h2>
  ${ok?`<div class="callout"><b>Верно</b><p>${fmt(q.why)}</p></div><div class="actions">${call('step:'+(stage+1),stage===2?'К проверке':'Итог урока')}</div>`:
  `${k===0?`<form class="row" id="taskForm"><input name="answer" aria-label="Ваш ответ" value="${esc(u.input)}" autocomplete="off" spellcheck="false" placeholder="Ваш ответ" required maxlength="180"><button class="primary">Проверить</button></form>`:choices(q,'answer')}
  <div aria-live="polite">${feedback?`<p class="warn">${feedback}</p>`:''}</div>
  ${k<2?`<div class="row actions">${button('hint',icon('mentor',18)+' Подсказка','secondary')}${k===0&&u.attempts[0]>0?button('solution','Показать разбор','ghost'):''}</div>
  ${showHint||k===0&&u.seen?`<div class="callout"><b>Наставник · офлайн</b><p>${k===0&&u.seen?fmt(q.why)+'<br>Ответ — <code>'+esc(q.answers[0])+'</code>':fmt(q.hint)}</p></div>`:''}`:'<p class="muted">После помощи или ошибки подтвердите навык на другом примере.</p>'}`}</section>`;
 }
 if(stage===4)body=`<section class="panel"><div class="eyebrow">${icon('check')} Урок зачтён · ${mode(u)}</div><h2>${fmt(l.term)} · ${fmt(l.translation)}</h2><p>${fmt(l.definition)}</p>
 <div class="callout"><b>Разбор проверки</b><p>${fmt(l.quiz.why)}</p>${u.extra?'<p>'+fmt(l.extra.why)+'</p>':''}</div>
 <p>Повторение — ${new Date(u.due).toLocaleString('ru-RU',{dateStyle:'long',timeStyle:'short'})}.</p>
 <div class="row">${i<11?call('lesson:'+(i+1),'Следующий урок'):call('go:exam','К экзамену')}${button('go:map','Карта навыков')}</div></section>`;
 return `<div class="narrow"><div class="eyebrow">Неделя ${Math.floor(i/3)+1} · Урок ${pad(i+1)}</div><h1>${esc(l.title)}</h1>
 <div class="steps">${sectionNames.map((name,j)=>button('step:'+j,`<span>${j+1}</span>${name}`,j===stage?'on':'',j>advanced)).join('')}</div>${body}</div>`;
}
function labFoot(u){return button('step:0',icon('back',17)+' Теория','ghost')+(u.lab?call('step:2','К задаче'):'<small>Выполните задание, чтобы перейти дальше</small>')}
function renderLab(id){
 const el=$('#lab'),isLesson=typeof id==='number',s=state,u=s.units[id];
 Labs.mount(el,id,()=>{
  if(!isLesson||s!==state||!el.isConnected)return;
  u.lab=true;save(true);$('#labNext').innerHTML=labFoot(u);
 },isLesson?u.work:s.free[id],value=>{
  if(!el.isConnected||s!==state)return;
  if(isLesson)u.work=value;else s.free[id]=value;
  save(true);
 });
}
function submitTask(value){
 const i=state.index,u=state.units[i],k=hintKind(u);
 if(mastered(u)||stage!==(k?3:2))return;
 if(!k){if(!String(value).trim())return;u.input=value}
 const ok=practice(state,i,k,value);
 if(ok){
  resetFeedback();
  if(mastered(u))stage=4;
  else if(k===1)feedback='Первый ответ верный. Подтвердите навык ещё одним решением.';
 }else feedback=k===0?'Пока не сходится. Проверьте единицы и формат ответа.':k===2?'Попробуйте ещё раз. При необходимости вернитесь к теории.':'Пока неверно. '+fmt(LESSONS[i].quiz.hint);
 save(true);render();
}
function examPage(){
 const ready=count(state)===12,hist=state.exams;
 return `<h1>Экзамены</h1><div class="stack">
 <section class="panel"><div class="eyebrow">Старт</div><h2>Входная диагностика</h2>
 <p>6 вопросов для выбора акцентов в обучении. Можно ответить «Пока не знаю».</p>
 ${call('go:diag',state.diag.length===6?'Результаты диагностики':'К диагностике')}</section>
 <section class="panel"><div class="eyebrow">Недели 1–4</div><h2>Контрольный экзамен</h2>
 <p>12 заданий без подсказок. Зачёт от 10 верных ответов и минимум 2 из 3 в каждом модуле. Ответы фиксируются сразу. Разбор откроется после сдачи.</p>
 <div class="row">${ready?call('go:test',state.draft.length?'Продолжить экзамен':hist.length?'Пересдать':'Начать экзамен'):button('resume',icon('lock',17)+' Зачтено '+count(state)+' из 12 · К обучению')}${hist.length?button('go:result','Последний результат'):''}</div></section>
 <section class="panel"><div class="eyebrow">Запланировано · Неделя 12</div><h2>BMSTU Readiness Exam</h2><p>Внутренняя проверка на изолированном стенде. Она не заменяет аттестацию университета. Квартальные экзамены и итоговая защита войдут в следующие релизы.</p></section></div>`;
}
function testPage(diag){
 const bank=diag?DIAG:EXAM,a=diag?state.diag:state.draft;
 const i=a.length;
 if(diag&&i===6)return results(true);
 const q=bank[i];
 return `<div class="narrow"><h1>${diag?'Входная диагностика':'Контрольный экзамен'}</h1>
 <section class="panel"><div class="between"><span class="eyebrow">Вопрос ${pad(i+1)} из ${bank.length}</span>${button('go:home','Продолжить позже','ghost')}</div>
 <progress value="${i}" max="${bank.length}" aria-label="Ответов"></progress>
 <h2 class="question">${fmt(q.q)}</h2>${choices(q,'pick',diag)}
 <small>При выборе ответ сохранится. Разбор откроется после последнего вопроса.</small></section></div>`;
}
function submitTest(n){
 const diag=page==='diag',bank=diag?DIAG:EXAM,a=diag?state.diag:state.draft;
 if(!diag&&(page!=='test'||count(state)!==12)||a.length>=bank.length)return;
 a.push(n);
 if(a.length===bank.length){
  const t=Date.now();
  bank.forEach((q,i)=>{
   if(q.correct===a[i])return;
   logError(state,q.lesson,diag?'diag':'exam',t);
   if(!diag)state.units[i].due=t;
  });
  if(!diag){state.exams=[...state.exams.slice(-199),{a,t}];state.draft=[];page='result'}
 }
 save(true);render();
}
function results(diag){
 const qs=diag?DIAG:EXAM,a=diag?state.diag:state.exams.at(-1).a;
 const score=tested(a,qs),weak=qs.filter((q,i)=>a[i]!==q.correct);
 return `<div class="narrow"><h1>${diag?'Итоги диагностики':passed(a)?'Экзамен зачтён':'Нужна доработка'}</h1>
 <section class="panel"><div class="eyebrow">Верных ответов · ${score} из ${qs.length}</div>
 <p>${weak.length?'Обратите внимание на темы — '+weak.map(q=>esc(LESSONS[q.lesson].title)).join(', ')+'.':'Все ответы верны. Закрепите навыки практикой.'}</p>
 <div class="row">${diag?call('resume','К обучению'):call(weak.length?'go:review':'go:progress',weak.length?'Повторить темы':'Мой прогресс')}${button('go:exam','Экзамены')}</div>
 <h2 class="actions">Разбор ответов</h2>${qs.map((q,i)=>`<details><summary>${a[i]===q.correct?'✓':'×'} · ${fmt(q.q)}</summary><p>Ваш выбор — ${fmt(q.options[a[i]]??'Пока не знаю')}</p><b class="teal">${fmt(q.options[q.correct])}</b><p>${fmt(q.why)}</p></details>`).join('')}</section></div>`;
}
function reviewPage(){
 const i=pending()[0],q=LESSONS[i]?.review;
 const items=state.units.map((u,k)=>[u.due,k]).filter(([d])=>d).sort(([x],[y])=>x-y);
 return `<div class="narrow"><h1>Повторение</h1><section class="panel">${reviewNote?`<h2>${reviewNote.ok?'Верно':'Вернёмся к теме через день'}</h2><p>${fmt(reviewNote.q.why)}</p>${call('go:review','Дальше')}`:q?`<div class="eyebrow">Осталось · ${pending().length}</div><h2 class="question">${fmt(q.q)}</h2>${choices(q,'repeat')}`:`<h2>На сегодня заданий нет</h2><p>Первое повторение будет через сутки после зачёта урока. При верных ответах интервал растёт до 3, 7, 14, 30 и 60 дней.</p>
 ${items.length?'<p>Следующая тема — '+esc(LESSONS[items[0][1]].title)+' · '+new Date(items[0][0]).toLocaleString('ru-RU')+'</p>':''}${call('resume','К обучению')}`}</section></div>`;
}
