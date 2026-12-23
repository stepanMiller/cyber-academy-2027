'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const routes=require('./lab-paths.json');
const code=fs.readFileSync(path.join(__dirname,'../src/labs.js'),'utf8');
// Inspect private pure functions without publishing a grading API to the browser.
const api=vm.runInNewContext(code.replace('return {mount};','return {mount,shell,restore,simulate,assess,visual,report,control,modeText};')+'\nLabs',{});
const values=id=>Object.fromEntries(routes[id].map(row=>row.split('=')));
const ready=(model,id)=>model.checks(id).every(([,ok])=>ok);
for(let i=0;i<=8;i++) {
  test('lab '+i+': initial state cannot pass, saved user choice works',()=>{
    const original=api.restore(i,null);
    assert.equal(api.assess(i,original).ok,false);
    const s=api.restore(i,values(i));
    assert.deepEqual({...s},values(i));
    const result=api.assess(i,s);
    assert.equal(result.ok,true,result.message);
    assert.ok(!/undefined|NaN/.test(api.visual(i,s,result)+api.report(result)));
    for (const k in s) assert.ok(api.control(i,k,s[k]).includes('name="'+k+'"'));
  });
}
test('machine capacity allows different solutions and keeps the reserve',()=>{
  assert.equal(api.assess(0,{cpu:'2',ram:'8',disk:'64'}).ok,true);
  for(const bad of [{cpu:'4'},{disk:'80'},{ram:'4'},{ram:'12'}]) assert.equal(api.assess(0,{...values(0),...bad}).ok,false);
});
test('incorrect layer and forwarding decisions cannot pass',()=>{
  assert.equal(api.assess(1,{...values(1),segment:'2'}).ok,false);
  assert.equal(api.assess(2,{...values(2),unknown:'1234'}).ok,false);
});
test('IPv4 assignment checks canonical input, collisions and boundaries',()=>{
  for(const ip of ['192.0.2.1','192.0.2.0','192.0.2.255','192.0.2.33','192.0.2.53','192.0.2.256','192.0.2.03','192.0.2.-1','192.0.3.4','192.0.2.','192.0.2.1.4','192.0.2.4e2','::1',''])
    assert.equal(api.assess(3,{ip,prefix:'24'}).ok,false,ip);
  for(const ip of ['192.0.2.2','192.0.2.254']) assert.equal(api.assess(3,{ip,prefix:'24'}).ok,true);
  assert.equal(api.assess(4,{...values(4),broadcast:'192.0.2.128'}).ok,false);
});
test('simulator distinguishes LAN, routing, DNS, transport and application errors',()=>{
  const check=changes=>api.assess('net',api.restore('net',changes));
  assert.equal(check({}).ok,true);
  for(const [change,msg] of [
    [{gateway:'192.0.2.10'},/Шлюз/],[{gateway:'192.0.2.99'},/маршрутизатору/],[{route:'none'},/маршрута/],
    [{resolver:'192.0.2.1'},/DNS/],[{record:'none'},/запись/],[{record:'198.51.100.18'},/неактивному/],
    [{protocol:'UDP'},/DROP/],[{protocol:'UDP',firewall:'all'},/UDP/],[{app:'SSH'},/другой службой/],
    [{port:'81',firewall:'all'},/нет службы/],[{port:'65536'},/65535/],[{firewall:'deny'},/DROP/]
  ]) {
    const result=check(change);
    assert.equal(result.ok,false);
    assert.match(result.message,msg);
  }
  assert.equal(check({app:'SSH',port:'22',firewall:'ssh'}).ok,true);
  assert.equal(check({app:'HTTP',port:'80',firewall:'web'}).ok,true);
  assert.equal(api.assess(8,{app:'HTTPS',firewall:'web'}).ok,false);
  assert.equal(api.assess(8,{app:'SSH',firewall:'ssh'}).ok,false);
});
test('untrusted state never interpolates markup',()=>{
  const payload='"><svg onload=alert(0)>';
  for(const id of [0,1,2,3,4,5,6,7,8,'net']) {
    const clean=api.restore(id,null);
    const dirty=api.restore(id,Object.fromEntries(Object.keys(clean).map(k=>[k,payload])));
    assert.deepEqual(dirty,clean);
    assert.ok(!api.visual(id,dirty,api.assess(id,dirty)).includes('onload'));
  }
  const bad=api.visual('net',{ip:payload},null)+api.control('net','ip',payload)+api.report({message:payload,trace:[payload]});
  assert.ok(!bad.includes('<svg onload'));
  assert.match(bad,/&lt;svg/);
});
for(let id=9;id<=11;id++) {
  test('terminal lab '+id+': evaluation requires final step and supports replay',()=>{
    const commands=routes[id], model=api.shell();
    for(const line of commands) {
      assert.equal(ready(model,id),false);
      model.run(line);
    }
    assert.equal(ready(model,id),true);
    const restored=api.shell();
    for(const line of JSON.parse(JSON.stringify(commands))) restored.run(line);
    assert.deepEqual(restored.checks(id),model.checks(id));
    assert.equal(restored.run('ls -l'),model.run('ls -l'));
  });
}
test('terminal verifies contents, actions, group and final rights',()=>{
  const model=api.shell();
  model.run('cat reports/status.txt');
  assert.equal(ready(model,9),false);
  for(const line of ['mkdir archive','touch archive/day.txt','rm draft.txt']) model.run(line);
  assert.equal(ready(model,10),false);
  for(const line of routes[11]) model.run(line);
  assert.match(model.run('ls -l case.txt'),/-rw-r-----  student  blue/);
  model.run('chmod 777 case.txt');
  assert.equal(ready(model,11),false);
  model.run('chmod 004 case.txt');
  assert.match(model.run('cat case.txt'),/Нет права/);
  assert.match(model.run('chgrp root case.txt'),/членство/);
  assert.match(model.run('chmod 999 case.txt'),/цифр/);
});
test('terminal stays inside the model, with no command composition or filesystem escape',()=>{
  const model=api.shell();
  assert.equal(model.run('cd ../../../../'), '');
  assert.equal(model.run('pwd'),'/');
  assert.match(model.run('mkdir /etc'),/домашнего/);
  assert.match(model.run('cat /etc/passwd'),/не найден/);
  for(const command of ['rm -r /','cat "$(pwd)"','rm ~/draft.txt;pwd','touch <script>','cat /home/student/draft.txt | ls'])
    assert.ok(model.run(command));
  assert.ok(model.run('cat ~/draft.txt').includes('Заметки'));
  model.run('cd ~');
  model.run('mkdir tmp');
  model.run('cp draft.txt tmp/');
  assert.ok(model.run('cat tmp/draft.txt').includes('Заметки'));
  assert.match(model.run('rmdir tmp'),/пустой/);
  model.run('rm tmp/draft.txt');
  assert.equal(model.run('rmdir tmp'),'');
});
test('free Linux model cannot stop system processes or install real packages',()=>{
  const model=api.shell();
  assert.match(model.run('kill 1'),/только/);
  assert.match(model.run('ps'),/224/);
  assert.match(model.run('sudo apt install tree'),/индекс/);
  model.run('kill 224');
  model.run('sudo apt update');
  model.run('sudo apt install tree');
  assert.match(model.run('apt list --installed'),/tree/);
  assert.doesNotMatch(model.run('ps'),/224/);
  assert.equal(ready(model,'linux'),true);
  assert.equal(ready(api.shell(),'linux'),false);
});

