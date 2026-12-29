'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const y=require('../src/year.js'),{blank,validate}=require('../src/engine.js');
const file=f=>fs.readFileSync(require.resolve('../'+f),'utf8').replace(/\r\n/g,'\n');
const foundation=()=>{
 const s=blank();s.diag=[0,1,2,3,1,2];
 for(const u of s.units)Object.assign(u,{step:4,lab:true,task:true,quiz:true,due:9000000000000,attempts:[1,1,0]});
 s.exams=[{t:10,a:[3,1,0,2,0,2,0,3,3,0,2,3]}];
 return validate(s);
};
const merge=vm.runInNewContext(['year','engine','merge'].map(f=>file('src/'+f+'.js')).join('\n;')+'\n;AcademyMerge.merge',{TextEncoder});
const act=(s,k,i,v,t)=>assert.ok(y.act(s,k,i,v,t),[i,k,v].join(' '));
const work=(s,i)=>{act(s,'lab',i,[y.choice(i,4),y.choice(i,5),1]);act(s,'task',i,1);act(s,'quiz',i,y.choice(i,1))};
const exam=(s,m,bad=false)=>{
 const a=[];for(let k=0;k<4;k++){a.push((y.choice(4*m+k,2)+(bad&&k===0?1:0))%3);act(s,'exam',m,[...a])}
};
test('2.0 · source parity, v1 read is inert, curriculum is acyclic and connected',()=>{
 assert.equal(require('../supabase/build.cjs'),file('supabase/edge.mjs'));
 const s=foundation(),before=JSON.stringify(s);
 assert.equal(y.report(s).weeksTotal,48);assert.equal(y.report(s).current.week,1);
 assert.deepEqual(y.report(s).workload.minutes,[180,120,60]);
 assert.equal(JSON.stringify(s),before);assert.ok(y.basePass(s));
 y.weeks.forEach((w,i)=>{assert.ok(w.needs.every(n=>n>=1&&n<=i));if(i)assert.ok(w.needs.includes(i))});
 assert.equal(y.modules.length,12);assert.equal(y.goals.length,10);
});
test('2.0 · oral or text study never grants credit, malformed imports stay rejected',()=>{
 const s=blank();assert.equal(y.act(s,'lab',0,[1,1,1]),false);s.diag=[4,4,4,4,4,4];
 act(s,'session',0,0);act(s,'session',0,4);
 assert.equal(y.report(s).weeksCompleted,0);assert.equal(y.next(s).action,'lesson');
 assert.deepEqual(y.report(s).workload.minutes,[210,90,60]);
 for(const data of [{version:3,events:[]},{version:2,events:[null]}, {version:2,events:[...s.year.events,...s.year.events]}, {version:2,events:[{...s.year.events[0],i:48}]}, {version:2,events:[{...s.year.events[0],v:'private'}]}]){
  assert.throws(()=>validate({...s,year:data}));
 }
});
test('2.0 · three quarters require demonstrations, final rehearsal stays distinct from completion',()=>{
 const s=foundation();
 for(let i=0;i<48;i++){
  assert.equal(y.next(s).i,i);assert.equal(y.next(s).action,'week');
  assert.equal(y.act(s,'task',i,1),false);assert.equal(y.act(s,'quiz',i,0),false);
  act(s,'lab',i,[0,0,0]);work(s,i);act(s,'proof',i,1);
  if(i%4===3){
   const m=i>>2;assert.equal(y.next(s).action,'module_exam');
   exam(s,m,true);assert.equal(y.read(s).papers[m].passed,false);
   exam(s,m);assert.equal(y.read(s).papers[m].passed,true);
  }
  if(i%12===11){
   assert.equal(y.next(s).action,'release');
   const q=Math.floor(i/12);
   if(i<47)assert.equal(y.act(s,'lab',i+1,[0,0,1]),false);
   if(i===47)assert.equal(y.act(s,'release',3,[2,8,600,3]),false);
   act(s,'release',q,[1,6,700,1]);
  }
  validate(JSON.parse(JSON.stringify(s)));
 }
 assert.equal(y.next(s).action,'demonstration');
 for(let i=0;i<10;i++)act(s,'goal',i,1);
 for(let i=0;i<4;i++)act(s,'release',i,[2,9,600,3]);
 assert.equal(y.next(s).action,'complete');
 const r=y.report(s);assert.equal(r.modulesPassed,12);assert.equal(r.weeksCompleted,48);assert.equal(r.project.goalsReported,10);
 assert.equal(y.read(s).log.length,8);assert.ok(Buffer.byteLength(JSON.stringify(s))<100000);
});
test('2.0 · review scheduling, atomic exam drafts and union when two devices or a v1 profile meet',()=>{
 const old=foundation(),s=structuredClone(old);for(let i=0;i<4;i++)work(s,i);
 let due=y.read(s).work[0].due;assert.ok(!y.act(s,'review',0,0,due-1));
 act(s,'review',0,y.choice(0,3),due);due+=3*86400000;
 assert.equal(y.read(s).work[0].due,due);
 act(s,'review',0,(y.choice(0,3)+1)%3,due);assert.equal(y.read(s).work[0].due,due+86400000);
 const b=structuredClone(s);act(s,'exam',0,[1]);act(b,'exam',0,[2]);act(b,'session',3,1);
 const result=merge(s,b);assert.ok(result.warnings.length);validate(result.state);
 assert.equal(y.read(result.state).papers[0].draft.length,1);
 assert.equal(y.read(result.state).sessions.length,1);
 assert.deepEqual(JSON.stringify(merge(old,b).state.year),JSON.stringify(b.year));
 assert.deepEqual(JSON.stringify(merge(b,old).state.year),JSON.stringify(b.year));
 assert.equal(merge(result.state,b).state.year.events.length,result.state.year.events.length);
});
test('2.0 · MCP fields are account-bound projections, exclude raw choices, storage and keys',async()=>{
 const {dispatch}=await import('../mcp/tools.mjs');
 const s=foundation();for(let i=0;i<4;i++)work(s,i);exam(s,0,true);exam(s,0);
 s.free.note='NEVER_PROJECT';act(s,'session',3,3);
 const call=async name=>{
  const r=await dispatch({jsonrpc:'2.0',method:'tools/call',id:1,params:{name:'get_'+name}},async()=>({revision:9,state:validate(s)}));
  assert.doesNotMatch(JSON.stringify(r),/NEVER_PROJECT|"(events|config|input|units|draft|user_id|email|answers)"|[a-f\d]{24}/);
  assert.equal(r.result.structuredContent.revision,9);return r.result.structuredContent;
 };
 assert.equal((await call('progress')).year.teacher.lastSessions[0].channel,'voice');
 assert.equal((await call('lesson_results')).activities[3].mastered,true);
 assert.equal((await call('exam_results')).total,3);assert.equal((await call('mistakes')).total,1);
 assert.equal((await call('skill_map')).annualSkills.length,48);
 assert.equal((await call('review_queue')).reviews.length,16);assert.equal((await call('next_lesson')).action,'review');
});

