/**
 * Recite HTTP API — pure request handling, shared by the web route and tests.
 */
import path from 'node:path';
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
import { DraftStore } from './drafts.js';
import { buildAnalytics } from './analytics.js';

function findArticle(data, key, { includeDeleted = false } = {}) {
  const k = String(key || '').trim();
  if (!k) return null;
  const pool = includeDeleted ? data.articles : data.articles.filter((a) => !a.deletedAt);
  return pool.find((a) => a.id === k)
    || pool.find((a) => a.title === k)
    || pool.find((a) => a.title.toLowerCase() === k.toLowerCase())
    || null;
}

export function createApi({ store, statePath, draftStore }) {
  const ok = (body, status = 200) => ({ status, body });
  const drafts = draftStore || new DraftStore(path.join(path.dirname(statePath), 'drafts.json'));
  const clearDrafts = async (ids) => {
    try {
      if (Array.isArray(ids)) await drafts.clearMany(ids);
      else await drafts.clear(ids);
    } catch { /* draft cleanup must not fail the request */ }
  };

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
        const active = data.articles.filter((a) => !a.deletedAt);
        const trash = data.articles.filter((a) => a.deletedAt).slice().sort((a, b) => new Date(b.deletedAt) - new Date(a.deletedAt));
        return ok({
          settings: data.settings,
          articles: active.slice().sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt)).map(publicArticle),
          due: dueList(data).map(publicArticle),
          trash: trash.map(publicArticle),
          stats: statsOf(data),
          statePath,
          now: Date.now()
        });
      }

      if (method === 'GET' && route === 'article') {
        const data = await store.read();
        const article = findArticle(data, query.id);
        if (!article) return ok({ error: 'Article not found' }, 404);
        const draft = await drafts.get(article.id);
        return ok({
          article: publicArticle(article),
          content: article.content,
          revisions: (article.revisions || []).map(publicRevision),
          draft: draft ? { text: draft.text, elapsedSec: draft.elapsedSec, savedAt: draft.savedAt } : null,
          draftStale: !!(draft && draft.contentUpdatedAt !== (article.contentUpdatedAt || article.updatedAt))
        });
      }

      if (method === 'GET' && route === 'draft') {
        const data = await store.read();
        const article = findArticle(data, query.articleId || query.article || query.id);
        if (!article) return ok({ error: 'Article not found' }, 404);
        const draft = await drafts.get(article.id);
        return ok({
          draft: draft ? { text: draft.text, elapsedSec: draft.elapsedSec, savedAt: draft.savedAt } : null,
          draftStale: !!(draft && draft.contentUpdatedAt !== (article.contentUpdatedAt || article.updatedAt))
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
        const articleById = new Map(data.articles.map((a) => [a.id, a]));
        let sessions = data.sessions.map((s) => ({
          ...s,
          mode: s.mode || (articleById.get(s.articleId) && articleById.get(s.articleId).mode) || 'text'
        }));
        if (query.articleId) {
          const articleId = String(query.articleId);
          sessions = sessions.filter((s) => s.articleId === articleId);
        }
        if (query.mode === 'text' || query.mode === 'formula') {
          sessions = sessions.filter((s) => s.mode === query.mode);
        }
        const days = Number(query.days);
        if (Number.isFinite(days) && days > 0) {
          const cutoff = Date.now() - days * 86400000;
          sessions = sessions.filter((s) => Date.parse(s.at) >= cutoff);
        }
        const limit = Math.max(1, Math.min(200, Number(query.limit) || 50));
        return ok({
          sessions: sessions.slice(0, limit).map(({ missing, ...s }) => ({
            ...s,
            missingCount: Array.isArray(missing) ? missing.length : 0
          }))
        });
      }

      if (method === 'GET' && route === 'analytics') {
        return ok(buildAnalytics(await store.read()));
      }

      if (method === 'POST' && route === 'draft') {
        if (!body.articleId) return ok({ error: 'articleId is required' }, 400);
        const data = await store.read();
        const article = findArticle(data, body.articleId);
        if (!article) return ok({ error: 'Article not found' }, 404);
        if (body.text != null && typeof body.text !== 'string') return ok({ error: 'Invalid draft text' }, 400);
        if (tooLong(body.text, MAX_RECALL_CHARS)) return ok({ error: 'Recall text is too long' }, 400);
        const text = typeof body.text === 'string' ? body.text : '';
        if (!text.trim()) {
          await drafts.clear(article.id);
          return ok({ draft: null });
        }
        const draft = await drafts.put({
          articleId: article.id,
          text,
          elapsedSec: body.elapsedSec,
          contentUpdatedAt: article.contentUpdatedAt || article.updatedAt
        });
        return ok({
          draft: { articleId: draft.articleId, elapsedSec: draft.elapsedSec, savedAt: draft.savedAt }
        });
      }

      if (method === 'POST' && route === 'add') {
        if (!body.title || !body.content) return ok({ error: 'title and content are required' }, 400);
        if (tooLong(body.content, MAX_ARTICLE_CHARS)) return ok({ error: 'Article is too long' }, 400);
        if (body.mode != null && !ARTICLE_MODES.includes(body.mode)) return ok({ error: 'Invalid article mode' }, 400);
        const mode = normalizeMode(body.mode);
        const article = await store.mutate((data) => {
          const sch = initialSchedule(data.settings.intervals, Date.now());
          const at = new Date().toISOString();
          const created = {
            id: newId(),
            title: String(body.title).slice(0, 200),
            content: String(body.content),
            mode,
            tags: Array.isArray(body.tags) ? body.tags.map(String).slice(0, 12) : [],
            createdAt: at,
            updatedAt: at,
            contentUpdatedAt: at,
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
            article.contentUpdatedAt = at;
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
          const at = new Date().toISOString();
          article.deletedAt = at;
          article.updatedAt = at;
          return article.id;
        });
        await clearDrafts(removed);
        return ok({ removed, trashed: true });
      }

      if (method === 'POST' && route === 'restore') {
        if (!body.id) return ok({ error: 'id is required' }, 400);
        const restored = await store.mutate((data) => {
          const article = findArticle(data, body.id, { includeDeleted: true });
          if (!article) throw new Error('Article not found');
          if (article.deletedAt) {
            article.deletedAt = null;
            article.updatedAt = new Date().toISOString();
          }
          return article;
        });
        return ok({ article: publicArticle(restored) });
      }

      if (method === 'POST' && route === 'purge') {
        if (!body.id) return ok({ error: 'id is required' }, 400);
        const purged = await store.mutate((data) => {
          const article = data.articles.find((a) => a.id === String(body.id) && a.deletedAt);
          if (!article) {
            const error = new Error('Article not in trash');
            error.status = 404;
            throw error;
          }
          data.articles = data.articles.filter((x) => x.id !== article.id);
          return article.id;
        });
        await clearDrafts(purged);
        return ok({ purged });
      }

      if (method === 'POST' && route === 'purge-trash') {
        const purged = await store.mutate((data) => {
          const ids = data.articles.filter((a) => a.deletedAt).map((a) => a.id);
          data.articles = data.articles.filter((a) => !a.deletedAt);
          return ids;
        });
        await clearDrafts(purged);
        return ok({ purged: purged.length });
      }

      if (method === 'POST' && route === 'batch') {
        const ids = Array.isArray(body.ids)
          ? Array.from(new Set(body.ids.map(String).filter(Boolean))).slice(0, 500)
          : [];
        if (!ids.length) return ok({ error: 'ids is required' }, 400);
        const action = String(body.action || 'trash');
        if (action === 'trash' || action === 'restore' || action === 'purge') {
          const outcome = await store.mutate((data) => {
            const at = new Date().toISOString();
            let changed = 0;
            const purgedIds = [];
            for (const id of ids) {
              const article = data.articles.find((a) => a.id === id);
              if (!article) continue;
              if (action === 'trash' && !article.deletedAt) {
                article.deletedAt = at;
                article.updatedAt = at;
                changed += 1;
              } else if (action === 'restore' && article.deletedAt) {
                article.deletedAt = null;
                article.updatedAt = at;
                changed += 1;
              } else if (action === 'purge' && article.deletedAt) {
                data.articles = data.articles.filter((x) => x.id !== id);
                purgedIds.push(id);
                changed += 1;
              }
            }
            return { changed, purgedIds };
          });
          await clearDrafts(action === 'purge' ? outcome.purgedIds : ids);
          return ok({ action, changed: outcome.changed });
        }
        if (action === 'tag') {
          const add = Array.isArray(body.add)
            ? Array.from(new Set(body.add.map((s) => String(s).trim().slice(0, 40)).filter(Boolean)))
            : [];
          const remove = Array.isArray(body.remove)
            ? Array.from(new Set(body.remove.map((s) => String(s).trim()).filter(Boolean)))
            : [];
          if (!add.length && !remove.length) return ok({ error: 'tags are required' }, 400);
          const changed = await store.mutate((data) => {
            let count = 0;
            const at = new Date().toISOString();
            for (const id of ids) {
              const article = data.articles.find((a) => a.id === id && !a.deletedAt);
              if (!article) continue;
              let tags = (article.tags || []).filter((t) => !remove.includes(t));
              for (const tag of add) {
                if (!tags.includes(tag) && tags.length < 12) tags.push(tag);
              }
              if (JSON.stringify(tags) !== JSON.stringify(article.tags || [])) {
                article.tags = tags;
                article.updatedAt = at;
                count += 1;
              }
            }
            return count;
          });
          return ok({ action, changed });
        }
        return ok({ error: 'Unknown batch action' }, 400);
      }

      if (method === 'POST' && route === 'check') {
        if (!body.id || typeof body.text !== 'string') return ok({ error: 'id and text are required' }, 400);
        if (tooLong(body.text, MAX_RECALL_CHARS)) return ok({ error: 'Recall text is too long' }, 400);
        const result = await store.mutate((data) => grade(data, body));
        await clearDrafts(result.article.id);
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
            mode: article.mode,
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
        await clearDrafts(result.article.id);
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
        if (mode === 'replace') {
          try { await drafts.clearAll(); } catch { /* old drafts are scratch data */ }
        }
        return ok(result);
      }

      if (method === 'POST' && route === 'seed-samples') {
        const result = await store.mutate((data) => {
          // Checked inside the serialized mutation, so a concurrent add or a
          // second click can never overwrite or duplicate an existing library.
          if (data.articles.some((a) => !a.deletedAt)) {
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
