'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Run the actual lesson and scoring scripts, without a DOM or mutable browser state.
const files = ['content.js', 'engine.js'].map(file =>
  fs.readFileSync(path.join(__dirname, '..', 'src', file), 'utf8'));
const api = vm.runInNewContext(files.join('\n;\n') + `
  ;({LESSONS,TRACK,DIAG,EXAM,blank,aided,mastered,count,gate,tested,passed,grade,
     practice,repeat,logError,validate,parseCopy})
`, { TextEncoder }, { timeout: 3000, filename: 'academy-fixture.js' });
const { LESSONS, TRACK, DIAG, EXAM, blank, aided, mastered, count, gate,
  tested, passed, grade, practice, repeat, logError, validate, parseCopy } = api;
const DAY = 86400000;
const START = Date.UTC(2027, 0, 4, 9);
const correct = qs => Array.from(qs, q => q.correct);
const wrong = q => (q.correct + 1) % q.options.length;
const ready = () => Object.assign(blank(), { diag: correct(DIAG) });
function restore(s) {
  const data = JSON.stringify(s);
  const loaded = parseCopy(data);
  assert.equal(JSON.stringify(loaded), data);
  return loaded;
}
// Exercise the public Labs.mount event contract with a minimal form adapter.
// This checks integration and replay without claiming to render a browser.
const labs = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'labs.js'), 'utf8')
  + '\n;Labs', {}, { timeout: 3000 });
const routes = require('./lab-paths.json');
function stubElement() {
  const nodes = new Map(), handlers = new Map();
  function get(name) {
    if (!nodes.has(name)) nodes.set(name, stubElement());
    return nodes.get(name);
  }
  return {
    value: '', focus() {}, querySelector: get, elements: { namedItem: get },
    addEventListener(name, fn) { handlers.set(name, fn); },
    submit() { handlers.get('submit')({ preventDefault() {} }); }
  };
}
function lab(s, i) {
  assert.ok(gate(s, i));
  const u = s.units[i];
  u.step = 1;
  function mount() {
    const root = stubElement();
    labs.mount(root, i, () => {
      u.lab = true;
      u.step = 2;
    }, u.work, work => { u.work = work; });
    return root.querySelector('.lab-space').querySelector('form');
  }
  let form = mount();
  assert.equal(u.lab, false);
  if (i < 9) {
    for (const pair of routes[i]) {
      const [key, value] = pair.split('=');
      form.elements.namedItem(key).value = value;
    }
    form.submit();
  } else {
    for (const cmd of routes[i]) {
      assert.equal(u.lab, false);
      form.elements.namedItem('cmd').value = cmd;
      form.submit();
      u.work = restore(s).units[i].work;
      form = mount();
    }
  }
  assert.equal(u.lab, true);
  assert.equal(u.work.id, i);
  assert.equal(u.step, 2);
}
function firstUnit() {
  const s = ready();
  lab(s, 0);
  assert.ok(practice(s, 0, 0, LESSONS[0].task.answers[0], START));
  assert.ok(practice(s, 0, 1, LESSONS[0].quiz.correct, START));
  return s;
}

