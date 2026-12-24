import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { Store } from '../lib/store.js';
import { createApi } from '../lib/api.js';
import { makeBackup } from '../lib/backup.js';
import { MAX_ARTICLES, MAX_ARTICLE_CHARS, MAX_RECALL_CHARS } from '../lib/limits.js';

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
  assert.deepEqual(r.body.settings, {
    intervals: ['12h', '24h', '2d', '4d', '7d', '15d', '30d', '60d', '120d'],
    strictPunct: false,
    showBadge: true
  });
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
  const dueIn = new Date(r.body.article.dueAt).getTime() - Date.now();
  assert.ok(dueIn > 11.9 * 3600000 && dueIn <= 12 * 3600000, 'first review is in 12h, got ' + dueIn);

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

test('POST skip with a fuzzy rating keeps the text article rung and records no fit score', async () => {
  const { api } = await setup();
  const added = await api.handle({ method: 'POST', path: 'add', body: { title: 'T', content: TEXT } });
  const id = added.body.article.id;
  const graded = await api.handle({ method: 'POST', path: 'check', body: { id, text: TEXT } });
  assert.equal(graded.body.article.stage, 1);

  const fuzzy = await api.handle({ method: 'POST', path: 'skip', body: { id, rating: 'fuzzy', durationSec: 8 } });
  assert.equal(fuzzy.status, 200);
  assert.equal(fuzzy.body.rating, 'fuzzy');
  assert.equal(fuzzy.body.schedule.action, 'stay');
  assert.equal(fuzzy.body.schedule.stage, 1, 'fuzzy stays on the current rung');
  assert.equal(fuzzy.body.article.mode, 'text');
  assert.equal(fuzzy.body.article.lastRating, 'fuzzy');
  assert.equal(fuzzy.body.article.lastScore, null, 'a fuzzy self-rating does not fake a percentage');
  assert.equal(fuzzy.body.article.reviewCount, 2);
  const dueIn = new Date(fuzzy.body.article.dueAt).getTime() - Date.now();
  assert.ok(dueIn > 23.9 * 3600000 && dueIn <= 24 * 3600000, 'the current rung interval (24h at rung 2) is used');

  const history = await api.handle({ method: 'GET', path: 'history' });
  assert.equal(history.body.sessions[0].rating, 'fuzzy');
  assert.equal(history.body.sessions[0].skipped, true);
  assert.equal(history.body.sessions[0].score, null);
  const state = await api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles[0].lastRating, 'fuzzy');
  assert.equal(state.body.stats.avg, 100, 'only the earlier graded attempt counts toward the average');
});

