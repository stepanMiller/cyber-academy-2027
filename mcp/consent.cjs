'use strict';
// Only random, URL-safe values and static markup enter this document.
module.exports = (request, nonce, cloud) => `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="request" content="${request}"><title>Доступ ChatGPT · Cyber Academy 2027</title>
<style nonce="${nonce}">
*{box-sizing:border-box}body{background:#080f1c;color:#eaf1fb;font:16px/1.55 system-ui,sans-serif;margin:0}
main{margin:6vh auto;max-width:34rem;padding:1.5rem}small{color:#69dac6;letter-spacing:.1em}
h1{line-height:1.2;font-size:1.7rem}label,input{display:block;width:100%}label{margin:1rem 0}
input,button{color:inherit;background:#142036;border:1px solid #384960;padding:.8rem;border-radius:10px;font:inherit}
button{cursor:pointer;margin:.3rem .3rem .3rem 0}button[type=submit]{background:#69dac6;color:#081221;font-weight:700}
[role=status]{color:#ffbda8}
</style></head><body><main><small>CYBER ACADEMY 2027</small>
<h1>Разрешить ChatGPT читать ваш прогресс?</h1>
<p>ChatGPT сможет узнать, какие уроки вы прошли, как сдали экзамены, где ошибались и что стоит повторить. Ему также доступны диагностика, навыки, текущая тема, связи между темами, статусы и оценки проекта MILLER, последние отметки о формате занятия и следующий шаг.</p>
<p>Свободный текст ответов, введённые команды и данные входа останутся закрытыми. Изменять результаты нельзя.</p>
<p>Доступ действует до 30 дней. Отозвать его можно в профиле академии. Для подтверждения войдите в нужный учебный профиль.</p>
<form id="approval" method="post">
${cloud ? '<label>Почта<input type="email" name="email" required autocomplete="username"></label><label>Пароль<input type="password" name="password" required autocomplete="current-password"></label>' : '<label>Ключ профиля<input type="password" name="key" required autocomplete="current-password"></label>'}
<button type="submit">Разрешить чтение</button><button type="button" id="deny">Отказать</button>
<p role="status"></p></form></main>
<script nonce="${nonce}">
const form=document.querySelector('form'), statusBox=document.querySelector('[role=status]');
let busy=false;
async function decide(allow){
 if(busy)return;
 busy=true;statusBox.textContent='Проверяем запрос…';
 const body=allow?Object.fromEntries(new FormData(form)):{};
 body.allow=allow;body.request=document.querySelector('[name=request]').content;
 form.reset();
 try{
  const response=await fetch('/api/mcp/authorize',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
   headers:{'X-Academy':'1','Content-Type':'application/json'},body:JSON.stringify(body)});
  if(response.status===401){statusBox.textContent='Не удалось войти. Проверьте данные профиля.';return}
  if(!response.ok)throw Error();
  location.replace((await response.json()).redirect);
 }catch{statusBox.textContent='Не удалось завершить подключение. Откройте новый запрос в ChatGPT.'}
 finally{busy=false}
}
form.onsubmit=e=>{e.preventDefault();decide(true)};
document.querySelector('#deny').onclick=()=>decide(false);
</script></body></html>`;
