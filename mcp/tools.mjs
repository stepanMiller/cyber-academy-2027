import AcademyYear from '../src/year.js';
// Portable, stateless JSON-RPC handler. The HTTP layer authenticates each request
// and supplies an account-bound reader. No tool accepts an account identifier.
const modern = '2026-07-28';
const legacy = ['2025-11-25', '2025-06-18', '2025-03-26'];
const versions = [modern, ...legacy];
const prefix = 'io.modelcontextprotocol/';
const serverInfo = { name: 'cyber-academy-2027', version: '2.0.0' };
const instructions = 'Читайте только результаты текущего ученика. Начинайте с get_progress и get_next_lesson, сверяйте revision. Поля completed и total относятся к 12 базовым урокам. В year хранится маршрут из 48 недель. Используйте teacher для связи устного и письменного занятий. Голос и переписка не дают зачётов. Отличайте репетицию от самостоятельной проверки. Если hasProfile=false, попросите ученика синхронизировать профиль в академии.';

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
  const answered = s.diag.length, total = diagnostic.length, y = AcademyYear.read(s);
  return {
    year: AcademyYear.report(s,y,now),
    diagnosticTopics: answered===total ? [0,2,3,7,8,9].map((n,j)=>({...lesson(n),correct:s.diag[j]===diagnostic[j]})) : [],
    completed: count(s), total: lessons.length, activeDays: new Set(s.days).size, hoursPerWeek: s.hours,
    diagnostic: { answered, total, correct: answered === total ? s.diag.filter((x, i) => x === diagnostic[i]).length : null },
    examAttempts: s.exams.length, latestExamPassed: s.exams.length ? exam(s.exams.at(-1)).passed : null,
    reviewsDue: AcademyYear.loadPlan(s,y,now).due
  };
}

function lessonResults(s, { lesson_index: index }) {
  const selected = index === undefined ? lessons.keys() : [index];
  return { ...(index===undefined?{activities:annualResults(s,false)}:{}), lessons: Array.from(selected, i => {
    const u = s.units[i];
    return {
      ...lesson(i), stage: stage(s, i), mastered: mastered(u), mode: mode(u),
      lab: u.lab, task: u.task, quiz: u.quiz, extra: u.extra, extraRequired: aided(u),
      attempts: { task: u.attempts[0], quiz: u.attempts[1], extra: u.attempts[2] },
      mistakes: u.miss, hints: u.hints, solutionViewed: u.seen
    };
  }) };
}

function annualResults(s,skills){
  const y=AcademyYear.read(s);
  return AcademyYear.weeks.map((w,i)=>{
    const u=y.work[i], mastered=AcademyYear.complete(u);
    const status=mastered?'mastered':!AcademyYear.canWeek(s,y,i)?'locked':u.task?'quiz':u.lab?'task':'lab';
    return {week:i+1,module:w.module+1,title:w.title,stage:status,mastered,...(skills?
      {skill:w.skill,requires:w.needs}:
      {lab:u.lab,task:u.task,quiz:u.quiz,mistakes:u.miss,product:w.product,practice:['pending','rehearsal','self_tested'][u.proof]})};
  });
}
function skillMap(s) {
  const y=AcademyYear.read(s);
  return { annualSkills:annualResults(s,true), projectGoals:AcademyYear.goals.map((goal,i)=>({goal,selfReported:y.goals[i]})), skills: s.units.map((u, i) => ({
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

function nextLesson(s,args,now) {
  const y=AcademyYear.read(s), r=AcademyYear.report(s,y,now), n=AcademyYear.next(s,y);
  const context={current:r.current,teacher:r.teacher,product:r.project.currentProduct};
  if(n.action==='diagnostic')return {...context,action:'diagnostic',answered:s.diag.length};
  if(s.draft.length)return {...context,action:'resume_exam',answered:s.draft.length};
  const [review]=[...reviewQueue(s,now),...AcademyYear.reviews(y,now)].sort((a,b)=>a.dueAt.localeCompare(b.dueAt));
  if(review?.ready&&n.action!=='lesson')return {...context,action:'review',...review};
  if(n.action==='lesson')return {...context,action:'lesson',...lesson(n.index),stage:stage(s,n.index),skill:lessons[n.index][1],theoryPart:s.units[n.index].part+1};
  if(n.action==='foundation'||count(s)===12&&!AcademyYear.basePass(s)&&!s.year)return {...context,action:'exam'};
  return {...context,action:n.action,week:n.i+1,title:r.current.title,skill:r.current.skill,
    ...(n.stage?{stage:n.stage}:{}),...(n.action==='module_exam'?{answered:y.papers[n.m].draft.length}:{})};
}
function examHistory(s,args){
  const y=AcademyYear.read(s);
  const all=[...s.exams.map(x=>({t:x.t,value:exam(x)})),...y.papers.flatMap((p,m)=>p.history.map(h=>({
    t:h.t,value:{module:m+1,title:AcademyYear.modules[m],correct:h.points,total:4,passed:h.points===4,submittedAt:date(h.t)}
  })))].sort((a,b)=>a.t-b.t);
  return recent(all,args,x=>x.value);
}
function mistakeHistory(s,args){
  const y=AcademyYear.read(s);
  const all=[...s.errors.map(x=>({t:x.t,value:mistake(x)})),...y.errors.map(e=>({t:e.t,value:{
    week:e.i+1,title:AcademyYear.weeks[e.i].title,stage:e.key,occurredAt:date(e.t)
  }}))].sort((a,b)=>a.t-b.t);
  return recent(all,args,x=>x.value);
}

const page = {
  offset: { type: 'integer', minimum: 0, maximum: 40000, default: 0 },
  limit: { type: 'integer', minimum: 1, maximum: 25, default: 10 }
};
const byLesson = { lesson_index: { type: 'integer', minimum: 0, maximum: lessons.length - 1 } };
const catalog = new Map([
  ['get_progress', ['Прогресс, диагностика, модуль, учебная нагрузка, проект MILLER, контрольные точки и контекст занятий.', {}, progress]],
  ['get_lesson_results', ['Без аргументов — базовые уроки и 48 практикумов с результатами проекта. lesson_index выбирает один базовый урок 0–11.', byLesson, lessonResults]],
  ['get_exam_results', ['Попытки базового экзамена и экзаменов 12 модулей, от новых к старым.', page,
    examHistory]],
  ['get_mistakes', ['История ошибок по урокам и этапам, от новых к старым.', page,
    mistakeHistory]],
  ['get_skill_map', ['Компетенции, зависимости недель и цели проекта. Статусы практики отмечает ученик.', {}, skillMap]],
  ['get_review_queue', ['Темы для повторения по сроку, включая будущие. Поле ready отмечает наступившие сроки.', {},
    (s, args, now) => ({ reviews:[...reviewQueue(s,now),...AcademyYear.reviews(AcademyYear.read(s),now)].sort((a,b)=>a.dueAt.localeCompare(b.dueAt)) })]],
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
export function validateHeaders(message, headers) {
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

export function httpStatus(message, response) {
  if (response === null) return 202;
  const code = response.error?.code;
  if ([-32700, -32600, -32020, -32022].includes(code)) return 400;
  if (code === -32601 && requestedVersion(message) === modern) return 404;
  return 200;
}

// loadProfile() must validate the snapshot and bind it to the token's subject.
// Project individual allowlisted fields, never copy arbitrary snapshot records.
export async function dispatch(message, loadProfile) {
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