test('POST settings accepts one unified schedule and rejects invalid timelines', async () => {
  const { api } = await setup();
  const r = await api.handle({
    method: 'POST', path: 'settings',
    body: { intervals: '6h, 12h, 1d, 3d, 7d', strictPunct: true, showBadge: false }
  });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.settings.intervals, ['6h', '12h', '1d', '3d', '7d']);
  assert.equal(r.body.settings.strictPunct, true);
  assert.equal(r.body.settings.showBadge, false);
  assert.equal(r.body.settings.firstReviewHours, undefined);

  for (const bad of ['6h', '6d, 12h, 1d', '6h, 1d, 3d', '6h, 12h, 1d, 1d', '6h, 12h, 3d, 2d', '6h, 12h, 1h']) {
    const rejected = await api.handle({ method: 'POST', path: 'settings', body: { intervals: bad } });
    assert.equal(rejected.status, 400, 'rejects ' + bad);
    assert.equal(rejected.body.error, 'Invalid review schedule');
  }
  const state = await api.handle({ method: 'GET', path: 'state' });
  assert.deepEqual(state.body.settings.intervals, ['6h', '12h', '1d', '3d', '7d'], 'rejected input leaves settings untouched');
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

test('timeline changes apply to new articles only and move through hours then days', async () => {
  const { api } = await setup();
  const first = await api.handle({ method: 'POST', path: 'add', body: { title: 'A', content: TEXT } });
  const firstDue = first.body.article.dueAt;

  await api.handle({ method: 'POST', path: 'settings', body: { intervals: '6h, 12h, 1d, 3d' } });
  const second = await api.handle({ method: 'POST', path: 'add', body: { title: 'B', content: TEXT } });
  const dueIn = new Date(second.body.article.dueAt).getTime() - Date.now();
  assert.ok(dueIn > 5.9 * 3600000 && dueIn <= 6 * 3600000, 'new article due in 6h, got ' + dueIn);

  const state = await api.handle({ method: 'GET', path: 'state' });
  const a = state.body.articles.find((x) => x.title === 'A');
  assert.equal(a.dueAt, firstDue, 'an existing article keeps its due time');

  const id = second.body.article.id;
  const firstCheck = await api.handle({ method: 'POST', path: 'check', body: { id, text: TEXT } });
  assert.equal(firstCheck.body.schedule.stage, 1);
  assert.equal(firstCheck.body.schedule.intervalHours, 12);
  const secondCheck = await api.handle({ method: 'POST', path: 'check', body: { id, text: TEXT } });
  assert.equal(secondCheck.body.schedule.stage, 2);
  assert.equal(secondCheck.body.schedule.intervalHours, 24);
  const thirdCheck = await api.handle({ method: 'POST', path: 'check', body: { id, text: TEXT } });
  assert.equal(thirdCheck.body.schedule.intervalHours, 72);
});

test('export then merge-import restores settings, content and history', async () => {
  const src = await setup();
  await src.api.handle({
    method: 'POST', path: 'settings',
    body: { intervals: '6h, 12h, 1d, 3d, 7d', strictPunct: true, showBadge: false }
  });
  const added = await src.api.handle({ method: 'POST', path: 'add', body: { title: '岳阳楼记', content: TEXT, tags: ['古文'] } });
  await src.api.handle({ method: 'POST', path: 'check', body: { id: added.body.article.id, text: TEXT, durationSec: 42 } });

  const exp = await src.api.handle({ method: 'GET', path: 'backup' });
  assert.equal(exp.status, 200);
  assert.equal(exp.body.format, 'recite-backup');
  assert.equal(exp.body.formatVersion, 1);
  assert.ok(!Number.isNaN(Date.parse(exp.body.exportedAt)));
  assert.equal(exp.body.data.articles[0].content, TEXT);
  assert.equal(exp.body.data.sessions.length, 1);

  const dst = await setup();
  const imported = await dst.api.handle({ method: 'POST', path: 'import', body: { backup: exp.body, mode: 'merge' } });
  assert.equal(imported.status, 200);
  assert.equal(imported.body.mode, 'merge');
  assert.deepEqual(imported.body.articles, { added: 1, skipped: 0, renamed: 0 });
  assert.deepEqual(imported.body.sessions, { added: 1, skipped: 0 });
  assert.equal(imported.body.settingsAdopted, true);
  assert.equal(imported.body.backupPath, null);

  const state = await dst.api.handle({ method: 'GET', path: 'state' });
  assert.deepEqual(state.body.settings, exp.body.data.settings);
  assert.equal(state.body.articles.length, 1);
  assert.equal(state.body.articles[0].title, '岳阳楼记');
  const content = await dst.api.handle({ method: 'GET', path: 'article', query: q({ id: state.body.articles[0].id }) });
  assert.equal(content.body.content, TEXT);
  const history = await dst.api.handle({ method: 'GET', path: 'history' });
  assert.equal(history.body.sessions.length, 1);
  assert.equal(history.body.sessions[0].score, 100);

  const again = await dst.api.handle({ method: 'POST', path: 'import', body: { backup: exp.body, mode: 'merge' } });
  assert.deepEqual(again.body.articles, { added: 0, skipped: 1, renamed: 0 });
  assert.deepEqual(again.body.sessions, { added: 0, skipped: 1 });
  assert.equal((await dst.api.handle({ method: 'GET', path: 'state' })).body.articles.length, 1);
});

test('merge keeps local data, renames id conflicts, remaps sessions and is idempotent', async () => {
  const dst = await setup();
  const local = await dst.api.handle({ method: 'POST', path: 'add', body: { title: '本地', content: TEXT } });
  const keep = await dst.api.handle({ method: 'POST', path: 'add', body: { title: '只存在本地', content: '本地独有内容。' } });
  await dst.store.mutate((d) => {
    d.settings.intervals = ['6h', '12h', '1d', '3d'];
    d.articles.find((x) => x.title === '本地').id = 'same-id';
    d.articles.find((x) => x.title === '本地').content = '本地同号但内容不同。';
  });
  const backup = makeBackup({
    settings: { intervals: ['12h', '24h', '2d'], strictPunct: true, showBadge: false },
    articles: [
      { id: 'same-id', title: '本地', content: '备份里同号的文章内容。', tags: ['备份'] },
      { id: 'new-id', title: '新文章', content: '备份新增内容。', tags: ['新'] }
    ],
    sessions: [
      { id: 'sess-renamed', articleId: 'same-id', title: '本地', at: '2026-12-01T10:00:00.000Z', score: 88 },
      { id: 'sess-new', articleId: 'new-id', title: '新文章', at: '2026-12-02T10:00:00.000Z', score: 77 }
    ]
  });

  const r = await dst.api.handle({ method: 'POST', path: 'import', body: { backup, mode: 'merge' } });
  assert.equal(r.status, 200);
  assert.equal(r.body.settingsAdopted, false);
  assert.deepEqual(r.body.articles, { added: 1, skipped: 0, renamed: 1 });
  assert.deepEqual(r.body.sessions, { added: 2, skipped: 0 });

  const state = await dst.api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles.length, 4);
  assert.deepEqual(state.body.settings.intervals, ['6h', '12h', '1d', '3d'], 'non-empty merge keeps local settings');
  assert.ok(local.body.article.id);
  assert.ok(state.body.articles.some((x) => x.id === 'same-id'));
  assert.ok(state.body.articles.some((x) => x.id === keep.body.article.id));
  const localSame = state.body.articles.find((x) => x.id === 'same-id');
  assert.equal(localSame.preview, '本地同号但内容不同。');
  const renamed = state.body.articles.find((x) => x.title === '本地' && x.id !== 'same-id');
  assert.ok(renamed, 'incoming conflicting article kept under a new id');

  const history = await dst.api.handle({ method: 'GET', path: 'history' });
  const renamedSession = history.body.sessions.find((s) => s.id === 'sess-renamed');
  assert.ok(renamedSession);
  assert.equal(renamedSession.articleId, renamed.id, 'session follows the renamed article');
  const newSession = history.body.sessions.find((s) => s.id === 'sess-new');
  assert.equal(newSession.articleId, 'new-id');

  const again = await dst.api.handle({ method: 'POST', path: 'import', body: { backup, mode: 'merge' } });
  assert.deepEqual(again.body.articles, { added: 0, skipped: 2, renamed: 0 });
  assert.deepEqual(again.body.sessions, { added: 0, skipped: 2 });
  assert.equal((await dst.api.handle({ method: 'GET', path: 'state' })).body.articles.length, 4);
});

