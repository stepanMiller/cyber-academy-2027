'use strict';
const TRACK = [
 ['Компьютер и сети','Устройство ОС, уровни OSI и передача кадров Ethernet','cpu'],
 ['IP-адресация','Маски, подсети и выбор маршрута','net'],
 ['Сетевые сервисы','Порты, DNS, HTTPS и фильтрация','globe'],
 ['Основы Linux','Пути, файлы, права доступа и группы','linux'],
 ['Администрирование Linux','Процессы, пользователи и группы, установка пакетов'],
 ['Рабочая среда','Редакторы nano и vim, Bash, проверка ключа SSH'],
 ['Виртуальные машины','Выбор архитектуры, образа и ресурсов, первая ВМ'],
 ['Изолированные сети','Адаптеры двух ВМ, снимки и проверка восстановления'],
 ['Воспроизводимая среда','Vagrant, образы контейнеров и ограничения ресурсов'],
 ['Защита сетей','Сегментация, коммутаторы и правила firewall'],
 ['Диагностика','Сборка стенда и поиск причины сбоя по уровням'],
 ['BMSTU Readiness Exam','Внутренний практический экзамен с повторной проверкой пробелов']
];
const DIAG = [
 ['Что произойдёт с сохранённым файлом на SSD после обычного выключения компьютера?',['Останется на диске','Перейдёт в RAM','Превратится в процесс','Будет удалён'],0,'Накопитель сохраняет данные без питания. Оперативная память нужна для работы запущенных программ.',0],
 ['Какое устройство обычно передаёт кадр по таблице MAC-адресов в одной локальной сети?',['DNS-сервер','Коммутатор','Источник питания','Веб-сервер'],1,'Коммутатор сопоставляет адрес назначения с портом внутри локальной сети.',2],
 ['Какой адрес находится в той же подсети, что и 192.0.2.11/24?',['192.0.3.11','192.1.2.11','192.0.2.90','198.51.100.11'],2,'При /24 совпадают первые 24 бита, то есть три полных октета.',3],
 ['Что подскажет браузеру IP-адрес узла по доменному имени?',['SSH','TCP','Файловая система','DNS'],3,'DNS помогает разрешить имя в адрес. Доступность приложения проверяют отдельно.',7],
 ['Какой порт по умолчанию используется для HTTPS через TCP?',['80','443','22','53'],1,'HTTPS обычно использует TCP 443. Сам номер порта не гарантирует шифрование.',8],
 ['Как попросить оболочку Linux показать путь текущего каталога?',['cp','cd','pwd','rm'],2,'Команда pwd выводит путь рабочего каталога. Команда cd меняет его.',9]
].map(([q,options,correct,why,lesson])=>({q,options,correct,why,lesson}));
// The server validates v1 snapshots without loading lesson text or answer keys.
const EXAM=typeof LESSONS==='undefined'?[]:LESSONS.map((l,lesson)=>({...l.exam,lesson}));
const dayMs=86400000, intervals=[1,3,7,14,30,60];
function blank(){return {version:1,hours:6,diag:[],exams:[],draft:[],errors:[],days:[],index:0,free:{},units:Array.from({length:typeof LESSONS==='undefined'?12:LESSONS.length},()=>({part:0,step:0,lab:false,task:false,quiz:false,extra:false,hints:0,seen:false,miss:0,due:0,level:0,attempts:[0,0,0],input:'',work:null}))}}
const aided=u=>u.hints>0||u.seen||u.miss>0;
const mastered=u=>u.lab&&u.task&&u.quiz&&(!aided(u)||u.extra);
const count=s=>s.units.filter(mastered).length;
const gate=(s,i)=>Number.isInteger(i)&&i>=0&&i<12&&s.diag.length===DIAG.length&&s.units.slice(0,i).every(mastered);
const tested=(a,qs)=>a.reduce((n,x,i)=>n+(x===qs[i].correct?1:0),0);
function passed(a){return a.length===12&&tested(a,EXAM)>=10&&TRACK.slice(0,4).every((_,i)=>tested(a.slice(i*3,i*3+3),EXAM.slice(i*3,i*3+3))>=2)}
function grade(q,value){
 if(q.options)return Number.isInteger(value)&&value===q.correct;
 return typeof value==='string'&&q.answers.includes(value.trim().replace(/\s+/g,' '));
}
function practice(s,i,k,value,t=Date.now()){
 if(!gate(s,i)||!Number.isInteger(k)||k<0||k>2)return false;
 const u=s.units[i],key=['task','quiz','extra'][k];
 if(!u.lab||u[key]||(k>0&&!u.task)||(k===2&&(!u.quiz||!aided(u))))return false;
 u.attempts[k]++;
 if(!grade(LESSONS[i][key],value)){
  u.miss++;logError(s,i,key,t);return false;
 }
 u[key]=true;
 if(mastered(u)){u.due=t+dayMs;u.step=4}
 return true;
}
function logError(s,i,key,t=Date.now()){s.errors.push({i,key,t});s.errors=s.errors.slice(-500)}
function repeat(s,i,good,t=Date.now()){
 if(!gate(s,i)||typeof good!=='boolean')return false;
 const u=s.units[i];if(!mastered(u)||u.due>t)return false;
 if(!good)logError(s,i,'review',t);
 u.level=good?Math.min(u.level+1,intervals.length-1):0;
 u.due=t+intervals[u.level]*dayMs;return true;
}
function calendarDay(d){
 if(!(typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)))return false;
 const midnight=new Date(d+'T00:00:00Z');
 return Number.isFinite(midnight.getTime())&&midnight.toISOString().slice(0,10)===d;
}
function validate(s){
 const eq=(v,n)=>Array.isArray(v)&&v.length===n;
 const nat=(n,max=1e13)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
 const answers=(a,n)=>Array.isArray(a)&&a.length<=n&&a.every(x=>nat(x,3)||n===6&&x===4);
 const ok=(x)=>{if(!x)throw Error('Копия не соответствует версии 1. Данные сохранены без изменений.')};
 ok(s?.version===1&&[4,6,10].includes(s.hours)&&nat(s.index,11)&&eq(s.units,12)&&answers(s.diag,6)&&answers(s.draft,11)&&Array.isArray(s.exams)&&s.exams.length<=200&&s.exams.every(e=>nat(e.t)&&eq(e.a,12)&&answers(e.a,12)));
 ok(Array.isArray(s.days)&&s.days.length<=5000&&s.days.every(calendarDay)&&Array.isArray(s.errors)&&s.errors.length<=500&&s.errors.every(e=>nat(e.i,11)&&['task','quiz','extra','review','exam','diag'].includes(e.key)&&nat(e.t)));
 ok(s.free&&typeof s.free==='object'&&!Array.isArray(s.free));
 for(const [i,u] of s.units.entries()){
  ok(['lab','task','quiz','extra','seen'].every(k=>typeof u[k]==='boolean')&&nat(u.part,2)&&nat(u.step,4)&&nat(u.level,5)&&nat(u.hints)&&nat(u.miss)&&nat(u.due)&&eq(u.attempts,3)&&u.attempts.every(x=>nat(x))&&typeof u.input==='string'&&u.input.length<=180);
  // Unsubmitted keyboard input is a draft, not an attempt.
  ok((!u.attempts[0]||u.lab)&&(!u.attempts[1]||u.task)&&(!u.attempts[2]||u.quiz&&aided(u)));
  ok((!u.task||u.lab&&u.attempts[0])&&(!u.quiz||u.task&&u.attempts[1])&&(!u.extra||u.quiz&&u.attempts[2])&&(!u.seen||u.attempts[0])&&(!u.step||gate(s,i))&&(!u.lab||gate(s,i))&&(u.step<2||u.lab)&&(u.step<3||u.task)&&((u.step!==4&&!u.due)||mastered(u))&&(!mastered(u)||u.due));
 }
 ok((!s.draft.length&&!s.exams.length||count(s)===12)&&(s.index===0||gate(s,s.index)));
 if(s.year!==undefined)(typeof AcademyYear==='object'?AcademyYear:require('./year.js')).read(s);
 ok(new TextEncoder().encode(JSON.stringify(s)).length<900000);
 return s;
}
function parseCopy(str){
 if(typeof str!=='string'||str.length>1000000)throw Error('Слишком большой файл');
 const obj=JSON.parse(str,(k,v)=>{if(['__proto__','constructor','prototype'].includes(k))throw Error('Недопустимое поле');return v});
 return validate(obj);
}

if(typeof module==='object'&&module&&module.exports)module.exports={blank,validate};
