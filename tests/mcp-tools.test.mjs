import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import engine from '../src/engine.js';
import { dispatch, validateHeaders, httpStatus } from '../mcp/tools.mjs';

const { blank, validate } = engine;
const read = file => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');
const content = read('content.js');
const lessons = JSON.parse(content.slice(content.indexOf('['), content.lastIndexOf(']') + 1));
const { DIAG, TRACK, passed } = runInNewContext(read('engine.js') + '\n;({DIAG, TRACK, passed})', { LESSONS: lessons });
const abilities = read('record.js').match(/const ability=\[([^\]]+)\]/)[1].split("','").map(x => x.replaceAll("'", ''));
const keys = ['get_progress', 'get_lesson_results', 'get_exam_results', 'get_mistakes',
  'get_skill_map', 'get_review_queue', 'get_next_lesson'];
const request = (method, params = {}) => ({ jsonrpc: '2.0', id: 0, method, params });
const call = (name, args) => request('tools/call', { name, arguments: args });
const profile = (state, revision = 3) => async () => ({ state: validate(state), revision });
async function readTool(state, name, args) {
  const { id, result } = await dispatch(call(name, args), profile(state));
  assert.equal(id, 0);
  assert.ok(result && !result.isError);
  assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent);
  assert.equal(result.structuredContent.hasProfile, true);
  return result.structuredContent;
}

function completed(n) {
  const state = blank();
  state.diag = Array.from(DIAG, q => q.correct);
  for (let i = 0; i < n; i++) Object.assign(state.units[i], {
    step: 4, lab: true, task: true, quiz: true, attempts: [1, 1, 0], due: 9_000_000_000_000 + i
  });
  return validate(state);
}

test('MCP discovery and tool listing have no side effects and expose exactly the OAuth read tools', async () => {
  let reads = 0;
  const load = () => { reads++; };
  for (const protocolVersion of ['2025-03-26', '2025-06-18', '2025-11-25', 'unknown']) {
    const { result } = await dispatch(request('initialize', { protocolVersion }), load);
    assert.equal(result.protocolVersion, protocolVersion === 'unknown' ? '2025-11-25' : protocolVersion);
    assert.deepEqual(result.capabilities, { tools: {} });
  }
  assert.deepEqual((await dispatch(request('ping'), load)).result, {});
  const notice = { jsonrpc: '2.0', method: 'notifications/initialized' };
  assert.equal(await dispatch(notice, load), null);
  assert.equal(httpStatus(notice, null), 202);
  const { result } = await dispatch(request('tools/list'), load);
  assert.deepEqual(result.tools.map(t => t.name), keys);
  for (const t of result.tools) {
    assert.deepEqual(t.securitySchemes, [{ type: 'oauth2', scopes: ['academy.read'] }]);
    assert.deepEqual(t._meta.securitySchemes, t.securitySchemes);
    assert.deepEqual(t.annotations, {
      readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false
    });
    assert.equal(t.inputSchema.additionalProperties, false);
  }
  assert.equal(reads, 0);
});

test('MCP per-request discovery, version negotiation, header validation and HTTP status', async () => {
  const version = '2026-07-28';
  const meta = {
    'io.modelcontextprotocol/protocolVersion': version,
    'io.modelcontextprotocol/clientInfo': { name: 'test', version: '1' },
    'io.modelcontextprotocol/clientCapabilities': {}
  };
  const discover = request('server/discover', { _meta: meta });
  const { result } = await dispatch(discover);
  assert.ok(result.supportedVersions.includes(version));
  assert.equal(result.resultType, 'complete');
  const message = request('tools/call', { _meta: meta, name: keys[0] });
  const headers = new Headers({ 'MCP-Protocol-Version': version, 'Mcp-Method': message.method, 'Mcp-Name': keys[0] });
  assert.equal(validateHeaders(message, headers), null);
  assert.equal(validateHeaders(call(keys[0]), new Headers()), null);
  for (const header of headers.keys()) {
    const bad = new Headers(headers);
    bad.set(header, 'mismatch');
    const error = validateHeaders(message, bad);
    assert.equal(error.error.code, -32020);
    assert.equal(httpStatus(message, error), 400);
    bad.delete(header);
    assert.equal(validateHeaders(message, bad).error.code, -32020);
  }
  const actual = await dispatch(message, profile(blank()));
  assert.equal(actual.result.resultType, 'complete');
  assert.equal(httpStatus(message, actual), 200);
  const unknown = request('tools/write', { _meta: meta });
  assert.equal(httpStatus(unknown, await dispatch(unknown)), 404);
  const unsupported = request('server/discover', { _meta: { ...meta, 'io.modelcontextprotocol/protocolVersion': '2099-01-01' } });
  const response = await dispatch(unsupported);
  assert.equal(response.error.code, -32022);
  assert.ok(response.error.data.supported.includes(version));
  assert.equal(httpStatus(unsupported, response), 400);
});

