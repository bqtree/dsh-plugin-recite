/**
 * UI coverage: mounts the real Client components in jsdom against the real
 * HTTP API logic (fetch routed in-process), then drives every screen.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const here = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_SOURCE = readFileSync(path.join(here, '..', 'client.js'), 'utf8');
const TEXT = '庆历四年春，滕子京谪守巴陵郡。越明年，政通人和，百废具兴，乃重修岳阳楼，增其旧制，刻唐贤今人诗赋于其上，属予作文以记之。\n\n予观夫巴陵胜状，在洞庭一湖。衔远山，吞长江，浩浩汤汤，横无际涯；朝晖夕阴，气象万千。此则岳阳楼之大观也，前人之述备矣。';

/* One DOM for the whole file: React DOM reads the globals, so they must exist
 * before react-dom is imported. */
const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true
});
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.HTMLElement = window.HTMLElement;
globalThis.HTMLInputElement = window.HTMLInputElement;
globalThis.HTMLTextAreaElement = window.HTMLTextAreaElement;
globalThis.Element = window.Element;
globalThis.Node = window.Node;
globalThis.getComputedStyle = window.getComputedStyle.bind(window);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
window.confirm = () => true;
window.alert = () => {};

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { act } = await import('react-dom/test-utils');

const { Store, defaults } = await import('../lib/store.js');
const { createApi } = await import('../lib/api.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, ms = 3000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { if (fn()) return true; } catch { /* keep polling */ }
    await sleep(25);
  }
  return false;
}

async function makeWorld(seed, options = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'recite-ui-'));
  const store = new Store(path.join(dir, 'state.json'));
  await store.write(defaults());
  const api = createApi({ store, statePath: path.join(dir, 'state.json') });
  if (seed) await seed(api, store);

  const listeners = new Map();
  const locale = options.noLocale ? null : {
    active: options.locale || 'zh',
    dicts: {},
    register(ns, id, dict) { this.dicts[id] = dict; },
    getLocale() { return { active: this.active, locales: [{ id: 'zh' }, { id: 'en' }], revision: 0 }; }
  };
  const theme = {
    scheme: options.scheme || 'light',
    getTheme() {
      return {
        preference: this.scheme,
        active: { id: this.scheme, colorScheme: this.scheme },
        themes: [],
        fontSizes: {},
        fontFamilies: {},
        revision: 0
      };
    }
  };

  let definition = null;
  window.__ModuleLoader__ = { load(def) { definition = def; } };

  let failMode = false;
  const mockFetch = async (url, init = {}) => {
    if (failMode) return new Response(JSON.stringify({ error: 'boom' }), { status: 500 });
    const u = new URL(String(url), 'http://localhost');
    const route = u.pathname.replace(/^\/recite\/api\/?/, '');
    const method = String(init.method || 'GET').toUpperCase();
    const body = init.body ? JSON.parse(String(init.body)) : {};
    const query = {};
    u.searchParams.forEach((v, k) => { query[k] = v; });
    const result = await api.handle({ method, path: route, body, query });
    return new Response(JSON.stringify(result.body), {
      status: result.status,
      headers: { 'content-type': 'application/json' }
    });
  };

  const fakeRequire = (name) => {
    if (name === 'react') return React;
    if (name === 'styles') return { insert: () => () => {} };
    throw new Error('unexpected module ' + name);
  };

  const run = new Function('window', 'document', 'require', 'fetch', 'Intl', 'setInterval', 'clearInterval', 'setTimeout', 'console', CLIENT_SOURCE);
  // No real timers: the first poll still runs, and the process can exit cleanly.
  run(window, window.document, fakeRequire, mockFetch, Intl, () => 0, () => {}, setTimeout, console);

  assert.ok(definition, 'client module registers itself');
  const plugin = definition.factory(fakeRequire);

  const registered = [];
  const panels = [];
  const navLabels = [];
  const ctx = {
    get(name) {
      if (name === 'locale') return locale;
      if (name === 'theme') return theme;
      if (name === 'styles') return null;
      if (name === 'layout') return { selectPanel: (id) => panels.push(id) };
      return null;
    },
    effect(fn) { const d = fn(); return typeof d === 'function' ? d : () => {}; },
    on(name, fn) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(fn);
      return () => { listeners.get(name).delete(fn); };
    },
    slots: {
      inject(name, cb) { cb(); },
      register(def, Comp) {
        if (def.name === 'sidebar.panellist') navLabels.push(def.label);
        registered.push({ slot: def.name, key: def.key || def.id, Comp });
        return () => {};
      }
    }
  };
  plugin.apply(ctx);

  const pageReg = registered.find((r) => r.slot === 'main' && r.key === 'recite');
  const navReg = registered.find((r) => r.slot === 'sidebar.panellist' && r.key === 'recite');
  assert.ok(pageReg && navReg, 'main page and sidebar icon registered');

  return {
    store, api, dir, panels, navLabels, locale, theme, plugin,
    Page: pageReg.Comp,
    NavIcon: navReg.Comp,
    setFail(value) { failMode = value; },
    setLocale(id) {
      locale.active = id;
      const snap = locale.getLocale();
      (listeners.get('locale/change') || []).forEach((fn) => fn(snap));
    }
  };
}

function mount(world, Comp, props = {}) {
  const container = window.document.createElement('div');
  window.document.body.appendChild(container);
  const root = createRoot(container);
  act(() => { root.render(React.createElement(Comp, props)); });
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    }
  };
}

