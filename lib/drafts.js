/**
 * Unsent recall drafts — stored next to state.json in drafts.json so typing
 * autosaves do not rewrite (or bloat) the article library and its backups.
 * At most one draft is kept per article.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { MAX_RECALL_CHARS } from './limits.js';

export const DRAFT_VERSION = 1;
export const MAX_DRAFTS = 1000;
const MAX_ELAPSED_SEC = 30 * 86400;

function normalizeDraft(draft) {
  if (!draft || typeof draft !== 'object') return null;
  if (typeof draft.articleId !== 'string' || !draft.articleId) return null;
  if (typeof draft.text !== 'string' || !draft.text.trim() || draft.text.length > MAX_RECALL_CHARS) return null;
  const elapsed = Number(draft.elapsedSec);
  const savedStamp = Date.parse(draft.savedAt);
  const contentStamp = Date.parse(draft.contentUpdatedAt);
  return {
    articleId: draft.articleId,
    text: draft.text,
    elapsedSec: Number.isFinite(elapsed) ? Math.max(0, Math.min(MAX_ELAPSED_SEC, Math.round(elapsed))) : 0,
    savedAt: Number.isFinite(savedStamp) ? new Date(savedStamp).toISOString() : new Date().toISOString(),
    contentUpdatedAt: Number.isFinite(contentStamp) ? new Date(contentStamp).toISOString() : ''
  };
}

export function normalizeDraftFile(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || !Array.isArray(input.drafts)) {
    return { version: DRAFT_VERSION, drafts: [] };
  }
  const seen = new Set();
  const drafts = [];
  for (const raw of input.drafts) {
    if (drafts.length >= MAX_DRAFTS) break;
    const draft = normalizeDraft(raw);
    if (!draft || seen.has(draft.articleId)) continue;
    seen.add(draft.articleId);
    drafts.push(draft);
  }
  return { version: DRAFT_VERSION, drafts };
}

export class DraftStore {
  constructor(file) {
    this.file = file;
    this.queue = Promise.resolve();
  }

  async read() {
    let raw;
    try {
      raw = await fs.readFile(this.file, 'utf8');
    } catch (error) {
      if (error && error.code === 'ENOENT') return { version: DRAFT_VERSION, drafts: [] };
      throw error;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.drafts)) throw new Error('Invalid draft file');
      return normalizeDraftFile(parsed);
    } catch {
      // Drafts are recoverable scratch data: preserve the damaged file and
      // continue with an empty draft list instead of blocking the panel.
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const preserved = `${this.file}.corrupt-${stamp}-${Math.random().toString(36).slice(2, 6)}`;
      try { await fs.rename(this.file, preserved); } catch { /* keep going */ }
      return { version: DRAFT_VERSION, drafts: [] };
    }
  }

  async write(data) {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tmp, this.file);
  }

  async get(articleId) {
    const file = await this.read();
    return file.drafts.find((d) => d.articleId === String(articleId)) || null;
  }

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

  async put(draft) {
    const next = normalizeDraft({ ...draft, savedAt: new Date().toISOString() });
    if (!next) throw new Error('Invalid draft');
    return this.mutate((file) => {
      file.drafts = [next, ...file.drafts.filter((d) => d.articleId !== next.articleId)].slice(0, MAX_DRAFTS);
      return next;
    });
  }

  async clear(articleId) {
    return this.mutate((file) => {
      const before = file.drafts.length;
      file.drafts = file.drafts.filter((d) => d.articleId !== String(articleId));
      return before !== file.drafts.length;
    });
  }

  async clearMany(articleIds) {
    const ids = new Set(Array.from(articleIds, String));
    if (!ids.size) return false;
    return this.mutate((file) => {
      const before = file.drafts.length;
      file.drafts = file.drafts.filter((d) => !ids.has(d.articleId));
      return before !== file.drafts.length;
    });
  }

  async clearAll() {
    return this.mutate((file) => {
      const changed = file.drafts.length > 0;
      file.drafts = [];
      return changed;
    });
  }
}
