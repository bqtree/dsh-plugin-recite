import { promises as fs } from 'node:fs';
import path from 'node:path';

const DAY = 86400000;

export function defaults() {
  return {
    version: 1,
    settings: {
      intervals: [1, 2, 4, 7, 15, 30, 60, 120],
      strictPunct: false,
      dailyGoal: 2,
      showBadge: true
    },
    articles: [],
    sessions: []
  };
}

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function normalizeArticle(a) {
  const now = new Date().toISOString();
  return {
    id: a && a.id ? String(a.id) : newId(),
    title: String((a && a.title) || 'Untitled').slice(0, 200),
    content: String((a && a.content) || ''),
    tags: Array.isArray(a && a.tags) ? a.tags.map(String).slice(0, 12) : [],
    createdAt: (a && a.createdAt) || now,
    updatedAt: (a && a.updatedAt) || now,
    stage: Number.isFinite(a && a.stage) ? Math.max(0, a.stage) : 0,
    intervalDays: Number.isFinite(a && a.intervalDays) ? a.intervalDays : null,
    dueAt: (a && a.dueAt) || new Date(Date.now() + DAY).toISOString(),
    lastScore: Number.isFinite(a && a.lastScore) ? a.lastScore : null,
    lastReviewAt: (a && a.lastReviewAt) || null,
    reviewCount: Number.isFinite(a && a.reviewCount) ? a.reviewCount : 0
  };
}

function normalizeSession(s) {
  return {
    id: s && s.id ? String(s.id) : newId(),
    articleId: String((s && s.articleId) || ''),
    title: String((s && s.title) || ''),
    at: (s && s.at) || new Date().toISOString(),
    score: Number(s && s.score) || 0,
    charF1: Number(s && s.charF1) || 0,
    wordF1: Number(s && s.wordF1) || 0,
    sentRecall: Number(s && s.sentRecall) || 0,
    elapsedSec: Number(s && s.elapsedSec) || 0,
    stageBefore: Number(s && s.stageBefore) || 0,
    stageAfter: Number(s && s.stageAfter) || 0,
    intervalDays: Number(s && s.intervalDays) || 0,
    skipped: !!(s && s.skipped)
  };
}

export function normalize(data) {
  const base = defaults();
  if (!data || typeof data !== 'object') return base;
  const out = defaults();
  if (data.settings && typeof data.settings === 'object') {
    if (Array.isArray(data.settings.intervals) && data.settings.intervals.length) {
      const iv = data.settings.intervals.map(Number).filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
      if (iv.length) out.settings.intervals = iv;
    }
    out.settings.strictPunct = !!data.settings.strictPunct;
    out.settings.dailyGoal = Math.max(0, Number(data.settings.dailyGoal) || 2);
    out.settings.showBadge = data.settings.showBadge !== false;
  }
  if (Array.isArray(data.articles)) out.articles = data.articles.map(normalizeArticle);
  if (Array.isArray(data.sessions)) out.sessions = data.sessions.map(normalizeSession).slice(0, 800);
  return out;
}

export class Store {
  constructor(file) {
    this.file = file;
    this.queue = Promise.resolve();
  }

  async read() {
    try {
      const raw = await fs.readFile(this.file, 'utf8');
      return normalize(JSON.parse(raw));
    } catch {
      return defaults();
    }
  }

  async write(data) {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tmp, this.file);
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
    tags: a.tags,
    stage: a.stage,
    dueAt: a.dueAt,
    intervalDays: a.intervalDays,
    lastScore: a.lastScore,
    lastReviewAt: a.lastReviewAt,
    reviewCount: a.reviewCount,
    chars: Array.from(String(a.content).replace(/\s+/g, '')).length,
    preview: String(a.content).replace(/\s+/g, ' ').slice(0, 120)
  };
}

export function dueList(data, now = Date.now()) {
  return data.articles
    .filter((a) => new Date(a.dueAt).getTime() <= now)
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

  const days = new Set(data.sessions.map((s) => dayKey(s.at)));
  let streak = 0;
  const cursor = new Date(now);
  if (!days.has(dayKey(new Date(now).toISOString()))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(dayKey(cursor.toISOString()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { total: data.articles.length, due: dueList(data, now).length, today: todaySessions, avg, streak };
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