function click(el) {
  act(() => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
}

function setValue(el, value) {
  const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
  act(() => { el.dispatchEvent(new window.Event('input', { bubbles: true })); });
}

function setSelect(el, value) {
  Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(el, value);
  act(() => { el.dispatchEvent(new window.Event('change', { bubbles: true })); });
}

async function waitForDraft(world, articleId) {
  const end = Date.now() + 3000;
  while (Date.now() < end) {
    const r = await world.api.handle({ method: 'GET', path: 'draft', query: { articleId } });
    if (r.body && r.body.draft) return r.body.draft;
    await sleep(40);
  }
  return null;
}

function buttonByText(container, text) {
  return Array.from(container.querySelectorAll('button')).find((b) => b.textContent.includes(text));
}

async function seedDue(world, title = '岳阳楼记', content = TEXT) {
  const added = await world.api.handle({ method: 'POST', path: 'add', body: { title, content } });
  await world.store.mutate((data) => {
    data.articles[0].dueAt = new Date(Date.now() - 3600000).toISOString();
  });
  return added.body.article;
}

test('Today renders the three stats and the due list', async () => {
  const world = await makeWorld();
  await seedDue(world);
  const { container, unmount } = mount(world, world.Page);
  assert.ok(await waitFor(() => container.querySelector('.rc-tile')), 'stats render');
  assert.equal(container.querySelectorAll('.rc-tile').length, 3);
  assert.ok(container.textContent.includes('今日已默写'));
  assert.ok(!container.textContent.includes('连续打卡'));
  assert.ok(await waitFor(() => container.textContent.includes('岳阳楼记')));
  assert.ok(container.textContent.includes('现在该默写'));
  assert.ok(buttonByText(container, '开始默写'));
  assert.equal(container.querySelectorAll('.rc-item.over').length, 1);
  unmount();
});

test('Sidebar row label carries the due count', async () => {
  const world = await makeWorld(async (api, store) => {
    await api.handle({ method: 'POST', path: 'add', body: { title: '岳阳楼记', content: TEXT } });
    await store.mutate((data) => { data.articles[0].dueAt = new Date(Date.now() - 3600000).toISOString(); });
  });
  assert.ok(await waitFor(() => world.navLabels.some((l) => typeof l === 'string' && /·\s*1$/.test(l))), 'label updated to a count: ' + JSON.stringify(world.navLabels));
  const { container, unmount } = mount(world, world.NavIcon, { size: 18, active: false });
  assert.ok(await waitFor(() => container.querySelector('svg')));
  assert.ok(await waitFor(() => container.querySelector('.rc-dot')), 'due dot appears');
  unmount();
});

test('Recall flow: start, write, submit, report', async () => {
  const world = await makeWorld();
  await seedDue(world);

  const { container, unmount } = mount(world, world.Page);
  assert.ok(await waitFor(() => buttonByText(container, '开始默写')));
  click(buttonByText(container, '开始默写'));
  assert.ok(await waitFor(() => container.querySelector('textarea.rc-write')), 'practice opens');

  const typed = TEXT.replace('前人之述备矣', '');
  setValue(container.querySelector('textarea.rc-write'), typed);
  assert.ok(await waitFor(() => container.textContent.includes('已写')));
  click(buttonByText(container, '提交检查'));

  assert.ok(await waitFor(() => container.querySelector('.rc-score')), 'report opens');
  assert.ok(container.querySelector('.rc-score .num').textContent.includes('%'));
  ['字符拟合', '用词贴合', '句子召回', '分句覆盖'].forEach((label) => {
    assert.ok(container.textContent.includes(label), label + ' metric');
  });
  assert.ok(container.textContent.includes('前人之述备矣'), 'missed clause listed');
  assert.ok(container.textContent.includes('下次复习'));
  assert.equal(container.querySelectorAll('.rc-pane').length, 2, 'diff panes');
  assert.ok(await waitFor(() => world.navLabels.some((l) => typeof l === 'string' && /·\s*1$/.test(l))), 'badge showed the due count');
  assert.ok(await waitFor(() => world.navLabels[world.navLabels.length - 1] === '默写'), 'badge cleared right after the recall');
  unmount();
});

test('Practice previews the text and the skip button marks it known', async () => {
  const world = await makeWorld();
  await seedDue(world);
  const { container, unmount } = mount(world, world.Page);
  assert.ok(await waitFor(() => buttonByText(container, '开始默写')));
  click(buttonByText(container, '开始默写'));
  assert.ok(await waitFor(() => container.querySelector('textarea.rc-write')));
  const placeholder = container.querySelector('textarea.rc-write').getAttribute('placeholder');
  assert.ok(String(placeholder).startsWith('庆历四年春'), 'placeholder previews the article: ' + placeholder);
  assert.ok(buttonByText(container, '我已熟记'), 'skip button exists');

  click(buttonByText(container, '我已熟记'));
  assert.ok(await waitFor(() => buttonByText(container, '确认熟记')), 'inline confirm appears');
  click(buttonByText(container, '确认熟记'));
  assert.ok(await waitFor(() => !container.querySelector('textarea.rc-write')), 'practice closes');
  assert.ok(await waitFor(() => container.textContent.includes('已标记熟记')), 'notice shown');
  const history = await world.api.handle({ method: 'GET', path: 'history' });
  assert.equal(history.body.sessions[0].skipped, true);
  assert.ok(await waitFor(() => world.navLabels[world.navLabels.length - 1] === '默写'), 'badge cleared');
  unmount();
});

test('Practice hint keeps the words of an English article apart', async () => {
  const world = await makeWorld();
  await seedDue(world, 'If—', 'If you can keep your head when all about you\n  Are losing theirs and blaming it on you,');
  const { container, unmount } = mount(world, world.Page);
  assert.ok(await waitFor(() => buttonByText(container, '开始默写')));
  click(buttonByText(container, '开始默写'));
  assert.ok(await waitFor(() => container.querySelector('textarea.rc-write')));
  const placeholder = container.querySelector('textarea.rc-write').getAttribute('placeholder');
  assert.equal(placeholder, 'If you can keep…');
  unmount();
});

test('Library: add, edit and delete an article', async () => {
  const world = await makeWorld();
  const { container, unmount } = mount(world, world.Page);
  click(buttonByText(container, '文章库'));
  assert.ok(await waitFor(() => buttonByText(container, '新增文章')));

  click(buttonByText(container, '新增文章'));
  assert.ok(await waitFor(() => container.querySelector('.rc-form')));
  const inputs = container.querySelectorAll('.rc-form .rc-input');
  setValue(inputs[0], '新文章');
  setValue(container.querySelector('.rc-form .rc-textarea'), TEXT);
  click(buttonByText(container, '添加'));

  assert.ok(await waitFor(() => container.textContent.includes('新文章') && !container.querySelector('.rc-form')), 'row added');

  const row = Array.from(container.querySelectorAll('.rc-item')).find((r) => r.textContent.includes('新文章'));
  click(buttonByText(row, '编辑'));
  assert.ok(await waitFor(() => container.querySelector('.rc-form')));
  setValue(container.querySelectorAll('.rc-form .rc-input')[0], '改过的文章');
  click(buttonByText(container, '保存修改'));
  assert.ok(await waitFor(() => container.textContent.includes('改过的文章')));

  const row2 = Array.from(container.querySelectorAll('.rc-item')).find((r) => r.textContent.includes('改过的文章'));
  click(buttonByText(row2, '删除'));
  assert.ok(await waitFor(() => buttonByText(container, '确认删除')));
  click(buttonByText(container, '确认删除'));
  assert.ok(await waitFor(() => !container.textContent.includes('改过的文章')), 'row removed');
  const state = await world.api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles.length, 0);
  unmount();
});

test('Editing a lower library row scrolls its form into view', async () => {
  const content = 'Many see friendships as a comfort blanket.';
  const world = await makeWorld(async (api) => {
    for (let i = 0; i < 39; i += 1) {
      await api.handle({ method: 'POST', path: 'add', body: { title: 'Article ' + i, content } });
    }
    await api.handle({ method: 'POST', path: 'add', body: { title: 'CET-6范文1', content } });
  });
  const { container, unmount } = mount(world, world.Page);
  click(buttonByText(container, '文章库'));
  assert.ok(await waitFor(() => container.querySelectorAll('.rc-item').length === 40), 'full library renders');
  const row = Array.from(container.querySelectorAll('.rc-item')).find((r) => r.textContent.includes('CET-6范文1'));
  assert.ok(row, 'target row exists');

  const calls = [];
  const proto = window.HTMLElement.prototype;
  const original = proto.scrollIntoView;
  proto.scrollIntoView = function scrollIntoViewStub(options) { calls.push({ el: this, options }); };
  try {
    click(buttonByText(row, '编辑'));
    assert.ok(await waitFor(() => container.querySelector('.rc-form')), 'edit form opens');
    const form = container.querySelector('.rc-form');
    assert.equal(form.querySelector('.rc-textarea').value, content, 'full article content is loaded');
    assert.ok(
      calls.some((call) => call.el === form && call.options && call.options.block === 'start'),
      'the opened edit form is scrolled into view'
    );
  } finally {
    if (original === undefined) delete proto.scrollIntoView;
    else proto.scrollIntoView = original;
    unmount();
  }
});

