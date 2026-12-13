import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { Store } from '../lib/store.js';
import { createApi } from '../lib/api.js';

const TEXT = '庆历四年春，滕子京谪守巴陵郡。越明年，政通人和，百废具兴，乃重修岳阳楼，增其旧制，刻唐贤今人诗赋于其上，属予作文以记之。\n\n予观夫巴陵胜状，在洞庭一湖。衔远山，吞长江，浩浩汤汤，横无际涯；朝晖夕阴，气象万千。此则岳阳楼之大观也，前人之述备矣。';

async function setup() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'recite-api-'));
  const store = new Store(path.join(dir, 'state.json'));
  const api = createApi({ store, statePath: path.join(dir, 'state.json') });
  return { store, api, dir };
}

function q(params) {
  const out = {};
  for (const [k, v] of Object.entries(params || {})) out[k] = String(v);
  return out;
}

test('GET state starts empty with default settings', async () => {
  const { api } = await setup();
  const r = await api.handle({ method: 'GET', path: 'state' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.settings, { intervals: [1, 2, 4, 7, 15, 30, 60, 120], strictPunct: false, dailyGoal: 2, showBadge: true });
  assert.equal(r.body.articles.length, 0);
  assert.equal(r.body.due.length, 0);
  assert.equal(r.body.stats.total, 0);
});

test('POST add validates and stores an article', async () => {
  const { api } = await setup();
  const bad = await api.handle({ method: 'POST', path: 'add', body: { title: 'x' } });
  assert.equal(bad.status, 400);

  const r = await api.handle({ method: 'POST', path: 'add', body: { title: '岳阳楼记', content: TEXT, tags: ['古文'] } });
  assert.equal(r.status, 200);
  assert.ok(r.body.article.id);
  assert.equal(r.body.article.chars, 119);
  assert.equal(r.body.article.stage, 0);

  const state = await api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles.length, 1);
  assert.equal(state.body.articles[0].title, '岳阳楼记');
  assert.equal(state.body.due.length, 0, 'first recall is scheduled in the future');
});

test('GET article returns the full text by id', async () => {
  const { api } = await setup();
  const added = await api.handle({ method: 'POST', path: 'add', body: { title: 'T', content: TEXT } });
  const id = added.body.article.id;
  const r = await api.handle({ method: 'GET', path: 'article', query: q({ id }) });
  assert.equal(r.status, 200);
  assert.equal(r.body.content, TEXT);
  const missing = await api.handle({ method: 'GET', path: 'article', query: q({ id: 'nope' }) });
  assert.equal(missing.status, 404);
});

test('POST update changes title, content and tags', async () => {
  const { api } = await setup();
  const added = await api.handle({ method: 'POST', path: 'add', body: { title: 'T', content: TEXT } });
  const id = added.body.article.id;
  const r = await api.handle({ method: 'POST', path: 'update', body: { id, title: 'T2', content: TEXT + '补一句。', tags: ['a', 'b'] } });
  assert.equal(r.status, 200);
  assert.equal(r.body.article.title, 'T2');
  assert.equal(r.body.article.tags.length, 2);
  const got = await api.handle({ method: 'GET', path: 'article', query: q({ id }) });
  assert.match(got.body.content, /补一句/);
});

test('POST check scores, names missed clauses and reschedules', async () => {
  const { api, store } = await setup();
  const added = await api.handle({ method: 'POST', path: 'add', body: { title: '岳阳楼记', content: TEXT } });
  const id = added.body.article.id;
  const typed = TEXT.replace('前人之述备矣', '');

  const r = await api.handle({ method: 'POST', path: 'check', body: { id, text: typed, durationSec: 90 } });
  assert.equal(r.status, 200);
  assert.ok(r.body.score >= 60 && r.body.score <= 98, 'score ' + r.body.score);
  assert.equal(r.body.missingClauses[0].text, '前人之述备矣');
  assert.ok(r.body.schedule.intervalDays > 0);
  assert.ok(r.body.ops.length > 0);
  assert.equal(r.body.elapsedSec, 90);

  const history = await api.handle({ method: 'GET', path: 'history' });
  assert.equal(history.body.sessions.length, 1);
  assert.equal(history.body.sessions[0].title, '岳阳楼记');

  const state = await store.read();
  assert.equal(state.articles[0].lastScore, r.body.score);
  assert.equal(state.articles[0].reviewCount, 1);
});

test('check validates required fields', async () => {
  const { api } = await setup();
  const r = await api.handle({ method: 'POST', path: 'check', body: { text: 'x' } });
  assert.equal(r.status, 400);
  const r2 = await api.handle({ method: 'POST', path: 'check', body: { id: 'missing', text: 'x' } });
  assert.equal(r2.status, 400);
});

test('POST skip marks an article as memorised without a check', async () => {
  const { api } = await setup();
  const added = await api.handle({ method: 'POST', path: 'add', body: { title: 'T', content: TEXT } });
  const id = added.body.article.id;
  const r = await api.handle({ method: 'POST', path: 'skip', body: { id, durationSec: 4 } });
  assert.equal(r.status, 200);
  assert.equal(r.body.schedule.action, 'up');
  assert.equal(r.body.schedule.stage, 1);

  const history = await api.handle({ method: 'GET', path: 'history' });
  assert.equal(history.body.sessions[0].skipped, true);
  assert.equal(history.body.sessions[0].score, 100);

  const state = await api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles[0].lastScore, 100);
  assert.equal(state.body.stats.avg, null, 'skipped attempts do not move the fit average');
});

test('POST settings normalizes intervals and clamps the goal', async () => {
  const { api } = await setup();
  const r = await api.handle({ method: 'POST', path: 'settings', body: { intervals: '3, 1, 7', dailyGoal: 99, strictPunct: true, showBadge: false } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.settings.intervals, [1, 3, 7]);
  assert.equal(r.body.settings.dailyGoal, 30);
  assert.equal(r.body.settings.strictPunct, true);
  assert.equal(r.body.settings.showBadge, false);
});

test('POST remove deletes and keeps history', async () => {
  const { api } = await setup();
  const added = await api.handle({ method: 'POST', path: 'add', body: { title: 'T', content: TEXT } });
  const id = added.body.article.id;
  await api.handle({ method: 'POST', path: 'check', body: { id, text: TEXT } });

  const r = await api.handle({ method: 'POST', path: 'remove', body: { id } });
  assert.equal(r.status, 200);
  assert.equal(r.body.removed, id);

  const state = await api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles.length, 0);
  const history = await api.handle({ method: 'GET', path: 'history' });
  assert.equal(history.body.sessions.length, 1);
});

test('unknown route and bad method answer predictably', async () => {
  const { api } = await setup();
  const r = await api.handle({ method: 'GET', path: 'nope' });
  assert.equal(r.status, 404);
  const r2 = await api.handle({ method: 'DELETE', path: 'state' });
  assert.equal(r2.status, 404);
});