test('invalid methods, profile selection, extra keys and out-of-range values never read a snapshot', async () => {
  let reads = 0;
  const load = () => { reads++; };
  for (const message of [null, [], {}, { ...call(keys[0]), id: null }, { ...call(keys[0]), id: 1.5 }]) {
    const response = await dispatch(message, load);
    assert.equal(response.error.code, -32600);
    assert.equal(httpStatus(message, response), 400);
  }
  assert.equal((await dispatch(request('resources/read'), load)).error.code, -32601);
  for (const m of [
    call('save_progress'), call('constructor'), call('__proto__'), call(keys[0], null),
    call(keys[0], []), call(keys[1], { lesson_index: 12 }), call(keys[1], { lesson_index: -1 }),
    call(keys[1], { lesson_index: '0' }), call(keys[2], { limit: 0 }), call(keys[2], { limit: 26 }),
    call(keys[3], { offset: 2.2 }), call(keys[3], { offset: 501 }), call(keys[0], JSON.parse('{"__proto__":1}')),
    ...keys.map(k => call(k, { user_id: 1 }))
  ]) assert.equal((await dispatch(m, load)).error.code, -32602);
  assert.equal(reads, 0);
});

test('missing row, empty profile, provider error and fresh revisions are distinguishable', async () => {
  const message = call('get_progress');
  const absent = await dispatch(message, async () => ({ state: null, revision: 0 }));
  assert.deepEqual(absent.result.structuredContent, { revision: 0, hasProfile: false });
  const state = blank();
  let revision = 0;
  const load = async () => ({ state, revision: ++revision });
  assert.equal((await dispatch(message, load)).result.structuredContent.completed, 0);
  Object.assign(state, completed(2));
  const next = (await dispatch(message, load)).result.structuredContent;
  assert.equal(next.completed, 2);
  assert.equal(next.revision, 2);
  for (const bad of [
    async () => { throw Error('PRIVATE'); }, async () => ({ state, revision: 'PRIVATE' }),
    async () => ({ state: {}, revision: 1 })
  ]) {
    const { result } = await dispatch(message, bad);
    assert.equal(result.isError, true);
    assert.ok(!JSON.stringify(result).includes('PRIVATE'));
  }
});

test('published lesson, skill and diagnostic metadata stay consistent with the academy', async () => {
  const s = completed(0);
  assert.equal((await readTool(s, 'get_progress')).diagnostic.correct, DIAG.length);
  const { lessons: entries } = await readTool(s, 'get_lesson_results');
  const { skills } = await readTool(s, 'get_skill_map');
  assert.deepEqual(entries.map(x => x.lesson_index), lessons.map((_, i) => i));
  assert.deepEqual(entries.map(x => x.title), lessons.map(x => x.title));
  assert.deepEqual(skills.map(x => x.skill), abilities);
  assert.equal(skills[0].stage, 'theory');
  assert.ok(skills.slice(1).every(x => x.stage === 'locked'));
  s.diag.pop();
  assert.equal((await readTool(s, 'get_progress')).diagnostic.correct, null);
  assert.equal((await readTool(s, 'get_next_lesson')).action, 'diagnostic');
  s.diag.push(4);
  assert.equal((await readTool(s, 'get_progress')).diagnostic.correct, DIAG.length - 1);
});