test('History lists a graded attempt', async () => {
  const world = await makeWorld();
  const added = await world.api.handle({ method: 'POST', path: 'add', body: { title: '岳阳楼记', content: TEXT } });
  await world.api.handle({ method: 'POST', path: 'check', body: { id: added.body.article.id, text: TEXT, durationSec: 42 } });

  const { container, unmount } = mount(world, world.Page);
  click(buttonByText(container, '记录'));
  assert.ok(await waitFor(() => container.querySelector('.rc-table')));
  assert.ok(container.textContent.includes('岳阳楼记'));
  assert.ok(container.textContent.includes('100%'));
  unmount();
});

test('Settings saves the unified schedule and badge', async () => {
  const world = await makeWorld();
  const { container, unmount } = mount(world, world.Page);
  click(buttonByText(container, '设置'));
  assert.ok(await waitFor(() => container.querySelectorAll('.rc-setting').length >= 2));
  const inputs = container.querySelectorAll('.rc-setting .rc-input');
  setValue(inputs[0], '6h, 12h, 1d, 3d, 7d');
  const checks = container.querySelectorAll('.rc-check input');
  click(checks[1]);
  click(buttonByText(container, '保存设置'));
  await sleep(120);
  const state = await world.api.handle({ method: 'GET', path: 'state' });
  assert.deepEqual(state.body.settings.intervals, ['6h', '12h', '1d', '3d', '7d']);
  assert.equal(state.body.settings.showBadge, false);
  unmount();
});

test('Back to chat asks the layout service for the conversation panel', async () => {
  const world = await makeWorld();
  const { container, unmount } = mount(world, world.Page);
  assert.ok(await waitFor(() => buttonByText(container, '返回对话')));
  click(buttonByText(container, '返回对话'));
  assert.deepEqual(world.panels, ['conversation']);
  unmount();
});

test('Empty library offers the first-article entry point', async () => {
  const world = await makeWorld();
  const { container, unmount } = mount(world, world.Page);
  click(buttonByText(container, '文章库'));
  assert.ok(await waitFor(() => container.textContent.includes('文章库还是空的')));
  assert.ok(buttonByText(container, '添加第一篇'));
  unmount();
});

test('A failing API surfaces an error banner', async () => {
  const world = await makeWorld();
  world.setFail(true);
  const { container, unmount } = mount(world, world.Page);
  assert.ok(await waitFor(() => container.querySelector('.rc-err')), 'error banner appears');
  assert.ok(container.textContent.includes('读取数据失败'));
  unmount();
});

test('All eight locale dictionaries carry the same keys and placeholders', async () => {
  const world = await makeWorld();
  const locales = world.plugin.locales;
  const ids = Object.keys(locales).sort();
  assert.deepEqual(ids, ['de', 'en', 'es', 'fr', 'ja', 'pt', 'ru', 'zh']);
  const baseKeys = Object.keys(locales.zh).sort();
  for (const id of ids) {
    assert.deepEqual(Object.keys(locales[id]).sort(), baseKeys, 'keys of ' + id);
    for (const key of baseKeys) {
      const placeholders = (value) => (String(value).match(/\{\w+\}/g) || []).sort().join(',');
      assert.equal(placeholders(locales[id][key]), placeholders(locales.zh[key]), id + ' placeholder ' + key);
    }
    assert.equal(world.locale.dicts[id], locales[id], 'dictionary registered with the locale service: ' + id);
  }
});

test('The UI follows the host locale, including a live switch', async () => {
  const world = await makeWorld(null, { locale: 'en' });
  const { container, unmount } = mount(world, world.Page);
  assert.ok(await waitFor(() => container.textContent.includes('Done today')), 'English tiles render');
  assert.ok(container.textContent.includes('Due now'));
  assert.ok(buttonByText(container, 'Library'));

  world.setLocale('de');
  assert.ok(await waitFor(() => container.textContent.includes('Heute erledigt')), 'switches to German live');
  assert.ok(buttonByText(container, 'Bibliothek'));
  assert.ok(world.navLabels.includes('Wiederholung'), 'sidebar row relabels: ' + JSON.stringify(world.navLabels));

  world.setLocale('zh');
  assert.ok(await waitFor(() => container.textContent.includes('今日已默写')), 'switches back to Chinese');
  unmount();
});

test('A failing settings save is reported inline', async () => {
  const world = await makeWorld();
  const { container, unmount } = mount(world, world.Page);
  click(buttonByText(container, '设置'));
  assert.ok(await waitFor(() => buttonByText(container, '保存设置')));
  world.setFail(true);
  click(buttonByText(container, '保存设置'));
  assert.ok(await waitFor(() => container.querySelector('.rc-err')), 'inline error appears');
  unmount();
});

test('A very long title renders without breaking the row', async () => {
  const long = 'W'.repeat(190);
  const world = await makeWorld(async (api) => {
    await api.handle({ method: 'POST', path: 'add', body: { title: long, content: TEXT } });
  });
  const { container, unmount } = mount(world, world.Page);
  click(buttonByText(container, '文章库'));
  assert.ok(await waitFor(() => container.querySelector('.rc-item .main b')), 'row renders');
  assert.equal(container.querySelector('.rc-item .main b').textContent, long);
  unmount();
});

test('The client depends on the locale service', async () => {
  const world = await makeWorld();
  assert.ok(world.plugin.inject.includes('locale'), 'inject: ' + JSON.stringify(world.plugin.inject));
});

test('Falls back to the document language when the locale service is absent', async () => {
  window.document.documentElement.lang = 'de';
  const world = await makeWorld(null, { noLocale: true });
  const { container, unmount } = mount(world, world.Page);
  assert.ok(await waitFor(() => container.textContent.includes('Heute erledigt')), 'German from <html lang>');
  unmount();
  window.document.documentElement.lang = 'en';
});

