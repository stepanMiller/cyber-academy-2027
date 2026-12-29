// Shared by the static client, Node and Supabase Edge. Never put notes or tokens in the journal.
const AcademyYear=(()=>{
 'use strict';
 const tracks=['Cyber Security','AI & LLM Engineering','AI Sovereignty Lab'];
 const modules=[
  'Компьютер, сеть и границы данных','Код и воспроизводимая среда','Первая локальная LLM',
  'Данные и поиск по смыслу','Память и инструменты','Защита и проверка сервиса',
  'Математика и Transformer','Веса и адаптация','AI Security · Uncensored LLM & Abliteration',
  'Голос, изображение и браузер','Независимая инфраструктура','Испытания и защита проекта'
 ];
 const releases=['MILLER AI Core v0.1','MILLER AI Core v0.3','MILLER AI Core v0.6','MILLER AI Sovereign System v1.0'];
 const modes=['Минимальный локальный стенд','Арендуемый стенд','Собственный сервер'];
 const goals=['Развернуть локальную языковую модель','Объяснить вычисление следующего токена','Заменить поставщика без переделки интерфейса','Построить память и поиск с источниками','Подключить ограниченный инструмент и агента','Проверить защиту инфраструктуры','Оценить качество и границы модели','Восстановить данные на чистом стенде','Выполнить базовую задачу без интернета','Продолжить работу при отказе каждого внешнего поставщика'];
 // Week numbers here are human-readable. Activity and exam indices in JSON start at zero.
 const weeks=[
  ['Ресурсы первой машины','Рассчитать доступную память и резерв','Паспорт стенда',[]],
  ['Маршрут до локальной модели','Отличить свой процесс от соседнего узла','Карта соединений',[1]],
  ['Диалог по HTTP','Отделить доступность API от права на ответ','Контракт запроса',[2]],
  ['История и права Linux','Разграничить доступ к файлам и контексту','Каталог истории',[1,3]],
  ['Процесс и сценарий Bash','Проверить владельца, аргументы и код выхода','Проверка запуска',[4]],
  ['Python и JSON','Преобразовать сообщение и проверить типы','Адаптер сообщения',[3,5]],
  ['Git, целостность и секреты','Вернуть проверенную версию без ключей','Резерв репозитория',[4,6]],
  ['Linux, Docker и изоляция','Ограничить процесс, порт и том','Схема изолированного запуска',[2,5,7]],
  ['Токены и контекст','Уложить инструкции и историю в окно','Сборщик контекста',[3,6,8]],
  ['Локальный inference','Выбрать движок и проверить первый ответ','Локальная точка вывода',[1,8,9]],
  ['Интерфейс и смена модели','Сохранить историю и инструкции при замене','Клиент с двумя адаптерами',[6,10]],
  ['Испытание Core v0.1','Сравнить режимы при отключении движка','Первый протокол приёмки',[7,11]],
  ['PostgreSQL и доступ к строкам','Выбрать записи владельца в транзакции','Схема бесед',[4,6,12]],
  ['Векторы и близость','Сопоставить направления двух векторов','Контрольный набор эмбеддингов',[9,13]],
  ['pgvector и поиск','Выбрать метрику и проверить полноту поиска','Индекс с фильтром доступа',[13,14]],
  ['RAG с источниками','Подобрать фрагменты и проверить ссылку','Ответ с подтверждением',[9,15]],
  ['Загрузка документов','Отсечь дубликат и отозвать старую версию','Реестр источников',[7,16]],
  ['Долговременная память','Установить срок и проверить удаление','Хранилище согласованных фактов',[13,17]],
  ['Python и MCP','Ограничить вход и область чтения','Инструмент чтения',[3,6,18]],
  ['Агенты и Tool Calling','Остановить цикл и проверить действие','Агент с бюджетом шагов',[16,19]],
  ['Сеанс и защита веб-службы','Различить личность и право на объект','Матрица доступа',[8,13,20]],
  ['Модель угроз и обновления','Оценить риск по бюллетеню и пути данных','Реестр рисков',[7,21]],
  ['Мониторинг и расследование','Сопоставить метрики и события без текста бесед','Панель сигналов',[12,22]],
  ['Испытание Core v0.3','Доказать изоляцию памяти и инструментов','Протокол проверки RAG и MCP',[16,18,20,23]],
  ['Обучение, ошибка и градиент','Разделить выборки и измерить ошибку','Базовый прогноз',[14,24]],
  ['Нейрон и матрицы','Посчитать выход слоя и проверить размеры','Схема нейронной сети',[14,25]],
  ['Механизм внимания','Вычислить взвешенную сумму с маской','Визуальная проверка внимания',[9,26]],
  ['Устройство Transformer','Проследить путь токена до распределения','Карта блоков модели',[10,27]],
  ['Веса, форматы и KV-кэш','Различить данные модели и память сеанса','Паспорт весов',[1,28]],
  ['Квантизация','Измерить экономию и потерю точности','Сравнение форматов',[25,29]],
  ['Fine-tuning, LoRA и QLoRA','Оценить размер и совместимость адаптера','План обратимой адаптации',[25,26,30]],
  ['Оценка качества и стоимости','Сравнить качество, задержку и затраты','Таблица экспериментов',[23,31]],
  ['Safety Alignment, RLHF и DPO','Разобрать обучение на парах предпочтений','Шкала качества отказов',[28,31,32]],
  ['Активации и Abliteration','Различить вмешательства и границы выводов','Сравнение двух разрешённых моделей',[26,28,33]],
  ['Защита RAG, агентов и MCP','Различить подмену данных и инструкций','Контроль происхождения и прав',[17,19,22,34]],
  ['Испытание Core v0.6','Проверить регрессии и принять решение об откате','Отчёт о качестве и безопасности',[30,32,35]],
  ['Распознавание речи · STT','Посчитать ошибку распознавания слов','Проверяемая расшифровка',[23,36]],
  ['Синтез речи · TTS','Оценить задержку и проверить прерывание','Голосовой ответ',[18,37]],
  ['Мультимодальный контекст','Ограничить кадры и сверить распознанное','Вход для текста и изображений',[9,35,38]],
  ['Playwright на учебной странице','Проверить действие в изолированном браузере','Тест интерфейса',[6,21,39]],
  ['Планировщик и повторы','Исключить двойное выполнение задания','Очередь с ключами операций',[20,40]],
  ['Секреты и права служб','Проверить ротацию и отзыв доступа','Реестр разрешений',[7,21,41]],
  ['Маршрутизация моделей','Выбрать допустимый резерв при сбое','Политика маршрутов',[11,32,42]],
  ['Независимые копии и восстановление','Восстановить данные и сверить состав','Резервный комплект',[7,13,43]],
  ['Работа без сети','Найти и устранить скрытую зависимость','Профиль автономного запуска',[10,43,44]],
  ['Подключение личного проекта','Согласовать границы обмена с проектом','Адаптер учебного проекта',[19,40,45]],
  ['Выбор оборудования по замерам','Найти ограничение и проверить альтернативу','Решение по инфраструктуре',[1,32,46]],
  ['Защита Sovereign System','Провести независимую проверку десяти целей','Версия 1.0 и инструкция восстановления',[24,36,44,45,47]]
 ].map(([title,skill,product,needs],i)=>({id:'W'+String(i+1).padStart(2,'0'),title,skill,product,needs,module:Math.floor(i/4),quarter:Math.floor(i/12)}));
 const day=86400000, gaps=[1,3,7,14,30,60], choice=(i,k)=>(i*7+k*11+Math.floor(i/3)+1)%3;
 const keys=[3,1,0,2,0,2,0,3,3,0,2,3];
 const basePass=s=>s.exams.some(x=>{const a=x.a.map((n,i)=>Number(n===keys[i]));return a.reduce((n,v)=>n+v,0)>=10&&[0,3,6,9].every(j=>a[j]+a[j+1]+a[j+2]>=2)});
 const baseCount=s=>s.units.filter(u=>u.lab&&u.task&&u.quiz&&(u.extra||!(u.miss||u.hints||u.seen))).length;
 const complete=u=>u.lab&&u.task&&u.quiz;
 const init=()=>({
  work:weeks.map(()=>({lab:false,task:false,quiz:false,miss:0,level:0,due:0,proof:0,config:null})),
  papers:modules.map(()=>({passed:false,draft:[],history:[]})),milestones:[null,null,null,null],
  goals:goals.map(()=>false),sessions:[],bench:null,mode:0,log:[],errors:[]
 });
 const nat=(x,max=1e13)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
 const vector=(v,limits)=>Array.isArray(v)&&v.length===limits.length&&limits.every((n,j)=>nat(v[j],n));
 const canWeek=(s,y,i)=>!!weeks[i]&&s.diag.length===6&&baseCount(s)>=Math.min(12,3*(i+1))&&
  weeks[i].needs.every(n=>complete(y.work[n-1]))&&(i<4||y.papers[weeks[i].module-1].passed)&&
  (i<12||!!y.milestones[weeks[i].quarter-1]);
 const canExam=(s,y,m)=>!!modules[m]&&(m>0||basePass(s))&&y.work.slice(m*4,m*4+4).every(complete);
 const score=(m,a)=>a.reduce((n,x,j)=>n+Number(choice(m*4+j,2)===x),0);
 const reject=()=>{throw Error('Журнал программы 2.0 повреждён или требует новой версии. Сохраните исходную копию.')};
 function play(s,y,e,strict){
  const {k,i,v,t}=e;
  const u=y.work[i],p=y.papers[i];
  const week=()=>canWeek(s,y,i);
  const error=(j,kind)=>{y.work[j].miss++;y.errors.push({t,i:j,key:kind})};
  switch(k){
   case 'lab':
    if(!week()||!vector(v,[2,2,1])||strict&&u.lab)return false;
    if(v[2]!==Number(v[0]===choice(i,4)&&v[1]===choice(i,5)))return false;
    if(!u.lab)u.config=v.slice(0,2);
    if(v[2])u.lab=true;else error(i,k);
    break;
   case 'task':
    if(!u.lab||!nat(v,1)||strict&&u.task)return false;
    if(v)u.task=true;else error(i,k);
    break;
   case 'quiz':
    if(!u.task||!nat(v,2)||strict&&u.quiz)return false;
    if(v===choice(i,1)){
     if(!u.quiz){u.quiz=true;u.due=t+day}
    }else error(i,k);
    break;
   case 'review':
    if(!complete(u)||!nat(v,2)||strict&&u.due>t)return false;
    if(v===choice(i,3))u.level=Math.min(u.level+1,5);
    else{error(i,k);u.level=0}
    u.due=t+day*gaps[u.level];break;
   case 'proof':
    if(!complete(u)||!nat(v,2))return false;
    u.proof=v;break;
   case 'exam':{
    if(!canExam(s,y,i)||!Array.isArray(v)||!v.length||v.length>4||!v.every(n=>nat(n,2)))return false;
    if(strict&&(p.passed||v.length!==p.draft.length+1||!p.draft.every((x,j)=>x===v[j])))return false;
    if(v.length<4){if(!p.passed)p.draft=v;break}
    const points=score(i,v);
    p.history.push({t,a:v,points});p.draft=[];p.passed||=points===4;
    v.forEach((x,j)=>{const n=i*4+j;if(x!==choice(n,2)){error(n,k);y.work[n].due=Math.min(t,y.work[n].due)}});
    break;
   }
   case 'release':{
    if(!nat(i,3)||!y.papers[3*i+2].passed||!vector(v,[2,10,3600000,3])||v[0]===0||!v[2])return false;
    if(v[0]===2&&(i===3&&!y.goals.every(Boolean)||v[3]!==3))return false;
    const r={i,t,level:v[0],quality:v[1],latencyMs:v[2],autonomy:v[3]};
    y.log.push(r);if(!y.milestones[i]||v[0]>=y.milestones[i].level)y.milestones[i]=r;
    break;
   }
   case 'goal':if(!nat(i,9)||!nat(v,1)||!y.papers[11].passed)return false;y.goals[i]=!!v;break;
   case 'session':if(!nat(v,5)||!s.diag.length)return false;
    y.sessions.push({i,t,channel:['voice','text','independent'][v%3],focus:v>=3?'practice':'explain'});break;
   case 'mode':if(i!==0||!nat(v,2))return false;y.mode=v;break;
   case 'bench':if(i!==0||!vector(v,[1048576,1048576,3600000,3600000,10,10])||!v[0]||!v[1]||!v[2]||!v[3])return false;
    y.bench={t,values:v};break;
   default:return false;
  }
  return true;
 }
 function read(s){
  const y=init(),j=s.year;
  if(j===undefined)return y;
  if(j?.version!==2||!Array.isArray(j.events)||j.events.length>8000||Object.keys(j).length!==2)reject();
  let prior=0;const used=new Set();
  for(const e of j.events){
   if(!e||!nat(e.i,47)||!nat(e.t,9e12)||e.t<1||!nat(e.seq,8000)||!e.seq||e.seq<prior||
     typeof e.id!=='string'||!/^[0-9a-f]{24}$/.test(e.id)||used.has(e.id)||Object.keys(e).length!==6||!play(s,y,e,false))reject();
   used.add(e.id);prior=e.seq;
  }
  return y;
 }
 function act(s,k,i,v,t=Date.now()){
  const j=s.year||{version:2,events:[]},events=j.events;
  const e={k,i,v,t,seq:(events.at(-1)?.seq??0)+1,id:Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('')};
  const y=read(s);
  if(!nat(i,47)||!nat(t,9e12)||t<1||!play(s,y,e,true))return false;
  if(events.length>=8000||new TextEncoder().encode(JSON.stringify(s)).length>899300)reject();
  events.push(e);s.year=j;
  return true;
 }
 function retains(previous,candidate){
  if(!previous?.year?.events.length)return true;
  if(!candidate?.year)return false;
  const next=new Map(candidate.year.events.map(e=>[e.id,e]));
  return previous.year.events.every(e=>{
   const other=next.get(e.id);
   return !!other&&['seq','t','k','i','v'].every(key=>JSON.stringify(e[key])===JSON.stringify(other[key]));
  });
 }
 function merge(a,b,warnings){
  if(!a||!b)return a||b;
  const seen=new Map();
  for(const e of [...a.events,...b.events]){
   const x=seen.get(e.id);
   if(x&&['t','i','k','v','seq'].some(k=>JSON.stringify(x[k])!==JSON.stringify(e[k])))reject();
   seen.set(e.id,e);
  }
  const events=Array.from(seen.values()).sort((x,y)=>x.seq-y.seq||x.t-y.t||x.id.localeCompare(y.id));
  if(events.length>Math.max(a.events.length,b.events.length))warnings.push('Журнал 2.0 объединит события обеих версий. При параллельной работе продолжится последний целый черновик. Обе исходные копии останутся в архиве.');
  return {version:2,events};
 }
 function reviews(y,now=Date.now()){
  return y.work.flatMap((u,i)=>u.due?[{week:i+1,title:weeks[i].title,level:u.level,dueAt:new Date(u.due).toISOString(),ready:u.due<=now}]:[]).sort((a,b)=>a.dueAt.localeCompare(b.dueAt));
 }
 function next(s,y=read(s)){
  if(s.diag.length<6)return {action:'diagnostic',i:0};
  const n=baseCount(s);
  for(let i=0;i<48;i++){
   if(i<4&&n<3*(i+1))return {action:'lesson',i,index:n};
   const w=y.work[i],m=weeks[i].module,q=weeks[i].quarter;
   if(!complete(w))return {action:'week',i,stage:!w.lab?'lab':!w.task?'task':'quiz'};
   if(i===3&&!basePass(s))return {action:'foundation',i};
   if(i%4===3&&!y.papers[m].passed)return {action:'module_exam',i,m};
   if(i%12===11&&!y.milestones[q])return {action:'release',i,q};
  }
  const q=y.milestones.findIndex(r=>r.level<2);
  return q>=0||!y.goals.every(Boolean)?{action:'demonstration',i:(q<0?3:q)*12+11,q:q<0?3:q}:{action:'complete',i:47};
 }
 function loadPlan(s,y,now=Date.now()){
  const minutes=[30*s.hours,20*s.hours,10*s.hours],step=next(s,y);
  const recent=y.errors.slice(-4).filter(e=>e.i===step.i);
  const weak=s.diag.length===6&&s.diag.filter((x,i)=>x!==[0,1,2,3,1,2][i]).length>=3;
  const due=reviews(y,now).filter(r=>r.ready).length+s.units.filter(u=>u.due&&u.due<=now).length;
  let reason='Базовый ритм',shift=5*s.hours;
  if(weak&&step.i<4||due>=3&&step.i<12){
   minutes[0]+=shift;minutes[1]-=shift;reason='Больше времени на техническую базу и повторение';
  }else if(['release','demonstration'].includes(step.action)||recent.some(e=>e.key==='lab')){
   minutes[0]-=shift;minutes[2]+=shift;reason='Дополнительная практика проекта';
  }else if(recent.length||due>=3){
   minutes[0]-=shift;minutes[1]+=shift;reason='Повторение сложных понятий и разбор ошибок';
  }
  return {minutes,reason,due};
 }
 function report(s,y=read(s),now=Date.now()){
  const step=next(s,y),w=weeks[step.i],m=w.module,q=w.quarter;
  return {
   curriculum:'2027.2',weeksCompleted:y.work.filter(complete).length,weeksTotal:48,
   modulesPassed:y.papers.filter(p=>p.passed).length,modulesTotal:12,
   moduleExamAttempts:y.papers.reduce((count,p)=>count+p.history.length,0),
   foundation:{completed:baseCount(s),total:12,examPassed:basePass(s),requiredForLab:Math.min(12,3*(step.i+1))},
   current:{module:m+1,moduleTitle:modules[m],week:step.i+1,title:w.title,requires:w.needs,skill:w.skill,
    action:step.action,...(step.stage?{stage:step.stage}:{}),...(step.index!==undefined?{foundationLesson:step.index+1}:{})},
   workload:loadPlan(s,y,now),
   teacher:{lastSessions:y.sessions.slice(-3).map(e=>({week:e.i+1,channel:e.channel,focus:e.focus,at:new Date(e.t).toISOString()})),credit:'platform_only'},
   project:{name:'MILLER AI Sovereign System',target:releases[q],currentProduct:w.product,mode:modes[y.mode],
    simulated:y.work.filter(u=>u.proof===1).length,selfTested:y.work.filter(u=>u.proof===2).length,
    goalsReported:y.goals.filter(Boolean).length,goalsTotal:goals.length,
    milestones:releases.map((name,i)=>{const r=y.milestones[i];return {name,status:!r?'pending':r.level===2?'self_tested':'rehearsal',
      ...(r?{qualityOutOf10:r.quality,latencyMs:r.latencyMs,autonomyOutOf3:r.autonomy,reportedAt:new Date(r.t).toISOString()}:{})}})}
  };
 }
 return Object.freeze({tracks,modules,releases,modes,goals,weeks,gaps,choice,baseCount,basePass,complete,canWeek,canExam,read,act,retains,merge,reviews,next,loadPlan,report,score});
})();
if(typeof module==='object'&&module?.exports)module.exports=AcademyYear;