test('2.0 · recompute experiment verdicts and reject a downgrade of a current journal',()=>{
 const old=foundation(),now=structuredClone(old);
 assert.equal(y.act(now,'lab',0,[1,1,1]),false);work(now,0);
 assert.equal(y.retains(old,now),true);assert.equal(y.retains(now,old),false);
 const newer=structuredClone(now);act(newer,'session',0,1);
 assert.equal(y.retains(now,newer),true);
 newer.year.events[0].v[0]=1;assert.equal(y.retains(now,newer),false);
 assert.throws(()=>validate(newer));
});

test('2.0 · all 48 workshops have a distinct walkthrough and a finite interactive model',()=>{
 const docs=require('../src/seminars.js');
 const examples=vm.runInNewContext(file('src/examples.js')+'\n; Examples.defs',{document:{addEventListener(){}},icon:()=>''});
 const scenarios=new Set();
 assert.equal(docs.length,12);assert.equal(examples.size,48);
 y.weeks.forEach((w,i)=>{
  const [text,example,probe]=docs[w.module][1+i%4];
  assert.ok(text.length>=230 && example.length>=9 && probe.includes('?'),w.id);
  scenarios.add(probe);
  const {draw,controls}=examples.get(i);
  for(let k=0;k<(1<<controls.length);k++){
   const values=controls.map((p,j)=>p[1+((k>>j)&1)]);
   assert.doesNotMatch(draw(values),/NaN|Infinity|undefined/);
  }
 });
 assert.equal(scenarios.size,48);
});