test('Settings edits one unified timeline and new articles follow its first entry', async () => {
  const world = await makeWorld();
  const { container, unmount } = mount(world, world.Page);
  assert.ok(await waitFor(() => container.querySelector('.rc-tile')), 'state finishes loading first');
  click(buttonByText(container, '设置'));
  assert.ok(await waitFor(() => buttonByText(container, '保存设置')));
  const inputs = container.querySelectorAll('.rc-setting .rc-input');
  assert.equal(inputs.length, 1, 'the schedule is a single input, not two time axes');
  assert.equal(inputs[0].value, '12h, 24h, 2d, 4d, 7d, 15d, 30d, 60d, 120d');

  setValue(inputs[0], '6h, 12h, 1d, 3d');
  click(buttonByText(container, '保存设置'));
  await sleep(150);
  const state = await world.api.handle({ method: 'GET', path: 'state' });
  assert.deepEqual(state.body.settings.intervals, ['6h', '12h', '1d', '3d']);

  const added = await world.api.handle({ method: 'POST', path: 'add', body: { title: '六小时后', content: TEXT } });
  const dueIn = new Date(added.body.article.dueAt).getTime() - Date.now();
  assert.ok(dueIn > 5.9 * 3600000 && dueIn <= 6 * 3600000, 'new article due in 6h, got ' + dueIn);
  unmount();
});

test('Settings rejects a malformed unified timeline inline', async () => {
  const world = await makeWorld();
  const { container, unmount } = mount(world, world.Page);
  assert.ok(await waitFor(() => container.querySelector('.rc-tile')), 'state finishes loading first');
  click(buttonByText(container, '设置'));
  assert.ok(await waitFor(() => buttonByText(container, '保存设置')));
  const input = container.querySelector('.rc-setting .rc-input');
  setValue(input, '6h, 2d, 4d');
  click(buttonByText(container, '保存设置'));
  assert.ok(await waitFor(() => container.querySelector('.rc-err') && container.textContent.includes('格式不对')), 'schedule error shown inline');
  const state = await world.api.handle({ method: 'GET', path: 'state' });
  assert.deepEqual(state.body.settings.intervals, ['12h', '24h', '2d', '4d', '7d', '15d', '30d', '60d', '120d']);
  unmount();
});

test('Cold-start samples load from the empty Today page without clobbering anything', async () => {
  const world = await makeWorld();
  const { container, unmount } = mount(world, world.Page);
  assert.ok(await waitFor(() => buttonByText(container, '载入示例文章')), 'empty Today offers samples');
  assert.ok(buttonByText(container, '添加第一篇'), 'and a manual add entry point');
  assert.ok(!buttonByText(container, '开始默写'));

  click(buttonByText(container, '载入示例文章'));
  assert.ok(await waitFor(() => container.textContent.includes('已载入 6 篇示例文章。')), 'notice shown');
  assert.ok(await waitFor(() => container.textContent.includes('岳阳楼记') && container.textContent.includes('Sonnet 18')));
  const state = await world.api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles.length, 6);
  assert.equal(buttonByText(container, '载入示例文章'), undefined, 'sample action disappears once the library has content');
  unmount();
});

test('Settings exports a valid backup JSON file', async () => {
  const world = await makeWorld(async (api) => {
    await api.handle({ method: 'POST', path: 'add', body: { title: '要备份的文章', content: TEXT } });
  });
  const { container, unmount } = mount(world, world.Page);
  click(buttonByText(container, '设置'));
  assert.ok(await waitFor(() => buttonByText(container, '导出备份')));

  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  const originalClick = window.HTMLAnchorElement.prototype.click;
  let capturedBlob = null;
  let capturedDownload = '';
  URL.createObjectURL = (blob) => { capturedBlob = blob; return 'blob:recite-test'; };
  URL.revokeObjectURL = () => {};
  window.HTMLAnchorElement.prototype.click = function clickStub() { capturedDownload = this.download; };
  try {
    click(buttonByText(container, '导出备份'));
    assert.ok(await waitFor(() => capturedBlob), 'a Blob was offered for download');
    assert.match(capturedDownload, /^recite-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const exported = JSON.parse(await capturedBlob.text());
    assert.equal(exported.format, 'recite-backup');
    assert.equal(exported.formatVersion, 1);
    assert.equal(exported.data.articles.length, 1);
    assert.equal(exported.data.articles[0].title, '要备份的文章');
    assert.equal(exported.data.articles[0].content, TEXT);
    assert.ok(await waitFor(() => container.textContent.includes('备份文件已生成。')));
  } finally {
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
    window.HTMLAnchorElement.prototype.click = originalClick;
    unmount();
  }
});

function chooseImportFile(container, backup) {
  const input = container.querySelector('.rc-import-input');
  assert.ok(input, 'import file input exists');
  const file = { name: 'backup.json', text: async () => JSON.stringify(backup) };
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  act(() => { input.dispatchEvent(new window.Event('change', { bubbles: true })); });
}

test('Settings import merges by default and only overwrites after explicit confirmation', async () => {
  const source = await makeWorld(async (api) => {
    await api.handle({ method: 'POST', path: 'add', body: { title: '备份文章', content: TEXT } });
  });
  const backup = (await source.api.handle({ method: 'GET', path: 'backup' })).body;
  const world = await makeWorld(async (api) => {
    await api.handle({ method: 'POST', path: 'add', body: { title: '本地文章', content: TEXT } });
  });
  const { container, unmount } = mount(world, world.Page);
  click(buttonByText(container, '设置'));
  assert.ok(await waitFor(() => container.querySelector('.rc-import-input')));

  chooseImportFile(container, backup);
  assert.ok(await waitFor(() => container.textContent.includes('备份含 1 篇文章；本地现有 1 篇。')), 'conflict summary shown');
  assert.ok(buttonByText(container, '合并导入（保留本地）'));
  assert.ok(buttonByText(container, '覆盖本地…'));

  click(buttonByText(container, '合并导入（保留本地）'));
  assert.ok(await waitFor(() => container.textContent.includes('已合并：新增 1 篇，改名保留 0 篇，跳过 0 篇。')));
  let state = await world.api.handle({ method: 'GET', path: 'state' });
  assert.deepEqual(state.body.articles.map((a) => a.title).sort(), ['备份文章', '本地文章'].sort());
  assert.ok(!(await fs.readdir(world.dir)).some((f) => f.includes('.bak-')), 'merge makes no destructive backup file');

  chooseImportFile(container, backup);
  assert.ok(await waitFor(() => buttonByText(container, '覆盖本地…')));
  click(buttonByText(container, '覆盖本地…'));
  assert.ok(await waitFor(() => buttonByText(container, '确认覆盖')));
  assert.ok(container.textContent.includes('原 state.json 会先自动另存为备份文件'));
  click(buttonByText(container, '确认覆盖'));
  assert.ok(await waitFor(() => container.textContent.includes('已用备份覆盖本地：共 1 篇文章，原数据已另存。')));
  state = await world.api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles.length, 1);
  assert.equal(state.body.articles[0].title, '备份文章');
  const backups = (await fs.readdir(world.dir)).filter((f) => f.includes('.bak-'));
  assert.equal(backups.length, 1, 'replace created exactly one raw safety copy');
  assert.ok((await fs.readFile(path.join(world.dir, backups[0]), 'utf8')).includes('本地文章'));
  unmount();
});

