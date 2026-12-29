// Both original snapshots must be retained before replacing either one.
const AcademyMerge=(()=>{
 'use strict';
 const copy=s=>parseCopy(JSON.stringify(validate(s)));
 const prefix=(a,b)=>a.length<=b.length&&a.every((v,i)=>v===b[i]);
 const examId=e=>e.t+'/'+e.a.join(',');
 const errorId=e=>e.t+'/'+e.i+'/'+e.key;
 // JSONB can reorder fields. Compare snapshots by value, independent of key order.
 function same(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
 }
 // Keep the larger multiplicity of identical events. A shared snapshot may
 // already contain several attempts recorded in the same millisecond.
 function history(a,b,id){
  const available=new Map(),out=a.slice();
  for(const item of a)available.set(id(item),(available.get(id(item))||0)+1);
  for(const item of b){
   const key=id(item),n=available.get(key)||0;
   if(n)available.set(key,n-1);
   else out.push(item);
  }
  return out.sort((x,y)=>x.t-y.t||id(x).localeCompare(id(y)));
 }
 function rank(u){
  return [mastered(u),u.extra,u.quiz,u.task,u.lab,u.step,Boolean(u.input),Boolean(u.work),...u.attempts,u.hints,u.miss,u.part];
 }
 function preferRight(a,b){
  const x=rank(a),y=rank(b);
  const different=x.findIndex((v,i)=>v!==y[i]);
  return different>=0&&x[different]<y[different];
 }
 function lastReview(s,i){
  const u=s.units[i];
  // Wrong exam answers make a review due immediately, without resetting its level.
  if(s.errors.some(e=>e.i===i&&e.key==='exam'&&e.t===u.due))return u.due;
  return u.due-intervals[u.level]*dayMs;
 }
 function merge(local,remote){
  const a=copy(local),b=remote===null?blank():copy(remote),warnings=[];
  if(same(a,b)||same(b,blank()))return {state:a,warnings};
  if(same(a,blank()))return {state:b,warnings};
  const state={...a,index:Math.max(a.index,b.index),free:{...a.free}};
  function limit(rows,n,label){
   if(rows.length>n)warnings.push(label+'. В профиле останутся последние '+n+' записей. Полная история доступна в исходных копиях.');
   return rows.slice(-n);
  }
  function answers(x,y,label){
   if(!prefix(x,y)&&!prefix(y,x))warnings.push(label+'. Ответы различаются. Выбрана '+(y.length>x.length?'серверная':'локальная')+' попытка целиком. Вторая останется в исходной копии.');
   return y.length>x.length?y:x;
  }
  function liveDraft(s,other){
   if(!s.draft.length)return [];
   const known=new Set(s.exams.map(examId));
   if(other.exams.some(e=>!known.has(examId(e))&&prefix(s.draft,e.a))){
    warnings.push('Начало черновика совпадает с завершённым экзаменом на другом устройстве. Черновик останется в исходной копии.');
    return [];
   }
   return s.draft;
  }
  function lab(x,y,label){
   if(!x||!y||same(x,y))return x||y;
   if(x.id===y.id&&x.version===1&&y.version===1&&Array.isArray(x.commands)&&Array.isArray(y.commands)){
    if(prefix(x.commands,y.commands))return y;
    if(prefix(y.commands,x.commands))return x;
   }
   warnings.push(label+'. Состояния тренажёра различаются. Второй вариант останется в исходной копии.');
   return x;
  }
  if(a.hours===6)state.hours=b.hours;
  else if(b.hours!==6&&a.hours!==b.hours)warnings.push('Расписание различается. Выбрано число часов на этом устройстве.');
  state.diag=answers(a.diag,b.diag,'Диагностика');
  state.draft=answers(liveDraft(a,b),liveDraft(b,a),'Экзамен');
  if(a.year||b.year)state.year=AcademyYear.merge(a.year,b.year,warnings);
  state.days=limit([...new Set([...a.days,...b.days])].sort(),5000,'Дни обучения');
  state.errors=limit(history(a.errors,b.errors,errorId),500,'Ошибки');
  state.exams=limit(history(a.exams,b.exams,examId),200,'Экзамены');
  for(const [id,data] of Object.entries(b.free))state.free[id]=Object.hasOwn(a.free,id)?lab(a.free[id],data,'Свободная практика'):data;
  state.units=a.units.map((x,i)=>{
   const y=b.units[i],label='Урок '+(i+1);
   const [first,second]=preferRight(x,y)?[y,x]:[x,y];
   // Only an intact, previously earned result may unlock the next lesson.
   const u={...first};
   if(!mastered(u)){
    u.hints=Math.max(x.hints,y.hints);
    u.miss=Math.max(x.miss,y.miss);
    u.attempts=x.attempts.map((v,k)=>Math.max(v,y.attempts[k]));
    u.seen=x.seen||y.seen;
   }else if(mastered(second)){
    const left=lastReview(a,i),right=lastReview(b,i);
    const schedule=right>left||right===left&&y.due<x.due?y:x;
    u.due=schedule.due;
    u.level=schedule.level;
   }
   if(second.input&&second.input!==first.input)warnings.push(label+'. Другой вариант ответа останется в исходной копии.');
   u.work=lab(first.work,second.work,label);
   if(mastered(u)!==(mastered(x)||mastered(y)))throw Error('Невозможно подтвердить зачёт. Исходные данные не изменены.');
   return u;
  });
  return {state:validate(state),warnings};
 }
 return Object.freeze({merge});
})();
