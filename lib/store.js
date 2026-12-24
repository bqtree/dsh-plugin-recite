import { promises as fs } from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_INTERVALS, HOUR, normalizeIntervals, parseIntervals, scheduleHours
} from './engine.js';
import { MAX_ARTICLE_CHARS } from './limits.js';

const DAY = 86400000;
export const STATE_VERSION = 2;
export const ARTICLE_MODES = Object.freeze(['text', 'formula']);
export const FORMULA_RATINGS = Object.freeze(['known', 'fuzzy', 'unknown']);
export const REVISION_LIMIT = 10;

export function normalizeMode(mode) {
  return mode === 'formula' ? 'formula' : 'text';
}

export function normalizeRating(rating) {
  return FORMULA_RATINGS.includes(rating) ? rating : null;
}

function normalizeRevisions(input) {
  if (!Array.isArray(input)) return [];
  const out = [];
  const fallback = new Date().toISOString();
  for (const r of input) {
    if (out.length >= REVISION_LIMIT) break;
    if (!r || typeof r !== 'object') continue;
    if (typeof r.content !== 'string' || !r.content.trim()) continue;
    if (r.content.length > MAX_ARTICLE_CHARS) continue;
    const stamp = Date.parse(r.createdAt);
    out.push({
      id: r.id ? String(r.id) : newId(),
      content: r.content,
      mode: normalizeMode(r.mode),
      createdAt: Number.isFinite(stamp) ? new Date(stamp).toISOString() : fallback
    });
  }
  return out;
}

function normalizeMissing(input) {
  if (!Array.isArray(input)) return [];
  const out = [];
  for (const item of input) {
    if (out.length >= 8) break;
    if (!item || typeof item !== 'object' || typeof item.text !== 'string') continue;
    const text = item.text.trim().slice(0, 240);
    if (!text) continue;
    const sim = Number(item.sim);
    out.push({ text, sim: Number.isFinite(sim) ? Math.max(0, Math.min(1, sim)) : 0 });
  }
  return out;
}

function fmt(n) {
  return String(Math.round(n * 1000) / 1000);
}

export function defaults() {
  return {
    version: STATE_VERSION,
    settings: {
      intervals: DEFAULT_INTERVALS.slice(),
      strictPunct: false,
      showBadge: true
    },
    articles: [],
    sessions: []
  };
}

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function normalizeArticle(a, { stageShift = 0, maxStage = 0, defaultHours = 12 } = {}) {
  const now = new Date().toISOString();
  const hasStage = Number.isFinite(a && a.stage);
  const rawStage = hasStage ? Math.max(0, a.stage) : 0;
  const createdAt = (a && a.createdAt) || now;
  const updatedAt = (a && a.updatedAt) || now;
  return {
    id: a && a.id ? String(a.id) : newId(),
    title: String((a && a.title) || 'Untitled').slice(0, 200),
    content: String((a && a.content) || ''),
    mode: normalizeMode(a && a.mode),
    tags: Array.isArray(a && a.tags) ? a.tags.map(String).slice(0, 12) : [],
    createdAt,
    updatedAt,
    contentUpdatedAt: (a && a.contentUpdatedAt) || updatedAt || createdAt,
    deletedAt: (a && a.deletedAt) ? String(a.deletedAt) : null,
    stage: hasStage ? Math.min(maxStage, rawStage + stageShift) : 0,
    intervalDays: Number.isFinite(a && a.intervalDays) ? a.intervalDays : null,
    dueAt: (a && a.dueAt) || new Date(Date.now() + defaultHours * HOUR).toISOString(),
    lastScore: Number.isFinite(a && a.lastScore) ? a.lastScore : null,
    lastReviewAt: (a && a.lastReviewAt) || null,
    reviewCount: Number.isFinite(a && a.reviewCount) ? a.reviewCount : 0,
    lastRating: normalizeRating(a && a.lastRating),
    revisions: normalizeRevisions(a && a.revisions)
  };
}

