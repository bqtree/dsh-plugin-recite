/**
 * Recite backup format, validation and merge logic. Pure functions, no I/O.
 *
 * A backup is a versioned wrapper around the same data stored in state.json.
 * Raw state.json files (without the wrapper) are accepted on import too, so a
 * user who copied state.json by hand can still restore it.
 */
import { normalize, newId, REVISION_LIMIT } from './store.js';
import {
  MAX_ARTICLES, MAX_ARTICLE_CHARS, MAX_IMPORT_SESSIONS
} from './limits.js';

export const BACKUP_FORMAT = 'recite-backup';
export const BACKUP_FORMAT_VERSION = 1;
const INVALID = 'Not a valid Recite backup';

export function makeBackup(data, now = Date.now()) {
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: new Date(now).toISOString(),
    data: normalize(data)
  };
}

function validArticle(a) {
  if (!a || typeof a !== 'object' || typeof a.title !== 'string' || typeof a.content !== 'string') return false;
  if (a.revisions == null) return true;
  return Array.isArray(a.revisions)
    && a.revisions.length <= REVISION_LIMIT
    && a.revisions.every((r) => r && typeof r === 'object'
      && typeof r.content === 'string' && r.content.length <= MAX_ARTICLE_CHARS);
}

function validSession(s) {
  return !!s && typeof s === 'object' && typeof s.id === 'string';
}

/** Validate a backup object/string/raw state and return normalized state data. */
export function parseBackup(input) {
  let raw = input;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      throw new Error(INVALID);
    }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(INVALID);

  let payload;
  if (raw.format != null) {
    if (raw.format !== BACKUP_FORMAT || raw.formatVersion !== BACKUP_FORMAT_VERSION) throw new Error(INVALID);
    payload = raw.data;
  } else {
    payload = raw;
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error(INVALID);
  if (!Array.isArray(payload.articles) || !payload.articles.every(validArticle)) throw new Error(INVALID);
  if (payload.sessions != null && (!Array.isArray(payload.sessions) || !payload.sessions.every(validSession))) {
    throw new Error(INVALID);
  }
  if (payload.articles.length > MAX_ARTICLES
    || payload.articles.some((a) => a.content.length > MAX_ARTICLE_CHARS)
    || (Array.isArray(payload.sessions) && payload.sessions.length > MAX_IMPORT_SESSIONS)) {
    throw new Error('Backup exceeds limits');
  }
  if (payload.settings != null && (typeof payload.settings !== 'object' || Array.isArray(payload.settings))) {
    throw new Error(INVALID);
  }
  return normalize(payload);
}

/**
 * Merge a backup into current data without destroying anything local.
 * - Same id + same title/content/tags: skipped (idempotent re-import).
 * - Same id + different content: the incoming article gets a fresh id; its
 *   sessions are remapped to that id so history stays attached.
 * - Different id: imported as a new article.
 * - Sessions with an existing id are skipped.
 * - Incoming settings are adopted only when the local library and history are
 *   both empty, so a merge never silently changes a configured library.
 */
export function mergeBackup(current, incoming) {
  const base = normalize(current);
  const inc = typeof incoming === 'string' ? parseBackup(incoming) : normalize(incoming);
  const stats = {
    articles: { added: 0, skipped: 0, renamed: 0 },
    sessions: { added: 0, skipped: 0 },
    settingsAdopted: false
  };

  if (base.articles.length === 0 && base.sessions.length === 0) {
    base.settings = { ...inc.settings };
    stats.settingsAdopted = true;
  }

  const byId = new Map();
  for (const existing of base.articles) if (!byId.has(existing.id)) byId.set(existing.id, existing);
  const idMap = new Map();
  for (const a of inc.articles) {
    const existing = byId.get(a.id);
    if (!existing) {
      const added = { ...a, tags: a.tags.slice(), revisions: a.revisions.map((r) => ({ ...r })) };
      base.articles.push(added);
      byId.set(added.id, added);
      stats.articles.added++;
      idMap.set(a.id, a.id);
    } else if (existing.title === a.title && existing.content === a.content && existing.mode === a.mode
      && JSON.stringify(existing.tags) === JSON.stringify(a.tags)) {
      stats.articles.skipped++;
      idMap.set(a.id, existing.id);
    } else {
      // A previous merge may already have kept this incoming article under a
      // fresh id. Recognise it by content so re-importing stays idempotent.
      const twin = base.articles.find((x) => x.title === a.title && x.content === a.content && x.mode === a.mode
        && JSON.stringify(x.tags) === JSON.stringify(a.tags));
      if (twin) {
        stats.articles.skipped++;
        idMap.set(a.id, twin.id);
      } else {
        const copy = { ...a, id: newId(), tags: a.tags.slice(), revisions: a.revisions.map((r) => ({ ...r })) };
        base.articles.push(copy);
        byId.set(copy.id, copy);
        stats.articles.renamed++;
        idMap.set(a.id, copy.id);
      }
    }
  }

  const sessionIds = new Set(base.sessions.map((s) => s.id));
  for (const s of inc.sessions) {
    if (sessionIds.has(s.id)) {
      stats.sessions.skipped++;
      continue;
    }
    base.sessions.push({ ...s, articleId: idMap.get(s.articleId) || s.articleId });
    sessionIds.add(s.id);
    stats.sessions.added++;
  }

  base.sessions.sort((a, b) => new Date(b.at) - new Date(a.at));
  if (base.sessions.length > 800) base.sessions.length = 800;
  return { data: base, stats };
}
