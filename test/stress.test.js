/**
 * Stress / bounds test: large libraries, long texts, many attempts.
 * Prints the measured numbers so they can be reported.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { Store, defaults, newId } from '../lib/store.js';
import { createApi } from '../lib/api.js';
import { compare } from '../lib/engine.js';

const BASE = '庆历四年春，滕子京谪守巴陵郡。越明年，政通人和，百废具兴，乃重修岳阳楼，增其旧制。';

function makeText(len) {
  let out = '';
  while (out.length < len) out += BASE;
  return out.slice(0, len);
}

async function world() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'recite-stress-'));
  const file = path.join(dir, 'state.json');
  const store = new Store(file);
  await store.write(defaults());
  const api = createApi({ store, statePath: file });
  return { dir, file, store, api };
}

test('stress: 800 articles, half due', async () => {
  const { file, store, api } = await world();
  const data = defaults();
  const N = 800;
  const now = Date.now();
  for (let i = 0; i < N; i++) {
    const len = 300 + ((i * 137) % 2700);
    data.articles.push({
      id: newId(),
      title: '篇目 ' + (i + 1),
      content: makeText(len),
      tags: i % 3 ? [] : ['古文'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      stage: i % 8,
      intervalDays: 1,
      dueAt: new Date(i % 2 ? now - 3600000 : now + i * 60000).toISOString(),
      lastScore: i % 5 ? 60 + (i % 40) : null,
      lastReviewAt: null,
      reviewCount: 0
    });
  }
  await store.write(data);

  const t0 = Date.now();
  const state = await api.handle({ method: 'GET', path: 'state' });
  const stateMs = Date.now() - t0;
  const bytes = Buffer.byteLength(JSON.stringify(state.body));
  console.log(`[stress] articles=${N} due=${state.body.due.length} state=${stateMs}ms json=${(bytes / 1024).toFixed(0)}KiB file=${((await fs.stat(file)).size / 1024 / 1024).toFixed(2)}MiB`);

  assert.equal(state.body.articles.length, N);
  assert.ok(stateMs < 1500, 'state latency ' + stateMs);
  assert.ok(bytes < 3 * 1024 * 1024, 'state payload ' + bytes);

  const t1 = Date.now();
  const one = await api.handle({ method: 'GET', path: 'article', query: { id: data.articles[400].id } });
  const oneMs = Date.now() - t1;
  assert.equal(one.status, 200);
  console.log(`[stress] article fetch=${oneMs}ms`);
  assert.ok(oneMs < 300, 'article latency ' + oneMs);
});

test('stress: a 5k and a 20k character recall', async () => {
  const { api } = await world();
  for (const len of [5000, 20000]) {
    const added = await api.handle({ method: 'POST', path: 'add', body: { title: '长文 ' + len, content: makeText(len) } });
    const id = added.body.article.id;
    const typed = makeText(len).slice(0, Math.floor(len * 0.9));
    const t = Date.now();
    const r = await api.handle({ method: 'POST', path: 'check', body: { id, text: typed, durationSec: 600 } });
    const ms = Date.now() - t;
    console.log(`[stress] check len=${len} -> ${ms}ms score=${r.body.score} ops=${r.body.ops ? r.body.ops.length : 'null'} diff=${r.body.diffAvailable}`);
    assert.equal(r.status, 200);
    assert.ok(ms < 12000, `check ${len} took ${ms}ms`);
  }
});

test('stress: 2000-line recall stays bounded', async () => {
  const big = makeText(50000);
  const typed = big.slice(0, 45000);
  const t = Date.now();
  const r = compare(big, typed, {});
  const ms = Date.now() - t;
  console.log(`[stress] engine 50k chars -> ${ms}ms score=${r.score} diff=${r.diffAvailable} clauses=${r.clauseCount} missing=${r.missingClauses.length}`);
  assert.ok(ms < 15000, 'engine 50k took ' + ms);
  assert.ok(r.score >= 0 && r.score <= 100);
});

test('stress: 800 graded attempts cap the history', async () => {
  const { api, store } = await world();
  const added = await api.handle({ method: 'POST', path: 'add', body: { title: 'T', content: makeText(400) } });
  const id = added.body.article.id;
  const t = Date.now();
  for (let i = 0; i < 900; i++) {
    await api.handle({ method: 'POST', path: 'check', body: { id, text: makeText(400) } });
  }
  const ms = Date.now() - t;
  const data = await store.read();
  console.log(`[stress] 900 checks=${ms}ms sessions=${data.sessions.length} file=${((await fs.stat(path.join(os.tmpdir(), ''))).size)}`);
  assert.equal(data.sessions.length, 800);
});
