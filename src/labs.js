/* Cyber Academy · browser-only training models. No host or network commands. */
const Labs = (() => {
  'use strict';
  const version = 1;
  const esc = x => String(x).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const desc = {
    0: ['Ресурсы учебной машины', 'У хоста 4 ядра, 16 ГиБ RAM и 96 ГиБ свободного места. Учебной машине нужны хотя бы 2 виртуальных ядра, 5 ГиБ RAM и 24 ГиБ диска. Оставьте хосту не меньше 2 ядер, 8 ГиБ RAM и 32 ГиБ диска.'],
    1: ['Как упакован запрос', 'Соберите стек HTTP поверх TCP, IPv4 и Ethernet. Сопоставьте каждый элемент с уровнем OSI, который добавляет соответствующие данные. Схема показывает вложенность при отправке.'],
    2: ['Куда пойдёт кадр', 'В коммутаторе четыре активных порта одной VLAN. Два кадра приходят на P1. Для каждого выберите все выходные порты. Первый адрес назначения оканчивается на :33, второй на :99. Оба адреса индивидуальные.'],
    3: ['Адрес в локальной сети', 'Подключите клиента к сети 192.0.2.0 с маской 255.255.255.0. Заняты адреса .1, .33, .53. Назначьте свободный IP, выберите соответствующий префикс и проверьте связь с узлом .33.'],
    4: ['Границы подсети', 'Клиент 192.0.2.92/26 должен связаться с 192.0.2.81 напрямую. Определите сетевой и широковещательный адреса подсети клиента. Введите все четыре октета для каждого адреса.'],
    5: ['Путь в другую сеть', 'Клиент 192.0.2.10/24 не может связаться с сервером 198.51.100.20. Назначьте шлюз по умолчанию из локальной сети и выберите на нём маршрут, содержащий адрес сервера. Имя уже разрешено, других маршрутов во внешние сети нет.'],
    6: ['Точка подключения SSH', 'Восстановите связь с учебной службой SSH. Выберите транспорт и введите стандартный номер порта назначения. Здесь фильтр пропускает весь трафик. Авторизация на сервере не выполняется.'],
    7: ['Восстановление DNS', 'Сайт campus.test переехал на 198.51.100.20. Выберите локальный сервер имён и исправьте A-запись, чтобы открыть сайт по имени. Кэш DNS в модели отключён.'],
    8: ['Только защищённый веб', 'Откройте campus.test по HTTPS и ограничьте трафик к серверу только необходимым TCP-портом. Прочие порты, включая HTTP и SSH, должны быть закрыты. В модели используется HTTP/1.1.'],
    net: ['Конструктор сети', 'Отправьте запрос к campus.test. Попробуйте изменить один параметр, повторите отправку и найдите, где прервалась связь. Возвращайте параметры по одному, сверяясь с журналом.'],
    9: ['Первый отчёт', 'Войдите в каталог reports в домашней папке, прочитайте там status.txt и вернитесь домой. Для обзора используйте pwd и ls.'],
    10: ['Архив смены', 'В домашнем каталоге создайте папку archive. Скопируйте reports/status.txt в неё под именем copy.txt, переименуйте копию в day.txt и удалите домашний черновик draft.txt. Сохраните оригинал.'],
    11: ['Доступ аналитиков', 'Узнайте свои группы, проверьте атрибуты case.txt, назначьте группу blue. Оставьте владельцу чтение и запись, группе только чтение, прочим запретите всё. Проверьте результат длинным списком.'],
    linux: ['Терминал для практики', 'Начните с help и ls -l. Попробуйте создать каталог, переместить туда черновик и проверить права. Затем найдите и остановите процесс demo-agent, обновите индекс пакетов и установите tree.']
  };
  // Only fields listed in the scenario are editable or restored from offline storage.
  const layers = [['','Выберите уровень'],[2,'L2 · Канальный'],[3,'L3 · Сетевой'],[4,'L4 · Транспортный'],[7,'L7 · Прикладной']];
  const exits = [['','Выберите порты'],[1,'P1'],[2,'P2'],[3,'P3'],[4,'P4'],[234,'P2, P3, P4'],[1234,'Все четыре']];
  const fields = {
    cpu:['Виртуальные ядра',[1,2,3,4]], ram:['RAM, ГиБ',[2,4,6,8,12,16]], disk:['Диск, ГиБ',[8,16,24,32,48,64,80,96]],
    app:['Сервис',['HTTP','HTTPS','SSH']], segment:['Сегмент TCP',layers], packet:['Пакет IPv4',layers], frame:['Кадр Ethernet',layers],
    known:['Назначение · :33',exits], unknown:['Назначение · :99',exits],
    ip:['IPv4 клиента'], prefix:['Префикс',[[24,'/24'],[25,'/25'],[26,'/26']]],
    network:['Адрес сети'], broadcast:['Broadcast'], gateway:['Шлюз клиента'],
    route:['Маршрут на шлюзе',[['none','Нет маршрута'],'203.0.113.0/24','198.51.100.0/24']],
    protocol:['Транспорт',['UDP','TCP']], port:['Порт назначения'],
    resolver:['Сервер DNS',['192.0.2.1','192.0.2.53','192.0.2.100']],
    record:['A · campus.test',[['none','Нет записи'],'198.51.100.18','198.51.100.20','198.51.100.21']],
    firewall:['Разрешить на firewall',[['deny','Запретить всё'],['web','TCP 80 и 443'],['tls','Только TCP 443'],['ssh','Только TCP 22'],['all','Весь трафик']]]
  };
  const scenarios = {
    0:{cpu:'1',ram:'4',disk:'16'},
    1:{app:'',segment:'',packet:'',frame:''},
    2:{known:'',unknown:''},
    3:{ip:'192.0.2.0',prefix:'26'},
    4:{network:'',broadcast:''},
    5:{gateway:'192.0.2.99',route:'none'},
    6:{protocol:'UDP',port:'53'},
    7:{resolver:'192.0.2.1',record:'198.51.100.18'},
    8:{app:'HTTP',firewall:'web'},
    net:{ip:'192.0.2.10',gateway:'192.0.2.1',route:'198.51.100.0/24',resolver:'192.0.2.53',record:'198.51.100.20',app:'HTTPS',protocol:'TCP',port:'443',firewall:'tls'}
  };
  const option = o => Array.isArray(o) ? o : [o,o];
  const spec = (id,k) => id === 1 && k === 'app' ? ['Запрос HTTP',layers] : fields[k];
  function restore(id, saved) {
    const state = {...scenarios[id]};
    for (const k of Object.keys(state)) {
      const value = saved?.[k];
      if (typeof value !== 'string' || value.length > (k === 'port' ? 5 : 15)) continue;
      const choices = spec(id,k)[1];
      if (choices ? choices.some(x => String(option(x)[0]) === value) : /^[0-9.]*$/.test(value)) state[k] = value;
    }
    return state;
  }
  function control(id,k,value) {
    const [label,choices] = spec(id,k);
    const markup = choices
      ? `<select name="${k}">${choices.map(option).map(([v,s]) => `<option value="${v}"${String(v) === value?' selected':''}>${esc(s)}</option>`).join('')}</select>`
      : `<input name="${k}" maxlength="${k==='port'?5:15}" inputmode="${k==='port'?'numeric':'text'}" placeholder="${k==='port'?'1–65535':'x.x.x.x'}" spellcheck="false" autocomplete="off" value="${esc(value)}">`;
    return `<label class="lab-field">${esc(label)}${markup}</label>`;
  }
  const resources = [
    ['cpu','Ядра',4,2,2], ['ram','Оперативная память',16,5,8], ['disk','Дисковое пространство',96,24,32]
  ];
  const services = {HTTP:'80',HTTPS:'443',SSH:'22'};
  function assess(id,s) {
    if (id === 0) {
      for (const [k,label,total,min,reserve] of resources) {
        if (+s[k] < min) return {ok:false,message:label+' · выделено меньше, чем нужно учебной машине.'};
        if (total-s[k] < reserve) return {ok:false,message:label+' · после запуска хосту не хватит резерва.'};
      }
      return {ok:true,message:'Ресурсов хватает обеим системам. Это консервативная модель планирования без переподписки процессора.'};
    }
    if (id === 1) {
      const wrong = Object.entries({app:'7',segment:'4',packet:'3',frame:'2'}).find(([k,v])=>s[k]!==v);
      return wrong ? {ok:false,message:spec(id,wrong[0])[0]+' · проверьте этот слой. Сначала найдите, где появляются порты, IP и MAC.'}
        : {ok:true,message:'Кадр переносит IP-пакет, внутри него сегмент TCP с данными HTTP. В модели показан один короткий запрос без фрагментации.'};
    }
    if (id === 2) {
      if (s.known !== '3') return {ok:false,message:'Для :33 посмотрите, есть ли у коммутатора точное соответствие в таблице MAC.'};
      if (s.unknown !== '234') return {ok:false,message:'Вспомните, как коммутатор ищет неизвестный адрес. Проверьте, не вернётся ли кадр на входной порт.'};
      return {ok:true,message:'Для известного MAC достаточно P3. Кадр с неизвестным адресом передаётся на все остальные активные порты этой VLAN.'};
    }
    return simulate(id,s);
  }

  // A closed, deterministic IPv4 model with a single LAN and one routed LAN.
  function parseIP(s) {
    const octets = s.split('.');
    return octets.length === 4 && octets.every(n=>/^(0|[1-9][0-9]{0,2})$/.test(n) && Number(n)<256)
      ? octets.reduce((v,n)=>256*v+Number(n),0) : null;
  }
  function bounds(ip,prefix) {
    const size = 2**(32-prefix), first = Math.floor(ip/size)*size;
    return [first,first+size-1];
  }
  function simulate(id,settings) {
    const s = {...scenarios.net,...settings};
    if (id === 4) Object.assign(s,{ip:'192.0.2.92',prefix:'26'});
    if (id === 6) Object.assign(s,{app:'SSH',firewall:'all'});
    if (id === 8) s.port = services[s.app];
    const trace = [], path = [0];
    function end(ok,message) { return {ok,message,trace,path}; }
    const fail = text => end(false,text);
    const ip = parseIP(s.ip), prefix = Number(s.prefix||24);
    if (ip === null) return fail('IPv4 состоит из четырёх десятичных чисел от 0 до 255 без ведущих нулей.');
    const [lo,hi] = bounds(ip,prefix);
    if (id === 4) {
      if (parseIP(s.network) !== lo) return fail('Проверьте нижнюю границу. Обнулите все биты узла, сохранив биты префикса.');
      if (parseIP(s.broadcast) !== hi) return fail('При расчёте broadcast все биты узла выставляют в единицы. Следующая сеть начинается на один адрес позже.');
    } else {
      if (id === 3 && prefix !== 24) return fail('Префикс не соответствует маске стенда. Посчитайте единичные биты маски.');
      if (lo !== parseIP('192.0.2.0')) return fail('Клиент вне локальной сети. Сравните сетевую часть с адресом шлюза.');
      if (ip === lo || ip === hi) return fail('Граничные адреса этой сети зарезервированы. Выберите адрес узла между ними.');
      if (['192.0.2.1','192.0.2.33','192.0.2.53'].includes(s.ip)) return fail('Конфликт адресов. Этот IPv4 уже назначен другому устройству.');
    }
    trace.push(`Клиент · ${s.ip}/${prefix}`);
    if (id === 3 || id === 4) {
      const peer = id===4?'192.0.2.81':'192.0.2.33';
      path.push(1,2,1,0);
      trace.push('ARP · определён MAC локального узла '+peer, 'ICMP · Echo Request → Echo Reply');
      return end(true,'Ответ получен напрямую через коммутатор. Шлюз для этой пары не нужен.');
    }
    if (id === 7 || id === 'net' || id === 8) {
      path.push(1);
      trace.push('DNS · запрос A для campus.test через UDP/53');
      if (s.resolver !== '192.0.2.53') return fail('Нет ответа от выбранной службы DNS. Сверьтесь с адресом DNS на схеме.');
      path.push(5,1,0);
      if (s.record === 'none') return fail('DNS ответил, но A-запись отсутствует. Нужен IPv4 учебного сервера.');
      trace.push('DNS · ответ '+s.record);
    }
    if (!/^[1-9]\d{0,4}$/.test(s.port) || Number(s.port)>65535) return fail('Порт назначения должен быть целым числом от 1 до 65535.');
    trace.push(`Назначение · ${s.record} · ${s.protocol}/${s.port}`);
    const next = parseIP(s.gateway);
    if (next === null || next <= lo || next >= hi || next === ip) return fail('Шлюз должен быть другим узлом в сети клиента. Проверьте IPv4 и префикс.');
    path.push(1);
    if (s.gateway !== '192.0.2.1') return fail('Указанный адрес не ведёт к маршрутизатору стенда. Сверьте его с интерфейсом LAN.');
    path.push(2);
    trace.push('Ethernet · кадр доставлен шлюзу '+s.gateway);
    if (s.route !== '198.51.100.0/24') return fail('На шлюзе нет подходящего маршрута. Сравните IP назначения с префиксом сети в таблице маршрутизации.');
    trace.push('Маршрутизатор · сеть '+s.route+', TTL 64 → 63');
    path.push(3);
    const allowed = {deny:[],web:['80','443'],tls:['443'],ssh:['22']};
    if (s.firewall!=='all' && !(s.protocol==='TCP' && allowed[s.firewall].includes(s.port)))
      return fail('Firewall · DROP. Правило не разрешает эту пару транспорта и порта.');
    trace.push('Firewall · ACCEPT');
    if (s.record !== '198.51.100.20') return fail('A-запись ведёт к неактивному адресу. Сравните ответ DNS с адресом сервера.');
    path.push(4);
    if (s.protocol!=='TCP') return fail('На сервере нет слушателя UDP. Проверьте, какой транспорт использует выбранный сервис в этой модели.');
    if (!Object.values(services).includes(s.port)) return fail('TCP · соединение отклонено. На этом порту нет службы.');
    trace.push('TCP · SYN → SYN-ACK → ACK');
    if (s.port !== services[s.app]) return fail('Соединение установлено с другой службой. Согласуйте номер порта и прикладной протокол.');
    if (s.app==='HTTPS') trace.push('TLS · проверка сертификата campus.test и установка защищённого канала');
    trace.push(s.app==='SSH'?'SSH · обмен версиями':'HTTP/1.1 · GET / → 200 OK');
    path.push(3,2,1,0);
    if (id===8 && s.app!=='HTTPS') return fail('Служба ответила, но задача требует защищённой веб-сессии.');
    if (id===8 && s.firewall!=='tls') return fail('HTTPS работает, однако правило пропускает лишний трафик. Сузьте список разрешений.');
    return end(true,s.app==='HTTP'?'Сайт ответил по HTTP. Канал не защищён TLS.':s.app==='SSH'?'SSH доступен. До входа в систему проверка остановлена.':'Сайт ответил по HTTPS. Ответный трафик пропускается по состоянию соединения.');
  }

  const glyph = {
    client:'M2 4h20v14H2z M8 22h8 M12 18v4 M6 8l3 3-3 3 M12 14h5',
    switch:'M1 5h22v14H1z M5 10h14l-3-3 M19 14H5l3 3',
    router:'M2 12h20 M19 9l3 3-3 3 M5 9l-3 3 3 3 M12 2v20 M9 5l3-3 3 3 M9 19l3 3 3-3',
    firewall:'M12 2L3 6v6q1 7 9 10 8-3 9-10V6Z M8 12l3 3 5-6',
    server:'M2 3h20v7H2z M2 14h20v7H2z M6 6.5h2 M6 17.5h2 M16 6.5h2 M16 17.5h2',
    dns:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M2 12h20 M12 2q-8 10 0 20 8-10 0-20'
  };
  function diagram(id,s,result,mobile) {
    const local = id===3 || id===4, dns = id===7 || id===8 || id==='net';
    const peer = id===3?'192.0.2.33':'192.0.2.81';
    const nodes = [
      ['client','Клиент',id===4?'192.0.2.92':(s.ip??'192.0.2.10')||'—'],
      ['switch','Коммутатор','L2 · VLAN 1'],
      local ? ['client','Узел B',peer] : ['router','Роутер','192.0.2.1'],
      ['firewall','Firewall',s.firewall==='deny'?'DROP':'Фильтр'],
      ['server','Сервер','198.51.100.20'],
      ['dns','DNS','192.0.2.53']
    ].slice(0,local?3:dns?6:5);
    const coords = local ? [[63,43],[192,43],[321,43]] : mobile
      ? [[61,42],[191,42],[323,42],[323,171],[191,171],[61,171]]
      : [[68,43],[208,43],[348,43],[488,43],[628,43],[280,163]];
    const [w,h] = local?[384,119]:mobile?[384,250]:[696,dns?240:119];
    const hops = result?.path || [];
    const edge = (i,j) => {
      if (i===1 && j===5) return mobile?'L126,42 126,171 61,171':'L280,43 280,163';
      if (j===1 && i===5) return mobile?'L126,171 126,42 191,42':'L280,43 208,43';
      if (mobile && i===2 && j===3) return 'L372,42 372,171 323,171';
      if (mobile && i===3 && j===2) return 'L372,171 372,42 323,42';
      return 'L'+coords[j];
    };
    const path = ids => 'M'+coords[ids[0]]+ids.slice(1).map((j,i)=>edge(ids[i],j)).join(' ');
    const links = path(local?[0,1,2]:[0,1,2,3,4])+(dns?path([1,5]):'');
    const route = hops.length>1 ? `<path d="${path(hops)}" class="lab-lit"/><path d="${path(hops)}" pathLength="100" class="lab-pulse"/>` : '';
    const title = nodes.map(([,label,address])=>label+' '+address).join(', ');
    return `<svg class="lab-map ${mobile?'lab-narrow':'lab-wide'} ${local?'lab-local':''}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
      <path d="${links}" class="lab-link"/>${route}
      ${nodes.map(([icon,label,address],i)=>{
        const [x,y] = coords[i];
        const status = result && !result.ok && hops[hops.length-1]===i?'lab-blocked':hops.includes(i)?'lab-active':'';
        return `<g transform="translate(${x} ${y})" class="lab-device ${status}">
          <rect x="-24" y="-24" width="48" height="48" rx="12"/>
          <path d="${glyph[icon]}" transform="translate(-12 -12)"/>
          <text y="44">${label}</text><text class="lab-address" y="61">${esc(address)}</text></g>`;
      }).join('')}</svg>`;
  }
  function bits(id,s) {
    if(id!==3 && id!==4) return '';
    const ip=id===4?'192.0.2.92':s.ip;
    const prefix=id===4?26:Number(s.prefix);
    const n=parseIP(ip);
    if(n===null) return '';
    const octet=(n%256).toString(2).padStart(8,'0');
    return `<div class="lab-bits"><span>Последний октет · ${n%256}</span><div class="lab-binary">
      ${[...octet].map((bit,i)=>`<b class="${i<prefix-24?'lab-network':'lab-host'}">${bit}</b>`).join('')}
      </div><small>Биты сети · <strong class="lab-network">${prefix}</strong> · Биты узла · <strong class="lab-host">${32-prefix}</strong></small></div>`;
  }
  function visual(id,s,result) {
    if(id===0) return `<div class="lab-resources">${resources.map(([k,label,total])=>
      `<div><div class="lab-label"><b>${label}</b><span>${s[k]} из ${total}</span></div>
      <svg width="100%" height="12" aria-hidden="true"><rect width="100%" height="10" rx="4" fill="#344860"/>
      <rect width="${+s[k]*100/total}%" height="10" rx="4" fill="currentColor"/></svg>
      <small>Остаётся хосту · ${total-s[k]}${k==='cpu'?'':' ГиБ'}</small></div>`
    ).join('')}</div>`;
    if(id===1) return `<div class="lab-envelope">${['frame','packet','segment','app'].map(k=>
      `<div><span>${spec(id,k)[0]}</span><b>${s[k]?'L'+s[k]:'?'}</b>`).join('')}</div></div></div></div></div>`;
    if(id===2) return `<div class="lab-board">
      <div class="lab-label"><b>Таблица MAC</b><span>VLAN 1</span></div>
      <div class="lab-ports">${[':11',':22',':33',':44'].map((mac,i)=>`<div class="${i===0?'lab-in':''}">
        <small>${i===0?'Вход':'Порт'} P${i+1}</small><code>02:00:00:00:00${mac}</code>
        <span>${s.known.includes(i+1)?'① ':''}${s.unknown.includes(i+1)?'②':''}</span></div>`).join('')}</div>
      <small>Ваш прогноз · ① первый кадр · ② второй кадр</small></div>`;
    return `<div class="lab-blueprint">${diagram(id,s,result,false)}${diagram(id,s,result,true)}</div>${bits(id,s)}`;
  }
  function report(result) {
    if(!result) return '';
    const trace = result.trace?.length ? `<ol class="lab-trace">${result.trace.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>` : '';
    return `<div class="lab-message ${result.ok?'lab-good':'lab-retry'}">${esc(result.message)}</div>${trace}`;
  }
  function experiment(root,id,success,saved,save) {
    const state = restore(id,saved?.settings);
    const action = id<3?['Проверить ресурсы','Проверить стек','Передать кадры'][id]:'Отправить пакет';
    root.innerHTML = `<div class="lab-visual"></div>
      <form autocomplete="off"><div class="lab-fields">${Object.entries(state).map(([k,v])=>control(id,k,v)).join('')}</div>
      <button class="lab-go" type="submit">${action} <span aria-hidden="true">→</span></button></form>
      <div class="lab-report" role="status"></div>`;
    const form = root.querySelector('form');
    function draw(result) {
      root.querySelector('.lab-visual').innerHTML = visual(id,state,result);
      root.querySelector('.lab-report').innerHTML = report(result);
    }
    function sync() {
      for (const key of Object.keys(state)) state[key] = form.elements.namedItem(key).value.trim();
    }
    function checkpoint(run) {
      const settings=restore(id,state);
      for (const k of Object.keys(settings)) if(!spec(id,k)[1] && settings[k]!==state[k]) settings[k]='';
      save({settings,run});
    }
    form.addEventListener('input',event=>{
      if (id==='net' && event.target.name==='app') form.elements.namedItem('port').value = services[event.target.value];
      sync();
      draw();
      checkpoint(false);
    });
    form.addEventListener('submit',event=>{
      event.preventDefault();
      sync();
      const result = assess(id,state);
      draw(result);
      checkpoint(true);
      if (result.ok && id!=='net') success();
    });
    draw(saved?.run===true ? assess(id,state) : null);
    if (id==='net') root.insertAdjacentHTML('beforeend',`<details class="lab-guide"><summary>Как устроен стенд</summary>
      <p>Сеть клиента 192.0.2.0/24. Адреса .1, .33 и .53 заняты. Для всех запросов имя campus.test разрешается заново. Прямая линия на схеме обозначает связь между двумя устройствами.</p>
      <p>Веб-сервер поддерживает HTTP/1.1 на TCP/80 и HTTPS на TCP/443, служба SSH работает на TCP/22. При выборе сервиса порт меняется автоматически, его можно исправить вручную. Модель показывает один запрос и ответ, опускает повторы и временные задержки. Фильтр учитывает состояние соединения.</p>
      <p>Попробуйте отключить маршрут, затем восстановить его и запретить трафик на firewall. Сравните последние записи журнала.</p></details>`);
  }


  // Read-only host boundary. The interpreter manipulates Map entries only.
  const home = '/home/student', source = home+'/reports/status.txt', draft = home+'/draft.txt';
  const archive = home+'/archive', copy = archive+'/copy.txt', finalPath = archive+'/day.txt', reportFile = home+'/case.txt';
  const maxCommands = 300, maxLength = 120;
  const basename = p => p.slice(p.lastIndexOf('/')+1);
  const parent = p => p.slice(0,p.lastIndexOf('/'))||'/';
  const prompt = cwd => 'student@lab:'+(cwd===home||cwd.startsWith(home+'/')?'~'+cwd.slice(home.length):cwd)+'$';
  const help = [
    'pwd · показать текущий путь',
    'ls [-la] [путь] · список, -l для атрибутов',
    'cd [путь] · сменить каталог, без пути — домой',
    'cat файл · прочитать файл',
    'mkdir путь · создать каталог',
    'touch файл · создать пустой файл',
    'cp файл путь · скопировать файл',
    'mv файл путь · переместить или переименовать',
    'rm файл · удалить файл',
    'rmdir путь · удалить пустой каталог',
    'whoami | id | groups · пользователь и группы',
    'chmod 600 файл · пример смены режима',
    'chgrp группа файл · изменить группу',
    'ps · список процессов, kill PID · остановить свой процесс',
    'apt list --installed · список пакетов',
    'sudo apt update · обновить локальную копию индекса',
    'sudo apt install пакет · установить tree или jq в модели',
    'tree [путь] · дерево после установки tree',
    'clear · очистить экран, help · справка'
  ].join('\n');
  const modeText = f => (f.dir?'d':'-')+[...f.mode].map(n=>((n&4)?'r':'-')+((n&2)?'w':'-')+((n&1)?'x':'-')).join('');
  function shell() {
    let cwd = home, alive = true, updated = false, lastAccepted = false;
    const fs = new Map(), flags = new Set(), packages = new Set(['coreutils','bash']);
    const dir = (user='student')=>({dir:true,user,group:user,mode:'755'});
    const file = (body='',mode='644')=>({body,mode,user:'student',group:'student'});
    fs.set('/',dir('root')).set('/home',dir('root')).set(home,dir()).set(home+'/reports',dir());
    fs.set(source,file('09:00 UTC  |  lab-03  |  backup OK'));
    fs.set(draft,file('Заметки к учебной смене'));
    fs.set(reportFile,file('Учебное событие 42 · проверено'));
    function requireThat(test,msg) { if(!test) throw Error(msg); }
    function item(p) {
      requireThat(fs.has(p),p+' · путь не найден');
      return fs.get(p);
    }
    function path(arg,creatingDir=false) {
      requireThat(typeof arg==='string' && /^[a-zA-Zа-яА-ЯёЁ0-9_~./-]+$/.test(arg) && !arg.startsWith('-'),'Требуется простой путь без пробелов и ключей.');
      if (arg==='~'||arg.startsWith('~/')) arg=home+arg.slice(1);
      let p=arg.startsWith('/')?'/':cwd;
      if(creatingDir) arg=arg.replace(/\/+$/,'')||'/';
      for(const part of arg.split('/')) {
        requireThat(item(p).dir,p+' · не каталог');
        if(!part || part==='.') continue;
        p=part==='..'?parent(p):(p==='/'?'':p)+'/'+part;
      }
      requireThat(p.length<=180,'Слишком длинный путь для модели.');
      return p;
    }
    const children = p=>[...fs.keys()].filter(k=>k!=='/'&&parent(k)===p).sort();
    const editable = p=>requireThat(p.startsWith(home+'/'),'Изменения доступны только внутри домашнего каталога.');
    const readable = f=>requireThat(f.mode[0]&4,'Нет права на чтение у владельца.');
    const isFile = p=>{
      const f = item(p);
      requireThat(!f.dir,'Выберите файл. Операция с каталогом не моделируется.');
      return f;
    };
    function listing(args) {
      let detailed=false, all=false, target;
      for(const a of args) {
        if (/^-[la]+$/.test(a)) {
          detailed ||= a.includes('l');
          all ||= a.includes('a');
        } else {
          requireThat(!target,'ls принимает один путь.');
          target=a;
        }
      }
      const p = path(target||'.'), f = item(p);
      const entries = !f.dir?[[p,basename(p)]]:children(p).filter(x=>all||!basename(x).startsWith('.')).map(x=>[x,basename(x)]);
      if (all && f.dir) entries.unshift([p,'.'],[parent(p),'..']);
      return entries.map(([k,name])=>{
        const node=item(k);
        if (detailed && k===reportFile && node.original) {
          if (node.group==='blue' && node.mode==='640' && flags.has('inspect')) flags.add('verify');
          flags.add('inspect');
        }
        return (detailed?modeText(node)+'  '+node.user+'  '+node.group+'  ':'')+name+(node.dir?'/':'');
      }).join(detailed?'\n':'  ');
    }
    fs.get(reportFile).original=true;
    fs.get(source).original=true;
    fs.get(draft).original=true;
    function tree(start=home,mode=false) {
      const lines=[];
      function walk(p,indent,mark,childIndent){
        const f=item(p);
        let label=mark?basename(p):p;
        if(mode) label+='  '+modeText(f)+'  '+f.group+(p===cwd?'  ← вы здесь':'');
        lines.push(indent+mark+label);
        if(f.dir){
          const list=children(p);
          list.forEach((node,index)=>{
            const last=index===list.length-1;
            walk(node,childIndent,last?'└─ ':'├─ ',childIndent+(last?'   ':'│  '));
          });
        }
      }
      walk(start,'','','');
      return lines.join('\n');
    }
    function execute(cmd,args) {
      const [a,b] = args;
      const count = (n,example)=>requireThat(n===args.length,'Формат · '+example);
      if(cmd==='help') {count(0,'help');return help;}
      if(cmd==='clear') {count(0,'clear');return '';}
      if(cmd==='tree') {
        requireThat(packages.has('tree'),'Пакет tree ещё не установлен в модели.');
        requireThat(args.length<=1,'Формат · tree [путь]');
        return tree(path(a||'.'));
      }
      if(cmd==='pwd') { count(0,'pwd');return cwd; }
      if(cmd==='cd') {
        requireThat(args.length<=1,'Формат · cd [путь]');
        const next=path(a||home);
        requireThat(item(next).dir,'Это файл. Для чтения используйте cat.');
        cwd=next;
        if(cwd===home+'/reports') flags.add('enter');
        return '';
      }
      if(cmd==='ls') return listing(args);
      if(cmd==='cat') {
        count(1,'cat файл');
        const p=path(a), f=isFile(p);
        readable(f);
        if(p===source && f.original && cwd===parent(source)) flags.add('read');
        return f.body;
      }
      if(cmd==='mkdir'||cmd==='touch') {
        count(1,cmd+' путь');
        const p=path(a,cmd==='mkdir');
        editable(p);
        if (cmd==='touch' && fs.has(p)) return '';
        requireThat(!fs.has(p),'Такое имя уже занято.');
        fs.set(p,cmd==='mkdir'?dir():file());
        return '';
      }
      if(cmd==='cp'||cmd==='mv') {
        count(2,cmd+' файл назначение');
        const from=path(a), f=isFile(from);
        let to=path(b);
        if(fs.get(to)?.dir) to=path(to+'/'+basename(from));
        editable(to);
        requireThat(!fs.has(to),'Имя занято. В модели перезапись отключена, выберите другое имя.');
        if (cmd==='mv') {
          editable(from);
          fs.set(to,f);fs.delete(from);
          if (from===copy && to===finalPath && f.copied) f.renamed=true;
        } else {
          readable(f);
          const clone=file(f.body,f.mode);
          if(from===source && f.original && to===copy) clone.copied=true;
          fs.set(to,clone);
        }
        return '';
      }
      if(cmd==='rm'||cmd==='rmdir') {
        count(1,cmd+' путь');
        const p=path(a);
        editable(p);
        if(cmd==='rmdir') requireThat(item(p).dir&&!children(p).length&&cwd!==p,'Нужен пустой каталог, отличный от текущего.');
        else isFile(p);
        if (cmd==='rm' && p===draft && item(p).original) flags.add('removed');
        fs.delete(p);
        return '';
      }
      if(cmd==='chmod'||cmd==='chgrp') {
        count(2,cmd+(cmd==='chmod'?' режим файл':' группа файл'));
        const p=path(b),f=isFile(p);
        editable(p);
        if(cmd==='chmod') {
          requireThat(/^0?[0-7]{3}$/.test(a),'Укажите режим в виде трёх цифр от 0 до 7.');
          f.mode=a.slice(-3);
        } else {
          requireThat(['student','blue'].includes(a),'Нужно членство в группе. Проверьте командой groups.');
          f.group=a;
        }
        if(f===fs.get(reportFile)) flags.delete('verify');
        return '';
      }
      if(cmd==='whoami') { count(0,'whoami');return 'student'; }
      if(cmd==='groups'||cmd==='id') {
        count(0,cmd);
        flags.add('groups');
        return cmd==='groups'?'student blue':'uid=1000(student) gid=1000(student) groups=1000(student),1001(blue)';
      }
      if(cmd==='ps') {
        count(0,'ps');
        return 'PID   USER    CMD\n1     root    init\n100   student  bash'+(alive?'\n224   student  demo-agent':'');
      }
      if(cmd==='kill') {
        count(1,'kill PID');
        requireThat(a==='224' && alive,'В модели можно остановить только запущенный demo-agent. Сверьте PID с ps.');
        alive=false;
        return '';
      }
      if(cmd==='apt' && a==='list' && b==='--installed' && args.length===2) return [...packages].sort().join('\n');
      if(cmd==='apt') throw Error('Для изменения пакетов нужен sudo в симуляторе. См. help.');
      if(cmd==='sudo' && a==='apt') {
        if(b==='update' && args.length===2) {updated=true;return 'Индекс симулятора обновлён из встроенного набора.';}
        if(b==='install' && args.length===3) {
          requireThat(updated,'Сначала обновите индекс пакетов.');
          requireThat(['tree','jq'].includes(args[2]),'В учебном индексе есть tree и jq.');
          packages.add(args[2]);
          return 'Пакет '+args[2]+' отмечен как установленный в симуляторе.';
        }
      }
      throw Error('Команда вне модели. Список команд доступен через help.');
    }
    function run(input) {
      lastAccepted=false;
      if(typeof input!=='string'||input.length>maxLength) return 'Недопустимая строка.';
      const [cmd,...args]=input.trim().split(/\s+/);
      if(!cmd) return '';
      try {
        const output=execute(cmd,args);
        lastAccepted=true;
        return output;
      } catch(err) {return err.message;}
    }
    function checks(id) {
      const result=fs.get(reportFile);
      if(id===9) return [
        ['Войти в reports',flags.has('enter')],
        ['Прочитать status.txt внутри reports',flags.has('read')],
        ['Вернуться домой',flags.has('read')&&cwd===home]
      ];
      if(id===10) return [
        ['Создать archive',!!fs.get(archive)?.dir],
        ['Скопировать файл под именем copy.txt',!!(fs.get(copy)?.copied||fs.get(finalPath)?.renamed)],
        ['Переименовать копию и сохранить оригинал',!!(fs.get(finalPath)?.renamed&&fs.get(source)?.original&&!fs.has(copy))],
        ['Удалить draft.txt',flags.has('removed')&&!fs.has(draft)]
      ];
      if(id===11) return [
        ['Уточнить группы',flags.has('groups')],
        ['Проверить начальные атрибуты',flags.has('inspect')],
        ['Назначить группу blue',result?.group==='blue'],
        ['Настроить права',result?.mode==='640'],
        ['Проверить итоговые атрибуты',!!(flags.has('verify') && result?.original)]
      ];
      return [['Остановить demo-agent',!alive],['Обновить индекс',updated],['Установить tree',packages.has('tree')]];
    }
    return {run,checks,cwd:()=>cwd,tree:()=>tree(home,true),accepted:()=>lastAccepted};
  }


  function terminal(root,id,success,saved,save) {
    root.innerHTML=`<ol class="lab-checks" aria-label="Шаги"></ol>
      <div class="lab-console"><div class="lab-titlebar"><span>student@lab</span><span>Симулятор Linux</span></div>
      <pre role="log" aria-label="Вывод терминала" tabindex="0"></pre>
      <form class="lab-command" autocomplete="off"><label><span class="lab-prompt"></span>
      <input aria-label="Команда Linux" type="text" name="cmd" maxlength="${maxLength}" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Введите команду"></label>
      <button type="submit" class="lab-go" aria-label="Выполнить команду">Ввод ↵</button></form></div>
      <div class="lab-report" role="status"></div>
      <details class="lab-guide"><summary>Дерево файлов и права доступа</summary>
      <pre class="lab-tree"></pre><p>После имени указаны тип объекта, три тройки прав и группа. Владелец всех объектов в домашнем каталоге — student. Стрелка показывает текущую папку, если она внутри этой части дерева.</p></details>
      <details class="lab-guide"><summary>Справочник команд и ограничения</summary>
      <pre>${esc(help)}</pre><p>Симулятор поддерживает простые пути без пробелов и подстановок. Режимы меняются только у файлов, перезапись отключена. Учебные пакеты отмечаются в списке, для tree доступна модель дерева. Команды сохраняются в прогрессе, не вводите личные данные. До 300 команд на стенд. Сброс возвращает начальные файлы.</p></details>`;
    const model=shell(), form=root.querySelector('form'), input=form.elements.namedItem('cmd');
    const screen=root.querySelector('pre'), notice=root.querySelector('.lab-report');
    const history=[], rows=[];
    let index=0, pending='', earned=false;
    const intro='Учебный терминал · help для справки\nКоманды сохраняются. Не вводите личные данные.';
    function apply(line) {
      const before=prompt(model.cwd());
      const output=model.run(line);
      if (line==='clear') rows.length=0;
      else {
        rows.push(before+' '+line+(output?'\n'+output:''));
        if(rows.length>60) rows.shift();
      }
      // Unsupported commands can contain pasted secrets. Never persist them.
      if(model.accepted()) history.push(line.trim().replace(/\s+/g,' '));
      index=history.length;
    }
    function redraw() {
      screen.textContent=[intro,...rows].join('\n');
      screen.scrollTop=screen.scrollHeight;
      root.querySelector('.lab-tree').textContent=model.tree();
      root.querySelector('.lab-prompt').textContent=prompt(model.cwd());
      const progress = model.checks(id);
      root.querySelector('.lab-checks').innerHTML=progress.map(([label,ok])=>
        `<li class="${ok?'lab-done':''}"><span aria-hidden="true">${ok?'✓':'○'}</span> ${esc(label)}</li>`).join('');
      const done = progress.every(([,ok])=>ok);
      notice.innerHTML=done?report({ok:true,message:id==='linux'?'Практика завершена. Можно продолжать работу со стендом.':'Все шаги выполнены. Результат проверен по состоянию стенда.'}):'';
      if(history.length>=maxCommands) notice.innerHTML+=report({ok:false,message:'Лимит команд достигнут. Сбросьте стенд для продолжения.'});
      return done;
    }
    if(Array.isArray(saved?.commands)) {
      for(const line of saved.commands.slice(0,maxCommands)) {
        if(typeof line==='string' && line.length<=maxLength && !/[\x00-\x1f]/.test(line)) apply(line);
      }
    }
    redraw();
    form.addEventListener('submit',event=>{
      event.preventDefault();
      const line=input.value.trim();
      if(!line||history.length>=maxCommands) return;
      apply(line);
      input.value='';
      pending='';
      const done=redraw();
      input.focus({preventScroll:true});
      save({commands:[...history]});
      if(done && !earned && id!=='linux') { earned=true;success(); }
    });
    input.addEventListener('keydown',event=>{
      if(event.key!=='ArrowUp' && event.key!=='ArrowDown') return;
      event.preventDefault();
      if(index===history.length) pending=input.value;
      index=Math.max(0,Math.min(history.length,index+(event.key==='ArrowUp'?-1:1)));
      input.value=history[index]??pending;
      input.setSelectionRange(input.value.length,input.value.length);
    });
  }
  function mount(element,id,onSuccess=()=>{},savedState=null,onChange=()=>{}) {
    if(!own(desc,id) || !(Number.isInteger(id)||id==='net'||id==='linux')) throw Error('Неизвестная лаборатория.');
    const linux=id==='linux'||id>=9;
    const [title,objective]=desc[id];
    element.innerHTML=`<div class="lab-root">
      <div class="lab-meta"><span>${linux?'Симулятор · без доступа к компьютеру':'Симулятор · без сетевых запросов'}</span>
      <button type="button" class="lab-reset">Сбросить</button></div>
      <h3>${title}</h3><p class="lab-goal">${objective}</p>
      <div class="lab-space"></div></div>`;
    const root=element.querySelector('.lab-space');
    const save=payload=>onChange({version,id,...payload});
    const setup=linux?terminal:experiment;
    setup(root,id,onSuccess,savedState?.version===version&&savedState?.id===id?savedState:null,save);
    const reset=element.querySelector('.lab-reset');
    reset.addEventListener('click',()=>{
      if(reset.getAttribute('data-armed')!=='yes') {
        reset.setAttribute('data-armed','yes');
        reset.textContent='Подтвердить сброс';
        return;
      }
      setup(root,id,onSuccess,null,save);
      save({});
      disarm();
    });
    function disarm(){reset.textContent='Сбросить';reset.removeAttribute('data-armed');}
    reset.addEventListener('blur',disarm);
    root.addEventListener('input',disarm);
  }
  return {mount};
})();

