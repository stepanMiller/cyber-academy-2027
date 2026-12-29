'use strict';
// Public artifact smoke tests. This is an event adapter, not a browser layout test.
// The VM runs only the audited local release script with no network or shell.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const routes = require('./lab-paths.json');
const { validate, blank } = require('../src/engine.js');
const file = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8').replace(/\r\n/g, '\n');
const html = file('docs/index.html');
const script = html.match(/<script>([\s\S]+?)<\/script>/)?.[1] || '';
const handbook = ['CURRICULUM.md','docs/BMSTU.md','docs/LAB_SETUP.md','docs/SOURCES.md'];
const compiled = new vm.Script(script, { filename: 'docs/index.html' });
const digest = body => createHash('sha256').update(body).digest('base64');
function checkText(markup,...expected) {
  const text=markup.replaceAll('<br>','\n').replace(/<[^>]+>/g,'')
    .replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&#39;',"'")
    .replaceAll('&quot;','"').replaceAll('&amp;','&');
  for(const part of expected){
    assert.ok(text.includes(part.replaceAll('\x60','')), 'Missing text: '+part.slice(0,86));
  }
}

test('release: the public standalone artifact contains the current source and all four guides', () => {
  assert.ok(html.startsWith('<!doctype html>'));
  assert.ok(/<html lang="ru"/.test(html) && /<meta name="viewport"/.test(html));
  assert.ok(html.includes('<meta name="academy-server" content="0">'));
  for (const name of fs.readdirSync(path.join(__dirname,'..','src')).filter(f=>/\.(css|js)$/.test(f))) {
    const source = file('src/' + name).trim();
    assert.ok(html.includes(source), 'Outdated or missing source: ' + name + '. Run node build.cjs.');
  }
  for (const name of handbook) assert.ok(script.includes(JSON.stringify(file(name).trim())), 'Missing guide: ' + name);
});
test('release: a single CSP-pinned script and no external executable or style dependencies', () => {
  const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
  assert.ok(policy);
  const rules = policy.split(';').map(s => s.trim());
  for (const expected of [
    "default-src 'none'", "script-src 'sha256-" + digest(script) + "'",
    "connect-src 'self' https://udgmhccvfntfvmtvumhy.supabase.co", "base-uri 'none'", "form-action 'none'", "object-src 'none'"
  ]) assert.ok(rules.includes(expected), 'Expected CSP directive: ' + expected);
  assert.equal(rules.filter(s=>s.startsWith('script-src ')).length, 1);
  assert.equal((html.match(/<script\b/gi)||[]).length,1);
  assert.equal((html.match(/<\/script>/gi)||[]).length,1);
  assert.ok(!/<(?:link|iframe|object|embed)\b|@import\s|<script\s+src=/i.test(html));
  assert.ok(!/\b(?:eval|new Function)\s*\(/.test(script));
});
test('release: neutral defaults and no common credential, e-mail, home folder or token signatures', () => {
  assert.ok(script.includes('const DEFAULT_NAME="";'));
  // Keep personal identifiers out of this test as well as the published file.
  const probes = [
    /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i,
    /[A-Z]:[\\/]+Users[\\/]+|\/Users\/[^/\s]+\//i,
    /(?:gh[pousr]_|github_pat_|sb_secret_|vercel_blob_rw_|sk-(?:proj-)?)[A-Za-z0-9_-]{16,}/,
    /-----BEGIN [A-Z ]*PRIVATE KEY-----|BLOB_READ_WRITE_TOKEN|ACADEMY_USERS|SUPABASE_SERVICE_ROLE_KEY/,
    /(?<![A-Za-z0-9_-])[A-Za-z0-9_-]{43}(?![A-Za-z0-9_-])/,
    /["'](?:apiKey|access_token|refresh_token|password|client_secret)["']\s*:\s*["'][^"']+["']/i
  ];
  for(const [i,probe] of probes.entries()) assert.ok(!probe.test(html),'Review private-data signature '+i);
});

// Enough of the DOM for the actual release handlers, including form submission.
class Element {
  constructor() {
    this.events = {};
    this.kids = new Map();
    this.attributes = new Map();
    this.elements = { namedItem: key => this.querySelector('field-' + key) };
    this.dataset = {};
    this.classList = { remove(){}, toggle(){} };
    this.isConnected = true;
    this.value = '';
    this.textContent = '';
    this.open = false;
    this.innerHTML = '';
  }
  set innerHTML(markup) { this.markup = markup; this.kids.clear(); this.reset?.(); }
  get innerHTML() { return this.markup; }
  insertAdjacentHTML(_side, extra) { this.markup += extra; }
  querySelector(key) {
    if(!this.kids.has(key)) this.kids.set(key,new Element());
    return this.kids.get(key);
  }
  addEventListener(name, callback) { (this.events[name]??=[]).push(callback); }
  async fire(name, target=this) {
    for(const cb of this.events[name]||[]) await cb({target, preventDefault(){}});
  }
  closest(){return null;}
  setAttribute(k,v){this.attributes.set(k,v);}
  getAttribute(k){return this.attributes.get(k);}
  removeAttribute(k){this.attributes.delete(k);}
  focus(){this.focused=true;}
  scrollIntoView(){this.scrolled=true;}
  showModal(){this.open=true;}
  close(){this.open=false;this.onclose?.();}
  replaceChildren(){this.innerHTML='';}
  append(){}
  click(){}
  remove(){}
}

async function boot(storage=new Map()) {
  const document = new Element(), window = new Element();
  document.body = new Element();
  document.createElement = () => new Element();
  const node = s=>document.querySelector(s);
  node('#page').reset=()=>{ node('#labNext').innerHTML=''; };
  document.getElementById = k=>node('#'+k);
  node('meta[name="academy-server"]').content=html.match(/<meta name="academy-server" content="([01])">/)[1];
  window.scrollTo = ()=>{};
  const localStorage = {
    getItem:key => storage.get(key)??null,
    setItem:(key,value)=>storage.set(key,value)
  };
  let download;
  class FileURL extends URL {
    static createObjectURL(data){download=data;return 'blob:local-fixture';}
    static revokeObjectURL(){}
  }
  const context=vm.createContext({ document, window, localStorage, URL:FileURL, TextEncoder, crypto, Blob,
    setTimeout:fn=>fn(), clearTimeout(){}, fetch(){throw Error('No network allowed');} },
    { codeGeneration:{ strings:false, wasm:false } });
  await compiled.runInContext(context,{timeout:3000});
  const view = () => node('#page').innerHTML;
  const saved = () => validate(JSON.parse(storage.get('cyber-academy:v1')));
  const snapshot = () => vm.runInContext('({page,stage,article,DEFAULT_NAME,LESSONS,DIAG,EXAM})',context);
  async function click(action) {
    // Restrict the walk to enabled controls actually rendered at this step.
    const markup = [view(),node('#top').innerHTML,node('#rail').innerHTML,
      node('#modal').open ? node('#modal').innerHTML : '',
      view().includes('id="labNext"') ? node('#labNext').innerHTML : ''].join('');
    const buttons = markup.match(/<button\b[^>]*>/g)||[];
    assert.ok(buttons.some(b=>b.includes('data-do="'+action+'"')&&!/\bdisabled\b/.test(b)),
      'Missing enabled control '+action+' on '+snapshot().page);
    const el = new Element();
    el.dataset.do = action;
    el.closest = selector => selector==='button[data-do]'?el:null;
    await document.fire('click',el);
  }
  async function submit(id,name,value) {
    assert.ok(view().includes('id="'+id+'"'),'Missing form '+id);
    const form = new Element();
    form.id = id;
    form.elements[name]={value};
    await document.fire('submit',form);
  }
  async function record(action) {
    const el = new Element();
    el.dataset.record = action;
    el.closest = selector=>selector==='[data-record]'?el:null;
    await document.fire('click',el);
  }
  return { document, node, storage, view, saved, snapshot, click, submit, record, download:()=>download };
}

test('release: neutral first visit, optional local name is escaped and excluded from export', async () => {
  const app = await boot();
  assert.equal(app.snapshot().DEFAULT_NAME,'');
  assert.deepEqual(app.saved(),blank());
  assert.ok(app.view().includes('Добро пожаловать!') && app.view().includes('Начать диагностику'));
  assert.ok(app.node('#rail').innerHTML.includes('Мой профиль'));
  await app.click('go:profile');
  assert.ok(!app.view().includes('id="loginForm"'));
  await app.submit('displayForm','display','<img> Ученик');
  assert.ok(!app.view().includes('<img>') && app.view().includes('&lt;img&gt;'));
  await app.click('export');
  const exported = await app.download().text();
  assert.deepEqual(JSON.parse(exported),blank());
  assert.ok(!exported.includes('Ученик'));
  const next = await boot(app.storage);
  assert.ok(next.view().includes('&lt;img&gt;') && !next.view().includes('<img>'));
});
test('release: all navigation destinations render, no blank pages, exam remains locked', async () => {
  const app = await boot();
  for(const id of ['track','map','exam','review','progress','net','linux','dict','profile','home']) {
    await app.click('go:'+id);
    const markup = app.view();
    assert.equal(app.snapshot().page,id);
    assert.ok(markup.includes('<h1>') && !/undefined|NaN|\[object Object\]/.test(markup),id);
    if(id==='track')assert.equal((markup.match(/class="rec-week"/g)||[]).length,12);
    if(id==='map')assert.equal((markup.match(/class="rec-skill /g)||[]).length,12);
    if(id==='exam')assert.ok(!markup.includes('data-do="go:test"'));
    if(id==='progress')assert.ok(markup.includes('id="rec-calendar"'));
    if(id==='net'||id==='linux')assert.ok(app.node('#lab').innerHTML.includes('lab-space'));
  }
  await app.click('week:0');
  assert.equal(app.node('#modal').open,true);
  assert.ok(!app.node('#modal').innerHTML.match(/data-do="lesson:\d+"\s*>/));
  await app.click('close');
  assert.equal(app.node('#modal').open,false);
});
test('release: four handbooks, readable contents, accessible section links and HTTPS-only external links', async () => {
  const app = await boot();
  await app.click('go:dict');
  for(const [i,name] of handbook.entries()){
    await app.click('guide:'+i);
    const markup=app.view();
    const heading=file(name).trim().split('\n')[0].slice(2);
    assert.ok(markup.includes('<h1>'+heading+'</h1>'),name);
    assert.ok(!/<(?:script|iframe|embed|object|img)\b|\son\w+=/i.test(markup),name);
    assert.equal(app.snapshot().article,i);
    const links=[...markup.matchAll(/data-guide-section="([^"]+)"/g)].map(m=>m[1]);
    assert.ok(links.length>=4);
    for(const id of links)assert.ok(markup.includes('id="'+id+'"'), 'Missing section '+id);
    const item = new Element();
    item.dataset.guideSection = links[0];
    item.closest = selector=>selector==='.guide [data-guide-section]' ? item :
      selector==='.guide' ? {contains:()=>true} : null;
    await app.document.fire('click',item);
    const section=app.node('#'+links[0]);
    assert.ok(section.focused && section.scrolled);
    for(const [tag,href] of markup.matchAll(/<a href="([^"]+)"[^>]*>/g)) {
      const url=new URL(href.replaceAll('&amp;','&'));
      assert.ok(url.protocol==='https:'&&!url.username&&!url.password);
      assert.ok(tag.includes('rel="noopener noreferrer"'));
    }
    for(const j of [0,1,2,3])if(j!==i)assert.ok(markup.includes('data-do="guide:'+j+'"'));
    await app.click('go:dict');
  }
});

test('release: diagnosis, 36 theory parts, 12 live labs, help, extra checks, exam, reloads', async () => {
  let app=await boot();
  const {DIAG,LESSONS,EXAM}=app.snapshot();
  assert.deepEqual([DIAG.length,LESSONS.length,EXAM.length],[6,12,12]);
  await app.click('go:diag');
  for(const [i,q] of DIAG.entries()){
    assert.ok(app.view().includes('Вопрос '+String(i+1).padStart(2,'0')+' из 6'));
    checkText(app.view(),q.q,...q.options);
    await app.click('pick:'+q.correct);
    if(i===1){
      app=await boot(app.storage);
      await app.click('go:diag');
    }
  }
  assert.ok(app.view().includes('Итоги диагностики'));
  await app.click('resume');
  for(const [i,lesson] of LESSONS.entries()){
    assert.equal(app.snapshot().page,'lesson');
    assert.equal(app.saved().index,i);
    assert.ok(app.view().includes(lesson.title));
    for(let n=0;n<3;n++){
      if(n)await app.click('part:'+n);
      assert.ok(app.view().includes('Часть '+(n+1)+' из 3'));
      checkText(app.view(),lesson.parts[n].title,lesson.parts[n].text);
      if(n===0)checkText(app.view(),lesson.why,lesson.term,lesson.translation,lesson.definition);
      if(n===2)checkText(app.view(),lesson.example,lesson.recap,lesson.source[0]);
      assert.ok(!/undefined|NaN|\[object Object\]/.test(app.view()));
    }
    assert.ok(app.view().includes('Пример из практики'));
    assert.equal(new URL(lesson.source[1]).protocol,'https:');
    await app.click('step:1');
    assert.equal(app.saved().units[i].lab,false);
    const lab=app.node('#lab').querySelector('.lab-space');
    assert.ok(lab.innerHTML.includes('<form'));
    const form=lab.querySelector('form');
    if(i<9){
      for(const pair of routes[i]){
        const [name,value]=pair.split('=');
        assert.ok(lab.innerHTML.includes('name="'+name+'"'));
        form.elements.namedItem(name).value=value;
      }
      await form.fire('submit');
    }else{
      for(const line of routes[i]){
        form.elements.namedItem('cmd').value=line;
        await form.fire('submit');
      }
    }
    const unit=app.saved().units[i];
    assert.equal(unit.lab,true,'Failed to complete '+lesson.title);
    assert.equal(unit.work.id,i);
    assert.ok(app.node('#labNext').innerHTML.includes('К задаче'));
    await app.click('step:2');
    if(i===3){
      app=await boot(app.storage);
      await app.click('lesson:'+i);
      assert.equal(app.snapshot().stage,2);
      assert.deepEqual(app.saved().units[i].work,unit.work);
    }
    assert.ok(!app.view().includes('data-do="solution"'));
    checkText(app.view(),lesson.task.q);
    if(i===0){
      await app.submit('taskForm','answer','99');
      assert.equal(app.saved().units[i].task,false);
      await app.click('solution');
      assert.ok(app.view().includes('Ответ — <code>'));
    }else if(i===1){
      await app.click('hint');
      assert.ok(app.view().includes('Наставник · офлайн'));
    }
    await app.submit('taskForm','answer',lesson.task.answers[0]);
    assert.ok(app.view().includes('<b>Верно</b>'));
    checkText(app.view(),lesson.task.why);
    await app.click('step:3');
    checkText(app.view(),lesson.quiz.q,...lesson.quiz.options);
    await app.click('answer:'+lesson.quiz.correct);
    if(i<2){
      assert.equal(app.snapshot().stage,3);
      assert.ok(app.view().includes('Новая ситуация · без подсказок'));
      checkText(app.view(),lesson.extra.q,...lesson.extra.options);
      await app.click('answer:'+lesson.extra.correct);
    }
    assert.equal(app.snapshot().stage,4);
    assert.equal(app.saved().units[i].extra,i<2);
    assert.ok(app.saved().units[i].due>0);
    assert.ok(app.view().includes('Урок зачтён'));
    checkText(app.view(),lesson.quiz.why);
    if(i<2)checkText(app.view(),lesson.extra.why);
    await app.click(i<11?'lesson:'+(i+1):'go:exam');
  }
  await app.click('go:test');
  for(const [i,q] of EXAM.entries()){
    assert.ok(app.view().includes('Вопрос '+String(i+1).padStart(2,'0')+' из 12'));
    checkText(app.view(),q.q,...q.options);
    assert.ok(!app.view().includes('data-do="hint"')&&!app.view().includes('Разбор ответов'));
    await app.click('pick:'+q.correct);
    if(i===4){
      app=await boot(app.storage);
      await app.click('go:exam');
      await app.click('go:test');
    }
  }
  assert.ok(app.view().includes('Экзамен зачтён')&&app.view().includes('12 из 12'));
  for(const q of EXAM)checkText(app.view(),q.q,q.why);
  const final=app.saved();
  assert.equal(final.draft.length,0);
  assert.equal(final.exams.length,1);
  assert.ok(final.errors.length&&final.days.length);
  const restored=await boot(app.storage);
  assert.deepEqual(restored.saved(),final);
  await restored.click('go:exam');
  await restored.click('go:result');
  assert.ok(restored.view().includes('Экзамен зачтён'));
});

test('release: local export, rejected corrupt backup, cancellation and explicit restore', async () => {
  const from=await boot();
  await from.click('go:progress');
  assert.ok(from.view().includes('data-record="load-4"'));
  await from.record('load-4');
  assert.equal(from.saved().hours,4);
  await from.click('export');
  const raw=await from.download().text();
  const to=await boot();
  await to.click('go:progress');
  assert.ok(to.view().includes('id="rec-file"'));
  const input=to.node('#rec-file'),dialog=to.node('.rec-import');
  input.id='rec-file';
  async function upload(text){
    input.files=[{name:'<img>.json',size:Buffer.byteLength(text),text:async()=>text}];
    await to.document.fire('change',input);
  }
  await upload(JSON.stringify({...JSON.parse(raw),units:[]}));
  assert.ok(to.node('#rec-message').textContent.includes('не изменён'));
  assert.equal(dialog.open,false);
  assert.deepEqual(to.saved(),blank());
  await upload(raw);
  assert.equal(dialog.open,true);
  assert.ok(!dialog.innerHTML.includes('<img>')&&dialog.innerHTML.includes('&lt;img&gt;'));
  assert.deepEqual(to.saved(),blank());
  dialog.querySelector('[data-record="cancel"]').onclick();
  assert.deepEqual(to.saved(),blank());
  await upload(raw);
  dialog.querySelector('[data-record="apply"]').onclick();
  assert.deepEqual(to.saved(),from.saved());
  assert.deepEqual((await boot(to.storage)).saved(),from.saved());
});

const Y=require('../src/year.js');
const entire=[1,2,3,4].flatMap(q=>require('../src/quarter'+q+'.js'));
function readyForYear(){
  const s=blank();s.diag=[0,1,2,3,1,2];
  for(const u of s.units)Object.assign(u,{step:4,lab:true,task:true,quiz:true,due:9000000000000,attempts:[1,1,0]});
  s.exams=[{t:1,a:[3,1,0,2,0,2,0,3,3,0,2,3]}];
  return validate(s);
}
const oldStorage=s=>new Map([['cyber-academy:v1',JSON.stringify(s)]]);
async function fill(app,id,fields){
  assert.ok(app.view().includes('id="'+id+'"'),id+' not visible');
  const f=new Element();f.id=id;
  for(const [name,v] of Object.entries(fields))f.elements[name]={value:String(v),checked:!!v};
  await app.document.fire('submit',f);
}
test('2.0 · every annual lesson has three practices, scored cases and a distinct review',()=>{
  assert.equal(entire.length,48);
  const questions=new Set();
  for(const [i,c] of entire.entries()){
    assert.equal(c.id,Y.weeks[i].id);
    assert.ok(c.lecture.join('').length>580,c.id);
    assert.equal(c.practice.length,3);assert.equal(c.term.length,3);
    assert.equal(c.questions.length,3);
    assert.equal(c.controls.length,2);
    assert.equal(c.task.length,3);assert.ok(Number.isFinite(Number(c.task[1])));
    for(const a of c.controls){assert.equal(a.length,7);assert.equal(new Set(a.slice(1,4)).size,3)}
    for(const v of c.questions){questions.add(v[0]);assert.equal(v.length,5);assert.equal(new Set(v.slice(1,4)).size,3)}
  }
  assert.equal(questions.size,144);
});
test('2.0 · release handlers complete 48 weeks and 12 exams with resume, quarterly gates and exercises',async()=>{
 let app=await boot(oldStorage(readyForYear()));
 for(let i=0;i<48;i++){
   const c=entire[i];
   await app.click('study:'+i);
   assert.ok(!/undefined|NaN|\[object Object\]/.test(app.view()),c.id);
   checkText(app.view(),...c.lecture,...c.practice);
   await app.click('phase:1');
   const pick0=Y.choice(i,4),pick1=Y.choice(i,5);
   if(i===0){await fill(app,'yr-lab',{pick0:(pick0+1)%3,pick1});checkText(app.view(),'Разбор опыта')}
   await fill(app,'yr-lab',{pick0,pick1});
   checkText(app.view(),'Опыт выполнен',c.controls[0][4],c.controls[1][4]);
   await app.click('phase:2');
   if(i===0){await fill(app,'yr-task',{result:999});checkText(app.view(),'Разбор попытки')}
   await fill(app,'yr-task',{result:c.task[1].replace('.',',')});
   checkText(app.view(),'Задача решена');
   await app.click('phase:3');
   if(i===0){await app.click('checkweek:'+((Y.choice(i,1)+1)%3));checkText(app.view(),'Попробуйте снова')}
   await app.click('checkweek:'+Y.choice(i,1));checkText(app.view(),'Практикум зачтён');
   await app.click('proof:1');
   if(i%4===3){
    const m=i>>2;
    await app.click('paper:'+m);await app.click('take:'+m);
    for(let j=0;j<4;j++){
      assert.ok(!app.view().includes(entire[m*4+j].questions[1][4]));
      await app.click('paperpick:'+Y.choice(m*4+j,2));
      if(j===1){
       app=await boot(app.storage);await app.click('paper:'+m);checkText(app.view(),'Продолжить экзамен');await app.click('take:'+m);
      }
    }
    checkText(app.view(),'Экзамен зачтён');
   }
   if(i%12===11){
    const q=Math.floor(i/12);
    await app.click('defence:'+q);
    await fill(app,'yr-release',{level:1,quality:9,latency:780,ok0:true,ok1:false,ok2:true,accept:true});
    checkText(app.view(),Y.releases[q],'780 мс');
   }
   assert.equal(Y.report(app.saved()).weeksCompleted,i+1);
   await app.click('go:home');
 }
 const y=Y.read(app.saved());
 assert.equal(y.log.length,4);assert.equal(y.errors.length,3);
 assert.equal(Y.next(app.saved()).action,'demonstration');
 await app.click('go:project');await app.click('defence:3');
 for(let j=0;j<10;j++)await app.click('achieve:'+j);
 await fill(app,'yr-release',{level:2,quality:10,latency:750,ok0:true,ok1:true,ok2:true,accept:true});
 assert.equal(Y.read(app.saved()).milestones[3].level,2);
 await app.click('go:progress');await app.click('export');
 const data=JSON.parse(await app.download().text());assert.deepEqual(data,app.saved());
 const renewed=await boot(oldStorage(data));assert.equal(Y.report(renewed.saved()).modulesPassed,12);
});
test('2.0 · isolated teacher handoff, hardware inputs, app restore and portable JSON',async()=>{
 const s=readyForYear();s.units[2].input='DO_NOT_SHARE';
 const app=await boot(oldStorage(s));await app.click('go:mentor');
 await fill(app,'yr-session',{week:0,channel:1,focus:3});await app.click('portable');
 const raw=await app.download().text(),doc=JSON.parse(raw);
 assert.equal(doc.teacher.lastSessions[0].channel,'text');assert.equal(doc.weeksCompleted,0);
 assert.ok(!/DO_NOT_SHARE|sessionToken|"input"|"events"|"units"|"draft"/.test(raw));
 await app.click('go:project');await app.click('machine:1');
 await fill(app,'yr-bench',{v0:4000,v1:4500,v2:100,v3:120,v4:9,v5:7});checkText(app.view(),'500 МиБ');
 const other=await boot(app.storage);assert.equal(Y.read(other.saved()).bench.values[1],4500);
 await other.click('go:labs');await other.click('filterlab:2');checkText(other.view(),'Активации и Abliteration');
});
test('2.0 · annual queue schedules a missed review for tomorrow and prevents instant retry',async()=>{
 const s=readyForYear();for(const [k,v] of [['lab',[Y.choice(0,4),Y.choice(0,5),1]],['task',1],['quiz',Y.choice(0,1)]])Y.act(s,k,0,v,1000);
 const app=await boot(oldStorage(s));await app.click('go:review');
 checkText(app.view(),entire[0].questions[2][0]);
 await app.click('reviewyr:'+((Y.choice(0,3)+1)%3));checkText(app.view(),'Ещё раз через сутки');
 await app.click('againyr');checkText(app.view(),'На сегодня заданий нет');
 assert.equal(Y.read(app.saved()).errors.at(-1).key,'review');
});