test('replace import overwrites atomically and saves the old state file first', async () => {
  const src = await setup();
  const added = await src.api.handle({ method: 'POST', path: 'add', body: { title: '备份文章', content: TEXT } });
  await src.api.handle({ method: 'POST', path: 'check', body: { id: added.body.article.id, text: TEXT } });
  const backup = (await src.api.handle({ method: 'GET', path: 'backup' })).body;

  const dst = await setup();
  const statePath = path.join(dst.dir, 'state.json');
  await dst.api.handle({ method: 'POST', path: 'add', body: { title: '会被覆盖的旧文章', content: '旧内容。' } });
  const rawBefore = await fs.readFile(statePath, 'utf8');

  const r = await dst.api.handle({ method: 'POST', path: 'import', body: { backup, mode: 'replace' } });
  assert.equal(r.status, 200);
  assert.equal(r.body.mode, 'replace');
  assert.equal(r.body.settingsAdopted, true);
  assert.deepEqual(r.body.articles, { added: 1, skipped: 0, renamed: 0 });
  assert.ok(r.body.backupPath, 'a safety copy path is returned');
  assert.equal(path.dirname(r.body.backupPath), dst.dir);
  assert.equal(await fs.readFile(r.body.backupPath, 'utf8'), rawBefore, 'raw old file preserved byte for byte');

  const state = await dst.api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles.length, 1);
  assert.equal(state.body.articles[0].title, '备份文章');
  assert.equal((await dst.api.handle({ method: 'GET', path: 'history' })).body.sessions.length, 1);

  const empty = await setup();
  const noFile = await empty.api.handle({ method: 'POST', path: 'import', body: { backup, mode: 'replace' } });
  assert.equal(noFile.status, 200);
  assert.equal(noFile.body.backupPath, null, 'nothing to save when no local state file exists');
  assert.equal((await empty.api.handle({ method: 'GET', path: 'state' })).body.articles.length, 1);
});

test('invalid backups are rejected without touching local state', async () => {
  const { api, dir, store } = await setup();
  await api.handle({ method: 'POST', path: 'add', body: { title: 'T', content: TEXT } });
  const before = await store.read();
  for (const bad of [
    null,
    {},
    { format: 'recite-backup', formatVersion: 2, data: { articles: [] } },
    { format: 'other', data: { articles: [] } },
    { articles: [{ title: '没有正文' }] },
    { articles: [], sessions: 'wrong' }
  ]) {
    const r = await api.handle({ method: 'POST', path: 'import', body: { backup: bad, mode: 'replace' } });
    assert.equal(r.status, 400, 'rejects ' + JSON.stringify(bad));
    assert.equal(r.body.error, 'Not a valid Recite backup');
  }
  const after = await store.read();
  assert.deepEqual(after, before);
  assert.equal((await fs.readdir(dir)).filter((f) => f.includes('.bak-')).length, 0, 'no safety copy for rejected input');
});

test('raw state.json can be imported as a backup too', async () => {
  const { api, store } = await setup();
  const rawState = {
    version: 1,
    settings: { intervals: [1, 2], firstReviewHours: 8, strictPunct: false, showBadge: true },
    articles: [{ id: 'raw-1', title: '手抄状态', content: TEXT }],
    sessions: []
  };
  const r = await api.handle({ method: 'POST', path: 'import', body: { backup: rawState, mode: 'merge' } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.articles, { added: 1, skipped: 0, renamed: 0 });
  const state = await api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.settings.intervals.join(', '), '8h, 24h, 2d');
  assert.equal(state.body.settings.firstReviewHours, undefined);
  assert.equal((await store.read()).version, 2);
  assert.equal(state.body.articles[0].title, '手抄状态');
});

test('legacy two-axis state migrates into one timeline without changing due times', async () => {
  const { store } = await setup();
  const dueAt = '2026-12-20T08:00:00.000Z';
  await store.write({
    version: 1,
    settings: {
      intervals: [1, 3, 7, 14],
      firstReviewHours: 6,
      strictPunct: true,
      showBadge: false
    },
    articles: [
      { id: 'legacy-0', title: '零档', content: '正文一。', stage: 0, intervalDays: 0.25, dueAt, reviewCount: 0 },
      { id: 'legacy-2', title: '二档', content: '正文二。', stage: 2, intervalDays: 7, dueAt: '2026-12-21T08:00:00.000Z', reviewCount: 2 }
    ],
    sessions: [
      { id: 'legacy-session', articleId: 'legacy-0', title: '零档', at: '2026-12-14T00:00:00.000Z', score: 80, stageBefore: 0, stageAfter: 0 }
    ]
  });
  const state = await store.read();
  assert.equal(state.version, 2);
  assert.deepEqual(state.settings.intervals, ['6h', '24h', '3d', '7d', '14d']);
  assert.equal(state.settings.firstReviewHours, undefined);
  assert.equal(state.settings.strictPunct, true);
  assert.equal(state.settings.showBadge, false);
  assert.equal(state.articles.find((a) => a.id === 'legacy-0').stage, 1);
  assert.equal(state.articles.find((a) => a.id === 'legacy-2').stage, 3);
  assert.equal(state.articles.find((a) => a.id === 'legacy-0').dueAt, dueAt, 'due time untouched');
  assert.equal(state.sessions[0].stageBefore, 1);
  assert.equal(state.sessions[0].stageAfter, 1);
});

test('default legacy state migrates to the unified default timeline', async () => {
  const { store } = await setup();
  await store.write({
    version: 1,
    settings: { intervals: [1, 2, 4, 7, 15, 30, 60, 120], firstReviewHours: 12, strictPunct: false, showBadge: true },
    articles: [{ id: 'a', title: 'A', content: '正文。', stage: 7, dueAt: '2026-12-20T00:00:00.000Z' }],
    sessions: []
  });
  const state = await store.read();
  assert.deepEqual(state.settings.intervals, ['12h', '24h', '2d', '4d', '7d', '15d', '30d', '60d', '120d']);
  assert.equal(state.articles[0].stage, 8);
});