test('Settings rejects a malformed import file without changing local data', async () => {
  const world = await makeWorld(async (api) => {
    await api.handle({ method: 'POST', path: 'add', body: { title: '本地文章', content: TEXT } });
  });
  const { container, unmount } = mount(world, world.Page);
  click(buttonByText(container, '设置'));
  assert.ok(await waitFor(() => container.querySelector('.rc-import-input')));
  chooseImportFile(container, { nope: true });
  assert.ok(await waitFor(() => container.textContent.includes('这不是有效的 Recite 备份文件。')));
  assert.equal(buttonByText(container, '合并导入（保留本地）'), undefined);
  const state = await world.api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles.length, 1);
  assert.equal(state.body.articles[0].title, '本地文章');
  unmount();
});

test('Library adds a math formula with a live Markdown + KaTeX preview', async () => {
  const world = await makeWorld();
  const { container, unmount } = mount(world, world.Page);
  click(buttonByText(container, '文章库'));
  assert.ok(await waitFor(() => buttonByText(container, '新增文章')));
  click(buttonByText(container, '新增文章'));
  assert.ok(await waitFor(() => buttonByText(container, '数学公式')));
  click(buttonByText(container, '数学公式'));

  const inputs = container.querySelectorAll('.rc-form input.rc-input');
  setValue(inputs[0], '欧拉公式');
  const textarea = container.querySelector('.rc-form textarea');
  setValue(textarea, '**欧拉恒等式**\n\n$$e^{i\\pi} + 1 = 0$$');
  assert.ok(await waitFor(() => container.querySelector('.rc-formula-preview .katex')), 'preview renders KaTeX');
  assert.ok(container.querySelector('.rc-formula-preview strong'), 'preview keeps Markdown formatting');

  click(buttonByText(container, '添加'));
  assert.ok(await waitFor(() => !container.querySelector('.rc-form')), 'form closes after save');
  assert.ok(await waitFor(() => container.textContent.includes('欧拉公式')));
  assert.ok(container.textContent.includes('数学公式'), 'library row labels the formula mode');
  assert.ok(!container.querySelector('.rc-page').textContent.includes('100%'), 'formula rows never show a score');

  const state = await world.api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles.length, 1);
  assert.equal(state.body.articles[0].mode, 'formula');
  assert.equal(state.body.articles[0].title, '欧拉公式');
  const detail = await world.api.handle({ method: 'GET', path: 'article', query: { id: state.body.articles[0].id } });
  assert.equal(detail.body.content, '**欧拉恒等式**\n\n$$e^{i\\pi} + 1 = 0$$');
  unmount();
});

test('Formula practice shows the original with no input and marks known in one click', async () => {
  const world = await makeWorld(async (api, store) => {
    await api.handle({
      method: 'POST', path: 'add',
      body: { title: '勾股定理', content: '**勾股定理**\n\n$$a^2 + b^2 = c^2$$', mode: 'formula' }
    });
    await store.mutate((data) => {
      data.articles[0].dueAt = new Date(Date.now() - 3600000).toISOString();
    });
  });
  const { container, unmount } = mount(world, world.Page);
  assert.ok(await waitFor(() => buttonByText(container, '开始背诵')));
  assert.ok(!container.querySelector('.rc-page').textContent.includes('100%'), 'the due list has no score for formulas');

  click(buttonByText(container, '开始背诵'));
  assert.ok(await waitFor(() => container.querySelector('.rc-formula .katex')), 'rendered original is shown');
  assert.ok(container.querySelector('.rc-formula strong'), 'Markdown formatting is rendered');
  assert.equal(container.querySelector('textarea.rc-write'), null, 'no recall input');
  assert.equal(container.querySelector('.rc-score'), null, 'no score panel');
  assert.equal(buttonByText(container, '提交检查'), undefined, 'no grading action');

  const mark = buttonByText(container, '我已熟记');
  assert.ok(mark, 'self-mark button exists');
  click(mark);
  assert.ok(await waitFor(() => !container.querySelector('.rc-formula')), 'one click closes practice');
  assert.ok(await waitFor(() => container.textContent.includes('已标记熟记')), 'notice appears');
  assert.equal(buttonByText(container, '确认熟记'), undefined, 'formula self-mark needs no second confirmation');

  const history = await world.api.handle({ method: 'GET', path: 'history' });
  assert.equal(history.body.sessions[0].skipped, true);
  assert.equal(history.body.sessions[0].score, null);
  const state = await world.api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles[0].reviewCount, 1);
  assert.equal(state.body.articles[0].lastScore, null);
  assert.equal(state.body.articles[0].stage, 1, 'self-marking still advances the Ebbinghaus rung');
  assert.equal(state.body.stats.avg, null, 'formula self-marks never enter the fit average');

  click(buttonByText(container, '记录'));
  assert.ok(await waitFor(() => container.querySelector('.rc-table')));
  assert.ok(container.textContent.includes('勾股定理'));
  assert.ok(container.textContent.includes('熟记'));
  assert.ok(!container.querySelector('.rc-page').textContent.includes('100%'), 'history shows a self-mark pill, not a score');
  unmount();
});

test('Library edits keep or reset progress and can preview and restore a previous version', async () => {
  const world = await makeWorld(async (api) => {
    const added = await api.handle({ method: 'POST', path: 'add', body: { title: 'T', content: TEXT } });
    await api.handle({ method: 'POST', path: 'check', body: { id: added.body.article.id, text: TEXT } });
  });
  const { container, unmount } = mount(world, world.Page);
  click(buttonByText(container, '文章库'));
  assert.ok(await waitFor(() => buttonByText(container, '新增文章')));
  assert.ok(await waitFor(() => container.querySelector('.rc-item')), 'article list loads');

  let row = Array.from(container.querySelectorAll('.rc-item')).find((r) => r.textContent.includes('T'));
  click(buttonByText(row, '编辑'));
  assert.ok(await waitFor(() => container.querySelector('.rc-form textarea')));
  assert.equal(buttonByText(container, '重置进度（从第 1 档重新开始）'), undefined, 'no progress choice until content changes');

  setValue(container.querySelector('.rc-form textarea'), TEXT + '改动。');
  assert.ok(await waitFor(() => buttonByText(container, '重置进度（从第 1 档重新开始）')), 'progress choice appears');
  click(buttonByText(container, '保存修改'));
  assert.ok(await waitFor(() => !container.querySelector('.rc-form')), 'keep-progress edit saved');
  let state = await world.api.handle({ method: 'GET', path: 'state' });
  let detail = await world.api.handle({ method: 'GET', path: 'article', query: { id: state.body.articles[0].id } });
  assert.equal(detail.body.content, TEXT + '改动。', 'edited content was stored');
  assert.equal(state.body.articles[0].stage, 1, 'default choice keeps the rung');
  assert.equal(state.body.articles[0].reviewCount, 1);

  row = Array.from(container.querySelectorAll('.rc-item')).find((r) => r.textContent.includes('T'));
  click(buttonByText(row, '编辑'));
  assert.ok(await waitFor(() => container.querySelector('.rc-rev-item')), 'previous version listed');
  const revRow = container.querySelector('.rc-rev-item');
  click(buttonByText(revRow, '查看'));
  assert.ok(await waitFor(() => container.querySelector('.rc-rev-preview')), 'revision preview opens');
  assert.ok(container.querySelector('.rc-rev-preview').textContent.includes('前人之述备矣'), 'preview shows the older content');
  click(buttonByText(revRow, '恢复此版本'));
  assert.ok(await waitFor(() => container.querySelector('.rc-form textarea').value === TEXT), 'restoring loads the old content into the form');
  assert.ok(container.textContent.includes('已载入历史版本，点击「保存修改」后生效。'));

  click(buttonByText(container, '重置进度（从第 1 档重新开始）'));
  click(buttonByText(container, '保存修改'));
  assert.ok(await waitFor(() => !container.querySelector('.rc-form') && container.textContent.includes('已保存修改，复习进度已重置。')), 'reset notice shown');
  state = await world.api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles[0].stage, 0);
  assert.equal(state.body.articles[0].reviewCount, 0);
  detail = await world.api.handle({ method: 'GET', path: 'article', query: { id: state.body.articles[0].id } });
  assert.equal(detail.body.content, TEXT, 'restored content is saved');
  assert.equal(detail.body.revisions.length, 2, 'restoring creates another snapshot so it is reversible');
  unmount();
});

