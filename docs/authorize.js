'use strict';
const issuer='https://udgmhccvfntfvmtvumhy.supabase.co/functions/v1/academy', redirect='https://chatgpt.com/connector_platform_oauth_redirect';
const q=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
history.replaceState(null,'',location.pathname);
const form=document.querySelector('form'), message=document.querySelector('[role=status]');
const valid=window.top===window.self && q.resource===issuer+'/mcp'&&q.redirect_uri===redirect&&q.state&&q.response_type==='code'&&q.code_challenge_method==='S256'&&(!q.scope||q.scope==='academy.read');
function finish(data){
 location.replace(redirect+'?'+new URLSearchParams({...data,state:q.state,iss:issuer}));
}
if(!valid){
 form.remove();
 message.textContent='Запрос недействителен. Начните подключение заново в ChatGPT.';
}else{
 document.querySelector('#deny').onclick=()=>finish({error:'access_denied'});
 async function post(path,data,token){
  const headers={'Content-Type':'application/json','X-Academy':'1'};
  if(token)headers.Authorization='Bearer '+token;
  const r=await fetch(issuer+'/api/'+path,{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',headers,body:JSON.stringify(data),signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw r.status;
  return r.json();
 }
 form.onsubmit=async e=>{
  e.preventDefault();
  if(form.working)return;
  form.working=true;message.textContent='Проверяем доступ…';
  const fields=Object.fromEntries(new FormData(form));
  form.reset();
  try{
   const t=await post('login',fields);
   const {code}=await post('consent',q,t.access_token);
   if(!code)throw 400;
   finish({code});
  }catch(err){
   message.textContent=err===401?'Проверьте почту и пароль Академии.':err===429?'Слишком много попыток. Подождите минуту.':'Ошибка подключения. Начните заново в ChatGPT.';
  }finally{form.working=false}
 };
}