test('seed-samples fills an empty library with six varied articles due after the configured hours', async () => {
  const { api } = await setup();
  const r = await api.handle({ method: 'POST', path: 'seed-samples', body: {} });
  assert.equal(r.status, 200);
  assert.equal(r.body.added, 6);
  assert.deepEqual(r.body.articles.map((a) => a.title), ['岳阳楼记', '陋室铭', '爱莲说', '春晓', 'If—', 'Sonnet 18']);

  const state = await api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles.length, 6);
  for (const a of state.body.articles) {
    const dueIn = new Date(a.dueAt).getTime() - Date.now();
    assert.ok(dueIn > 11.9 * 3600000 && dueIn <= 12 * 3600000, 'sample due in 12h, got ' + dueIn);
  }
  const full = await api.handle({ method: 'GET', path: 'article', query: q({ id: state.body.articles[0].id }) });
  assert.match(full.body.content, /先天下之忧而忧/);
});

test('seed-samples never touches a non-empty library and refuses duplicates', async () => {
  const { api, store } = await setup();
  const custom = await api.handle({ method: 'POST', path: 'add', body: { title: '我的文章', content: TEXT } });
  const conflict = await api.handle({ method: 'POST', path: 'seed-samples', body: {} });
  assert.equal(conflict.status, 409);
  assert.equal(conflict.body.error, 'Library is not empty');
  const state = await api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles.length, 1);
  assert.equal(state.body.articles[0].id, custom.body.article.id);
  assert.equal(state.body.articles[0].title, '我的文章');

  const empty = await setup();
  const [a, b] = await Promise.all([
    empty.api.handle({ method: 'POST', path: 'seed-samples', body: {} }),
    empty.api.handle({ method: 'POST', path: 'seed-samples', body: {} })
  ]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409], 'one concurrent seed wins');
  const after = await empty.store.read();
  assert.equal(after.articles.length, 6, 'the loser did not add a second copy');
  assert.equal((await store.read()).articles.length, 1);
});

test('corrupt state is preserved as a .corrupt copy and never overwritten silently', async () => {
  const { api, dir } = await setup();
  const statePath = path.join(dir, 'state.json');
  const broken = '{ "settings": { "intervals": [';
  await fs.writeFile(statePath, broken, 'utf8');

  const r = await api.handle({ method: 'POST', path: 'add', body: { title: 'T', content: TEXT } });
  assert.equal(r.status, 500);
  assert.equal(r.body.error, 'State file is corrupted');
  assert.equal(r.body.code, 'STATE_CORRUPT');
  assert.ok(r.body.preservedPath, 'the preserved path is reported');
  assert.equal(path.dirname(r.body.preservedPath), dir);
  assert.equal(await fs.readFile(r.body.preservedPath, 'utf8'), broken, 'raw corrupt bytes are kept');
  await assert.rejects(fs.readFile(statePath, 'utf8'), (err) => err.code === 'ENOENT', 'the bad file was moved, not left to be overwritten');
  assert.equal((await fs.readdir(dir)).filter((f) => f.includes('.corrupt-')).length, 1);
});

test('API rejects oversized articles, recall text and backups', async () => {
  const { api } = await setup();
  const huge = 'x'.repeat(MAX_ARTICLE_CHARS + 1);

  const badAdd = await api.handle({ method: 'POST', path: 'add', body: { title: 'T', content: huge } });
  assert.equal(badAdd.status, 400);
  assert.equal(badAdd.body.error, 'Article is too long');

  const added = await api.handle({ method: 'POST', path: 'add', body: { title: 'T', content: TEXT } });
  const id = added.body.article.id;
  const badUpdate = await api.handle({ method: 'POST', path: 'update', body: { id, content: huge } });
  assert.equal(badUpdate.status, 400);
  assert.equal(badUpdate.body.error, 'Article is too long');

  const badCheck = await api.handle({
    method: 'POST', path: 'check', body: { id, text: 'x'.repeat(MAX_RECALL_CHARS + 1) }
  });
  assert.equal(badCheck.status, 400);
  assert.equal(badCheck.body.error, 'Recall text is too long');

  const wrap = (payload) => ({ format: 'recite-backup', formatVersion: 1, data: payload });
  const badContent = await api.handle({
    method: 'POST', path: 'import', mode: 'merge',
    body: { backup: wrap({ settings: {}, articles: [{ id: 'a', title: 'T', content: huge }], sessions: [] }), mode: 'merge' }
  });
  assert.equal(badContent.status, 400);
  assert.equal(badContent.body.error, 'Backup exceeds limits');

  const many = Array.from({ length: MAX_ARTICLES + 1 }, (_, i) => ({ id: 'a' + i, title: 'T', content: 'x' }));
  const tooMany = await api.handle({
    method: 'POST', path: 'import',
    body: { backup: wrap({ settings: {}, articles: many, sessions: [] }), mode: 'merge' }
  });
  assert.equal(tooMany.status, 400);
  assert.equal(tooMany.body.error, 'Backup exceeds limits');

  const state = await api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles.length, 1, 'rejected requests leave local state untouched');
});