test('Today review round walks the queue and ends with a summary', async () => {
  const world = await makeWorld(async (api, store) => {
    const a = await api.handle({ method: 'POST', path: 'add', body: { title: '第一篇', content: TEXT } });
    const b = await api.handle({ method: 'POST', path: 'add', body: { title: '第二篇', content: TEXT } });
    await store.mutate((data) => {
      data.articles.find((x) => x.id === a.body.article.id).dueAt = new Date(Date.now() - 7200000).toISOString();
      data.articles.find((x) => x.id === b.body.article.id).dueAt = new Date(Date.now() - 3600000).toISOString();
    });
  });
  const { container, unmount } = mount(world, world.Page);
  assert.ok(await waitFor(() => buttonByText(container, '开始今日复习')));
  click(buttonByText(container, '开始今日复习'));
  assert.ok(await waitFor(() => container.querySelector('textarea.rc-write')));
  assert.ok(container.textContent.includes('第 1 / 2 篇'));
  assert.ok(container.querySelector('.rc-practice-head b').textContent.includes('第一篇'));

  setValue(container.querySelector('textarea.rc-write'), TEXT);
  click(buttonByText(container, '提交检查'));
  assert.ok(await waitFor(() => container.querySelector('.rc-score')));
  const next = buttonByText(container, '下一篇');
  assert.ok(next, 'queue report offers the next article');
  click(next);
  assert.ok(await waitFor(() => container.querySelector('textarea.rc-write') && container.querySelector('.rc-practice-head b').textContent.includes('第二篇')));
  assert.ok(container.textContent.includes('第 2 / 2 篇'));

  setValue(container.querySelector('textarea.rc-write'), TEXT);
  click(buttonByText(container, '提交检查'));
  assert.ok(await waitFor(() => container.querySelector('.rc-score')));
  const finish = buttonByText(container, '完成本轮');
  assert.ok(finish, 'last report offers finishing the round');
  click(finish);
  assert.ok(await waitFor(() => container.textContent.includes('本轮复习完成，共完成 2 篇。')), 'round summary appears');
  assert.ok(container.querySelector('.rc-grid'), 'back on Today');

  const state = await world.api.handle({ method: 'GET', path: 'state' });
  assert.ok(state.body.articles.every((a) => a.reviewCount === 1 && a.stage === 1));
  const history = await world.api.handle({ method: 'GET', path: 'history' });
  assert.equal(history.body.sessions.length, 2);
  unmount();
});

test('Formula practice offers three self-ratings and records fuzzy and unknown', async () => {
  const world = await makeWorld(async (api, store) => {
    await api.handle({
      method: 'POST', path: 'add',
      body: { title: '勾股定理', content: '**勾股定理**\n\n$$a^2 + b^2 = c^2$$', mode: 'formula' }
    });
    await store.mutate((data) => {
      data.articles[0].dueAt = new Date(Date.now() - 3600000).toISOString();
    });
  });
  let mounted = mount(world, world.Page);
  assert.ok(await waitFor(() => buttonByText(mounted.container, '开始背诵')));
  click(buttonByText(mounted.container, '开始背诵'));
  assert.ok(await waitFor(() => mounted.container.querySelector('.rc-formula .katex')));
  assert.ok(buttonByText(mounted.container, '我已熟记'));
  assert.ok(buttonByText(mounted.container, '有点模糊'));
  assert.ok(buttonByText(mounted.container, '还不会'));

  click(buttonByText(mounted.container, '有点模糊'));
  assert.ok(await waitFor(() => !mounted.container.querySelector('.rc-formula')));
  assert.ok(await waitFor(() => mounted.container.textContent.includes('已标记为有点模糊，保持当前档位')));
  let state = await world.api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles[0].stage, 0, 'fuzzy does not advance the rung');
  assert.equal(state.body.articles[0].lastRating, 'fuzzy');
  let history = await world.api.handle({ method: 'GET', path: 'history' });
  assert.equal(history.body.sessions[0].rating, 'fuzzy');
  assert.equal(history.body.sessions[0].score, null);

  mounted.unmount();
  await world.store.mutate((data) => {
    data.articles[0].stage = 2;
    data.articles[0].dueAt = new Date(Date.now() - 60000).toISOString();
  });
  mounted = mount(world, world.Page);
  assert.ok(await waitFor(() => buttonByText(mounted.container, '开始背诵')));
  click(buttonByText(mounted.container, '开始背诵'));
  assert.ok(await waitFor(() => mounted.container.querySelector('.rc-formula .katex')));
  click(buttonByText(mounted.container, '还不会'));
  assert.ok(await waitFor(() => !mounted.container.querySelector('.rc-formula')));
  assert.ok(await waitFor(() => mounted.container.textContent.includes('已标记为还不会，回到第 1 档')));
  state = await world.api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles[0].stage, 0, 'unknown returns to the first rung');
  assert.equal(state.body.articles[0].lastRating, 'unknown');
  history = await world.api.handle({ method: 'GET', path: 'history' });
  assert.deepEqual(history.body.sessions.map((s) => s.rating), ['unknown', 'fuzzy']);
  assert.ok(history.body.sessions.every((s) => s.score === null));
  mounted.unmount();
});