test('content contract: 12 distinct lessons, sources, vocabulary, task and 4 checks per lesson', () => {
  assert.equal(TRACK.length, 12);
  assert.equal(LESSONS.length, 12);
  assert.equal(new Set(LESSONS.map(l => l.title)).size, 12);
  assert.equal(DIAG.length, 6);
  assert.equal(EXAM.length, 12);
  const seen = new Set();
  const nonempty = text => assert.ok(typeof text === 'string' && text.trim().length > 0);
  function check(q, hint = true) {
    nonempty(q.q);
    nonempty(q.why);
    if (hint) nonempty(q.hint);
    assert.ok(!seen.has(q.q), q.q);
    seen.add(q.q);
  }
  function choice(q, hint = true) {
    check(q, hint);
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    q.options.forEach(nonempty);
    assert.ok(Number.isInteger(q.correct) && q.correct >= 0 && q.correct < 4);
    for (const option of [0, 1, 2, 3, -1, 4, null, '', String(q.correct)])
      assert.equal(grade(q, option), option === q.correct, q.q);
  }
  for (const q of DIAG) {
    choice(q, false);
    assert.ok(LESSONS[q.lesson]);
  }
  for (const [i, l] of LESSONS.entries()) {
    ['title', 'subtitle', 'term', 'translation', 'definition', 'why', 'example', 'recap']
      .forEach(key => nonempty(l[key]));
    assert.equal(l.parts.length, 3);
    l.parts.forEach(p => { nonempty(p.title); nonempty(p.text); });
    nonempty(l.source[0]);
    assert.equal(new URL(l.source[1]).protocol, 'https:');
    check(l.task);
    assert.ok(l.task.answers.length > 0);
    l.task.answers.forEach(a => { nonempty(a); assert.ok(grade(l.task, '  ' + a + '\n')); });
    assert.equal(grade(l.task, ''), false);
    for (const key of ['quiz', 'extra', 'review', 'exam']) choice(l[key]);
    assert.equal(EXAM[i].q, l.exam.q);
    assert.equal(EXAM[i].lesson, i);
  }
  assert.equal(seen.size, 66);
});
test('diagnostic is resumable, independent of score, and never grants skill credit', () => {
  let s = blank();
  assert.equal(s.hours, 6);
  for (let n = 0; n < DIAG.length; n++) {
    assert.equal(gate(s, 0), false);
    s.diag.push(4); // "Не знаю"
    s = restore(s);
  }
  assert.equal(tested(s.diag, DIAG), 0);
  assert.equal(count(s), 0);
  assert.equal(gate(s, 0), true);
  for (const i of [-1, 0.5, '0', 1, 12, null]) assert.equal(gate(s, i), false);
  assert.equal(tested(ready().diag, DIAG), 6);
  assert.equal(gate(ready(), 1), false);
});
test('viewing or changing order cannot complete a unit or inflate attempt counters', () => {
  const s = ready(), u = s.units[0], l = LESSONS[0];
  u.step = 1;
  u.part = 2;
  assert.equal(count(s), 0);
  assert.equal(practice(s, 0, 0, l.task.answers[0]), false);
  assert.equal(practice(s, 1, 0, LESSONS[1].task.answers[0]), false);
  lab(s, 0);
  assert.equal(practice(s, 0, 1, l.quiz.correct), false);
  assert.equal(practice(s, 0, 2, l.extra.correct), false);
  assert.equal(practice(s, 0, 3, 0), false);
  assert.deepEqual([...u.attempts], [0, 0, 0]);
  assert.equal(practice(s, 0, 0, l.task.answers[0]), true);
  assert.equal(practice(s, 0, 0, 'wrong'), false);
  assert.equal(practice(s, 0, 2, l.extra.correct), false);
  assert.equal(practice(s, 0, 1, l.quiz.correct), true);
  assert.equal(practice(s, 0, 2, l.extra.correct), false);
  assert.deepEqual([...u.attempts], [1, 1, 0]);
  assert.equal(u.miss, 0);
  assert.equal(count(s), 1);
});
test('free answers preserve Linux case and reject partial, numeric or coercible values', () => {
  assert.equal(grade(LESSONS[0].task, 1), false);
  assert.equal(grade(LESSONS[0].task, '1 ГБ'), false);
  assert.equal(grade(LESSONS[9].task, '/home/ira/lab/logs/Day.log'), false);
  assert.equal(grade(LESSONS[10].task, 'CP'), false);
  assert.equal(grade(LESSONS[11].task, '0640'), true);
  assert.equal(grade(LESSONS[11].task, '6400'), false);
});
test('hint, shown answer or an error each require an independent transfer question', () => {
  const l = LESSONS[0];
  for (const reason of ['hint', 'shown', 'miss']) {
    let s = ready();
    lab(s, 0);
    if (reason === 'hint') s.units[0].hints++;
    else {
      assert.equal(practice(s, 0, 0, '99', START), false);
      if (reason === 'shown') s.units[0].seen = true;
    }
    assert.ok(practice(s, 0, 0, l.task.answers[0], START));
    assert.ok(practice(s, 0, 1, l.quiz.correct, START));
    s = restore(s);
    const u = s.units[0];
    assert.equal(u.seen, reason === 'shown');
    assert.equal(u.hints, Number(reason === 'hint'));
    assert.equal(u.miss, Number(reason !== 'hint'));
    assert.ok(aided(u));
    assert.equal(mastered(u), false);
    assert.equal(gate(s, 1), false);
    assert.equal(u.due, 0);
    assert.equal(practice(s, 0, 2, wrong(l.extra), START), false);
    assert.equal(s.errors.at(-1).key, 'extra');
    assert.equal(gate(s, 1), false);
    assert.ok(practice(s, 0, 2, l.extra.correct, START + 100));
    assert.equal(u.due, START + 100 + DAY);
    assert.ok(gate(restore(s), 1));
  }
});
test('quiz error is recorded and correction still requires the transfer question', () => {
  const s = ready(), l = LESSONS[0];
  lab(s, 0);
  practice(s, 0, 0, l.task.answers[0], START);
  assert.equal(practice(s, 0, 1, wrong(l.quiz), START + 2), false);
  assert.deepEqual({ ...s.errors[0] }, { i: 0, key: 'quiz', t: START + 2 });
  assert.equal(practice(s, 0, 1, l.quiz.correct), true);
  assert.equal(count(s), 0);
  assert.ok(practice(s, 0, 2, l.extra.correct));
  assert.deepEqual([...s.units[0].attempts], [1, 2, 1]);
  assert.equal(count(restore(s)), 1);
});
test('history cap preserves the most recent 500 errors in chronological order', () => {
  const s = ready();
  for (let n = 0; n < 510; n++) logError(s, 0, 'diag', START + n);
  const history = restore(s).errors;
  assert.equal(history.length, 500);
  assert.equal(history[0].t, START + 10);
  assert.equal(history.at(-1).t, START + 509);
});
test('spaced review starts on day 1, caps at 60 days and restarts after a wrong answer', () => {
  assert.equal(repeat(ready(), 0, true, START), false);
  let s = firstUnit();
  assert.equal(s.units[0].due, START + DAY);
  for (const days of [3, 7, 14, 30, 60, 60]) {
    const when = s.units[0].due;
    assert.equal(repeat(s, 0, true, when - 1), false);
    assert.equal(repeat(s, 0, true, when), true);
    assert.equal(repeat(s, 0, true, when), false);
    assert.equal(s.units[0].due, when + days * DAY);
    s = restore(s);
  }
  const due = s.units[0].due;
  assert.ok(repeat(s, 0, false, due));
  assert.equal(s.units[0].level, 0);
  assert.equal(s.units[0].due, due + DAY);
  assert.equal(s.errors.at(-1).key, 'review');
  assert.equal(count(restore(s)), 1);
});
test('full 12-unit path with reloads, saved position and an exam assembled one answer at a time', () => {
  let s = ready();
  for (const [i, l] of LESSONS.entries()) {
    const when = START + i * DAY;
    assert.ok(gate(s, i));
    assert.equal(gate(s, i + 1), false);
    s.index = i;
    s.units[i].part = 2;
    s.units[i].step = 1;
    s = restore(s);
    assert.equal(s.index, i);
    assert.equal(s.units[i].step, 1);
    lab(s, i);
    s.units[i].input = l.task.answers[0];
    s = restore(s);
    assert.equal(count(s), i);
    assert.ok(practice(s, i, 0, s.units[i].input, when));
    s.units[i].step = 3;
    s = restore(s);
    assert.equal(count(s), i);
    assert.ok(practice(s, i, 1, l.quiz.correct, when));
    assert.equal(s.units[i].step, 4);
    assert.equal(s.units[i].due, when + DAY);
    assert.equal(count(s), i + 1);
    s = restore(s);
  }
  for (const q of EXAM) {
    s = restore(s);
    s.draft.push(q.correct);
  }
  s.exams.push({ t: START + 12 * DAY, a: s.draft });
  s.draft = [];
  s = restore(s);
  assert.equal(count(s), 12);
  assert.equal(tested(s.exams[0].a, EXAM), 12);
  assert.equal(passed(s.exams[0].a), true);
});
test('exam requires 10/12 overall and 2/3 in every module over all 4096 pass/fail patterns', () => {
  assert.equal(passed(correct(EXAM).slice(0, 11)), false);
  for (let mask = 0; mask < 4096; mask++) {
    const errors = [0, 0, 0, 0];
    const answers = Array.from(EXAM, (q, i) => {
      if (!(mask & (1 << i))) return q.correct;
      errors[Math.floor(i / 3)]++;
      return wrong(q);
    });
    const total = errors.reduce((a, b) => a + b);
    assert.equal(tested(answers, EXAM), 12 - total);
    assert.equal(passed(answers), total <= 2 && Math.max(...errors) <= 1, 'case ' + mask);
  }
});
test('invalid exports, unsupported versions, altered stages, prototype keys and oversized data are rejected', () => {
  for (const hours of [4, 6, 10]) assert.equal(restore({ ...blank(), hours }).hours, hours);
  for (const text of ['', null, 'null', '[]', '{', '{"version":1}', ' '.repeat(1000001)])
    assert.throws(() => parseCopy(text));
  for (const key of ['__proto__', 'prototype', 'constructor']) {
    const s = blank();
    s.free = { [key]: { bad: true } };
    assert.throws(() => parseCopy(JSON.stringify(s)));
  }
  for (const change of [
    s => { s.hours = 5; },
    s => { s.version = 2; },
    s => { s.index = 11; },
    s => { s.free = []; },
    s => { s.diag = [5]; },
    s => { s.diag = [0, 0, 0, 0, 0, 0, 0]; },
    s => { s.units.pop(); },
    s => { s.units[0].input = 'x'.repeat(181); },
    s => { s.units[0].seen = true; },
    s => { s.units[0].level = 6; },
    s => { s.units[0].lab = true; },
    s => { s.units[0].hints = -1; },
    s => { s.units[0].attempts = [1.5, 0, 0]; },
    s => { s.units[0].step = 4; },
    s => { s.units[0].task = true; },
    s => { s.units[0].due = START; },
    s => { s.draft = [1]; },
    s => { s.exams = [{ t: START, a: correct(EXAM) }]; },
    s => { s.days = ['Jan 1']; },
    s => { s.errors.push({ i: 12, key: 'task', t: START }); },
    s => { s.free.large = 'я'.repeat(450000); }
  ]) {
    const s = blank();
    change(s);
    assert.throws(() => validate(s), String(change));
    assert.throws(() => parseCopy(JSON.stringify(s)), String(change));
  }
});
test('non-integer practice stage cannot bypass quiz, grant credit or change counters', () => {
  const s = ready();
  lab(s, 0);
  assert.ok(practice(s, 0, 0, LESSONS[0].task.answers[0]));
  const before = JSON.stringify(s);
  for (const stage of ['2', '1', [2], null, false, 'length', '__proto__', -1, 1.5, 3]) {
    assert.equal(practice(s, 0, stage, LESSONS[0].extra.correct), false);
    assert.equal(JSON.stringify(s), before);
  }
  assert.equal(count(restore(s)), 0);
});
test('invalid review index or non-boolean result cannot change the next interval', () => {
  const s = firstUnit(), due = s.units[0].due;
  const before = JSON.stringify(s);
  for (const index of [99, -1, NaN, '0', 1.25, null]) assert.equal(repeat(s, index, true, due), false);
  for (const good of ['false', 'true', 0, 1, [], null, undefined]) assert.equal(repeat(s, 0, good, due), false);
  assert.equal(JSON.stringify(s), before);
  assert.ok(repeat(s, 0, true, due));
});
test('calendar import rejects impossible days and accepts leap day without timezone shifts', () => {
  for (const day of ['2027-02-29', '2028-02-30', '2026-13-99', '2026-00-01', '2026-05-00', '2027-04-31']) {
    const s = blank();
    s.days.push(day);
    assert.throws(() => parseCopy(JSON.stringify(s)), day);
  }
  const s = blank();
  s.days.push('2027-12-31', '2028-02-29');
  assert.deepEqual([...restore(s).days], ['2027-12-31', '2028-02-29']);
});
test('attempt history requires its prerequisites while in-progress keyboard text may be restored', () => {
  const locked = blank();
  locked.units[11].attempts = [0, 9, 9];
  assert.throws(() => validate(locked));
  const s = ready(), u = s.units[0];
  u.attempts[0] = 1;
  assert.throws(() => validate(s));
  u.attempts[0] = 0;
  lab(s, 0);
  u.input = '0.5';
  const restored = restore(s).units[0];
  assert.equal(restored.input, '0.5');
  assert.deepEqual([...restored.attempts], [0, 0, 0]);
  u.attempts[1] = 1;
  assert.throws(() => validate(s));
  u.attempts[1] = 0;
  practice(s, 0, 0, LESSONS[0].task.answers[0]);
  u.attempts[2] = 1;
  assert.throws(() => validate(s));
  const independent = firstUnit();
  independent.units[0].attempts[2] = 1;
  assert.throws(() => validate(independent));
});