test('formula articles are self-marked without a score and never graded', async () => {
  const { api } = await setup();
  const bad = await api.handle({ method: 'POST', path: 'add', body: { title: 'Bad', content: '$x$', mode: 'video' } });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.error, 'Invalid article mode');

  const added = await api.handle({
    method: 'POST', path: 'add',
    body: { title: 'Euler', content: '$$e^{i\\pi} + 1 = 0$$', mode: 'formula' }
  });
  assert.equal(added.status, 200);
  assert.equal(added.body.article.mode, 'formula');
  const id = added.body.article.id;

  const textDefault = await api.handle({ method: 'POST', path: 'add', body: { title: 'Text', content: 'hello' } });
  assert.equal(textDefault.body.article.mode, 'text');

  const preview = await api.handle({ method: 'GET', path: 'article', query: { id } });
  assert.equal(preview.body.article.mode, 'formula');
  assert.equal(preview.body.content, '$$e^{i\\pi} + 1 = 0$$');

  const graded = await api.handle({ method: 'POST', path: 'check', body: { id, text: 'x' } });
  assert.equal(graded.status, 400);
  assert.equal(graded.body.error, 'Formula articles are marked as memorised, not graded');

  const skipped = await api.handle({ method: 'POST', path: 'skip', body: { id, durationSec: 5 } });
  assert.equal(skipped.status, 200);
  assert.equal(skipped.body.article.mode, 'formula');
  assert.equal(skipped.body.article.lastScore, null);
  assert.equal(skipped.body.article.reviewCount, 1);
  assert.equal(skipped.body.schedule.action, 'up');
  assert.equal(skipped.body.schedule.stage, 1);

  const state = await api.handle({ method: 'GET', path: 'state' });
  const formula = state.body.articles.find((a) => a.id === id);
  assert.equal(formula.lastScore, null);
  assert.equal(state.body.stats.avg, null, 'formula self-marks do not move the fit average');
  const history = await api.handle({ method: 'GET', path: 'history' });
  assert.equal(history.body.sessions[0].skipped, true);
  assert.equal(history.body.sessions[0].score, null);

  const updated = await api.handle({ method: 'POST', path: 'update', body: { id, mode: 'text' } });
  assert.equal(updated.body.article.mode, 'text');
  const invalid = await api.handle({ method: 'POST', path: 'update', body: { id, mode: 'audio' } });
  assert.equal(invalid.status, 400);
});

test('backup round-trip and merge preserve formula mode', async () => {
  const { api } = await setup();
  const added = await api.handle({
    method: 'POST', path: 'add',
    body: { title: 'Pythagoras', content: '$a^2 + b^2 = c^2$', mode: 'formula' }
  });
  assert.equal(added.body.article.mode, 'formula');
  const backup = await api.handle({ method: 'GET', path: 'backup' });
  assert.equal(backup.body.data.articles[0].mode, 'formula');

  const imported = await api.handle({ method: 'POST', path: 'import', body: { backup: backup.body, mode: 'merge' } });
  assert.equal(imported.status, 200);
  assert.equal(imported.body.articles.skipped, 1, 'same formula article merges idempotently');

  const modified = JSON.parse(JSON.stringify(backup.body));
  modified.data.articles[0].mode = 'text';
  const conflicted = await api.handle({ method: 'POST', path: 'import', body: { backup: modified, mode: 'merge' } });
  assert.equal(conflicted.status, 200);
  assert.equal(conflicted.body.articles.renamed, 1, 'a mode change is a real conflict');
  const state = await api.handle({ method: 'GET', path: 'state' });
  assert.deepEqual(state.body.articles.map((a) => a.mode).sort(), ['formula', 'text']);
});

test('editing content keeps progress by default, saves a revision, and can reset progress', async () => {
  const { api } = await setup();
  const added = await api.handle({ method: 'POST', path: 'add', body: { title: 'T', content: TEXT } });
  const id = added.body.article.id;
  const graded = await api.handle({ method: 'POST', path: 'check', body: { id, text: TEXT, durationSec: 10 } });
  assert.equal(graded.body.article.stage, 1);
  assert.equal(graded.body.article.reviewCount, 1);

  const kept = await api.handle({ method: 'POST', path: 'update', body: { id, content: TEXT + '补一句。' } });
  assert.equal(kept.status, 200);
  assert.equal(kept.body.article.stage, 1, 'keeping progress leaves the rung alone');
  assert.equal(kept.body.article.reviewCount, 1);

  const detail = await api.handle({ method: 'GET', path: 'article', query: q({ id }) });
  assert.equal(detail.body.content, TEXT + '补一句。');
  assert.equal(detail.body.revisions.length, 1);
  assert.equal(detail.body.revisions[0].mode, 'text');
  assert.equal(detail.body.revisions[0].chars, Array.from(TEXT.replace(/\s+/g, '')).length);
  assert.equal(detail.body.revisions[0].content, undefined, 'list metadata omits full content');
  const revisionId = detail.body.revisions[0].id;
  const revision = await api.handle({ method: 'GET', path: 'revision', query: q({ articleId: id, revisionId }) });
  assert.equal(revision.status, 200);
  assert.equal(revision.body.revision.content, TEXT);
  assert.equal(revision.body.revision.mode, 'text');
  const missing = await api.handle({ method: 'GET', path: 'revision', query: q({ articleId: id, revisionId: 'nope' }) });
  assert.equal(missing.status, 404);

  const renamed = await api.handle({ method: 'POST', path: 'update', body: { id, title: 'T2', tags: ['x'] } });
  assert.equal(renamed.body.article.title, 'T2');
  const afterRename = await api.handle({ method: 'GET', path: 'article', query: q({ id }) });
  assert.equal(afterRename.body.revisions.length, 1, 'title/tag-only edits add no content revision');

  const reset = await api.handle({
    method: 'POST', path: 'update',
    body: { id, content: TEXT + '再改一次。', resetProgress: true }
  });
  assert.equal(reset.status, 200);
  assert.equal(reset.body.article.stage, 0);
  assert.equal(reset.body.article.reviewCount, 0);
  assert.equal(reset.body.article.lastScore, null);
  assert.equal(reset.body.article.lastReviewAt, null);
  const dueIn = new Date(reset.body.article.dueAt).getTime() - Date.now();
  assert.ok(dueIn > 11.9 * 3600000 && dueIn <= 12 * 3600000, 'reset schedules the first interval from now');
  const history = await api.handle({ method: 'GET', path: 'history' });
  assert.equal(history.body.sessions.length, 1, 'history survives a progress reset');

  const afterReset = await api.handle({ method: 'GET', path: 'article', query: q({ id }) });
  assert.equal(afterReset.body.revisions.length, 2);
  assert.equal(afterReset.body.revisions[0].chars, Array.from((TEXT + '补一句。').replace(/\s+/g, '')).length);
});