test('A review round carries formula self-rating straight into the next article', async () => {
  const world = await makeWorld(async (api, store) => {
    const formula = await api.handle({
      method: 'POST', path: 'add',
      body: { title: '公式卡', content: '$$a^2 + b^2 = c^2$$', mode: 'formula' }
    });
    const text = await api.handle({ method: 'POST', path: 'add', body: { title: '文章卡', content: TEXT } });
    await store.mutate((data) => {
      data.articles.find((x) => x.id === formula.body.article.id).dueAt = new Date(Date.now() - 7200000).toISOString();
      data.articles.find((x) => x.id === text.body.article.id).dueAt = new Date(Date.now() - 3600000).toISOString();
    });
  });
  const { container, unmount } = mount(world, world.Page);
  assert.ok(await waitFor(() => buttonByText(container, '开始今日复习')));
  click(buttonByText(container, '开始今日复习'));
  assert.ok(await waitFor(() => container.querySelector('.rc-formula .katex')));
  assert.ok(container.textContent.includes('第 1 / 2 篇'));
  click(buttonByText(container, '有点模糊'));
  assert.ok(await waitFor(() => container.querySelector('textarea.rc-write') && container.querySelector('.rc-practice-head b').textContent.includes('文章卡')), 'fuzzy formula moves to the next article');
  assert.ok(container.textContent.includes('第 2 / 2 篇'));
  setValue(container.querySelector('textarea.rc-write'), TEXT);
  click(buttonByText(container, '提交检查'));
  assert.ok(await waitFor(() => buttonByText(container, '完成本轮')));
  click(buttonByText(container, '完成本轮'));
  assert.ok(await waitFor(() => container.textContent.includes('本轮复习完成，共完成 2 篇。')));
  const state = await world.api.handle({ method: 'GET', path: 'state' });
  const f = state.body.articles.find((a) => a.title === '公式卡');
  const t = state.body.articles.find((a) => a.title === '文章卡');
  assert.equal(f.stage, 0);
  assert.equal(f.lastRating, 'fuzzy');
  assert.equal(t.stage, 1);
  unmount();
});

test('Text practice offers a fuzzy self-rating that keeps the rung and shows in Library', async () => {
  const world = await makeWorld();
  const added = await seedDue(world);
  const { container, unmount } = mount(world, world.Page);
  assert.ok(await waitFor(() => buttonByText(container, '开始默写')));
  click(buttonByText(container, '开始默写'));
  assert.ok(await waitFor(() => container.querySelector('textarea.rc-write')));
  assert.ok(buttonByText(container, '我已熟记'));
  assert.ok(buttonByText(container, '有点模糊'));
  assert.ok(buttonByText(container, '提交检查'));

  click(buttonByText(container, '有点模糊'));
  assert.ok(await waitFor(() => !container.querySelector('textarea.rc-write')), 'fuzzy closes practice');
  assert.ok(await waitFor(() => container.textContent.includes('已标记为有点模糊，保持当前档位')), 'fuzzy notice shown');
  const state = await world.api.handle({ method: 'GET', path: 'state' });
  assert.equal(state.body.articles[0].stage, 0, 'fuzzy keeps the current rung');
  assert.equal(state.body.articles[0].lastRating, 'fuzzy');
  assert.equal(state.body.articles[0].lastScore, null);
  assert.equal(state.body.articles[0].reviewCount, 1);
  const history = await world.api.handle({ method: 'GET', path: 'history' });
  assert.equal(history.body.sessions[0].rating, 'fuzzy');
  assert.equal(history.body.sessions[0].skipped, true);
  assert.equal(history.body.sessions[0].score, null);
  assert.equal(history.body.sessions[0].articleId, added.id);

  click(buttonByText(container, '文章库'));
  assert.ok(await waitFor(() => container.querySelector('.rc-item')));
  assert.ok(container.querySelector('.rc-item').textContent.includes('有点模糊'), 'Library shows the last self-rating');
  unmount();
});

test('Practice autosaves a draft, resumes it, and Ctrl+Enter submits', async () => {
  const world = await makeWorld();
  const added = await seedDue(world);
  let mounted = mount(world, world.Page);
  assert.ok(await waitFor(() => buttonByText(mounted.container, '开始默写')));
  click(buttonByText(mounted.container, '开始默写'));
  assert.ok(await waitFor(() => mounted.container.querySelector('textarea.rc-write')));
  setValue(mounted.container.querySelector('textarea.rc-write'), 'Half written.');
  const draft = await waitForDraft(world, added.id);
  assert.ok(draft, 'draft is saved by autosave');
  assert.equal(draft.text, 'Half written.');
  assert.ok(await waitFor(() => mounted.container.textContent.includes('草稿已保存于')), 'saved indicator shown');
  mounted.unmount();

  mounted = mount(world, world.Page);
  assert.ok(await waitFor(() => buttonByText(mounted.container, '开始默写')));
  click(buttonByText(mounted.container, '开始默写'));
  assert.ok(await waitFor(() => buttonByText(mounted.container, '继续上次')), 'resume prompt appears');
  assert.ok(mounted.container.textContent.includes('发现上次没提交的草稿'));
  click(buttonByText(mounted.container, '继续上次'));
  assert.ok(await waitFor(() => {
    const area = mounted.container.querySelector('textarea.rc-write');
    return area && area.value === 'Half written.';
  }), 'draft text is restored');

  const area = mounted.container.querySelector('textarea.rc-write');
  setValue(area, TEXT);
  act(() => {
    area.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
  });
  assert.ok(await waitFor(() => mounted.container.querySelector('.rc-score')), 'Ctrl+Enter submits the recall');
  assert.equal((await world.api.handle({ method: 'GET', path: 'draft', query: { articleId: added.id } })).body.draft, null);
  mounted.unmount();
});

test('A draft made stale by a content edit warns and can be restarted', async () => {
  const world = await makeWorld();
  const added = await seedDue(world);
  let mounted = mount(world, world.Page);
  assert.ok(await waitFor(() => buttonByText(mounted.container, '开始默写')));
  click(buttonByText(mounted.container, '开始默写'));
  assert.ok(await waitFor(() => mounted.container.querySelector('textarea.rc-write')));
  setValue(mounted.container.querySelector('textarea.rc-write'), 'old draft');
  assert.ok(await waitForDraft(world, added.id));
  mounted.unmount();

  await world.api.handle({ method: 'POST', path: 'update', body: { id: added.id, content: TEXT + '新版。' } });
  mounted = mount(world, world.Page);
  assert.ok(await waitFor(() => buttonByText(mounted.container, '开始默写')));
  click(buttonByText(mounted.container, '开始默写'));
  assert.ok(await waitFor(() => buttonByText(mounted.container, '重新开始')));
  assert.ok(mounted.container.textContent.includes('文章正文后来被修改过，旧草稿可能和新内容对不上。'));
  click(buttonByText(mounted.container, '重新开始'));
  assert.ok(await waitFor(() => mounted.container.querySelector('textarea.rc-write') && mounted.container.querySelector('textarea.rc-write').value === ''), 'restart opens an empty editor');
  let cleared = false;
  for (let i = 0; i < 40; i += 1) {
    const r = await world.api.handle({ method: 'GET', path: 'draft', query: { articleId: added.id } });
    if (!r.body.draft) { cleared = true; break; }
    await sleep(30);
  }
  assert.ok(cleared, 'restart clears the saved draft');
  mounted.unmount();
});

