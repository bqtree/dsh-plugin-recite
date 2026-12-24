/**
 * Recite — Host half.
 *
 * Owns the article library, the Ebbinghaus schedule, and the similarity report.
 * Exposes model tools (recite_*) and the JSON API the Client page calls.
 */
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { Store, publicArticle, dueList, statsOf, newId, normalizeMode, ARTICLE_MODES } from './lib/store.js';
import { compare, scheduleNext, initialSchedule, normalizeIntervals } from './lib/engine.js';
import { createApi } from './lib/api.js';
import { DraftStore } from './lib/drafts.js';
import {
  MAX_BODY_BYTES, MAX_ARTICLE_CHARS, MAX_RECALL_CHARS, tooLong
} from './lib/limits.js';

const here = path.dirname(fileURLToPath(import.meta.url));

// Wait for the tool registry before applying: without this, a boot-time
// activation can run before `tools`/`webServer` exist, register nothing, and
// leave the row "active" with no tools and no route.
export const inject = ['tools'];

function dshHome() {
  return process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
}

function jsonRender(args, value) {
  return [{ type: 'text', text: JSON.stringify(value, null, 2) }];
}

/** Read a request body with a hard byte cap; throws a 413-tagged error when over. */
export async function readRequestBody(req, maxBytes = MAX_BODY_BYTES) {
  const chunks = [];
  let total = 0;
  let tooLarge = false;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      tooLarge = true;
      chunks.length = 0;
      continue;
    }
    if (!tooLarge) chunks.push(chunk);
  }
  if (tooLarge) {
    const error = new Error('Request body too large');
    error.status = 413;
    error.code = 'BODY_TOO_LARGE';
    throw error;
  }
  return Buffer.concat(chunks).toString('utf8');
}

function findArticle(data, key) {
  const k = String(key || '').trim();
  if (!k) return null;
  const active = data.articles.filter((a) => !a.deletedAt);
  return active.find((a) => a.id === k)
    || active.find((a) => a.title === k)
    || active.find((a) => a.title.toLowerCase() === k.toLowerCase())
    || null;
}

