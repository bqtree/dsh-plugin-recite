/**
 * Recite — Host half.
 *
 * Owns the article library, the Ebbinghaus schedule, and the similarity report.
 * Exposes model tools (recite_*) and the JSON API the Client panel polls.
 */
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { Store, normalize, defaults, newId, publicArticle, dueList, statsOf } from './lib/store.js';
import {
  compare, scheduleNext, initialSchedule, normalizeIntervals, parseIntervals, DEFAULT_INTERVALS
} from './lib/engine.js';

const here = path.dirname(fileURLToPath(import.meta.url));

function dshHome() {
  return process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
}

function textBlock(text) {
  return [{ type: 'text', text }];
}

function jsonRender(args, value) {
  return textBlock(JSON.stringify(value, null, 2));
}

function findArticle(data, key) {
  const k = String(key || '').trim();
  if (!k) return null;
  return data.articles.find((a) => a.id === k)
    || data.articles.find((a) => a.title === k)
    || data.articles.find((a) => a.title.toLowerCase() === k.toLowerCase())
    || null;
}

export function apply(ctx, config = {}) {
  const statePath = config.statePath
    ? String(config.statePath)
    : path.join(dshHome(), 'recite', 'state.json');
  const store = new Store(statePath);

  function settingsOf(data) {
    if (!config.intervals && !config.dailyGoal && config.strictPunct == null) return data.settings;
    return {
      intervals: config.intervals ? normalizeIntervals(config.intervals) : data.settings.intervals,
      dailyGoal: config.dailyGoal != null ? Math.max(0, Number(config.dailyGoal) || 0) : data.settings.dailyGoal,
      strictPunct: config.strictPunct != null ? !!config.strictPunct : data.settings.strictPunct
    };
  }

  function stateView(data) {
    const now = Date.now();
    const due = dueList(data, now);
    return {
      settings: data.settings,
      articles: data.articles.slice().sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt)).map(publicArticle),
      due: due.map(publicArticle),
      stats: statsOf(data, now),
      statePath,
      now
    };
  }

  async function grade(input) {
    const { key, text, durationSec } = input;
    return store.mutate((data) => {
      const article = findArticle(data, key);
      if (!article) throw new Error('Article not found: ' + key);
      const result = compare(article.content, text, {
        strictPunct: data.settings.strictPunct,
        elapsedSec: durationSec
      });
      const stageBefore = article.stage | 0;
      const sch = scheduleNext(article, result.score, data.settings.intervals);
      article.stage = sch.stage;
      article.intervalDays = Math.round(sch.intervalDays * 100) / 100;
      article.dueAt = sch.dueAt;
      article.lastScore = result.score;
      article.lastReviewAt = result.at;
      article.reviewCount = (article.reviewCount | 0) + 1;
      article.updatedAt = result.at;

      const session = {
        id: newId(),
        articleId: article.id,
        title: article.title,
        at: result.at,
        score: result.score,
        charF1: Math.round(result.charF1 * 100),
        wordF1: Math.round(result.wordF1 * 100),
        sentRecall: Math.round(result.sentRecall * 100),
        elapsedSec: result.elapsedSec,
        stageBefore,
        stageAfter: sch.stage,
        intervalDays: article.intervalDays
      };
      data.sessions.unshift(session);
      if (data.sessions.length > 800) data.sessions.length = 800;

      return { article: publicArticle(article), result, schedule: sch, session, stageBefore };
    });
  }

  /* ------------------------------------------------------------------ *
   * Model tools
   * ------------------------------------------------------------------ */
  const tools = ctx.get('tools');
  if (tools) {
    ctx.effect(() => tools.register({
      name: 'recite_add',
      description: 'Add an article to the local Recite library and schedule its first recall by the Ebbinghaus ladder. Returns the article id and first due time.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short title used to find the article later.' },
          content: { type: 'string', description: 'The full text to memorise.' },
          tags: { type: 'array', items: { type: 'string' }, description: 'Optional labels.' }
        },
        required: ['title', 'content'],
        additionalProperties: false
      },
      output: { schema: { type: 'object' }, render: jsonRender },
      async execute(args) {
        const data = await store.read();
        const a = args || {};
        if (!a.title || !a.content) throw new Error('title and content are required');
        return store.mutate((d) => {
          const iv = normalizeIntervals(d.settings.intervals);
          const sch = initialSchedule(iv);
          const article = {
            id: newId(),
            title: String(a.title).slice(0, 200),
            content: String(a.content),
            tags: Array.isArray(a.tags) ? a.tags.map(String).slice(0, 12) : [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            stage: 0,
            intervalDays: sch.intervalDays,
            dueAt: sch.dueAt,
            lastScore: null,
            lastReviewAt: null,
            reviewCount: 0
          };
          d.articles.push(article);
          return { id: article.id, title: article.title, dueAt: article.dueAt, intervalDays: article.intervalDays, chars: article.content.replace(/\s+/g, '').length };
        });
      }
    }), 'recite:tool:add');

    ctx.effect(() => tools.register({
      name: 'recite_list',
      description: 'List Recite articles with their schedule and last score. Use dueOnly to see what is due for recall now.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Case-insensitive match on title, content, or tags.' },
          dueOnly: { type: 'boolean', description: 'Only articles whose due time has passed.' }
        },
        additionalProperties: false
      },
      output: { schema: { type: 'object' }, render: jsonRender },
      async execute(args) {
        const a = args || {};
        const data = await store.read();
        const now = Date.now();
        let list = data.articles.slice();
        const q = String(a.query || '').trim().toLowerCase();
        if (q) {
          list = list.filter((x) => (x.title + '\n' + x.content + '\n' + x.tags.join(' ')).toLowerCase().includes(q));
        }
        if (a.dueOnly) list = list.filter((x) => new Date(x.dueAt).getTime() <= now);
        list.sort((x, y) => new Date(x.dueAt) - new Date(y.dueAt));
        return { count: list.length, articles: list.map(publicArticle), statePath };
      }
    }), 'recite:tool:list');

    ctx.effect(() => tools.register({
      name: 'recite_due',
      description: 'List the articles due for recall right now, most overdue first, with days since the last attempt.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
      output: { schema: { type: 'object' }, render: jsonRender },
      async execute() {
        const data = await store.read();
        const now = Date.now();
        return {
          due: dueList(data, now).map((x) => {
            const item = publicArticle(x);
            const days = x.lastReviewAt ? Math.floor((now - new Date(x.lastReviewAt).getTime()) / 86400000) : null;
            return { ...item, daysSinceLast: days };
          }),
          stats: statsOf(data, now)
        };
      }
    }), 'recite:tool:due');

    ctx.effect(() => tools.register({
      name: 'recite_check',
      description: 'Grade a written recall of an article: compares the text against the original, reports the fit score with per-dimension metrics and the clauses that were missed, then reschedules the article. Recalling drops the next review by the score; the result is saved to history.',
      parameters: {
        type: 'object',
        properties: {
          article: { type: 'string', description: 'Article id or exact title.' },
          text: { type: 'string', description: 'What the user wrote from memory.' },
          durationSec: { type: 'number', description: 'Time spent recalling, in seconds.' }
        },
        required: ['article', 'text'],
        additionalProperties: false
      },
      output: { schema: { type: 'object' }, render: jsonRender },
      async execute(args) {
        const a = args || {};
        const { result, schedule, article } = await grade({ key: a.article, text: a.text, durationSec: a.durationSec });
        return {
          article,
          score: result.score,
          grade: result.grade,
          metrics: {
            charF1: Math.round(result.charF1 * 100),
            wordF1: Math.round(result.wordF1 * 100),
            sentenceRecall: Math.round(result.sentRecall * 100),
            clauseRecall: Math.round(result.clauseRecall * 100),
            charRecall: Math.round(result.charRecall * 100)
          },
          missingClauses: result.missingClauses.slice(0, 10).map((s) => ({ text: s.text, match: Math.round(s.sim * 100) })),
          extraSentences: result.extra.length,
          nextReview: schedule,
          summary: result.score >= 90
            ? 'Strong recall; the interval moved up.'
            : result.score >= 70
              ? 'Passable recall; same rung again.'
              : 'Weak recall; the ladder stepped back.'
        };
      }
    }), 'recite:tool:check');

    ctx.effect(() => tools.register({
      name: 'recite_remove',
      description: 'Remove an article from the Recite library by id or exact title. Past recall records stay in history.',
      parameters: {
        type: 'object',
        properties: { article: { type: 'string', description: 'Article id or exact title.' } },
        required: ['article'],
        additionalProperties: false
      },
      output: { schema: { type: 'object' }, render: jsonRender },
      async execute(args) {
        const key = String((args && args.article) || '');
        return store.mutate((data) => {
          const article = findArticle(data, key);
          if (!article) throw new Error('Article not found: ' + key);
          data.articles = data.articles.filter((x) => x.id !== article.id);
          return { removed: article.id, title: article.title, remaining: data.articles.length };
        });
      }
    }), 'recite:tool:remove');
  }

  /* ------------------------------------------------------------------ *
   * JSON API for the Client panel
   * ------------------------------------------------------------------ */
  const webServer = ctx.get('webServer');
  if (webServer) {
    const json = (value, status = 200) => new Response(JSON.stringify(value), {
      status,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
    });

    const readBody = async (req) => {
      try {
        const body = await req.json();
        return body && typeof body === 'object' ? body : {};
      } catch {
        return {};
      }
    };

    ctx.effect(() => webServer.register({
      kind: 'prefix',
      path: '/recite',
      auth: 'required',
      async resource(request) {
        const url = new URL(request.url);
        const route = url.pathname.replace(/^\/recite\/api\/?/, '');
        try {
          if (request.method === 'GET' && (route === '' || route === 'state')) {
            const data = await store.read();
            return json(stateView(data));
          }
          if (request.method === 'GET' && route === 'article') {
            const data = await store.read();
            const article = findArticle(data, url.searchParams.get('id'));
            if (!article) return json({ error: 'Article not found' }, 404);
            return json({ article: publicArticle(article), content: article.content });
          }
          if (request.method === 'GET' && route === 'history') {
            const data = await store.read();
            const limit = Math.max(1, Math.min(200, Number(url.searchParams.get('limit')) || 50));
            return json({ sessions: data.sessions.slice(0, limit) });
          }
          if (request.method === 'POST' && route === 'add') {
            const body = await readBody(request);
            if (!body.title || !body.content) return json({ error: 'title and content are required' }, 400);
            const created = await store.mutate((data) => {
              const sch = initialSchedule(data.settings.intervals);
              const article = {
                id: newId(),
                title: String(body.title).slice(0, 200),
                content: String(body.content),
                tags: Array.isArray(body.tags) ? body.tags.map(String).slice(0, 12) : [],
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                stage: 0,
                intervalDays: sch.intervalDays,
                dueAt: sch.dueAt,
                lastScore: null,
                lastReviewAt: null,
                reviewCount: 0
              };
              data.articles.push(article);
              return article;
            });
            return json({ article: publicArticle(created) });
          }
          if (request.method === 'POST' && route === 'update') {
            const body = await readBody(request);
            const updated = await store.mutate((data) => {
              const article = findArticle(data, body.id);
              if (!article) throw new Error('Article not found');
              if (typeof body.title === 'string' && body.title.trim()) article.title = body.title.trim().slice(0, 200);
              if (typeof body.content === 'string' && body.content.trim()) article.content = body.content;
              if (Array.isArray(body.tags)) article.tags = body.tags.map(String).slice(0, 12);
              article.updatedAt = new Date().toISOString();
              return publicArticle(article);
            });
            return json({ article: updated });
          }
          if (request.method === 'POST' && route === 'remove') {
            const body = await readBody(request);
            const removed = await store.mutate((data) => {
              const article = findArticle(data, body.id);
              if (!article) throw new Error('Article not found');
              data.articles = data.articles.filter((x) => x.id !== article.id);
              return article.id;
            });
            return json({ removed });
          }
          if (request.method === 'POST' && route === 'check') {
            const body = await readBody(request);
            if (!body.id || typeof body.text !== 'string') return json({ error: 'id and text are required' }, 400);
            const { result, schedule, article, stageBefore } = await grade({
              key: body.id,
              text: body.text,
              durationSec: body.durationSec
            });
            return json({
              article,
              score: result.score,
              grade: result.grade,
              metrics: {
                charF1: result.charF1,
                wordF1: result.wordF1,
                sentRecall: result.sentRecall,
                clauseRecall: result.clauseRecall,
                charRecall: result.charRecall,
                charPrecision: result.charPrecision
              },
              counts: { origLen: result.origLen, typedLen: result.typedLen, clauseCount: result.clauseCount },
              missingClauses: result.missingClauses.slice(0, 14),
              extra: result.extra.slice(0, 8),
              ops: result.ops,
              diffAvailable: result.diffAvailable,
              elapsedSec: result.elapsedSec,
              schedule: { ...schedule, stageBefore },
              at: result.at
            });
          }
          if (request.method === 'POST' && route === 'settings') {
            const body = await readBody(request);
            await store.mutate((data) => {
              if (body.intervals != null) data.settings.intervals = normalizeIntervals(parseIntervals(body.intervals));
              if (body.dailyGoal != null) data.settings.dailyGoal = Math.max(0, Math.min(30, parseInt(body.dailyGoal, 10) || 0));
              if (body.strictPunct != null) data.settings.strictPunct = !!body.strictPunct;
            });
            return json({ settings: (await store.read()).settings });
          }
          return json({ error: 'Not found: ' + route }, 404);
        } catch (error) {
          return json({ error: String(error && error.message || error) }, 400);
        }
      }
    }), 'recite:web-route');
  }
}