test('History becomes an analytics dashboard with score trends, weak clauses and filters', async () => {
  const world = await makeWorld(async (api) => {
    const a = await api.handle({ method: 'POST', path: 'add', body: { title: '岳阳楼记', content: TEXT } });
    const b = await api.handle({ method: 'POST', path: 'add', body: { title: 'English', content: 'Hello world. This is another sentence.' } });
    await api.handle({ method: 'POST', path: 'check', body: { id: a.body.article.id, text: TEXT.replace('前人之述备矣', '') } });
    await api.handle({ method: 'POST', path: 'check', body: { id: a.body.article.id, text: TEXT.replace('前人之述备矣', '') } });
    await api.handle({ method: 'POST', path: 'check', body: { id: b.body.article.id, text: 'Hello world. This is another sentence.' } });
    const f = await api.handle({ method: 'POST', path: 'add', body: { title: '公式卡', content: '$$x^2$$', mode: 'formula' } });
    await api.handle({ method: 'POST', path: 'skip', body: { id: f.body.article.id, rating: 'fuzzy' } });
  });
  const { container, unmount } = mount(world, world.Page);
  click(buttonByText(container, '记录'));
  assert.ok(await waitFor(() => container.querySelector('.rc-analytics-grid')), 'analytics cards render');
  assert.ok(container.textContent.includes('未来 7 天到期'));
  assert.ok(container.textContent.includes('各文章成绩趋势'));
  assert.ok(container.textContent.includes('最常忘的分句'));
  assert.ok(container.textContent.includes('近 7 天完成'));
  assert.ok(container.textContent.includes('前人之述备矣'));
  assert.ok(container.querySelector('.rc-spark'), 'numeric score trend is drawn as a sparkline');
  assert.ok(await waitFor(() => container.querySelectorAll('.rc-table tbody tr').length === 4), 'all attempts listed');

  const selects = container.querySelectorAll('.rc-filters select');
  const state = (await world.api.handle({ method: 'GET', path: 'state' })).body;
  const articleA = state.articles.find((a) => a.title === '岳阳楼记');
  setSelect(selects[0], articleA.id);
  assert.ok(await waitFor(() => container.querySelectorAll('.rc-table tbody tr').length === 2), 'article filter narrows the table');
  assert.ok(!container.querySelector('.rc-table').textContent.includes('English'));
  setSelect(selects[0], '');
  assert.ok(await waitFor(() => container.querySelectorAll('.rc-table tbody tr').length === 4));
  setSelect(selects[1], 'formula');
  assert.ok(await waitFor(() => {
    const table = container.querySelector('.rc-table');
    return container.querySelectorAll('.rc-table tbody tr').length === 1 && table.textContent.includes('公式卡') && table.textContent.includes('有点模糊');
  }), 'type filter shows formula self-ratings');
  unmount();
});

test('Library filters, batch tagging, trash restore and empty trash work together', async () => {
  const world = await makeWorld(async (api, store) => {
    await api.handle({ method: 'POST', path: 'add', body: { title: '古文篇', content: TEXT, tags: ['古文'] } });
    await api.handle({ method: 'POST', path: 'add', body: { title: '数学卡', content: '$$a+b$$', mode: 'formula', tags: ['数学'] } });
    await api.handle({ method: 'POST', path: 'add', body: { title: '未到期', content: TEXT } });
    await store.mutate((data) => {
      data.articles[0].dueAt = new Date(Date.now() - 3600000).toISOString();
      data.articles[1].dueAt = new Date(Date.now() + 3600000).toISOString();
      data.articles[2].dueAt = new Date(Date.now() + 7200000).toISOString();
    });
  });
  const { container, unmount } = mount(world, world.Page);
  click(buttonByText(container, '文章库'));
  assert.ok(await waitFor(() => container.querySelectorAll('.rc-item').length === 3), 'library loaded');
  const selects = container.querySelectorAll('.rc-filters select');
  assert.equal(selects.length, 4);

  setSelect(selects[0], 'formula');
  assert.ok(await waitFor(() => container.querySelectorAll('.rc-item').length === 1 && container.querySelector('.rc-item').textContent.includes('数学卡')));
  setSelect(selects[0], '');
  assert.ok(await waitFor(() => container.querySelectorAll('.rc-item').length === 3));
  setSelect(selects[1], '古文');
  assert.ok(await waitFor(() => container.querySelectorAll('.rc-item').length === 1 && container.querySelector('.rc-item').textContent.includes('古文篇')));
  setSelect(selects[1], '');
  assert.ok(await waitFor(() => container.querySelectorAll('.rc-item').length === 3));
  setSelect(selects[2], 'due');
  assert.ok(await waitFor(() => container.querySelectorAll('.rc-item').length === 1 && container.querySelector('.rc-item').textContent.includes('古文篇')));
  setSelect(selects[2], '');
  assert.ok(await waitFor(() => container.querySelectorAll('.rc-item').length === 3));

  click(container.querySelector('.rc-selectbar input'));
  assert.ok(await waitFor(() => container.querySelector('.rc-batch')), 'batch bar appears');
  assert.ok(container.querySelector('.rc-batch').textContent.includes('已选 3 篇'));
  setValue(container.querySelector('.rc-batch-input'), '批量');
  click(buttonByText(container, '加标签'));
  assert.ok(await waitFor(() => container.textContent.includes('已处理 3 篇')));
  let state = (await world.api.handle({ method: 'GET', path: 'state' })).body;
  assert.ok(state.articles.every((a) => a.tags.includes('批量')));

  assert.ok(await waitFor(() => container.querySelector('.rc-selectbar input')), 'selection cleared after batch');
  click(container.querySelector('.rc-selectbar input'));
  assert.ok(await waitFor(() => container.querySelector('.rc-batch')));
  click(buttonByText(container, '移入回收站'));
  assert.ok(await waitFor(() => buttonByText(container, '回收站 (3)')), 'three articles moved to trash');
  assert.ok(await waitFor(() => container.querySelector('.rc-empty') && container.textContent.includes('文章库还是空的')), 'active library is empty');
  click(buttonByText(container, '回收站 (3)'));
  assert.ok(await waitFor(() => container.querySelectorAll('.rc-item').length === 3), 'trash view lists the articles');
  const trashRow = container.querySelector('.rc-item');
  click(buttonByText(trashRow, '恢复'));
  assert.ok(await waitFor(() => buttonByText(container, '回收站 (2)')), 'one article restored');
  click(buttonByText(container, '清空回收站'));
  assert.ok(await waitFor(() => container.textContent.includes('彻底删除回收站里的全部文章？历史记录会保留。')));
  click(buttonByText(container, '确认彻底删除'));
  assert.ok(await waitFor(() => container.textContent.includes('回收站是空的。')), 'trash emptied after confirmation');
  state = (await world.api.handle({ method: 'GET', path: 'state' })).body;
  assert.equal(state.articles.length, 1);
  assert.equal(state.trash.length, 0);
  unmount();
});