export function apply(ctx, config = {}) {
  const statePath = config.statePath
    ? String(config.statePath)
    : path.join(dshHome(), 'recite', 'state.json');
  const store = new Store(statePath);
  const draftStore = new DraftStore(config.draftPath
    ? String(config.draftPath)
    : path.join(path.dirname(statePath), 'drafts.json'));
  const api = createApi({ store, statePath, draftStore });

  function stateView(data) {
    const active = data.articles.filter((a) => !a.deletedAt);
    const trash = data.articles.filter((a) => a.deletedAt).slice().sort((a, b) => new Date(b.deletedAt) - new Date(a.deletedAt));
    return {
      settings: data.settings,
      articles: active.slice().sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt)).map(publicArticle),
      due: dueList(data).map(publicArticle),
      trash: trash.map(publicArticle),
      stats: statsOf(data),
      statePath,
      now: Date.now()
    };
  }

  async function grade(input) {
    const { key, text, durationSec } = input;
    if (tooLong(text, MAX_RECALL_CHARS)) {
      const error = new Error('Recall text is too long');
      error.status = 400;
      throw error;
    }
    const graded = await store.mutate((data) => {
      const article = findArticle(data, key);
      if (!article) throw new Error('Article not found: ' + key);
      if (article.mode === 'formula') {
        const error = new Error('Formula articles are marked as memorised, not graded');
        error.status = 400;
        throw error;
      }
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

      data.sessions.unshift({
        id: newId(),
        articleId: article.id,
        title: article.title,
        mode: article.mode,
        at: result.at,
        score: result.score,
        charF1: Math.round(result.charF1 * 100),
        wordF1: Math.round(result.wordF1 * 100),
        sentRecall: Math.round(result.sentRecall * 100),
        elapsedSec: result.elapsedSec,
        stageBefore,
        stageAfter: sch.stage,
        intervalDays: article.intervalDays,
        missing: result.missingClauses.slice(0, 6).map((c) => ({
          text: String(c.text || '').slice(0, 240),
          sim: Number(c.sim) || 0
        }))
      });
      if (data.sessions.length > 800) data.sessions.length = 800;

      return { article: publicArticle(article), result, schedule: sch, stageBefore };
    });
    try { await draftStore.clear(graded.article.id); } catch { /* scratch data */ }
    return graded;
  }

  /* ------------------------------------------------------------------ *
   * Model tools
   * ------------------------------------------------------------------ */
  const tools = ctx.tools;
  {
    ctx.effect(() => tools.register({
      name: 'recite_add',
      description: 'Add an article to the local Recite library and schedule its first recall from the configured review timeline (first entry in hours, default 12h). Use mode "formula" for a math formula written in Markdown + LaTeX ($...$ inline, $$...$$ block); formula articles show the rendered original and use three-level self-rating (I know it / A bit fuzzy / Not yet), with no typing or grading. Returns the article id and first due time.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short title used to find the article later.' },
          content: { type: 'string', description: 'The full text to memorise (Markdown + LaTeX for formula mode).' },
          mode: { type: 'string', enum: ['text', 'formula'], description: 'Article mode: text (default, dictation + fit score) or formula (Markdown + LaTeX, self-marked only).' },
          tags: { type: 'array', items: { type: 'string' }, description: 'Optional labels.' }
        },
        required: ['title', 'content'],
        additionalProperties: false
      },
      output: { schema: { type: 'object' }, render: jsonRender },
      async execute(args) {
        const a = args || {};
        if (!a.title || !a.content) throw new Error('title and content are required');
        if (tooLong(a.content, MAX_ARTICLE_CHARS)) {
          const error = new Error('Article is too long');
          error.status = 400;
          throw error;
        }
        if (a.mode != null && !ARTICLE_MODES.includes(a.mode)) throw new Error('Invalid article mode');
        const mode = normalizeMode(a.mode);
        return store.mutate((d) => {
          const sch = initialSchedule(d.settings.intervals, Date.now());
          const article = {
            id: newId(),
            title: String(a.title).slice(0, 200),
            content: String(a.content),
            mode,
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
          return { id: article.id, title: article.title, mode: article.mode, dueAt: article.dueAt, intervalDays: article.intervalDays, chars: article.content.replace(/\s+/g, '').length };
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
        let list = data.articles.filter((a) => !a.deletedAt);
        const q = String(a.query || '').trim().toLowerCase();
        if (q) list = list.filter((x) => (x.title + '\n' + x.content + '\n' + x.tags.join(' ')).toLowerCase().includes(q));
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
          due: dueList(data).map((x) => {
            const item = publicArticle(x);
            const days = x.lastReviewAt ? Math.floor((now - new Date(x.lastReviewAt).getTime()) / 86400000) : null;
            return { ...item, daysSinceLast: days };
          }),
          stats: statsOf(data)
        };
      }
    }), 'recite:tool:due');

    ctx.effect(() => tools.register({
      name: 'recite_check',
      description: 'Grade a written recall of a text article: compares the text against the original, reports the fit score with per-dimension metrics and the clauses that were missed, then reschedules the article. The result is saved to history. Formula articles use three-level self-rating and are not graded, so this tool returns an error for them.',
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
      description: 'Move an article to the recycle bin by id or exact title. Past recall records stay in history and the UI can restore it from Trash.',
      parameters: {
        type: 'object',
        properties: { article: { type: 'string', description: 'Article id or exact title.' } },
        required: ['article'],
        additionalProperties: false
      },
      output: { schema: { type: 'object' }, render: jsonRender },
      async execute(args) {
        const key = String((args && args.article) || '');
        const result = await store.mutate((data) => {
          const article = findArticle(data, key);
          if (!article) throw new Error('Article not found: ' + key);
          const at = new Date().toISOString();
          article.deletedAt = at;
          article.updatedAt = at;
          return {
            removed: article.id,
            title: article.title,
            remaining: data.articles.filter((a) => !a.deletedAt).length
          };
        });
        try { await draftStore.clear(result.removed); } catch { /* scratch data */ }
        return result;
      }
    }), 'recite:tool:remove');
  }

  /* ------------------------------------------------------------------ *
   * JSON API for the Client page (handler route: every HTTP method)
   * ------------------------------------------------------------------ */
  ctx.inject(['webServer'], (scope) => {
    const webServer = scope.webServer;
    ctx.effect(() => webServer.register({
      kind: 'prefix',
      path: '/recite',
      auth: 'required',
      async handler(req, res) {
        const url = new URL(req.url || '/', 'http://127.0.0.1');
        const route = url.pathname.replace(/^\/recite\/api\/?/, '');
        const query = {};
        url.searchParams.forEach((v, k) => { query[k] = v; });

        let body = {};
        if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
          let raw;
          try {
            raw = await readRequestBody(req);
          } catch (error) {
            res.statusCode = error.status || 400;
            res.setHeader('content-type', 'application/json; charset=utf-8');
            res.setHeader('cache-control', 'no-store');
            res.end(JSON.stringify({ error: String(error.message || error), code: error.code }));
            return;
          }
          if (raw) {
            try { body = JSON.parse(raw); } catch { body = {}; }
          }
        }

        const { status, body: payload } = await api.handle({
          method: req.method || 'GET',
          path: route,
          query,
          body
        });

        res.statusCode = status;
        res.setHeader('content-type', 'application/json; charset=utf-8');
        res.setHeader('cache-control', 'no-store');
        res.end(JSON.stringify(payload));
      }
    }), 'recite:web-route');
  });
}
