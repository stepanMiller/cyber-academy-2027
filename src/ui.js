const nav=[
 ['home','Главная'],['track','Программа','book'],['map','Карта навыков'],['exam','Экзамены'],['review','Повторение'],['progress','Прогресс'],
 ['net','Сетевой симулятор'],['linux','Linux Lab'],['dict','Библиотека'],['profile','Профиль']
];
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const fmt=s=>esc(s).replace(/\x60([^\x60]+)\x60/g,'<code>$1</code>').replaceAll('\n','<br>');
const button=(cmd,label,kind='secondary',disabled=false)=>`<button type="button" class="${kind}" data-do="${cmd}" ${disabled?'disabled':''}>${label}</button>`;
const call=(cmd,label)=>button(cmd,label+icon('arrow',18),'primary');
const pad=n=>String(n).padStart(2,'0');
const today=()=>new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
const pending=()=>state.units.map((u,i)=>mastered(u)&&u.due<=Date.now()?i:-1).filter(i=>i>=0);
function layout(){
 const active=({guide:'dict',lesson:'track',diag:'exam',test:'exam',result:'exam'})[page]||page;
 const item=([key,label,pic])=>`<button data-do="go:${key}" ${active===key?'aria-current="page"':''}>${icon(pic||key)}${label}${key==='review'&&pending().length?'<b>'+pending().length+'</b>':''}</button>`;
 $('#rail').innerHTML=`<button class="brand" data-do="go:home">${mark}<span>Cyber Academy<small>2 0 2 7</small></span></button><nav>
 <span class="cap">Обучение</span>${nav.slice(0,6).map(item).join('')}
 <span class="cap">Практика</span>${nav.slice(6,8).map(item).join('')}
 <span class="cap">Материалы</span>${item(nav[8])}</nav>
 <button class="person" data-do="go:profile"><span class="avatar">${icon("profile")}</span><span>${esc(displayName||"Мой профиль")}<small>${account?'Личный аккаунт':'Локальный профиль'}</small></span>${icon('right',16)}</button>`;
 $('#top').innerHTML=`<button data-do="menu" class="mobile" aria-label="Открыть меню">${icon('menu',24)}</button><div class="crumb">${icon('layers',18)}<span>Академия</span>${icon('right',14)}<strong>${nav.find(x=>x[0]===active)?.[1]||'Обучение'}</strong></div>
 <div class="rightTop"><button class="search" data-do="go:dict" aria-label="Поиск в библиотеке">${icon('search',18)} Поиск <kbd>Ctrl K</kbd></button>
 <button class="synced" data-do="go:profile"><i></i><span id="sync">${syncLabel()}</span></button></div>`;
}
function homePage(){
 const n=count(state),diagnosed=state.diag.length===6, i=Math.min(n,11), done=n===12;
 const u=state.units[i],w=Math.floor(i/3),l=LESSONS[i],last=state.exams.at(-1);
 const action=!diagnosed?'go:diag':done?'go:exam':'lesson:'+i;
 const label=!diagnosed?state.diag.length?'Продолжить диагностику':'Начать диагностику':done?'Открыть экзамены':u.step||u.part?'Продолжить урок':'Начать урок';
 const title=!diagnosed?'Входная диагностика':done?last&&passed(last.a)?'Первый рубеж пройден':'Контрольный экзамен':esc(l.title);
 const sub=!diagnosed?'Определите свой стартовый уровень перед подготовкой к курсу МГТУ им. Баумана.':done?'Проверьте навыки по всем четырём модулям. Результаты и разбор сохранятся в профиле.':esc(l.subtitle);
 return `<div class="between greeting"><h1>${displayName?'Здравствуйте, '+esc(displayName.split(' ')[0])+'!':'Добро пожаловать!'}</h1><span>${icon('calendar',17)}${today()}</span></div>
 <section class="hero">${landscape()}<div class="pitch">
 <div class="eyebrow">${icon('shield',18)} BMSTU FOUNDATION TRACK</div>
 <h2>${title}</h2><p>${sub}</p>
 <div class="meta">${icon('clock',16)} ${!diagnosed?'5 минут':done?'20 минут':'25–40 минут'}<b>·</b>${!diagnosed?'6 вопросов':done?'12 вопросов':'Урок '+(i+1)+' из 12'}</div>
 ${call(action,label)}</div></section>
 <div class="columns"><div><div class="between titleRow"><h2>Маршрут обучения</h2>${button('go:track','Вся программа '+icon('right',16),'ghost')}</div>
 <section class="route panel"><div class="between"><strong>Foundation Track</strong><span class="muted">${n} из 12 уроков</span></div>
 <progress aria-label="Зачтено уроков" value="${n}" max="12"></progress>
 ${TRACK.slice(0,4).map(([title,sub,pic],j)=>`<button class="routeRow ${w===j&&!done?'current':''}" data-do="week:${j}"><span class="symbol">${icon(pic,22)}</span><span><small>Неделя ${j+1}</small><strong>${title}</strong></span><span class="n">${Math.min(3,Math.max(n-3*j,0))} / 3</span>${icon(n>=(j+1)*3?'check':j>w?'lock':'right',17)}</button>`).join('')}</section></div>
 <div><div class="titleRow"><h2>Лаборатории</h2></div>
 <div class="stack labsHome">${[['net','Сетевой симулятор','Проследите путь пакета'],['linux','Linux Lab','Освойте командную строку']].map(([id,title,sub])=>`<button class="labTile ${id}" data-do="go:${id}"><div class="mini">${id==='net'?networkMini():terminalMini()}</div>${icon('external',17)}<strong>${title}</strong><small>${sub}</small></button>`).join('')}
 <button class="reviewTile" data-do="go:review">${icon('review')}<span>Повторение<small>${pending().length?'К повторению сегодня — '+pending().length:'По интервалам после уроков'}</small></span>${icon('right',16)}</button></div></div></div>`;
}
function networkMini(){
 return `<svg viewBox="0 0 160 75" fill="none" aria-hidden="true">
 <path d="M35 9 74 29 114 9M74 29v13L31 65m43-23 44 22M35 9v21L8 44M114 9l30 15" stroke="#4584bd" stroke-dasharray="4 3"/>
 ${[[35,9],[114,9],[31,63],[118,63],[8,44],[144,24],[74,35]].map(([x,y],i)=>`<g transform="translate(${x} ${y}) scale(${i===6?2.3:1})"><path d="M0-8 10-3V4L0 9-10 4V-3Z" fill="#184365" stroke="#77caff"/><path d="M-10-3 0 2 10-3M0 2v7" stroke="#77caff"/><path d="M-5-3h10M0-5v4" stroke="#6ef1fc"/></g>`).join('')}</svg>`;
}
function terminalMini(){return `<svg viewBox="0 0 150 70" aria-hidden="true" fill="none" stroke="#48d7b9"><rect x="22" y="5" width="100" height="60" rx="6" fill="#0a2430"/><path d="M22 19h100M31 12h3m4 0h3m4 0h3"/><path d="m35 31 10 8-10 8m16 0h19" stroke-width="3"/></svg>`}
function popup(title,body){
 const m=$('#modal');
 m.innerHTML=`<div class="between"><h2 id="dialogTitle">${title}</h2><button aria-label="Закрыть" data-do="close">${icon('cross')}</button></div>${body}`;
 if(!m.open)m.showModal();
}
function week(j){
 const start=j*3;
 popup('Неделя '+(j+1)+' · '+TRACK[j][0],`<p>${TRACK[j][1]}</p><div class="stack">${LESSONS.slice(start,start+3).map((l,k)=>button('lesson:'+(start+k),icon(mastered(state.units[start+k])?'check':gate(state,start+k)?'book':'lock')+esc(l.title),'secondary',!gate(state,start+k))).join('')}</div><p class="muted">Уроки открываются после диагностики и зачёта предыдущих тем.</p>${call('resume','К текущему шагу')}`);
}
function profileSync(){
 if(!serverMode)return '<p>В этой версии прогресс остаётся в браузере. Синхронизация и доступ ChatGPT здесь отключены. Сохраните JSON в разделе «Прогресс». Когда появится серверный профиль, в нём можно будет выбрать «Объединить с файлом».</p>';
 if(account)return `<p id="server-version">${syncLabel()} · Версия ${account.revision}</p>
  <p>Для переноса старой копии откройте «Управление прогрессом». Перед записью вы сможете сравнить результаты.</p>
  <div class="row">${button('pull','Проверить обновления')}${button('logout','Выйти')}</div>
  <h3>Доступ ChatGPT</h3>
  <p>${location.protocol==='https:'?'Адрес MCP для подключения в ChatGPT · <code>'+esc(hosted?remoteURL:location.origin)+'/mcp</code>':'Для подключения нужен доступный ChatGPT сервер с HTTPS.'}</p>
  <p>После вашего разрешения ChatGPT сможет читать результаты. Доступ можно отозвать в любой момент.</p>
  ${button('revoke','Отозвать доступ ChatGPT')}`;
 const fields=cloudMode?`<input name="email" aria-label="Электронная почта" type="email" autocomplete="username" placeholder="Электронная почта" required maxlength="254">
   <input name="password" aria-label="Пароль" type="password" autocomplete="current-password" placeholder="Пароль" required>`:
   '<input name="key" aria-label="Ключ аккаунта" autocomplete="current-password" placeholder="Ключ аккаунта" type="password" required maxlength="64">';
 return `<p>${cloudMode?'Войдите с почтой и паролем Академии. На всех устройствах используйте один аккаунт.':'Ключ для личного сервера выдаёт его владелец.'} Локальная копия останется в этом браузере. Вы сами выбираете, перенести ли её в профиль.</p>
  <form id="loginForm" class="${cloudMode?'stack':'row'}">${fields}<button class="primary">Войти</button></form>`;
}
function profilePage(){
 return `<h1>Профиль</h1><div class="stack"><section class="panel"><h2>Имя в этом браузере</h2>
 <p>Имя видно только на этом устройстве. Оно не попадает в экспорт.</p>
 <form id="displayForm" class="row"><input type="text" aria-label="Имя" name="display" maxlength="28" placeholder="Как к вам обращаться" value="${esc(displayName)}"><button class="secondary">Сохранить имя</button></form>
 <p>${account?'Прогресс хранится на сервере академии. Перед сменой устройства дождитесь статуса «На сервере» и войдите в тот же аккаунт.':'Прогресс хранится в этом браузере. Перед сменой устройства, файла или очисткой данных экспортируйте копию. Восстановление доступно в разделе «Прогресс».'}</p>
 <div class="row">${button('go:progress','Управление прогрессом','primary')}${button('export','Скачать копию')}</div></section>
 <section class="panel"><h2>Синхронизация</h2>${profileSync()}</section></div>`;
}
