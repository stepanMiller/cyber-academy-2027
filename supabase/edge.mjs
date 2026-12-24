// Supabase Edge. The gateway's legacy JWT filter is replaced with per-route
// authentication here. Never embed the service key in client-side code.
const {dispatch,validateHeaders,httpStatus}=(()=>{
// Portable, stateless JSON-RPC handler. The HTTP layer authenticates each request
// and supplies an account-bound reader. No tool accepts an account identifier.
const modern = '2026-07-28';
const legacy = ['2025-11-25', '2025-06-18', '2025-03-26'];
const versions = [modern, ...legacy];
const prefix = 'io.modelcontextprotocol/';
const serverInfo = { name: 'cyber-academy-2027', version: '1.1.0' };
const instructions = 'Читайте только результаты текущего ученика. Это внутренняя проверка на учебных моделях. Если hasProfile=false, попросите ученика синхронизировать профиль в академии.';

// Published lessons only. Tests check this projection against content.js,
// engine.js and record.js, without shipping the exercise bank to the server.
const blocks = ['Компьютер и сети', 'IP-адресация', 'Сетевые сервисы', 'Основы Linux'];
const lessons = [
  ['Ресурсы компьютера и ОС', 'Распределить CPU, RAM и диск', 3],
  ['Модели OSI и TCP/IP', 'Разобрать запрос по уровням', 1],
  ['Ethernet и коммутатор', 'Определить выходы кадра', 0],
  ['IPv4 и маска /24', 'Назначить свободный IPv4', 2],
  ['Подсети /26', 'Найти границы подсети', 0],
  ['Шлюз и маршрутизация', 'Выбрать шлюз и маршрут', 2],
  ['TCP, UDP и порты', 'Определить транспорт и порт', 0],
  ['DNS и разрешение имён', 'Связать имя с адресом', 3],
  ['HTTPS и сетевой фильтр', 'Ограничить доступ к веб-службе', 3],
  ['Навигация в Linux', 'Прочитать журнал по пути', 0],
  ['Копирование и перенос', 'Создать и переместить копию', 2],
  ['Права доступа и группы', 'Настроить группу и права', 3]
];
const diagnostic = [0, 1, 2, 3, 1, 2];
const mistakeTypes = ['task', 'quiz', 'extra', 'review', 'exam', 'diag'];
const lesson = i => ({ lesson_index: i, title: lessons[i][0] });
const aided = u => u.seen || u.hints > 0 || u.miss > 0;
const mastered = u => u.lab && u.task && u.quiz && (!aided(u) || u.extra);
const date = t => new Date(t).toISOString();
const count = s => s.units.filter(mastered).length;

function stage(s, i) {
  const u = s.units[i];
  if (mastered(u)) return 'mastered';
  if (s.diag.length !== diagnostic.length || i > count(s)) return 'locked';
  if (!u.lab) return u.step === 0 ? 'theory' : 'lab';
  return !u.task ? 'task' : !u.quiz ? 'quiz' : 'extra';
}

function mode(u) {
  if (!mastered(u)) return null;
  return u.seen ? 'После разбора' : u.hints ? 'С подсказкой' : u.miss ? 'После исправления' : 'Самостоятельно';
}

function exam({ a, t }) {
  const scores = blocks.map((title, i) => {
    const offset = i * 3;
    const correct = a.slice(offset, offset + 3).filter((x, j) => x === lessons[offset + j][2]).length;
    return { title, correct, total: 3 };
  });
  const correct = scores.reduce((sum, block) => sum + block.correct, 0);
  return {
    submittedAt: date(t), correct, total: lessons.length,
    passed: correct >= 10 && scores.every(block => block.correct >= 2), blocks: scores
  };
}

function reviewQueue(s, now) {
  return s.units.flatMap((u, i) => mastered(u)
    ? [{ ...lesson(i), level: u.level, dueAt: date(u.due), ready: u.due <= now }]
    : []).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

function progress(s, args, now) {
  const answered = s.diag.length, total = diagnostic.length;
  return {
    completed: count(s), total: lessons.length, activeDays: new Set(s.days).size, hoursPerWeek: s.hours,
    diagnostic: { answered, total, correct: answered === total ? s.diag.filter((x, i) => x === diagnostic[i]).length : null },
    examAttempts: s.exams.length, latestExamPassed: s.exams.length ? exam(s.exams.at(-1)).passed : null,
    reviewsDue: reviewQueue(s, now).filter(item => item.ready).length
  };
}

function lessonResults(s, { lesson_index: index }) {
  const selected = index === undefined ? lessons.keys() : [index];
  return { lessons: Array.from(selected, i => {
    const u = s.units[i];
    return {
      ...lesson(i), stage: stage(s, i), mastered: mastered(u), mode: mode(u),
      lab: u.lab, task: u.task, quiz: u.quiz, extra: u.extra, extraRequired: aided(u),
      attempts: { task: u.attempts[0], quiz: u.attempts[1], extra: u.attempts[2] },
      mistakes: u.miss, hints: u.hints, solutionViewed: u.seen
    };
  }) };
}

function skillMap(s) {
  return { skills: s.units.map((u, i) => ({
    ...lesson(i), skill: lessons[i][1], stage: stage(s, i), mastered: mastered(u), mode: mode(u)
  })) };
}

function recent(entries, { offset = 0, limit = 10 }, project) {
  const total = entries.length;
  const items = entries.slice().reverse().slice(offset, offset + limit).map(project);
  return { total, items, nextOffset: offset + items.length < total ? offset + items.length : null };
}

function mistake({ i, key, t }) {
  if (!mistakeTypes.includes(key)) throw Error();
  return { ...lesson(i), stage: key, occurredAt: date(t) };
}

function nextLesson(s, args, now) {
  if (s.diag.length < diagnostic.length) return { action: 'diagnostic', answered: s.diag.length };
  const i = s.units.findIndex(u => !mastered(u));
  if (i >= 0) return { action: 'lesson', ...lesson(i), stage: stage(s, i), skill: lessons[i][1] };
  if (s.draft.length) return { action: 'resume_exam', answered: s.draft.length };
  const [next] = reviewQueue(s, now);
  if (next?.ready) return { action: 'review', ...next };
  if (!s.exams.length || !exam(s.exams.at(-1)).passed) return { action: 'exam' };
  return { action: 'published_lessons_complete', nextReview: next };
}

const page = {
  offset: { type: 'integer', minimum: 0, maximum: 500, default: 0 },
  limit: { type: 'integer', minimum: 1, maximum: 25, default: 10 }
};
const byLesson = { lesson_index: { type: 'integer', minimum: 0, maximum: lessons.length - 1 } };
const catalog = new Map([
  ['get_progress', ['Общий прогресс, диагностика, учебная нагрузка и число повторений на сегодня.', {}, progress]],
  ['get_lesson_results', ['Результаты всех уроков или одного урока по индексу от 0 до 11.', byLesson, lessonResults]],
  ['get_exam_results', ['Баллы завершённых попыток контрольного экзамена по блокам, от новых к старым.', page,
    (s, args) => recent(s.exams, args, exam)]],
  ['get_mistakes', ['История ошибок по урокам и этапам, от новых к старым.', page,
    (s, args) => recent(s.errors, args, mistake)]],
  ['get_skill_map', ['Карта компетенций в симуляторе и самостоятельность выполнения.', {}, skillMap]],
  ['get_review_queue', ['Темы для повторения по сроку, включая будущие. Поле ready отмечает наступившие сроки.', {},
    (s, args, now) => ({ reviews: reviewQueue(s, now) })]],
  ['get_next_lesson', ['Следующий доступный урок или шаг по актуальным результатам.', {}, nextLesson]]
]);

function describe([name, [description, properties]]) {
  const securitySchemes = [{ type: 'oauth2', scopes: ['academy.read'] }];
  return {
    name, description, inputSchema: { type: 'object', properties, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    securitySchemes, _meta: { securitySchemes }
  };
}

const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const validId = x => typeof x === 'string' || Number.isSafeInteger(x);
const failure = (id, code, message, data) => ({
  jsonrpc: '2.0', id: validId(id) ? id : null, error: { code, message, ...(data ? { data } : {}) }
});
const unsupported = (id, requested) => failure(id, -32022, 'Unsupported protocol version', { requested, supported: versions });
const requestedVersion = message => message?.params?._meta?.[prefix + 'protocolVersion'];

// All supported tool names are plain ASCII. Requests using legacy initialize
// do not require the per-message metadata and routing headers added in 2026.
function validateHeaders(message, headers) {
  const version = headers.get('MCP-Protocol-Version');
  const requested = requestedVersion(message);
  if (requested !== undefined || version === modern) {
    const method = message?.method;
    const name = method === 'resources/read' ? message.params?.uri : message?.params?.name;
    if (!version || version !== requested || !method || headers.get('Mcp-Method') !== method ||
        (['tools/call', 'resources/read', 'prompts/get'].includes(method) && (!name || headers.get('Mcp-Name') !== name))) {
      return failure(message?.id, -32020, 'Header mismatch');
    }
  }
  if (version && !versions.includes(version)) return unsupported(message?.id, version);
  return null;
}

function httpStatus(message, response) {
  if (response === null) return 202;
  const code = response.error?.code;
  if ([-32700, -32600, -32020, -32022].includes(code)) return 400;
  if (code === -32601 && requestedVersion(message) === modern) return 404;
  return 200;
}

// loadProfile() must validate the snapshot and bind it to the token's subject.
// Project individual allowlisted fields, never copy arbitrary snapshot records.
async function dispatch(message, loadProfile) {
  if (!object(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string' ||
      'result' in message || 'error' in message) return failure(null, -32600, 'Invalid Request');
  if (!Object.hasOwn(message, 'id')) return null;
  const { id, method, params = {} } = message;
  if (!validId(id)) return failure(null, -32600, 'Invalid Request');
  const invalid = () => failure(id, -32602, 'Invalid params');
  if (!object(params) || (params._meta !== undefined && !object(params._meta))) return invalid();
  const version = requestedVersion(message);
  if (version !== undefined) {
    if (typeof version !== 'string') return invalid();
    if (version !== modern) return unsupported(id, version);
    const info = params._meta[prefix + 'clientInfo'];
    if (typeof info?.name !== 'string' || typeof info.version !== 'string' ||
        !object(params._meta[prefix + 'clientCapabilities'])) return invalid();
  }
  const ok = result => ({
    jsonrpc: '2.0', id, result: version ? { resultType: 'complete', ...result } : result
  });
  const capabilities = { tools: {} };
  if (method === 'server/discover') {
    if (!version) return invalid();
    return ok({ supportedVersions: versions, capabilities, instructions, _meta: { [prefix + 'serverInfo']: serverInfo } });
  }
  if (method === 'initialize' && !version) {
    const protocolVersion = legacy.includes(params.protocolVersion) ? params.protocolVersion : legacy[0];
    return ok({ protocolVersion, capabilities, serverInfo, instructions });
  }
  if (method === 'ping') return ok({});
  if (method === 'tools/list') {
    if (params.cursor !== undefined) return invalid();
    return ok({ tools: Array.from(catalog, describe) });
  }
  if (method !== 'tools/call') return failure(id, -32601, 'Method not found');
  const tool = catalog.get(params.name);
  if (!tool) return failure(id, -32602, 'Unknown tool');
  const [, properties, project] = tool;
  const args = params.arguments === undefined ? {} : params.arguments;
  if (!object(args)) return invalid();
  for (const [key, value] of Object.entries(args)) {
    if (!Object.hasOwn(properties, key) || !Number.isSafeInteger(value) ||
        value < properties[key].minimum || value > properties[key].maximum) return invalid();
  }
  try {
    const { revision, state } = await loadProfile();
    if (!Number.isSafeInteger(revision) || revision < 0 ||
        (state !== null && (state.version !== 1 || state.units.length !== lessons.length))) throw Error();
    const structuredContent = {
      revision, hasProfile: state !== null, ...(state === null ? {} : project(state, args, Date.now()))
    };
    return ok({ structuredContent, content: [{ type: 'text', text: JSON.stringify(structuredContent) }] });
  } catch {
    return ok({ isError: true, content: [{ type: 'text', text: 'Не удалось прочитать учебный профиль.' }] });
  }
}
return {dispatch,validateHeaders,httpStatus}})();
const {parseCopy}=(()=>{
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
 ok(new TextEncoder().encode(JSON.stringify(s)).length<900000);
 return s;
}
function parseCopy(str){
 if(typeof str!=='string'||str.length>1000000)throw Error('Слишком большой файл');
 const obj=JSON.parse(str,(k,v)=>{if(['__proto__','constructor','prototype'].includes(k))throw Error('Недопустимое поле');return v});
 return validate(obj);
}


return {parseCopy}})();
const base=Deno.env.get('SUPABASE_URL');
const issuer=base+'/functions/v1/academy';
const site='https://stepanmiller.github.io/cyber-academy-2027';
const origin=new URL(site).origin;
const publish=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default||Deno.env.get('SUPABASE_ANON_KEY');
const admin=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const resource=issuer+'/mcp',scope='academy.read';
const callback='https://chatgpt.com/connector_platform_oauth_redirect',client='cyber-academy-chatgpt';
const grants=['authorization_code','refresh_token'];
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, PUT, OPTIONS',
 'Access-Control-Allow-Headers':'Authorization, Content-Type, X-Academy, X-Academy-Profile',
 'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const json=(body,status=200,extra={})=>new Response(status===202?null:JSON.stringify(body),
 {status,headers:{...cors,'Content-Type':'application/json',...extra}});
const error=(name='invalid_request',status=400)=>json({error:name},status);
function fail(status){throw error('request_failed',status)}
const enc=new TextEncoder();
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const hash=async s=>b64(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const idOK=x=>typeof x==='string'&&/^[\w-]{43}$/.test(x);
const stamp=async id=>{const key=await crypto.subtle.importKey('raw',enc.encode(admin),{name:'HMAC',hash:'SHA-256'},false,['sign']);return b64(await crypto.subtle.sign('HMAC',key,enc.encode('academy:client:'+id)))};
async function known(x){
 if(x===client)return true;
 if(!/^[\w-]{43}\.[\w-]{43}$/.test(x||''))return false;
 const [a,b]=x.split('.');return (await stamp(a))===b;
}
function fields(search){
 const o=Object.create(null);for(const [k,v] of search){if(k in o)fail(400);o[k]=v}return o;
}
async function body(req,form=false,max=32768){
 if(!(req.headers.get('content-type')||'').toLowerCase().startsWith(form?'application/x-www-form-urlencoded':'application/json'))fail(415);
 if(Number(req.headers.get('content-length'))>max)fail(413);
 const raw=await req.text();if(enc.encode(raw).length>max)fail(413);
 if(form)return fields(new URLSearchParams(raw));
 try{return JSON.parse(raw,(key,x)=>{if(['__proto__','constructor','prototype'].includes(key))throw Error();return x})}
 catch{fail(400)}
}
async function upstream(path,payload,jwt,privileged=false){
 const key=privileged?admin:publish;
 if(!key)fail(503);
 const headers={apikey:key,'Content-Type':'application/json'};
 if(jwt)headers['Authorization']='Bearer '+jwt;
 else if(key.startsWith('eyJ'))headers['Authorization']='Bearer '+key;
 const r=await fetch(base+path,{method:payload?'POST':'GET',headers,body:payload?JSON.stringify(payload):undefined,
  redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok)fail(r.status===429?429:r.status>=500?502:path.startsWith('/auth/')?401:r.status===403?403:400);
 return r.status===204?null:r.json();
}
const oauth=(op,p)=>upstream('/rest/v1/rpc/academy_oauth',{op,p},null,true);
const read=(jwt,rpc,params={})=>upstream('/rest/v1/rpc/academy_'+rpc,params,jwt);
function profile(row){
 if(!row||!Number.isSafeInteger(row.revision)||row.revision<0)fail(502);
 return {revision:row.revision,state:row.state===null?null:parseCopy(JSON.stringify(row.state))};
}
function verify(q){
 return q&&q.redirect_uri===callback&&q.resource===resource&&q.response_type==='code'&&q.code_challenge_method==='S256'&&
  idOK(q.code_challenge)&&typeof q.state==='string'&&q.state.length>0&&q.state.length<=2048&&(!q.scope||q.scope===scope);
}
async function api(path,req,jwt){
 if(req.headers.get('x-academy')!=='1')fail(403);
 if(path==='login'||path==='refresh'){
  if(req.method!=='POST')fail(405);
  const b=await body(req);
  const login=path==='login';
  const params=login?{email:b.email,password:b.password}:{refresh_token:b.refresh_token};
  if(Object.values(params).some(x=>typeof x!=='string'||!x))fail(400);
  const t=await upstream('/auth/v1/token?grant_type='+(login?'password':'refresh_token'),params);
  if(!t.user?.id||!t.access_token||!t.refresh_token)fail(401);
  const data=login?profile(await read(t.access_token,'read')):{};
  return json({id:t.user.id,...data,access_token:t.access_token,refresh_token:t.refresh_token,expires:t.expires_at});
 }
 if(!jwt||!jwt.startsWith('eyJ'))fail(401);
 const user=await upstream('/auth/v1/user',null,jwt);
 if(!user?.id||user.is_anonymous)fail(401);
 const id=user.id,owner=req.headers.get('x-academy-profile');
 if(owner&&owner!==id)fail(403);
 const route=req.method+' '+path;
 if(route==='POST logout'){
  await upstream('/auth/v1/logout?scope=local',{},jwt);return json({ok:true});
 }
 if(route==='GET progress')return json({id,...profile(await read(jwt,'read'))});
 if(route==='POST consent'){
  const q=await body(req);
  if(!verify(q)||!(await known(q.client_id)))fail(400);
  const code=random();
  await oauth('approve',{owner:id,code:await hash(code),challenge:q.code_challenge,client:q.client_id});
  return json({code});
 }
 if(owner!==id)fail(403);
 if(route==='POST mcp/revoke')return json(await oauth('revoke_all',{owner:id}));
 if(route==='GET backups')return json(await read(jwt,'backups'));
 if(/^GET backups\/\d{1,15}$/.test(route)){
  const item=await read(jwt,'backup',{p_revision:Number(path.slice(8))});
  if(!item)fail(404);return json(item);
 }
 if(route==='PUT progress'){
  const b=await body(req,false,1800512);
  if(b.id!==id)fail(403);
  if(!Number.isSafeInteger(b.revision)||b.revision<0)fail(400);
  try{parseCopy(JSON.stringify(b.state));if(b.source!==undefined)parseCopy(JSON.stringify(b.source))}catch{fail(400)}
  const result=await read(jwt,'write',{p_revision:b.revision,p_state:b.state,p_source:b.source??null});
  if(result.conflict)fail(409);return json(result);
 }
 fail(404);
}
async function handler(req){
 const url=new URL(req.url),path=url.pathname.replace(/^\/(?:functions\/v1\/)?academy\/?/,'');
 const browser=req.headers.get('origin');
 if(browser&&browser!==origin)return error('invalid_origin',403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 const bearer=/^Bearer ([A-Za-z0-9._~-]+)$/i.exec(req.headers.get('authorization')||'')?.[1];
 if(path.startsWith('api/'))return api(path.slice(4),req,bearer);
 if(path==='mcp'){
  const denied=()=>json({error:'invalid_token'},401,{'WWW-Authenticate':'Bearer resource_metadata="'+issuer+'/.well-known/oauth-protected-resource", scope="'+scope+'"'});
  if(!idOK(bearer))return denied();
  if(req.method!=='POST')return json({},405,{Allow:'POST'});
  const message=await body(req,false,65536);
  const row=await oauth('read',{access:await hash(bearer),method:message?.method});
  if(row.denied)return denied();
  const r=validateHeaders(message,req.headers)??await dispatch(message,async()=>profile(row));
  return json(r,httpStatus(message,r));
 }
 const route=req.method+' '+path;
 if(route==='GET .well-known/oauth-protected-resource'||route==='GET .well-known/oauth-protected-resource/mcp')
  return json({resource,authorization_servers:[issuer],scopes_supported:[scope],bearer_methods_supported:['header']});
 if(route==='GET .well-known/openid-configuration'||route==='GET .well-known/oauth-authorization-server')
  return json({issuer,authorization_endpoint:issuer+'/authorize',token_endpoint:issuer+'/token',
   revocation_endpoint:issuer+'/revoke',registration_endpoint:issuer+'/register',response_types_supported:['code'],
   grant_types_supported:grants,scopes_supported:[scope],authorization_response_iss_parameter_supported:true,
   code_challenge_methods_supported:['S256'],token_endpoint_auth_methods_supported:['none'],revocation_endpoint_auth_methods_supported:['none']});
 if(route==='POST register'){
  const r=await body(req);
  if(!Array.isArray(r.redirect_uris)||r.redirect_uris.length!==1||r.redirect_uris[0]!==callback||
     (r.scope&&r.scope!==scope)||(r.token_endpoint_auth_method&&r.token_endpoint_auth_method!=='none'))return error('invalid_client_metadata');
  const id=random();
  return json({client_id:id+'.'+await stamp(id),redirect_uris:[callback],client_name:'ChatGPT',
   token_endpoint_auth_method:'none',grant_types:grants,response_types:['code'],scope},201);
 }
 if(route==='GET authorize'){
  const q=fields(url.searchParams);
  if(q.redirect_uri!==callback||!(await known(q.client_id)))return error();
  const dest=verify(q)?site+'/authorize.html#'+url.searchParams.toString():
    callback+'?'+new URLSearchParams({error:'invalid_request',state:q.state||'',iss:issuer});
  return new Response(null,{status:302,headers:{...cors,Location:dest}});
 }
 if(route==='POST token'||route==='POST revoke'){
  const f=await body(req,true);
  if(!await known(f.client_id)||f.client_secret||bearer)return error('invalid_client');
  if(route==='POST revoke'){
   if(!idOK(f.token))return error();
   await oauth('revoke',{client:f.client_id,token:await hash(f.token)});return json({});
  }
  if(f.resource!==resource)return error('invalid_target');
  if(f.scope&&f.scope!==scope)return error('invalid_scope');
  const initial=f.grant_type==='authorization_code';
  if(!grants.includes(f.grant_type))return error('unsupported_grant_type');
  if(initial&&(f.redirect_uri!==callback||!/^[\w.~\-]{43,128}$/.test(f.code_verifier||'')))return error('invalid_grant');
  const old=initial?f.code:f.refresh_token;
  if(!idOK(old))return error('invalid_grant');
  const access=random(),refresh=random();
  const result=await oauth(initial?'exchange':'refresh',{client:f.client_id,old:await hash(old),
   challenge:initial?await hash(f.code_verifier):null,access:await hash(access),refresh:await hash(refresh)});
  if(result.denied)return error('invalid_grant');
  return json({access_token:access,refresh_token:refresh,token_type:'Bearer',scope,expires_in:result.seconds});
 }
 return error('not_found',404);
}
Deno.serve(async req=>{
 try{return await handler(req)}
 catch(e){return e instanceof Response?e:error('server_error',500)}
});