test('revision history is capped at ten entries and preserves the previous mode', async () => {
  const { api } = await setup();
  const added = await api.handle({ method: 'POST', path: 'add', body: { title: 'T', content: 'v0' } });
  const id = added.body.article.id;
  for (let i = 1; i <= 11; i += 1) {
    await api.handle({ method: 'POST', path: 'update', body: { id, content: 'v' + i } });
  }
  const changedMode = await api.handle({
    method: 'POST', path: 'update',
    body: { id, content: '$$x^2$$', mode: 'formula', resetProgress: true }
  });
  assert.equal(changedMode.status, 200);
  const detail = await api.handle({ method: 'GET', path: 'article', query: q({ id }) });
  assert.equal(detail.body.revisions.length, 10, 'only the ten most recent previous versions are kept');
  assert.equal(detail.body.revisions[0].mode, 'text', 'the snapshot captures the old mode');
  assert.equal(detail.body.revisions[0].chars, 3, 'snapshot is the version being replaced (v11)');
});

test('backup and merge keep content revisions', async () => {
  const { api } = await setup();
  const added = await api.handle({ method: 'POST', path: 'add', body: { title: 'T', content: TEXT } });
  const id = added.body.article.id;
  await api.handle({ method: 'POST', path: 'update', body: { id, content: TEXT + '续。' } });
  await api.handle({ method: 'POST', path: 'update', body: { id, content: TEXT + '续。又续。' } });
  const backup = await api.handle({ method: 'GET', path: 'backup' });
  assert.equal(backup.body.data.articles[0].revisions.length, 2);
  assert.equal(backup.body.data.articles[0].revisions[0].content, TEXT + '续。');

  const dst = await setup();
  const imported = await dst.api.handle({ method: 'POST', path: 'import', body: { backup: backup.body, mode: 'merge' } });
  assert.equal(imported.status, 200);
  const state = await dst.api.handle({ method: 'GET', path: 'state' });
  const importedArticle = state.body.articles[0];
  const detail = await dst.api.handle({ method: 'GET', path: 'article', query: q({ id: importedArticle.id }) });
  assert.equal(detail.body.revisions.length, 2);
  const rev = await dst.api.handle({ method: 'GET', path: 'revision', query: q({ articleId: importedArticle.id, revisionId: detail.body.revisions[0].id }) });
  assert.equal(rev.body.revision.content, TEXT + '续。');

  const bad = JSON.parse(JSON.stringify(backup.body));
  bad.data.articles[0].revisions = Array.from({ length: 11 }, () => ({ content: 'x', mode: 'text', createdAt: new Date().toISOString() }));
  const rejected = await dst.api.handle({ method: 'POST', path: 'import', body: { backup: bad, mode: 'merge' } });
  assert.equal(rejected.status, 400);
  assert.equal(rejected.body.error, 'Not a valid Recite backup');
});

test('formula self-ratings map to up, stay and reset without producing a score', async () => {
  const { api } = await setup();
  const added = await api.handle({
    method: 'POST', path: 'add',
    body: { title: 'Euler', content: '$$e^{i\\pi} + 1 = 0$$', mode: 'formula' }
  });
  const id = added.body.article.id;

  const known = await api.handle({ method: 'POST', path: 'skip', body: { id, rating: 'known' } });
  assert.equal(known.status, 200);
  assert.equal(known.body.rating, 'known');
  assert.equal(known.body.schedule.action, 'up');
  assert.equal(known.body.schedule.stage, 1);
  assert.equal(known.body.article.lastRating, 'known');
  assert.equal(known.body.article.lastScore, null);

  const fuzzy = await api.handle({ method: 'POST', path: 'skip', body: { id, rating: 'fuzzy' } });
  assert.equal(fuzzy.status, 200);
  assert.equal(fuzzy.body.rating, 'fuzzy');
  assert.equal(fuzzy.body.schedule.action, 'stay');
  assert.equal(fuzzy.body.schedule.stage, 1, 'fuzzy stays on the same rung');
  assert.equal(fuzzy.body.article.lastRating, 'fuzzy');
  assert.equal(fuzzy.body.article.lastScore, null);

  const unknown = await api.handle({ method: 'POST', path: 'skip', body: { id, rating: 'unknown' } });
  assert.equal(unknown.status, 200);
  assert.equal(unknown.body.rating, 'unknown');
  assert.equal(unknown.body.schedule.action, 'reset');
  assert.equal(unknown.body.schedule.stage, 0, 'not yet returns to the first rung');
  assert.equal(unknown.body.article.lastRating, 'unknown');
  assert.equal(unknown.body.article.lastScore, null);
  assert.equal(unknown.body.article.reviewCount, 3);
  const dueIn = new Date(unknown.body.article.dueAt).getTime() - Date.now();
  assert.ok(dueIn > 5.9 * 3600000 && dueIn <= 6 * 3600000, 'unknown uses the 6h reset delay');

  const invalid = await api.handle({ method: 'POST', path: 'skip', body: { id, rating: 'maybe' } });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.error, 'Invalid formula rating');
  const state = await api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles[0].reviewCount, 3, 'a rejected rating changes nothing');
  assert.equal(state.body.stats.avg, null);
  const history = await api.handle({ method: 'GET', path: 'history' });
  assert.deepEqual(history.body.sessions.map((s) => s.rating), ['unknown', 'fuzzy', 'known']);
  assert.ok(history.body.sessions.every((s) => s.skipped === true && s.score === null));
  const backup = await api.handle({ method: 'GET', path: 'backup' });
  assert.equal(backup.body.data.articles[0].lastRating, 'unknown');
  assert.deepEqual(backup.body.data.sessions.map((s) => s.rating), ['unknown', 'fuzzy', 'known']);
});