function normalizeSession(s, stageShift = 0) {
  const rating = normalizeRating(s && s.rating);
  const mode = s && (s.mode === 'formula' || s.mode === 'text') ? s.mode : null;
  return {
    id: s && s.id ? String(s.id) : newId(),
    articleId: String((s && s.articleId) || ''),
    title: String((s && s.title) || ''),
    at: (s && s.at) || new Date().toISOString(),
    score: s && s.score === null ? null : (Number(s && s.score) || 0),
    charF1: Number(s && s.charF1) || 0,
    wordF1: Number(s && s.wordF1) || 0,
    sentRecall: Number(s && s.sentRecall) || 0,
    elapsedSec: Number(s && s.elapsedSec) || 0,
    stageBefore: (Number(s && s.stageBefore) || 0) + stageShift,
    stageAfter: (Number(s && s.stageAfter) || 0) + stageShift,
    intervalDays: Number(s && s.intervalDays) || 0,
    skipped: !!(s && s.skipped),
    ...(mode ? { mode } : {}),
    missing: normalizeMissing(s && s.missing),
    ...(rating ? { rating } : {})
  };
}

function isLegacyIntervals(settings) {
  return !!settings
    && Array.isArray(settings.intervals)
    && settings.intervals.length > 0
    && settings.intervals.every((v) => typeof v === 'number' || (typeof v === 'string' && /^\d+(?:\.\d+)?$/.test(v.trim())));
}

/**
 * v1 stored day-only rungs plus a separate firstReviewHours. Fold them into
 * one timeline: [firstReviewHours h, old first rung as hours h, remaining
 * rungs as days]. Existing article stages shift by one so the next answer
 * lands on the same old rung; dueAt values are never rewritten.
 */
function migrateLegacySchedule(settings) {
  let days = Array.isArray(settings.intervals)
    ? Array.from(new Set(settings.intervals.map(Number).filter((n) => Number.isFinite(n) && n > 0))).sort((a, b) => a - b)
    : [];
  if (!days.length) days = [1, 2, 4, 7, 15, 30, 60, 120];
  let firstH = Number(settings.firstReviewHours);
  if (!Number.isFinite(firstH) || firstH <= 0) firstH = 12;
  firstH = Math.min(720, Math.max(0.25, firstH));

  const out = [fmt(firstH) + 'h'];
  const candidateHours = days.map((d) => d * 24).filter((h) => h > firstH);
  const secondH = candidateHours.length ? candidateHours[0] : firstH * 2;
  out.push(fmt(secondH) + 'h');
  for (const d of days) {
    if (d * 24 > secondH) out.push(fmt(d) + 'd');
  }
  try {
    return parseIntervals(out);
  } catch {
    return DEFAULT_INTERVALS.slice();
  }
}

export function normalize(data) {
  const base = defaults();
  if (!data || typeof data !== 'object') return base;
  const out = defaults();
  let stageShift = 0;
  if (data.settings && typeof data.settings === 'object') {
    if (isLegacyIntervals(data.settings)) {
      out.settings.intervals = migrateLegacySchedule(data.settings);
      stageShift = 1;
    } else if (Array.isArray(data.settings.intervals) || typeof data.settings.intervals === 'string') {
      out.settings.intervals = normalizeIntervals(data.settings.intervals);
    }
    out.settings.strictPunct = !!data.settings.strictPunct;
    out.settings.showBadge = data.settings.showBadge !== false;
  }
  const firstHours = scheduleHours(out.settings.intervals)[0];
  const maxStage = out.settings.intervals.length - 1;
  if (Array.isArray(data.articles)) {
    out.articles = data.articles.map((a) => normalizeArticle(a, { stageShift, maxStage, defaultHours: firstHours }));
  }
  if (Array.isArray(data.sessions)) {
    out.sessions = data.sessions.map((s) => normalizeSession(s, stageShift)).slice(0, 800);
  }
  out.version = STATE_VERSION;
  return out;
}

export class Store {
  constructor(file) {
    this.file = file;
    this.queue = Promise.resolve();
  }