test('an assisted lesson needs the extra exercise before the next unlock', async () => {
  const s = completed(1);
  const u = s.units[0];
  Object.assign(u, { step: 3, due: 0, hints: 1 });
  assert.equal((await readTool(s, 'get_next_lesson')).stage, 'extra');
  assert.equal((await readTool(s, 'get_progress')).completed, 0);
  Object.assign(u, { step: 4, due: 1, extra: true, attempts: [1, 1, 1] });
  const { lessons } = await readTool(s, 'get_lesson_results', { lesson_index: 0 });
  assert.equal(lessons.length, 1);
  assert.equal(lessons[0].mode, 'С подсказкой');
  assert.equal((await readTool(s, 'get_next_lesson')).lesson_index, 1);
});

test('exam scoring follows engine thresholds, pages are newest first, drafts never get scored', async () => {
  const s = completed(12);
  assert.equal((await readTool(s, 'get_next_lesson')).action, 'exam');
  const a = lessons.map(x => x.exam.correct);
  s.draft = a.slice(0, 8);
  assert.equal((await readTool(s, 'get_exam_results')).total, 0);
  assert.equal((await readTool(s, 'get_next_lesson')).action, 'resume_exam');
  s.draft = [];
  for (const wrong of [[0, 1], [0, 3, 6], [0, 3], []]) {
    const answers = a.map((x, i) => wrong.includes(i) ? (x + 1) % 4 : x);
    s.exams.push({ a: answers, t: s.exams.length + 1 });
    const { items, total } = await readTool(s, 'get_exam_results');
    assert.equal(total, s.exams.length);
    assert.equal(items[0].passed, passed(answers));
    assert.equal(items[0].correct, 12 - wrong.length);
    assert.deepEqual(items[0].blocks.map(b => b.title), Array.from(TRACK.slice(0, 4), x => x[0]));
    assert.ok(!('a' in items[0]));
  }
  assert.equal((await readTool(s, 'get_next_lesson')).action, 'published_lessons_complete');
  assert.equal((await readTool(s, 'get_exam_results', { limit: 1 })).nextOffset, 1);
  const last = await readTool(s, 'get_exam_results', { offset: 3, limit: 1 });
  assert.equal(last.nextOffset, null);
  assert.equal(last.items[0].passed, false);
});

test('reviews include future topics, mistakes paginate, outputs omit input and free-form keys', async () => {
  const s = completed(12);
  s.units[1].due = 2;
  s.units[4].due = 1;
  s.errors = [{ i: 2, key: 'quiz', t: 1 }, { i: 0, key: 'task', t: 2 }];
  const { reviews } = await readTool(s, 'get_review_queue');
  assert.deepEqual(reviews.filter(x => x.ready).map(x => x.lesson_index), [4, 1]);
  assert.equal(reviews.length, 12);
  assert.equal((await readTool(s, 'get_next_lesson')).lesson_index, 4);
  assert.equal((await readTool(s, 'get_progress')).reviewsDue, 2);
  assert.equal((await readTool(s, 'get_mistakes', { limit: 1 })).items[0].stage, 'task');
  assert.equal((await readTool(s, 'get_mistakes', { offset: 1 })).items[0].stage, 'quiz');
  s.free = { network: 'PRIVATE' };
  s.units[0].input = 'PRIVATE';
  s.units[0].work = { notes: 'PRIVATE' };
  s.errors[0].reply = s.user_id = s.email = 'PRIVATE';
  s.draft = [3, 3, 3, 3, 2, 1, 2];
  const before = structuredClone(s);
  for (const key of keys) {
    const response = JSON.stringify(await readTool(s, key));
    assert.doesNotMatch(response, /PRIVATE|"input"|"work"|"free"|"draft"|"units"|"answers"|"email"|"user_id"/);
    assert.ok(!response.includes(JSON.stringify(s.draft)));
  }
  assert.deepEqual(s, before);
});