test('unsent drafts live in drafts.json, survive reloads, turn stale after content edits and clear after grading', async () => {
  const { api, store, dir } = await setup();
  const added = await api.handle({ method: 'POST', path: 'add', body: { title: 'Draft', content: TEXT } });
  const id = added.body.article.id;
  assert.equal((await api.handle({ method: 'GET', path: 'article', query: q({ id }) })).body.draft, null);

  const saved = await api.handle({ method: 'POST', path: 'draft', body: { articleId: id, text: '半段草稿', elapsedSec: 42 } });
  assert.equal(saved.status, 200);
  assert.ok(saved.body.draft.savedAt);
  const detail = await api.handle({ method: 'GET', path: 'article', query: q({ id }) });
  assert.equal(detail.body.draft.text, '半段草稿');
  assert.equal(detail.body.draft.elapsedSec, 42);
  assert.equal(detail.body.draftStale, false);

  const rawState = await fs.readFile(path.join(dir, 'state.json'), 'utf8');
  assert.ok(!rawState.includes('半段草稿'), 'drafts are not written into state.json');
  const rawDrafts = await fs.readFile(path.join(dir, 'drafts.json'), 'utf8');
  assert.ok(rawDrafts.includes('半段草稿'));

  const secondApi = createApi({ store, statePath: path.join(dir, 'state.json') });
  const fromDisk = await secondApi.handle({ method: 'GET', path: 'article', query: q({ id }) });
  assert.equal(fromDisk.body.draft.text, '半段草稿', 'a fresh API instance sees the same draft');
  const direct = await api.handle({ method: 'GET', path: 'draft', query: q({ articleId: id }) });
  assert.equal(direct.body.draft.text, '半段草稿');

  await api.handle({ method: 'POST', path: 'update', body: { id, title: 'Renamed' } });
  const titleOnly = await api.handle({ method: 'GET', path: 'article', query: q({ id }) });
  assert.equal(titleOnly.body.draftStale, false, 'title-only edits do not invalidate a draft');
  await api.handle({ method: 'POST', path: 'update', body: { id, content: TEXT + '新内容' } });
  const stale = await api.handle({ method: 'GET', path: 'article', query: q({ id }) });
  assert.equal(stale.body.draftStale, true, 'a content edit marks the old draft stale');
  assert.equal(stale.body.draft.text, '半段草稿');

  await api.handle({ method: 'POST', path: 'draft', body: { articleId: id, text: '   ' } });
  assert.equal((await api.handle({ method: 'GET', path: 'article', query: q({ id }) })).body.draft, null);

  await api.handle({ method: 'POST', path: 'draft', body: { articleId: id, text: 'another try' } });
  await api.handle({ method: 'POST', path: 'check', body: { id, text: TEXT } });
  assert.equal((await api.handle({ method: 'GET', path: 'article', query: q({ id }) })).body.draft, null, 'grading clears the draft');

  await api.handle({ method: 'POST', path: 'draft', body: { articleId: id, text: 'before skip' } });
  await api.handle({ method: 'POST', path: 'skip', body: { id, rating: 'fuzzy' } });
  assert.equal((await api.handle({ method: 'GET', path: 'article', query: q({ id }) })).body.draft, null, 'self-rating clears the draft');

  const missing = await api.handle({ method: 'POST', path: 'draft', body: { articleId: 'nope', text: 'x' } });
  assert.equal(missing.status, 404);
  const huge = await api.handle({ method: 'POST', path: 'draft', body: { articleId: id, text: 'x'.repeat(MAX_RECALL_CHARS + 1) } });
  assert.equal(huge.status, 400);
});

