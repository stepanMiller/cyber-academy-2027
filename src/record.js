// Public view adapters. No remote data or third-party dependency is needed here.
function progressPage(){ return RecordViews.progress(); }
function dictPage(){ return RecordViews.library(); }
function mapPage(){ return RecordViews.skills(); }
function roadmapPage(){ return RecordViews.roadmap(); }

const RecordViews = (() => {
  const date = t => new Date(t).toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'});
  const time = t => new Date(t).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
  const pad = n => String(n).padStart(2,'0');
  const headline = (title,desc) => `<div class="rec-heading"><h1>${title}</h1><p class="muted">${desc}</p></div>`;
  const label = (name,text) => `<h2>${icon(name,21)}${text}</h2>`;
  const ctl = (key,text,extra='') => `<button type="button" class="rec-control" data-record="${key}" ${extra}>${text}</button>`;
  const link = ([name,url]) => `<a class="rec-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${esc(name)} ${icon('external',15)}</a>`;
  const lesson = i => button('lesson:'+i,'Урок '+pad(i+1),'ghost');
  const due = () => state.units.map((u,i)=>({u,i})).filter(p=>mastered(p.u)).sort((a,b)=>a.u.due-b.u.due);
  const mode = u => u.seen?'После разбора':u.hints?'С подсказкой':u.miss?'После исправления':'Самостоятельно';
  function todayMonth(){
    const today = new Date();
    return new Date(today.getFullYear(),today.getMonth(),1);
  }
  let calendar = todayMonth();
  function monthGrid(){
    const year=calendar.getFullYear(), month=calendar.getMonth();
    const monthName=calendar.toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
    const days=new Set(state.days), current=dayKey(), first=(calendar.getDay()+6)%7;
    const last=new Date(year,month+1,0).getDate();
    const cells = Array(first).fill('<span aria-hidden="true"></span>');
    let active=0;
    for(let d=1;d<=last;d++){
      const key=dayKey(new Date(year,month,d)), learned=days.has(key);
      if(learned) active++;
      cells.push(`<time datetime="${key}" class="${learned?'learned':''} ${current===key?'now':''}" ${current===key?'aria-current="date"':''} aria-label="${d} ${monthName}${learned?', было занятие':''}">${d}</time>`);
    }
    const atStart=year===1000&&month===0, atEnd=year===9999&&month===11;
    return `<div class="rec-month between">${ctl('prevMonth',icon('back',17),'aria-label="Предыдущий месяц"'+(atStart?' disabled':''))}<strong aria-live="polite">${monthName}</strong>${ctl('nextMonth',icon('arrow',17),'aria-label="Следующий месяц"'+(atEnd?' disabled':''))}</div>
      <div class="rec-calendar">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(w=>`<small>${w}</small>`).join('')}${cells.join('')}</div>
      <div class="rec-foot between"><span><b class="rec-dot"></b>Дней с занятиями · ${active}</span>${ctl('today','Текущий месяц')}</div>`;
  }
  function workload(){
    const hours=state.hours;
    return `<div class="rec-options" role="group" aria-label="Часов в неделю">${[4,6,10].map(n=>ctl('load-'+n,n+' ч','aria-pressed="'+(n===hours)+'"')).join('')}</div>
      <p>При таком темпе 72 часа подготовки займут около ${Math.ceil(72/hours)} нед. За 48 недель можно выделить ${hours*48} ч.</p>
      <p class="muted rec-small">Базовый план рассчитан на 288 часов. Время включает самостоятельную практику. Переход зависит от навыков.</p>`;
  }
  function repeats(){
    const schedule=due(), now=Date.now(), ready=schedule.filter(p=>p.u.due<=now);
    return `<section class="panel">${label('review','Повторения')}
      <p class="muted">Первый повтор через сутки. Верный ответ увеличивает интервал до 3, 7, 14, 30 и 60 дней. Ошибка возвращает к одному дню.</p>
      ${!schedule.length?'<p>Завершите первый урок, чтобы назначить повторение.</p>':`
      ${ready.length?button('go:review','Повторить сейчас · '+ready.length,'primary'):''}
      <ul class="rec-list">${schedule.map(({u,i})=>`<li><span>${esc(LESSONS[i].title)}</span><time class="${u.due<=now?'teal':'muted'}">${u.due<=now?'Пора повторить':date(u.due)+' · '+time(u.due)}</time></li>`).join('')}</ul>`}</section>`;
  }
  function sessionInfo(){
    const local=localOk&&!frozen;
    const text=account?'Для переноса с GitHub Pages или из HTML-файла скачайте JSON в прежней версии академии. На новом сайте выберите «Объединить с файлом». Для старого профиля с этого сайта выберите «Из этого браузера».':
     local?'Локальная запись в этом браузере. Для переноса используйте файл JSON.':'Сейчас изменения могут остаться только в памяти. Сохраните копию перед закрытием.';
    return `<section class="panel">${label('archive','Хранение и перенос')}
      <p>${text}</p>
      <div class="row">${button('export','Скачать JSON','secondary')}${ctl('pick',account?'Объединить с файлом':'Восстановить из файла')}
      ${account?`${ctl('browser','Из этого браузера')}${ctl('archives','Архив переносов')}
        <span id="merge-conflict" ${conflict==='revision'?'':'hidden'}>${ctl('compare','Сравнить версии')}</span>
        ${button('retry','Повторить отправку','ghost')}`:ctl('previous','Предыдущая копия')}${button('go:profile','Профиль','ghost')}</div>
      <p class="rec-small muted">В копии есть попытки, история и ввод тренажёров. Храните её приватно.${account?'':' Браузер хранит один предыдущий снимок, если данные менялись.'}</p>
      <input id="rec-file" type="file" accept=".json,application/json" hidden>
      <div role="status" id="rec-message"></div><dialog class="rec-import" aria-labelledby="rec-confirm-title"></dialog></section>`;
  }
  const errorLabels={task:'Самостоятельная задача',quiz:'Проверка',extra:'Дополнительный вопрос',exam:'Контроль № 1',diag:'Диагностика',review:'Повторение'};
  function errorRows(limit){
    const recent=state.errors.slice(-limit).reverse();
    return `<ul class="rec-list">${recent.map(({i,t,key})=>`<li><div><strong>${esc(LESSONS[i].title)}</strong><small>${errorLabels[key]} · ${date(t)} · ${time(t)}</small></div>${gate(state,i)?lesson(i):icon('lock',16)}</li>`).join('')}</ul>
      ${state.errors.length>limit?ctl('errors-'+(limit+15),'Ещё ошибки'):''}`;
  }
  function exams(limit){
    const recent=state.exams.slice(-limit).reverse();
    return recent.map(({a,t},n)=>`<details class="rec-entry">
      <summary>${date(t)} · ${time(t)} · ${tested(a,EXAM)}/12 <span class="${passed(a)?'teal':'muted'}">${passed(a)?'Зачёт':'Повторить'}</span></summary>
      <p class="muted">Попытка ${state.exams.length-n} · Контроль № 1</p>
      ${TRACK.slice(0,4).map(([title],i)=>`<div class="rec-split">${title}<b>${tested(a.slice(3*i,3*i+3),EXAM.slice(3*i,3*i+3))}/3</b></div>`).join('')}
      </details>`).join('')+(state.exams.length>limit?ctl('scores-'+(limit+10),'Ещё попытки'):'');
  }
  function progress(){
    calendar=todayMonth();
    const completed=state.diag.length===DIAG.length;
    return `<div class="record stack">${headline('Прогресс','Завершено уроков · '+count(state)+' из 12. Дней с занятиями · '+new Set(state.days).size+'.')}
      <div class="rec-grid">
        <section class="panel">${label('calendar','Активность')}<div id="rec-calendar">${monthGrid()}</div></section>
        <section class="panel">${label('clock','Нагрузка в неделю')}<div id="rec-load" aria-live="polite">${workload()}</div>${button('go:track','Посмотреть программу','ghost')}</section>
      </div>
      ${sessionInfo()}${repeats()}
      <div class="rec-grid rec-top">
       <section class="panel">${label('exam','Результаты')}
        <p>Диагностика · ${completed?tested(state.diag,DIAG)+' из '+DIAG.length+' верно':'ответов '+state.diag.length+' из '+DIAG.length}</p>
        <div id="rec-scores">${state.exams.length?exams(5):'<p class="muted">Здесь появятся результаты первого контроля.</p>'}</div>
        ${button('go:exam','К экзаменам','ghost')}</section>
       <section class="panel">${label('dots','История ошибок')}
        <div id="rec-errors">${state.errors.length?errorRows(7):'<p class="muted">Ошибок пока нет.</p>'}</div>
        <small class="muted">Хранятся последние 500 ошибок.</small>
       </section>
      </div></div>`;
  }

  const terms=[
    ...LESSONS.map((l,i)=>[i,l.term,l.translation,l.definition]),
    [0,'CPU','Центральный процессор','Выполняет инструкции программ. Отдельные ядра могут работать одновременно.'],
    [0,'RAM','Оперативная память','Временная рабочая память программ и ОС. При отключении питания её содержимое обычно теряется.'],
    [0,'PID','Идентификатор процесса','Число, по которому ОС различает работающие процессы. После завершения процесса номер может быть использован снова.'],
    [1,'OSI','Модель взаимодействия открытых систем','Семь уровней описания обмена данными, от физических сигналов до взаимодействия приложений.'],
    [1,'TCP/IP','Семейство сетевых протоколов','Набор протоколов, включающий IP, TCP, UDP и другие правила обмена в интернете.'],
    [1,'Frame','Кадр','Единица передачи на канальном уровне. В Ethernet несёт адреса MAC и полезную нагрузку.'],
    [2,'MAC address','Канальный адрес','Адрес сетевого интерфейса, который коммутатор использует при пересылке кадров Ethernet.'],
    [2,'VLAN','Виртуальная локальная сеть','Логическая группа портов с общей областью широковещания. Связь между разными IP-подсетями требует маршрутизации.'],
    [3,'IPv4 address','Адрес IPv4','32 бита, обычно записанные четырьмя десятичными числами через точки.'],
    [3,'Octet','Октет','Группа из восьми битов. Один октет представляет значения от 0 до 255.'],
    [4,'Broadcast','Широковещание','Передача всем узлам соответствующей области сети. В обычных подсетях /24 и /26 адрес со всеми единицами в части узла служит для широковещания.'],
    [5,'Router','Маршрутизатор','Устройство, передающее пакеты между сетями по таблице маршрутов.'],
    [5,'ARP','Определение адреса','В сети Ethernet помогает узнать MAC следующего узла по IPv4 на локальном участке.'],
    [5,'Next hop','Следующий узел','Ближайший адресат на пути пакета. Это может быть промежуточный маршрутизатор.'],
    [6,'TCP','Протокол управления передачей','Транспорт с соединением, порядком байтов и повторной передачей при потерях.'],
    [6,'UDP','Протокол пользовательских датаграмм','Передаёт отдельные сообщения без гарантии доставки и сохранения порядка самим протоколом.'],
    [6,'SSH','Защищённая оболочка','Протокол для защищённого удалённого доступа. Требует проверки подлинности сервера.'],
    [7,'DNS','Система доменных имён','Распределённая система, позволяющая запрашивать записи, связанные с именами.'],
    [7,'TTL','Время жизни записи DNS','Число секунд, в течение которых обычный кэш может повторно использовать запись без нового запроса.'],
    [8,'HTTP','Протокол передачи гипертекста','Прикладной обмен запросами и ответами, например запрос страницы и код результата.'],
    [8,'HTTPS','Защищённый HTTP','HTTP через защищённое соединение. В рассматриваемом варианте поверх TCP применяется TLS.'],
    [8,'TLS','Защита транспортного уровня','Протокол, защищающий передаваемые данные и позволяющий проверить подлинность сервера при корректной проверке сертификата.'],
    [9,'Shell','Командная оболочка','Интерпретатор команд, который получает строку ввода и организует её выполнение.'],
    [9,'Absolute path','Абсолютный путь','В Linux начинается с корневого каталога / и не зависит от текущего каталога.'],
    [10,'Directory','Каталог','Узел файловой системы с именами файлов и вложенных каталогов.'],
    [11,'File mode','Режим доступа','Флаги файла, включающие права чтения, записи и исполнения для владельца, группы и остальных.']
  ].sort((a,b)=>a[1].localeCompare(b[1],'en'));
  const norm = text => text.trim().toLowerCase().replace(/ё/g,'е');
  function matches(query){
    const q=norm(query);
    const filtered=terms.filter(([i,en,ru,desc])=>norm([en,ru,desc,LESSONS[i].title].join(' ')).includes(q));
    const refs=LESSONS.map((l,i)=>({l,i})).filter(({l,i})=>norm([l.title,l.subtitle,l.source[0]].join(' ')).includes(q)||filtered.some(t=>t[0]===i));
    return `<p aria-live="polite" class="muted rec-small">Терминов · ${filtered.length} &nbsp; Источников · ${refs.length}</p>
      <div class="rec-library rec-grid rec-top">
       <section class="panel">${label('dict','Словарь')}
        ${filtered.length?filtered.map(([i,en,ru,desc])=>`<details class="rec-entry">
          <summary><b class="teal">${esc(en)}</b> <span>${esc(ru)}</span></summary>
          <p>${esc(desc)}</p>${gate(state,i)?lesson(i):`<small>Урок ${pad(i+1)} · ${esc(LESSONS[i].title)}</small>`}
        </details>`).join(''):'<p>Попробуйте другой термин, например DNS, права или сеть.</p>'}
       </section>
       <section class="panel">${label('book','Материалы уроков')}<p class="muted rec-small">Внешние источники открываются в отдельной вкладке при наличии интернета.</p>
        ${refs.map(({l,i})=>`<div class="rec-reference"><small>${pad(i+1)} · ${esc(l.title)}</small>${link(l.source)}</div>`).join('')}
       </section></div>`;
  }
  function library(){
    return `<div class="record">${headline('Библиотека','Технический английский и материалы к занятиям. Откройте термин, чтобы увидеть определение.')}
      <div class="row actions">${['План на год','Подготовка к МГТУ','Свой стенд','Источники'].map((s,i)=>button('guide:'+i,icon('book',17)+s,'secondary')).join('')}</div>
      <label class="rec-search">${icon('search',20)}<input id="rec-search" type="search" placeholder="Поиск по словарю и урокам" aria-label="Поиск по словарю и урокам" maxlength="120" autocomplete="off"></label>
      <div id="rec-matches">${matches('')}</div></div>`;
  }

  const ability=['Распределить CPU, RAM и диск','Разобрать запрос по уровням','Определить выходы кадра','Назначить свободный IPv4','Найти границы подсети','Выбрать шлюз и маршрут','Определить транспорт и порт','Связать имя с адресом','Ограничить доступ к веб-службе','Прочитать журнал по пути','Создать и переместить копию','Настроить группу и права'];
  const items = week => [week*3,week*3+1,week*3+2];
  function skill(i){
    const u=state.units[i], complete=mastered(u), open=gate(state,i);
    const next=complete?mode(u):!open?'Закрыто':!u.lab?'Лаборатория':!u.task?'Самостоятельная задача':!u.quiz?'Проверка':'Дополнительный вопрос';
    return `<details class="rec-skill ${complete?'rec-done':open?'rec-current':''}">
      <summary><span class="rec-node">${complete?icon('check',18):open?pad(i+1):icon('lock',15)}</span><span><b>${ability[i]}</b><small>${next}</small></span></summary>
      <p>${esc(LESSONS[i].subtitle)}</p>
      ${open?`<p class="rec-small">Лаборатория · ${u.lab?'зачтена':'впереди'}<br>Самостоятельная задача · ${u.task?'зачтена':'впереди'}<br>Проверка · ${u.quiz?'зачтена':'впереди'}${aided(u)?'<br>Перенос навыка · '+(u.extra?'зачтён':'впереди'):''}</p>
        <p class="rec-small muted">Ошибок · ${u.miss} &nbsp; Подсказок · ${u.hints}${u.seen?' · Был разбор ответа':''}</p>${lesson(i)}`:
        `<p class="muted">${i?'Сначала подтвердите навык «'+ability[i-1]+'».':'Сначала завершите входную диагностику.'}</p>`}
      </details>`;
  }
  function skills(){
    const n=count(state);
    return `<div class="record stack">${headline('Карта навыков','Подтверждено в симуляторе · '+n+' из 12. Выберите навык, чтобы увидеть условия перехода.')}
      <div class="rec-split panel"><strong>${n===12?'Первые 12 навыков подтверждены':state.diag.length!==DIAG.length?'Первый шаг · Входная диагностика':'Следующая цель · '+ability[n]}</strong>
        ${state.diag.length!==DIAG.length?button('go:diag','К диагностике','primary'):n<12?button('lesson:'+n,'К уроку','primary'):button('go:exam','К экзаменам','primary')}</div>
      ${TRACK.slice(0,4).map(([title,,symbol],week)=>`<section class="panel">${label(symbol,pad(week+1)+' · '+title)}
        <div class="rec-path">${items(week).map(skill).join('')}</div></section>`).join('')}
      <section class="panel">${label('layers','Дальнейшие зависимости')}
        <p>Права → процессы и группы → редакторы и SSH.</p>
        <p>Ресурсы и адреса → виртуальные машины → адаптеры и снимки → Vagrant и контейнеры.</p>
        <p>Обе ветви и маршрутизация → сегментация → диагностика → внутренний практический экзамен.</p>
        ${button('go:track','План следующих модулей','ghost')}</section></div>`;
  }

  const products=['Схема передачи кадра и расчёт ресурсов','Расчёт подсети и выбор следующего узла','Поиск точки отказа при загрузке сайта','Копия журнала с нужными правами и первый контроль','Проверка группы, процесса и установленного пакета','Две проверенные правки и решение при смене ключа SSH','Описание ВМ с подтверждением изоляции','Схема виртуальной сети и восстановление снимка','Сравнение изоляции процессов и виртуальных машин','Матрица разрешённых направлений и проверка запретов','Отчёт о сбое и результате повторной проверки','Четыре практические станции и повтор слабых тем'];
  function weekRow([name,desc],i){
    const live=i<4, ids=items(i), done=live?ids.filter(k=>mastered(state.units[k])).length:0;
    return `<details class="rec-week" ${live&&i===Math.min(3,Math.floor(count(state)/3))?'open':''}>
      <summary><span class="rec-num">${pad(i+1)}</span><span><strong>${name}</strong><small>${desc}</small></span>
        <span class="${live?'teal':'muted'}">${live?done+' / 3':'В плане'}</span></summary>
      <div class="rec-week-body"><p>Результат недели · ${products[i]}.</p>
        ${live?ids.map(k=>`<div class="rec-split">${gate(state,k)?button('lesson:'+k,esc(LESSONS[k].title),'ghost'):`<span class="muted">${esc(LESSONS[k].title)}</span>`}
          ${mastered(state.units[k])?icon('check',18):gate(state,k)?icon('right',16):icon('lock',16)}</div>`).join(''):'<p class="muted">Материалы и проверка запланированы.</p>'}
      </div></details>`;
  }
  function roadmap(){
    const stages=[
      ['Foundation','Компьютер, сети, Linux, виртуализация и диагностика. Выпущены недели 1–4.'],
      ['Infrastructure Security','Python, Bash, API, криптография, IAM, Wireshark, Docker, Kubernetes, облака, Wazuh, OpenSearch и Keycloak. При поступлении сопоставьте практику с заданиями МГТУ.'],
      ['Blue Team & SOC','Работа с SIEM, журналами и MITRE ATT&CK. Расследование синтетического инцидента и проверка восстановления.'],
      ['AI Security & Professional Practice','OWASP, ИИ-агенты, RAG и MCP. Полномочия и защита данных, GRC, российские нормы и итоговый проект.']
    ];
    return `<div class="record stack">${headline('Программа обучения','48 учебных недель · 288 часов при базовой нагрузке. В каждый этап входит технический английский.')}
      <div class="row">${button('guide:0','Читать план 48 недель','secondary')}${button('guide:1','Требования МГТУ и матрица навыков','secondary')}</div>
      <section class="panel">${label('book','BMSTU Foundation Track')}
        <p>12 учебных недель · 72 часа. Ваш темп ${state.hours} ч в неделю. Если тема ещё вызывает трудности, вернитесь к ней до перехода дальше.</p>
        <p class="muted rec-small">Сейчас доступны четыре модуля по три урока. Отдельный BMSTU Readiness Exam запланирован на 12-ю неделю. Это внутренняя оценка готовности.</p>
        ${TRACK.map(weekRow).join('')}
        <div class="row rec-bottom">${button('go:map','Карта навыков','secondary')}${button('go:progress','Настроить нагрузку','ghost')}</div></section>
      <section class="panel">${label('layers','Четыре этапа на год')}
        ${stages.map(([name,desc],i)=>`<div class="rec-stage"><small>Недели ${i*12+1}–${(i+1)*12} · ${i?'В плане':'Частично доступно'}</small><h3>${name}</h3><p>${desc}</p></div>`).join('')}
        <p class="muted rec-small">Экзамены следующих кварталов, Virtualization Lab, SOC Simulator и AI Security Lab запланированы. Официальные условия уточняйте на сайте вуза.</p>
        ${link(['МГТУ · Безопасность информационной инфраструктуры','https://ib.bmstu.ru/courses/informacionnaya-bezopasnost/bezopasnost-inform-infrastruct/'])}
      </section></div>`;
  }

  function say(message){
    const area=document.querySelector('#rec-message');
    if(area)area.textContent=message;
  }
  function comparison(before,after){
    return `<div class="rec-split">Пройдено уроков <b>${count(before)} → ${count(after)}</b></div>
      <div class="rec-split">Попыток контроля <b>${before.exams.length} → ${after.exams.length}</b></div>
      <div class="rec-split">Ответов диагностики <b>${before.diag.length} → ${after.diag.length}</b></div>`;
  }
  function openDialog(dialog){
    dialog.querySelector('[data-record="cancel"]').onclick=()=>dialog.close();
    dialog.onclose=()=>{dialog.oncancel=null;dialog.replaceChildren()};
    dialog.showModal();
  }
  async function showMerge(dialog,candidate,source,resolve){
    const owner=account;
    if(conflict==='session'||!resolve&&(writing||dirty||conflict)){
      say(blocked()||'Сначала отправьте текущие изменения на сервер.');
      return;
    }
    say('Проверяем версию на сервере…');
    let p;
    try{p=await proposeMerge(candidate,resolve)}
    catch(err){
      if(owner===account)say(blocked(err)||'Не удалось подготовить объединение. Проверьте подключение и обе копии. Прогресс сохранён без изменений.');
      return;
    }
    if(!dialog.isConnected||dialog.open||!currentProposal(p))return;
    say('');
    dialog.innerHTML=`<h2 id="rec-confirm-title">Объединить прогресс?</h2>
      <p>В текущий аккаунт попадут результаты, история и ввод тренажёров. Проверьте, что обе копии ваши. Сервер сохранит исходные версии в архиве. Локальный профиль останется без изменений.</p>
      <div class="rec-preview"><small>${esc(source)} · зачтено ${count(candidate)} из 12</small>
        <p>Серверная версия ${p.serverRevision} → после переноса</p>${comparison(p.original,p.state)}
      </div>${p.warnings.map(w=>'<p class="warn">'+esc(w)+'</p>').join('')}
      <div class="row">${ctl('cancel','Отмена','autofocus')}${button('export','Скачать текущую','ghost')}${ctl('apply','Объединить и сохранить')}</div>`;
    const apply=dialog.querySelector('[data-record="apply"]');
    apply.onclick=async()=>{
      if(apply.disabled)return;
      apply.disabled=true;
      dialog.querySelector('[data-record="cancel"]').disabled=true;
      dialog.oncancel=e=>e.preventDefault();
      try{await applyMerge(p)}
      catch(err){
        if(owner===account){
          if(err===409&&!dirty)say('Версия на сервере изменилась. Проверьте обновления в профиле и выберите исходную копию ещё раз.');
          else say(blocked(err)||'Объединение не подтверждено. Проверьте связь и актуальную версию на сервере перед повторной попыткой.');
        }
      }finally{dialog.close()}
    };
    openDialog(dialog);
  }
  async function archives(){
    const dialog=document.querySelector('.rec-import'),owner=account;
    if(!owner||!dialog||dialog.open||conflict==='session')return;
    say('Загружаем архив…');
    try{
      const {backups}=await api('backups');
      if(account!==owner||dialog.open||!dialog.isConnected)return;
      if(!backups.length){say('Архив появится после первого объединения.');return}
      const rows=backups.map(({revision,created})=>{
        if(!Number.isSafeInteger(revision)||revision<0||!Number.isFinite(created))throw Error();
        return `<div class="rec-preview"><p>${date(created)} · ${time(created)} · Версия ${revision}</p>
          <div class="row">${ctl('servercopy-'+revision,'С сервера')}${ctl('sourcecopy-'+revision,'Перенесённая копия')}</div></div>`;
      });
      say('');
      dialog.innerHTML=`<h2 id="rec-confirm-title">Архив переносов</h2>
        <p>Скачайте исходную версию в JSON. Для переноса откройте её через «Объединить с файлом».</p>
        ${ctl('cancel','Закрыть','autofocus')}<div role="status" id="archive-status"></div>${rows.join('')}`;
      openDialog(dialog);
    }catch(err){if(account===owner)say(blocked(err)||'Не удалось загрузить архив.')}
  }
  async function downloadBackup(key,revision){
    const owner=account,dialog=document.querySelector('.rec-import'),message=document.querySelector('#archive-status');
    if(!owner||!dialog?.open||!message||conflict==='session'||!/^\d+$/.test(revision))return;
    message.textContent='Читаем копию…';
    try{
      const r=await api('backups/'+revision);
      if(account!==owner||!dialog.open||!message.isConnected)return;
      const data=key==='servercopy'?r.state:r.source;
      if(data===null){message.textContent='В тот момент серверный профиль был пуст.';return}
      downloadCopy(parseCopy(JSON.stringify(data)),key+'-'+revision);
      message.textContent='Файл подготовлен. Храните его приватно.';
    }catch(err){if(account===owner)message.textContent=blocked(err)||'Не удалось получить копию.'}
  }
  function preview(raw,source,resolve=false){
    const dialog=document.querySelector('.rec-import');
    if(!dialog||dialog.open)return;
    let candidate;
    try{candidate=parseCopy(raw)}
    catch{say('Не удалось прочитать копию Cyber Academy версии 1. Текущий прогресс не изменён.');return}
    if(account)return showMerge(dialog,candidate,source,resolve);
    const before=JSON.stringify(state),wasFrozen=frozen;
    dialog.innerHTML=`<h2 id="rec-confirm-title">Заменить прогресс?</h2>
      <p>Копия заменит текущий локальный прогресс в этом браузере. Истории не объединяются. Скачайте прежнюю копию перед заменой.</p>
      ${wasFrozen?'<p>Возможна перезапись данных другой вкладки. Убедитесь, что сохранили их отдельно.</p>':''}
      <div class="rec-preview"><small>${esc(source)}</small>${comparison(state,candidate)}</div>
      <div class="row">${ctl('cancel','Отмена','autofocus')}${button('export','Скачать текущую','ghost')}${ctl('apply','Заменить локально')}</div>`;
    dialog.querySelector('[data-record="apply"]').onclick=()=>{
      dialog.close();
      if(account||frozen!==wasFrozen||JSON.stringify(state)!==before){
        say('Профиль изменился. Проверьте его и выберите копию заново.');
        return;
      }
      frozen=false;localOk=true;
      state=candidate;save();go('progress');
      notice(localOk?'Прогресс восстановлен из копии.':'Прогресс загружен только в память. Экспортируйте его до закрытия.');
    };
    openDialog(dialog);
  }
  document.addEventListener('input',e=>{
    if(e.target.id==='rec-search')document.querySelector('#rec-matches').innerHTML=matches(e.target.value);
  });
  document.addEventListener('change',async e=>{
    const input=e.target;
    if(input.id!=='rec-file')return;
    const file=input.files[0];
    if(!file)return;
    input.value='';
    if(file.size>1000000){say('Копия больше 1 МБ. Выберите файл экспорта академии.');return;}
    const owner=account;
    try{
      const raw=await file.text();
      if(input.isConnected&&owner===account)await preview(raw,file.name);
    }catch{say('Файл недоступен. Выберите локальную копию JSON.');}
  });
  document.addEventListener('click',async e=>{
    const target=e.target.closest?.('[data-record]');
    if(!target)return;
    const [key,n]=target.dataset.record.split('-');
    if(['prevMonth','nextMonth','today'].includes(key)){
      calendar=key==='today'?todayMonth():new Date(calendar.getFullYear(),calendar.getMonth()+(key==='prevMonth'?-1:1),1);
      const box=document.querySelector('#rec-calendar');
      box.innerHTML=monthGrid();
      box.querySelector(`[data-record="${key}"]`)?.focus({preventScroll:true});
    }else if(key==='load'&&[4,6,10].includes(Number(n))){
      state.hours=Number(n);save();status();
      const box=document.querySelector('#rec-load');
      box.innerHTML=workload();
      box.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
    }else if(key==='pick'){
      say('');
      document.querySelector('#rec-file').click();
    }else if(key==='browser'&&account){
      try{
        const raw=browserCopy??localStorage.getItem(DB);
        if(!raw||raw===JSON.stringify(blank()))say('В этом браузере для данного сайта нет локального прогресса. Для другой версии академии используйте JSON.');
        else await preview(raw,'Локальная копия в этом браузере');
      }catch{say('Локальная копия недоступна. Выберите файл JSON.')}
    }else if(key==='compare'&&account&&conflict==='revision'){
      await preview(JSON.stringify(state),'Изменения на этом устройстве',true);
    }else if(key==='archives'&&account){
      await archives();
    }else if(['servercopy','sourcecopy'].includes(key)&&account){
      await downloadBackup(key,n);
    }else if(key==='previous'&&!account){
      try {
        const raw=localStorage.getItem(DB+':prev');
        if(raw)preview(raw,'Предыдущая локальная копия');
        else say('Предыдущей копии ещё нет. Она появится после первого изменения прогресса.');
      } catch { say('Локальное хранилище недоступно. Попробуйте импорт JSON.'); }
    }else if(key==='errors')document.querySelector('#rec-errors').innerHTML=errorRows(Number(n));
    else if(key==='scores')document.querySelector('#rec-scores').innerHTML=exams(Number(n));
  });
  return {progress,library,skills,roadmap};
})();