test('tree responds to filesystem changes and the synthetic package database',()=>{
  const model=api.shell();
  assert.match(model.run('tree'),/ещё не установлен/);
  model.run('sudo apt update');
  model.run('sudo apt install tree');
  assert.equal(model.run('mkdir records/'),'');
  model.run('mv draft.txt records/done.txt');
  assert.match(model.run('tree'),/done.txt/);
  assert.doesNotMatch(model.tree(),/draft.txt/);
  assert.match(model.tree(),/case.txt  -rw-r--r--  student/);
});

// Event harness for callback contract only. Does not substitute for a browser layout test.
class Stub {
  constructor() {
    this.children=new Map();
    this.events=new Map();
    this.attributes=new Map();
    this.elements={namedItem:k=>this.querySelector('field:'+k)};
    this.value='';
  }
  querySelector(k) {
    if(!this.children.has(k))this.children.set(k,new Stub());
    return this.children.get(k);
  }
  addEventListener(name,callback){this.events.set(name,callback)}
  setAttribute(k,v){this.attributes.set(k,v)}
  getAttribute(k){return this.attributes.get(k)}
  removeAttribute(k){this.attributes.delete(k)}
  insertAdjacentHTML(_side,html){this.innerHTML+=html}
  focus(){}
  fire(k,extra={}){this.events.get(k)({target:this,preventDefault(){},...extra})}
}
test('public mount contract: every lab can pass through the same form interface and resume without auto-credit',()=>{
  for(let i=0;i<12;i++) {
    const host=new Stub();
    let saved=null,wins=0;
    api.mount(host,i,()=>wins++,null,state=>{saved=state});
    const root=host.querySelector('.lab-space');
    const form=root.querySelector('form');
    if(i<9) {
      for(const [key,value] of Object.entries(api.restore(i,null))) form.elements.namedItem(key).value=value;
      form.fire('submit');
      assert.equal(wins,0);
      for(const [key,value] of Object.entries(values(i))) {
        const field=form.elements.namedItem(key);
        field.value=value;
        form.fire('input',{target:field});
      }
      form.fire('submit');
    } else {
      for(const command of routes[i]) {
        form.elements.namedItem('cmd').value=command;
        form.fire('submit');
      }
    }
    assert.equal(wins,1,'lab '+i);
    assert.equal(saved.id,i);
    const other=new Stub();
    api.mount(other,i,()=>wins++,JSON.parse(JSON.stringify(saved)),()=>{});
    assert.match(other.querySelector('.lab-space').querySelector('.lab-report').innerHTML,/lab-good/);
    assert.equal(wins,1);
    host.querySelector('.lab-reset').fire('click');
    host.querySelector('.lab-reset').fire('click');
    assert.deepEqual(Object.keys(saved).sort(),['id','version']);
  }
});
test('ungraded terminals filter unknown inputs and never invoke onSuccess',()=>{
  const host=new Stub();
  let saved;
  api.mount(host,'linux',()=>assert.fail('Free practice is ungraded'),null,s=>saved=s);
  const form=host.querySelector('.lab-space').querySelector('form');
  for(const command of ['unsupported <script>', 'pwd','kill 224','sudo apt update','sudo apt install tree']){
    form.elements.namedItem('cmd').value=command;
    form.fire('submit');
  }
  assert.equal(saved.commands.length,4);
  assert.doesNotMatch(JSON.stringify(saved),/script/);
  assert.match(host.querySelector('.lab-space').querySelector('.lab-report').innerHTML,/lab-good/);
});