test('graded attempts store missed clauses and analytics summarises forecast, trends and weak clauses', async () => {
  const { api, store } = await setup();
  const a = await api.handle({ method: 'POST', path: 'add', body: { title: 'A', content: TEXT } });
  const b = await api.handle({ method: 'POST', path: 'add', body: { title: 'B', content: 'Hello world. This is another text.' } });
  const idA = a.body.article.id;
  const idB = b.body.article.id;
  const missed = TEXT.replace('前人之述备矣', '');
  await api.handle({ method: 'POST', path: 'check', body: { id: idA, text: missed } });
  await api.handle({ method: 'POST', path: 'check', body: { id: idA, text: missed } });
  await api.handle({ method: 'POST', path: 'check', body: { id: idB, text: 'Hello world. This is another text.' } });
  await store.mutate((data) => {
    data.articles.find((x) => x.id === idA).dueAt = new Date(Date.now() - 3600000).toISOString();
    data.articles.find((x) => x.id === idB).dueAt = new Date(Date.now() + 2 * 86400000).toISOString();
  });

  const raw = await store.read();
  const gradedSession = raw.sessions.find((s) => s.articleId === idA && !s.skipped);
  assert.equal(gradedSession.mode, 'text');
  assert.ok(gradedSession.missing.length >= 1);
  assert.ok(gradedSession.missing.some((m) => m.text.includes('前人之述备矣')));

  const analytics = (await api.handle({ method: 'GET', path: 'analytics' })).body;
  assert.equal(analytics.forecast.length, 7);
  assert.ok(analytics.forecast.reduce((sum, d) => sum + d.count, 0) >= 2);
  assert.ok(analytics.forecast[0].count >= 1);
  assert.ok(analytics.overdue >= 1);
  assert.equal(analytics.week.days.length, 7);
  assert.equal(analytics.week.total, 3);
  assert.ok(analytics.week.avg != null && analytics.week.avg >= 0 && analytics.week.avg <= 100);
  const rowA = analytics.articles.find((x) => x.id === idA);
  assert.equal(rowA.sessions, 2);
  assert.equal(rowA.graded, 2);
  assert.equal(rowA.trend.length, 2);
  assert.ok(rowA.trend.every((t) => typeof t.score === 'number'));
  assert.equal(rowA.articleTitle, undefined);
  assert.equal(analytics.weakClauses[0].text, '前人之述备矣');
  assert.equal(analytics.weakClauses[0].count, 2);
  assert.equal(analytics.weakClauses[0].articleTitle, 'A');

  const filteredA = await api.handle({ method: 'GET', path: 'history', query: { articleId: idA, limit: '10' } });
  assert.equal(filteredA.body.sessions.length, 2);
  assert.ok(filteredA.body.sessions.every((s) => s.articleId === idA));
  assert.ok(filteredA.body.sessions.every((s) => s.missing === undefined && s.missingCount >= 0));
  const recent = await api.handle({ method: 'GET', path: 'history', query: { days: '1', mode: 'text', limit: '10' } });
  assert.equal(recent.body.sessions.length, 3);
  const formulaNone = await api.handle({ method: 'GET', path: 'history', query: { mode: 'formula', limit: '10' } });
  assert.equal(formulaNone.body.sessions.length, 0);
});

test('trash, restore, purge and batch tag/trash keep history and drafts consistent', async () => {
  const { api, store } = await setup();
  const a = await api.handle({ method: 'POST', path: 'add', body: { title: 'A', content: TEXT, tags: ['旧'] } });
  const b = await api.handle({ method: 'POST', path: 'add', body: { title: 'B', content: TEXT } });
  const idA = a.body.article.id;
  const idB = b.body.article.id;
  await api.handle({ method: 'POST', path: 'check', body: { id: idA, text: TEXT } });
  await api.handle({ method: 'POST', path: 'draft', body: { articleId: idA, text: '草稿' } });

  const removed = await api.handle({ method: 'POST', path: 'remove', body: { id: idA } });
  assert.equal(removed.status, 200);
  assert.equal(removed.body.trashed, true);
  let state = (await api.handle({ method: 'GET', path: 'state' })).body;
  assert.deepEqual(state.articles.map((x) => x.id), [idB]);
  assert.equal(state.trash.length, 1);
  assert.equal(state.trash[0].id, idA);
  assert.equal(state.stats.total, 1);
  assert.equal((await api.handle({ method: 'GET', path: 'article', query: { id: idA } })).status, 404);
  assert.equal((await api.handle({ method: 'POST', path: 'update', body: { id: idA, title: 'x' } })).status, 400);
  assert.equal((await api.handle({ method: 'GET', path: 'history' })).body.sessions.length, 1, 'history survives trashing');

  await api.handle({ method: 'POST', path: 'restore', body: { id: idA } });
  const restoredDetail = (await api.handle({ method: 'GET', path: 'article', query: { id: idA } })).body;
  assert.equal(restoredDetail.article.deletedAt, null);
  assert.equal(restoredDetail.draft, null, 'trashing cleared the draft');
  state = (await api.handle({ method: 'GET', path: 'state' })).body;
  assert.equal(state.articles.length, 2);
  assert.equal(state.trash.length, 0);

  const tagged = await api.handle({ method: 'POST', path: 'batch', body: { action: 'tag', ids: [idA, idB], add: ['新', '重点'], remove: ['旧'] } });
  assert.equal(tagged.status, 200);
  assert.equal(tagged.body.changed, 2);
  state = (await api.handle({ method: 'GET', path: 'state' })).body;
  assert.deepEqual(state.articles.find((x) => x.id === idA).tags, ['新', '重点']);
  assert.deepEqual(state.articles.find((x) => x.id === idB).tags, ['新', '重点']);

  const trashed = await api.handle({ method: 'POST', path: 'batch', body: { action: 'trash', ids: [idA, idB] } });
  assert.equal(trashed.body.changed, 2);
  state = (await api.handle({ method: 'GET', path: 'state' })).body;
  assert.equal(state.articles.length, 0);
  assert.equal(state.trash.length, 2);
  await api.handle({ method: 'POST', path: 'batch', body: { action: 'restore', ids: [idA] } });
  state = (await api.handle({ method: 'GET', path: 'state' })).body;
  assert.equal(state.articles.length, 1);
  assert.equal(state.trash.length, 1);

  const wrongPurge = await api.handle({ method: 'POST', path: 'purge', body: { id: idA } });
  assert.equal(wrongPurge.status, 404);
  const purged = await api.handle({ method: 'POST', path: 'purge-trash', body: {} });
  assert.equal(purged.body.purged, 1);
  state = (await api.handle({ method: 'GET', path: 'state' })).body;
  assert.equal(state.articles.length, 1);
  assert.equal(state.trash.length, 0);
  const raw = await store.read();
  assert.ok(!raw.articles.some((x) => x.id === idB));
});
