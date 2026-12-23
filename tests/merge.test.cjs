'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const scripts=['content.js','engine.js','merge.js'].map(name=>
 fs.readFileSync(path.join(__dirname,'../src',name),'utf8'));
const {blank,validate,practice,mastered,repeat,LESSONS,DIAG,AcademyMerge}=vm.runInNewContext(
 scripts.join('\n;\n')+'\n;({blank,validate,practice,mastered,repeat,LESSONS,DIAG,AcademyMerge})',
 {TextEncoder},{timeout:3000});
const {merge}=AcademyMerge;
const json=value=>JSON.parse(JSON.stringify(value));
const t=Date.UTC(2027,0,1),day=86400000;
function ready(n=0){
 const s=blank();
 s.diag=DIAG.map(q=>q.correct);
 for(let i=0;i<n;i++){
  const l=LESSONS[i];
  Object.assign(s.units[i],{step:2,lab:true,input:l.task.answers[0]});
  assert.ok(practice(s,i,0,s.units[i].input,t));
  assert.ok(practice(s,i,1,l.quiz.correct,t));
 }
 s.index=Math.min(11,n);
 return validate(s);
}

test('первая синхронизация копирует старый профиль в обе стороны без общих ссылок',()=>{
 const s=ready(3);
 s.units[3].work={version:1,id:4,settings:{network:'192.0.2.0'},run:true};
 s.hours=4;
 s.days=['2027-01-01'];
 const original=json(s);
 for(const result of [merge(s,null),merge(s,blank()),merge(blank(),s),merge(s,s)]){
  assert.deepEqual(json(result.state),original);
  assert.equal(result.warnings.length,0);
  result.state.units[3].work.settings.network='';
  assert.deepEqual(json(s),original);
 }
});

test('зачёт сохраняется при параллельной неудачной попытке на другом устройстве',()=>{
 const a=ready(2),b=ready(1);
 Object.assign(b.units[1],{step:2,lab:true,input:'закрытый текст'});
 practice(b,1,0,b.units[1].input,t+1);
 const original=json([a,b]);
 for(const [x,y] of [[a,b],[b,a]]){
  const {state,warnings}=merge(x,y);
  assert.equal(state.index,2);
  assert.deepEqual(json(state.units[1]),json(a.units[1]));
  assert.equal(state.errors[0].t,t+1);
  assert.ok(warnings.length);
  assert.doesNotMatch(warnings.join(' '),/закрытый текст/);
  assert.deepEqual(json(merge(state,y).state),json(state));
  state.errors[0].i=3;
  assert.deepEqual(json([a,b]),original);
 }
});

test('конфликт не закрывает урок с обязательной дополнительной проверкой',()=>{
 const a=ready(),b=ready(),l=LESSONS[0];
 Object.assign(a.units[0],{lab:true,step:2,hints:1});
 practice(a,0,0,l.task.answers[0],t);
 practice(a,0,1,l.quiz.correct,t);
 Object.assign(b.units[0],{lab:true,step:2});
 practice(b,0,0,'ошибка',t);
 b.units[0].seen=true;
 for(const [x,y] of [[a,b],[b,a]]){
  const {state}=merge(x,y),u=state.units[0];
  assert.equal(u.quiz,true);
  assert.equal(u.seen,true);
  assert.equal(u.miss,1);
  assert.equal(u.hints,1);
  assert.equal(mastered(u),false);
  assert.equal(u.due,0);
  assert.ok(practice(state,0,2,l.extra.correct,t+1));
  assert.ok(mastered(u));
 }
});

test('у несовместимых черновиков нет склеенных ответов или команд',()=>{
 const a=ready(12),b=ready(12);
 a.draft=[1,3]; b.draft=[2,0,2];
 a.diag=[4,4,4,4,4,4];
 a.free.linux={version:1,id:'linux',commands:['pwd']};
 b.free.linux={version:1,id:'linux',commands:['ls','pwd']};
 b.free.net={version:1,id:'net',settings:{prefix:'24'},run:true};
 const {state,warnings}=merge(a,b);
 assert.deepEqual(json(state.diag),json(a.diag));
 assert.deepEqual(json(state.draft),b.draft);
 assert.deepEqual(json(state.free),{linux:a.free.linux,net:b.free.net});
 assert.equal(warnings.length,3);
 assert.deepEqual(json(merge(state,b).state),json(state));
});

test('совместимые черновики дополняются, настройки разных стендов изолированы',()=>{
 const a=ready(1),b=ready(1);
 a.free.linux={version:1,id:'linux',commands:['pwd']};
 b.free.linux={version:1,id:'linux',commands:['pwd','ls']};
 a.units[1].work={version:1,id:2,settings:{address:'192.0.2.1'}};
 b.units[1].work={version:1,id:2,settings:{prefix:'24'}};
 const {state,warnings}=merge(a,b);
 assert.deepEqual(json(state.free.linux),b.free.linux);
 assert.deepEqual(json(state.units[1].work),a.units[1].work);
 assert.equal(warnings.length,1);
 const x=blank(),y=blank();
 x.diag=[0]; y.diag=[0,1];
 assert.deepEqual(json(merge(x,y).state.diag),y.diag);
});

