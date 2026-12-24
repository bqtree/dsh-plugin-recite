/**
 * Recite HTTP API — pure request handling, shared by the web route and tests.
 */
import {
  compare, scheduleNext, initialSchedule, parseIntervals
} from './engine.js';
import {
  publicArticle, publicRevision, dueList, statsOf, newId, normalizeMode,
  normalizeRating, ARTICLE_MODES, FORMULA_RATINGS, REVISION_LIMIT
} from './store.js';
import { makeBackup, parseBackup, mergeBackup } from './backup.js';
import { SAMPLE_ARTICLES } from './samples.js';
import { MAX_ARTICLE_CHARS, MAX_RECALL_CHARS, tooLong } from './limits.js';

function findArticle(data, key) {
  const k = String(key || '').trim();
  if (!k) return null;
  return data.articles.find((a) => a.id === k)
    || data.articles.find((a) => a.title === k)
    || data.articles.find((a) => a.title.toLowerCase() === k.toLowerCase())
    || null;
}

export function createApi({ store, statePath }) {
  const ok = (body, status = 200) => ({ status, body });

  function grade(data, { id, text, durationSec }) {
    const article = findArticle(data, id);
    if (!article) throw new Error('Article not found');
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
      at: result.at,
      score: result.score,
      charF1: Math.round(result.charF1 * 100),
      wordF1: Math.round(result.wordF1 * 100),
      sentRecall: Math.round(result.sentRecall * 100),
      elapsedSec: result.elapsedSec,
      stageBefore,
      stageAfter: sch.stage,
      intervalDays: article.intervalDays
    });
    if (data.sessions.length > 800) data.sessions.length = 800;

    return {
      article: publicArticle(article),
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
      schedule: { ...sch, stageBefore },
      at: result.at
    };
  }

  /**
   * @param {{ method: string, path: string, query?: Record<string,string>, body?: any }} request
   * path is relative to /recite/api ('' | 'state' | 'article' | ...)
   */
  async function handle(request) {
    const method = String(request.method || 'GET').toUpperCase();
    const route = String(request.path || '').replace(/^\/+|\/+$/g, '');
    const query = request.query || {};
    const body = request.body || {};

    try {
      if (method === 'GET' && (route === '' || route === 'state')) {
        const data = await store.read();
        return ok({
          settings: data.settings,
          articles: data.articles.slice().sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt)).map(publicArticle),
          due: dueList(data).map(publicArticle),
          stats: statsOf(data),
          statePath,
          now: Date.now()
        });
      }

      if (method === 'GET' && route === 'article') {
        const data = await store.read();
        const article = findArticle(data, query.id);
        if (!article) return ok({ error: 'Article not found' }, 404);
        return ok({
          article: publicArticle(article),
          content: article.content,
          revisions: (article.revisions || []).map(publicRevision)
        });
      }

      if (method === 'GET' && route === 'revision') {
        const data = await store.read();
        const article = findArticle(data, query.articleId || query.article || query.id);
        if (!article) return ok({ error: 'Article not found' }, 404);
        const revision = (article.revisions || []).find((r) => r.id === String(query.revisionId || ''));
        if (!revision) return ok({ error: 'Revision not found' }, 404);
        return ok({ revision: { ...publicRevision(revision), content: revision.content } });
      }

      if (method === 'GET' && route === 'history') {
        const data = await store.read();
        const limit = Math.max(1, Math.min(200, Number(query.limit) || 50));
        return ok({ sessions: data.sessions.slice(0, limit) });
      }

      if (method === 'POST' && route === 'add') {
        if (!body.title || !body.content) return ok({ error: 'title and content are required' }, 400);
        if (tooLong(body.content, MAX_ARTICLE_CHARS)) return ok({ error: 'Article is too long' }, 400);
        if (body.mode != null && !ARTICLE_MODES.includes(body.mode)) return ok({ error: 'Invalid article mode' }, 400);
        const mode = normalizeMode(body.mode);
        const article = await store.mutate((data) => {
          const sch = initialSchedule(data.settings.intervals, Date.now());
          const created = {
            id: newId(),
            title: String(body.title).slice(0, 200),
            content: String(body.content),
            mode,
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
          data.articles.push(created);
          return created;
        });
        return ok({ article: publicArticle(article) });
      }

      if (method === 'POST' && route === 'update') {
        if (tooLong(body.content, MAX_ARTICLE_CHARS)) return ok({ error: 'Article is too long' }, 400);
        if (body.mode != null && !ARTICLE_MODES.includes(body.mode)) return ok({ error: 'Invalid article mode' }, 400);
        const updated = await store.mutate((data) => {
          const article = findArticle(data, body.id);
          if (!article) throw new Error('Article not found');
          const now = Date.now();
          const at = new Date(now).toISOString();
          const nextTitle = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 200) : article.title;
          const nextContent = typeof body.content === 'string' && body.content.trim() ? body.content : article.content;
          const nextMode = body.mode != null ? normalizeMode(body.mode) : normalizeMode(article.mode);
          const changed = nextContent !== article.content || nextMode !== normalizeMode(article.mode);
          if (changed) {
            // Keep the version that is being replaced. Most recent first, capped.
            article.revisions = [
              {
                id: newId(),
                content: article.content,
                mode: normalizeMode(article.mode),
                createdAt: article.updatedAt || at
              },
              ...(article.revisions || [])
            ].slice(0, REVISION_LIMIT);
          }
          article.title = nextTitle;
          article.content = nextContent;
          article.mode = nextMode;
          if (Array.isArray(body.tags)) article.tags = body.tags.map(String).slice(0, 12);
          if (body.resetProgress === true) {
            const sch = initialSchedule(data.settings.intervals, now);
            article.stage = sch.stage;
            article.intervalDays = sch.intervalDays;
            article.dueAt = sch.dueAt;
            article.lastScore = null;
            article.lastReviewAt = null;
            article.lastRating = null;
            article.reviewCount = 0;
          }
          article.updatedAt = at;
          return publicArticle(article);
        });
        return ok({ article: updated });
      }

      if (method === 'POST' && route === 'remove') {
        const removed = await store.mutate((data) => {
          const article = findArticle(data, body.id);
          if (!article) throw new Error('Article not found');
          data.articles = data.articles.filter((x) => x.id !== article.id);
          return article.id;
        });
        return ok({ removed });
      }

      if (method === 'POST' && route === 'check') {
        if (!body.id || typeof body.text !== 'string') return ok({ error: 'id and text are required' }, 400);
        if (tooLong(body.text, MAX_RECALL_CHARS)) return ok({ error: 'Recall text is too long' }, 400);
        const result = await store.mutate((data) => grade(data, body));
        return ok(result);
      }

      if (method === 'POST' && route === 'skip') {
        if (!body.id) return ok({ error: 'id is required' }, 400);
        const result = await store.mutate((data) => {
          const article = findArticle(data, body.id);
          if (!article) throw new Error('Article not found');
          const isFormula = article.mode === 'formula';
          let rating = null;
          if (isFormula || body.rating != null) {
            rating = body.rating == null ? 'known' : String(body.rating);
            if (!FORMULA_RATINGS.includes(rating) || normalizeRating(rating) !== rating) {
              const error = new Error('Invalid formula rating');
              error.status = 400;
              throw error;
            }
          }
          const stageBefore = article.stage | 0;
          // Text "I know it" without a rating keeps the legacy free skip
          // (score 100). A fuzzy/unknown self-rating skips the grader without
          // producing a fit score: fuzzy stays, unknown returns to rung 1.
          const legacyTextSkip = !isFormula && rating == null;
          const score = rating === 'fuzzy' ? 70 : rating === 'unknown' ? 30 : 100;
          const now = Date.now();
          const at = new Date(now).toISOString();
          const sch = scheduleNext(article, score, data.settings.intervals, now);
          article.stage = sch.stage;
          article.intervalDays = Math.round(sch.intervalDays * 100) / 100;
          article.dueAt = sch.dueAt;
          article.lastScore = legacyTextSkip ? 100 : null;
          article.lastReviewAt = at;
          article.lastRating = rating;
          article.reviewCount = (article.reviewCount | 0) + 1;
          article.updatedAt = article.lastReviewAt;
          data.sessions.unshift({
            id: newId(),
            articleId: article.id,
            title: article.title,
            at: article.lastReviewAt,
            score: legacyTextSkip ? 100 : null,
            charF1: 0,
            wordF1: 0,
            sentRecall: 0,
            elapsedSec: Math.max(0, Number(body.durationSec) || 0),
            stageBefore,
            stageAfter: sch.stage,
            intervalDays: article.intervalDays,
            skipped: true,
            ...(rating ? { rating } : {})
          });
          if (data.sessions.length > 800) data.sessions.length = 800;
          return {
            article: publicArticle(article),
            schedule: { ...sch, stageBefore },
            skipped: true,
            ...(rating ? { rating } : {})
          };
        });
        return ok(result);
      }

      if (method === 'POST' && route === 'settings') {
        await store.mutate((data) => {
          if (body.intervals != null) data.settings.intervals = parseIntervals(body.intervals);
          if (body.strictPunct != null) data.settings.strictPunct = !!body.strictPunct;
          if (body.showBadge != null) data.settings.showBadge = !!body.showBadge;
        });
        return ok({ settings: (await store.read()).settings });
      }

      if (method === 'GET' && route === 'backup') {
        return ok(makeBackup(await store.read()));
      }

      if (method === 'POST' && route === 'import') {
        const mode = body.mode === 'replace' ? 'replace' : 'merge';
        const incoming = parseBackup(body.backup != null ? body.backup : body);
        const result = await store.mutate(async (data) => {
          if (mode === 'replace') {
            const backupPath = await store.backup();
            data.version = incoming.version;
            data.settings = { ...incoming.settings };
            data.articles = incoming.articles;
            data.sessions = incoming.sessions.slice(0, 800);
            return {
              mode,
              articles: { added: incoming.articles.length, skipped: 0, renamed: 0 },
              sessions: { added: incoming.sessions.length, skipped: 0 },
              settingsAdopted: true,
              backupPath
            };
          }
          const merged = mergeBackup(data, incoming);
          data.settings = merged.data.settings;
          data.articles = merged.data.articles;
          data.sessions = merged.data.sessions;
          return { mode, ...merged.stats, backupPath: null };
        });
        return ok(result);
      }

      if (method === 'POST' && route === 'seed-samples') {
        const result = await store.mutate((data) => {
          // Checked inside the serialized mutation, so a concurrent add or a
          // second click can never overwrite or duplicate an existing library.
          if (data.articles.length) {
            const conflict = new Error('Library is not empty');
            conflict.status = 409;
            throw conflict;
          }
          const now = Date.now();
          const created = [];
          for (const sample of SAMPLE_ARTICLES) {
            const sch = initialSchedule(data.settings.intervals, now);
            const at = new Date(now).toISOString();
            const article = {
              id: newId(),
              title: sample.title,
              content: sample.content,
              mode: 'text',
              tags: sample.tags.slice(),
              createdAt: at,
              updatedAt: at,
              stage: 0,
              intervalDays: sch.intervalDays,
              dueAt: sch.dueAt,
              lastScore: null,
              lastReviewAt: null,
              reviewCount: 0
            };
            data.articles.push(article);
            created.push(publicArticle(article));
          }
          return { added: created.length, articles: created };
        });
        return ok(result);
      }

      return ok({ error: 'Not found: ' + route }, 404);
    } catch (error) {
      const payload = { error: String(error && error.message || error) };
      if (error && error.code) payload.code = error.code;
      if (error && error.preservedPath) payload.preservedPath = error.preservedPath;
      return ok(payload, (error && error.status) || 400);
    }
  }

  return { handle };
}