  async read() {
    let raw;
    try {
      raw = await fs.readFile(this.file, 'utf8');
    } catch (error) {
      if (error && error.code === 'ENOENT') return defaults();
      throw error;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)
        || !parsed.settings || typeof parsed.settings !== 'object'
        || !Array.isArray(parsed.articles)) {
        throw new Error('Invalid state shape');
      }
      return normalize(parsed);
    } catch (parseError) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const preservedPath = `${this.file}.corrupt-${stamp}-${Math.random().toString(36).slice(2, 6)}`;
      try {
        await fs.rename(this.file, preservedPath);
      } catch (renameError) {
        if (!renameError || renameError.code !== 'ENOENT') throw renameError;
      }
      const error = new Error('State file is corrupted');
      error.code = 'STATE_CORRUPT';
      error.status = 500;
      error.preservedPath = preservedPath;
      error.cause = parseError;
      throw error;
    }
  }

  async write(data) {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tmp, this.file);
  }

  /** Raw copy of the existing state file, or null when it does not exist yet. */
  async backup() {
    try {
      await fs.access(this.file);
    } catch {
      return null;
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dest = `${this.file}.bak-${stamp}-${Math.random().toString(36).slice(2, 6)}`;
    await fs.copyFile(this.file, dest);
    return dest;
  }

  /** Serialized read-modify-write; fn may be async and returns a value to resolve. */
  async mutate(fn) {
    const run = this.queue.then(async () => {
      const data = await this.read();
      const result = await fn(data);
      await this.write(data);
      return result;
    });
    this.queue = run.catch(() => {});
    return run;
  }
}

export function publicArticle(a) {
  return {
    id: a.id,
    title: a.title,
    mode: normalizeMode(a.mode),
    tags: a.tags,
    createdAt: a.createdAt,
    deletedAt: a.deletedAt || null,
    stage: a.stage,
    dueAt: a.dueAt,
    intervalDays: a.intervalDays,
    lastScore: a.lastScore,
    lastReviewAt: a.lastReviewAt,
    reviewCount: a.reviewCount,
    lastRating: normalizeRating(a.lastRating),
    chars: Array.from(String(a.content).replace(/\s+/g, '')).length,
    preview: String(a.content).replace(/\s+/g, ' ').slice(0, 120)
  };
}

export function publicRevision(r) {
  return {
    id: r.id,
    mode: normalizeMode(r.mode),
    createdAt: r.createdAt,
    chars: Array.from(String(r.content).replace(/\s+/g, '')).length
  };
}

export function dueList(data, now = Date.now()) {
  return data.articles
    .filter((a) => !a.deletedAt && new Date(a.dueAt).getTime() <= now)
    .sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
}

export function statsOf(data, now = Date.now()) {
  const today = new Date(now);
  const key = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  const dayKey = (iso) => {
    const d = new Date(iso);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  const todaySessions = data.sessions.filter((s) => dayKey(s.at) === key).length;
  const recent = data.sessions.filter((s) => !s.skipped).slice(0, 20);
  const avg = recent.length ? Math.round(recent.reduce((n, s) => n + s.score, 0) / recent.length) : null;
  return { total: data.articles.filter((a) => !a.deletedAt).length, due: dueList(data, now).length, today: todaySessions, avg };
}

export function dueLabel(a, now = Date.now()) {
  const diff = new Date(a.dueAt).getTime() - now;
  if (diff <= 0) {
    const over = -diff;
    const d = Math.floor(over / DAY);
    const h = Math.floor(over / 3600000);
    if (d >= 1) return { kind: 'overdue', label: 'overdue ' + d + 'd' };
    if (h >= 1) return { kind: 'overdue', label: 'overdue ' + h + 'h' };
    return { kind: 'due', label: 'due now' };
  }
  const h = Math.max(1, Math.round(diff / 3600000));
  if (diff < DAY) return { kind: 'soon', label: h + 'h' };
  const d = Math.round(diff / DAY);
  return { kind: d <= 7 ? 'soon' : 'later', label: d + 'd' };
}