test('завершённый экзамен не открывается повторно при синхронизации старого устройства',()=>{
 const a=ready(12),b=ready(12);
 a.draft=[1,1];
 b.exams=[{t,a:Array(12).fill(1)}];
 for(const [x,y] of [[a,b],[b,a]]){
  const {state,warnings}=merge(x,y);
  assert.equal(state.draft.length,0);
  assert.equal(state.exams.length,1);
  assert.equal(warnings.length,1);
  assert.deepEqual(json(merge(state,a).state),json(state));
 }
 a.exams=json(b.exams);
 assert.deepEqual(json(merge(a,b).state.draft),a.draft);
});

test('история объединяется по событиям, дубликаты общего прошлого не растут',()=>{
 const a=ready(12),b=ready(12);
 const err={i:0,key:'review',t};
 a.errors=[err,err]; b.errors=[err,{...err,i:1}];
 a.days=['2027-01-01','2027-01-03']; b.days=['2027-01-01','2027-01-02'];
 a.exams=[{t,a:Array(12).fill(0)}]; b.exams=[...a.exams,{t,a:Array(12).fill(2)}];
 const {state}=merge(a,b);
 assert.equal(state.errors.length,3);
 assert.equal(state.exams.length,2);
 assert.deepEqual(json(state.days),['2027-01-01','2027-01-02','2027-01-03']);
 for(const s of [a,b,state])assert.deepEqual(json(merge(state,s).state),json(state));
});

test('новая ошибка на экзамене имеет приоритет перед далёкой датой повторения',()=>{
 const a=ready(12),b=ready(12);
 assert.ok(repeat(a,0,true,t+day));
 b.units[0].due=t+2*day;
 b.errors=[{i:0,key:'exam',t:b.units[0].due}];
 b.exams=[{t:b.units[0].due,a:Array(12).fill(0)}];
 for(const [x,y] of [[a,b],[b,a]]){
  const {state}=merge(x,y);
  assert.equal(state.units[0].due,t+2*day);
  assert.equal(state.units[0].level,0);
  assert.ok(repeat(state,0,true,t+3*day));
  assert.equal(merge(b,state).state.units[0].due,t+6*day);
 }
});

test('ограничения формата v1 сохраняют последние события и уведомляют об архиве',()=>{
 const a=ready(12),b=ready(12);
 a.errors=Array.from({length:500},(_,i)=>({i:0,key:'review',t:t+i}));
 a.exams=Array.from({length:200},(_,i)=>({a:Array(12).fill(1),t:t+i}));
 b.errors=[{i:1,key:'review',t:t+500}];
 b.exams=[{a:Array(12).fill(2),t:t+300}];
 const {state,warnings}=merge(a,b);
 assert.equal(warnings.length,2);
 assert.equal(state.exams.length,200);
 assert.equal(state.exams[0].t,t+1);
 assert.equal(state.errors.length,500);
 assert.equal(state.errors.at(-1).t,t+500);
 assert.deepEqual(json(merge(state,a).state),json(state));
});

test('недопустимая версия, подмена прототипа и превышение объёма отклоняются',()=>{
 const valid=ready();
 const invalid=ready();
 invalid.units[4].lab=true;
 assert.throws(()=>merge(invalid,valid));
 assert.throws(()=>merge(valid,invalid));
 assert.throws(()=>merge(null,valid));
 assert.throws(()=>merge(valid,{...valid,version:2}));
 assert.throws(()=>merge(valid,{...valid,free:JSON.parse('{"__proto__":{}}')}));
 const x=ready(),y=ready();
 x.free.linux={version:1,id:'linux',commands:['a'.repeat(460000)]};
 y.free.net={version:1,id:'net',settings:{label:'a'.repeat(460000)}};
 validate(x);validate(y);
 assert.throws(()=>merge(x,y));
});

test('все сочетания этапов урока сохраняют только подтверждённые зачёты',()=>{
 const s=ready(),u=s.units[0],l=LESSONS[0],stages=[json(s),json(ready(1))];
 function snapshot(){stages.push(json(validate(s)))}
 u.part=2; snapshot();
 u.step=1; snapshot();
 u.work={version:1,id:0,settings:{},run:false}; snapshot();
 u.lab=true; snapshot();
 u.step=2; u.input='проба'; snapshot();
 practice(s,0,0,u.input,t); snapshot();
 u.hints=1; u.seen=true; snapshot();
 u.input=l.task.answers[0];
 practice(s,0,0,u.input,t+1); snapshot();
 u.step=3; snapshot();
 practice(s,0,1,(l.quiz.correct+1)%l.quiz.options.length,t+2); snapshot();
 practice(s,0,1,l.quiz.correct,t+3); snapshot();
 practice(s,0,2,(l.extra.correct+1)%l.extra.options.length,t+4); snapshot();
 practice(s,0,2,l.extra.correct,t+5); snapshot();
 for(const a of stages)for(const b of stages){
  const {state}=merge(a,b);
  assert.equal(mastered(state.units[0]),mastered(a.units[0])||mastered(b.units[0]));
  assert.ok([a.units[0].input,b.units[0].input].includes(state.units[0].input));
  assert.deepEqual(json(merge(state,b).state),json(state));
  assert.deepEqual(json(merge(state,a).state),json(state));
 }
});

test('совпадение ключа с именем унаследованного метода не подменяет данные',()=>{
 const a=ready(),b=ready();
 b.free.toString={version:1,id:'test'};
 const {state}=merge(a,b);
 assert.deepEqual(json(state.free),json(b.free));
});
