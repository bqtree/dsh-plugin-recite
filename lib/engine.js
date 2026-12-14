/**
 * Recite text engine — character/word/sentence/clause similarity + Ebbinghaus scheduling.
 * Pure functions, no I/O. Shared by the Host plugin, its HTTP API, and tests.
 */

const PUNCT_RE = /[\p{P}\p{Z}]/gu;
const PUNCT_ONLY = /^\p{P}+$/u;
const WS_RE = /\s+/u;

let segmenter = null;
try {
  segmenter = new Intl.Segmenter('zh-Hans', { granularity: 'word' });
} catch {
  segmenter = null;
}

export const DAY = 86400000;
export const HOUR = 3600000;
/**
 * One unified review timeline. The first two entries are hours (`h`), every
 * later entry is days (`d`), and the actual durations must be strictly
 * increasing. The default follows the commonly cited Ebbinghaus schedule
 * (12 h, 1 d, 2 d, 4 d, 7 d, 15 d ...); its second entry (1 d) is written as
 * `24h` so the first two positions share the hour unit.
 */
export const DEFAULT_INTERVALS = Object.freeze([
  '12h', '24h', '2d', '4d', '7d', '15d', '30d', '60d', '120d'
]);
export const MIN_SCHEDULE_ENTRIES = 2;
export const MAX_SCHEDULE_ENTRIES = 50;
export const RESET_HOURS = 6;
export const MAX_INTERVAL_DAYS = 36500;
export const MAX_INTERVAL_HOURS = MAX_INTERVAL_DAYS * 24;

/** Fit-score weights: a transparent expert rubric, not fitted to a dataset. */
export const SCORE_WEIGHTS = Object.freeze({
  charF1: 0.40,
  wordF1: 0.22,
  sentRecall: 0.18,
  clauseRecall: 0.20
});

const PUNCT_SPLIT = /[，,、：:；;。！？!?…\n]+/u;

export function normalize(text) {
  return String(text == null ? '' : text).replace(/\r\n?/g, '\n').normalize('NFKC');
}

export function cleanText(text, ignorePunct) {
  let out = normalize(text).replace(WS_RE, '');
  if (ignorePunct) out = out.replace(PUNCT_RE, '');
  return out;
}

export function charsOf(text) {
  return Array.from(text);
}

export function isBlank(text) {
  return !String(text == null ? '' : text).replace(WS_RE, '');
}

export function tokenize(text) {
  const source = normalize(text);
  const out = [];
  if (segmenter) {
    for (const piece of segmenter.segment(source)) {
      const word = piece.segment;
      if (!word || /^\s+$/u.test(word)) continue;
      out.push(word);
    }
    return out;
  }
  for (const ch of source) if (!WS_RE.test(ch)) out.push(ch);
  return out;
}

function contentTokens(tokens, strict) {
  return strict ? tokens.slice() : tokens.filter((t) => !PUNCT_ONLY.test(t));
}

function approxLcsLen(a, b) {
  const A = new Map();
  const B = new Map();
  const bump = (map, key) => map.set(key, (map.get(key) || 0) + 1);
  for (let i = 0; i + 1 < a.length; i++) bump(A, a[i] + '\u0001' + a[i + 1]);
  for (let i = 0; i + 1 < b.length; i++) bump(B, b[i] + '\u0001' + b[i + 1]);
  let inter = 0;
  for (const [key, value] of A) if (B.has(key)) inter += Math.min(value, B.get(key));
  const total = a.length - 1 + (b.length - 1);
  if (!total) return 0;
  return Math.round(((2 * inter) / total) * Math.min(a.length, b.length));
}

export function lcsLen(a, b) {
  const n = a.length;
  const m = b.length;
  if (!n || !m) return 0;
  if (n * m > 64e6) return approxLcsLen(a, b);
  let prev = new Int32Array(m + 1);
  let cur = new Int32Array(m + 1);
  for (let i = 0; i < n; i++) {
    const ai = a[i];
    cur[0] = 0;
    for (let j = 0; j < m; j++) {
      if (ai === b[j]) cur[j + 1] = prev[j] + 1;
      else cur[j + 1] = prev[j + 1] >= cur[j] ? prev[j + 1] : cur[j];
    }
    const swap = prev;
    prev = cur;
    cur = swap;
  }
  return prev[m];
}

/** Hirschberg linear-space LCS alignment: [[i, j], ...]; null when too large. */
export function lcsPairs(a, b) {
  const n = a.length;
  const m = b.length;
  if (!n || !m) return [];
  if (n * m > 30e6) return null;

  const out = [];

  function rowForward(alo, ahi, blo, bhi) {
    const w = bhi - blo;
    let prev = new Int32Array(w + 1);
    let cur = new Int32Array(w + 1);
    for (let i = alo; i < ahi; i++) {
      const ai = a[i];
      cur[0] = 0;
      for (let j = 1; j <= w; j++) {
        if (ai === b[blo + j - 1]) cur[j] = prev[j - 1] + 1;
        else cur[j] = prev[j] >= cur[j - 1] ? prev[j] : cur[j - 1];
      }
      const swap = prev;
      prev = cur;
      cur = swap;
    }
    return prev;
  }

  function rowBackward(alo, ahi, blo, bhi) {
    const w = bhi - blo;
    let next = new Int32Array(w + 1);
    let cur = new Int32Array(w + 1);
    for (let i = ahi - 1; i >= alo; i--) {
      cur[w] = 0;
      for (let j = w - 1; j >= 0; j--) {
        cur[j] = a[i] === b[blo + j] ? next[j + 1] + 1 : Math.max(next[j], cur[j + 1]);
      }
      const swap = next;
      next = cur;
      cur = swap;
    }
    return next;
  }

  function rec(alo, ahi, blo, bhi) {
    while (alo < ahi && blo < bhi && a[alo] === b[blo]) {
      out.push([alo, blo]);
      alo++;
      blo++;
    }
    while (alo < ahi && blo < bhi && a[ahi - 1] === b[bhi - 1]) {
      out.push([ahi - 1, bhi - 1]);
      ahi--;
      bhi--;
    }
    if (alo >= ahi || blo >= bhi) return;

    if (ahi - alo === 1) {
      const x = a[alo];
      for (let j = blo; j < bhi; j++) if (b[j] === x) { out.push([alo, j]); return; }
      return;
    }
    if (bhi - blo === 1) {
      const y = b[blo];
      for (let i = alo; i < ahi; i++) if (a[i] === y) { out.push([i, blo]); return; }
      return;
    }

    const mid = (alo + ahi) >> 1;
    const f = rowForward(alo, mid, blo, bhi);
    const g = rowBackward(mid, ahi, blo, bhi);
    let best = -1;
    let split = blo;
    for (let k = 0; k <= bhi - blo; k++) {
      const v = f[k] + g[k];
      if (v > best) { best = v; split = blo + k; }
    }
    rec(alo, mid, blo, split);
    rec(mid, ahi, split, bhi);
  }

  rec(0, n, 0, m);
  out.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  return out;
}

/** Diff ops [{t:'eq'|'del'|'ins', text}] between token arrays. */
export function diffOps(a, b) {
  const pairs = lcsPairs(a, b);
  if (!pairs) return null;
  const ops = [];
  const push = (t, text) => {
    if (!text) return;
    const last = ops[ops.length - 1];
    if (last && last.t === t) last.text += text;
    else ops.push({ t, text });
  };
  let ai = 0;
  let bi = 0;
  for (const [i, j] of pairs) {
    push('del', a.slice(ai, i).join(''));
    push('ins', b.slice(bi, j).join(''));
    push('eq', a[i]);
    ai = i + 1;
    bi = j + 1;
  }
  push('del', a.slice(ai).join(''));
  push('ins', b.slice(bi).join(''));
  return ops;
}

export function splitSentences(text) {
  const t = normalize(text).replace(/\s+/g, ' ').trim();
  if (!t) return [];
  const out = [];
  const re = /[^。！？!?；;\n]+[。！？!?；;\n]?/g;
  let m;
  while ((m = re.exec(t))) {
    const s = m[0].trim();
    if (s) out.push(s);
  }
  return out;
}

export function splitClauses(text) {
  const t = normalize(text).replace(/\s+/g, ' ').trim();
  if (!t) return [];
  return t.split(PUNCT_SPLIT).map((s) => s.trim()).filter(Boolean);
}

function bigramBag(s) {
  const bag = new Map();
  for (let i = 0; i + 1 < s.length; i++) {
    const g = s.slice(i, i + 2);
    bag.set(g, (bag.get(g) || 0) + 1);
  }
  return bag;
}

function diceBag(A, B) {
  let ca = 0;
  let cb = 0;
  let inter = 0;
  for (const v of A.values()) ca += v;
  for (const v of B.values()) cb += v;
  if (!ca && !cb) return 1;
  if (!ca || !cb) return 0;
  const small = A.size <= B.size ? A : B;
  const big = small === A ? B : A;
  for (const [k, v] of small) if (big.has(k)) inter += Math.min(v, big.get(k));
  return (2 * inter) / (ca + cb);
}

export function gradeOf(score) {
  if (score >= 99) return { label: '过目成诵', tone: 'gold' };
  if (score >= 95) return { label: '非常扎实', tone: 'green' };
  if (score >= 85) return { label: '基本掌握', tone: 'teal' };
  if (score >= 70) return { label: '及格线', tone: 'blue' };
  if (score >= 55) return { label: '记忆模糊', tone: 'amber' };
  return { label: '几乎没记住', tone: 'red' };
}

export function compare(original, typed, options = {}) {
  const strict = !!options.strictPunct;
  const orig = normalize(original || '');
  const user = normalize(typed || '');
  const origBlank = isBlank(orig);
  const userBlank = isBlank(user);

  const ca = charsOf(cleanText(orig, !strict));
  const cb = charsOf(cleanText(user, !strict));
  const clcs = lcsLen(ca, cb);
  const charRecall = ca.length ? clcs / ca.length : 0;
  const charPrecision = cb.length ? Math.min(1, clcs / cb.length) : 0;
  const charF1 = charRecall + charPrecision
    ? (2 * charRecall * charPrecision) / (charRecall + charPrecision)
    : 0;

  const fullA = tokenize(orig);
  const fullB = tokenize(user);
  const wA = contentTokens(fullA, strict);
  const wB = contentTokens(fullB, strict);
  const wl = lcsLen(wA, wB);
  const wordRecall = wA.length ? wl / wA.length : 0;
  const wordPrecision = wB.length ? Math.min(1, wl / wB.length) : 0;
  const wordF1 = wordRecall + wordPrecision
    ? (2 * wordRecall * wordPrecision) / (wordRecall + wordPrecision)
    : 0;

  const sA = splitSentences(orig);
  const sB = splitSentences(user);
  const bagA = sA.map((s) => ({ text: s, bag: bigramBag(cleanText(s, !strict)) }));
  const bagB = sB.map((s) => ({ text: s, bag: bigramBag(cleanText(s, !strict)) }));

  let hit = 0;
  const sentences = [];
  for (const item of bagA) {
    const core = cleanText(item.text, true);
    if (core.length < 3) { hit++; continue; }
    let best = 0;
    for (const cand of bagB) {
      const d = diceBag(item.bag, cand.bag);
      if (d > best) best = d;
    }
    const ok = best >= 0.65;
    if (ok) hit++;
    sentences.push({ text: item.text, sim: best, ok });
  }
  const sentRecall = bagA.length ? hit / bagA.length : 0;

  const clauseList = splitClauses(orig).filter((s) => cleanText(s, true).length >= 3);
  const typedCore = cleanText(user, !strict);
  const typedBag = typedCore.length > 20000 ? bigramBag(typedCore) : null;
  let clauseHit = 0;
  const missingClauses = [];
  for (const cl of clauseList) {
    const core = cleanText(cl, true);
    if (!core) { clauseHit++; continue; }
    let cov;
    if (typedCore.indexOf(core) >= 0) cov = 1;
    else if (typedCore.length <= 20000 && typedCore.length * core.length <= 2e6) cov = lcsLen(charsOf(core), charsOf(typedCore)) / core.length;
    else cov = diceBag(bigramBag(core), typedBag || bigramBag(typedCore));
    if (cov >= 0.7) clauseHit++;
    else missingClauses.push({ text: cl, sim: cov });
  }
  const clauseRecall = clauseList.length ? clauseHit / clauseList.length : 0;

  const extra = [];
  for (const item of bagB) {
    const core = cleanText(item.text, true);
    if (core.length < 3) continue;
    let best = 0;
    for (const ref of bagA) {
      const d = diceBag(item.bag, ref.bag);
      if (d > best) best = d;
    }
    if (best < 0.5) extra.push({ text: item.text, sim: best });
  }

  const ops = diffOps(fullA, fullB);
  let delChars = 0;
  let insChars = 0;
  let eqChars = 0;
  if (ops) {
    for (const op of ops) {
      const len = Array.from(op.text).length;
      if (op.t === 'del') delChars += len;
      else if (op.t === 'ins') insChars += len;
      else eqChars += len;
    }
  }

  let score = 0;
  if (!origBlank && !userBlank) {
    score = SCORE_WEIGHTS.charF1 * charF1
      + SCORE_WEIGHTS.wordF1 * wordF1
      + SCORE_WEIGHTS.sentRecall * sentRecall
      + SCORE_WEIGHTS.clauseRecall * clauseRecall;
  }
  score = Math.round(Math.max(0, Math.min(1, score)) * 100);

  return {
    score,
    grade: gradeOf(score),
    strictPunct: strict,
    origLen: ca.length,
    typedLen: cb.length,
    charRecall,
    charPrecision,
    charF1,
    wordRecall,
    wordPrecision,
    wordF1,
    sentRecall,
    clauseRecall,
    clauseCount: clauseList.length,
    missingClauses,
    sentences,
    missing: sentences.filter((s) => !s.ok),
    extra,
    ops,
    diffStats: ops ? { eq: eqChars, del: delChars, ins: insChars } : null,
    diffAvailable: !!ops,
    empty: origBlank || userBlank,
    elapsedSec: Math.max(0, Math.round(options.elapsedSec || 0)),
    at: new Date().toISOString()
  };
}

export function normalizeIntervals(list) {
  try {
    return parseIntervals(list);
  } catch {
    return DEFAULT_INTERVALS.slice();
  }
}

function formatNumber(n) {
  return String(Math.round(n * 1000) / 1000);
}

function parseEntry(token, index) {
  const m = /^(\d+(?:\.\d+)?)\s*([hd])?$/i.exec(String(token).trim());
  if (!m) return null;
  const value = Number(m[1]);
  if (!Number.isFinite(value) || value <= 0) return null;
  const explicit = m[2] ? m[2].toLowerCase() : null;
  const unit = explicit || (index < 2 ? 'h' : 'd');
  // Position owns the unit: entries 1-2 must be hours, later entries days.
  if (index < 2 && unit !== 'h') return null;
  if (index >= 2 && unit !== 'd') return null;
  const hours = unit === 'h' ? value : value * 24;
  // Keep the derived due date inside a safe, useful range. Without this a
  // huge day count passes parsing and later throws RangeError in toISOString.
  if (!Number.isFinite(hours) || hours > MAX_INTERVAL_HOURS) return null;
  return {
    text: formatNumber(value) + unit,
    value,
    unit,
    hours
  };
}

function tokensOf(input) {
  if (Array.isArray(input)) return input.map((x) => String(x).trim()).filter(Boolean);
  return String(input == null ? '' : input).split(/[,，\s]+/).map((x) => x.trim()).filter(Boolean);
}

/**
 * Strict parser for user input and settings updates. Accepts `12h, 24h, 2d`
 * and bare numbers (`12, 24, 2`) interpreted by position. Throws
 * `Error('Invalid review schedule')` when the unit pattern or ordering is
 * wrong, so the settings endpoint can reject it instead of silently resetting.
 */
export function parseIntervals(input) {
  const tokens = tokensOf(input);
  if (tokens.length < MIN_SCHEDULE_ENTRIES || tokens.length > MAX_SCHEDULE_ENTRIES) {
    throw new Error('Invalid review schedule');
  }
  const out = [];
  let prevHours = 0;
  for (let i = 0; i < tokens.length; i++) {
    const entry = parseEntry(tokens[i], i);
    if (!entry || entry.hours <= prevHours) throw new Error('Invalid review schedule');
    prevHours = entry.hours;
    out.push(entry.text);
  }
  return out;
}

export function parseScheduleEntries(input) {
  const tokens = tokensOf(input);
  if (!tokens.length) return parseScheduleEntries(DEFAULT_INTERVALS);
  const entries = [];
  let prevHours = 0;
  for (let i = 0; i < Math.min(tokens.length, MAX_SCHEDULE_ENTRIES); i++) {
    const entry = parseEntry(tokens[i], i);
    if (!entry || entry.hours <= prevHours) return parseScheduleEntries(DEFAULT_INTERVALS);
    prevHours = entry.hours;
    entries.push(entry);
  }
  if (entries.length < MIN_SCHEDULE_ENTRIES) return parseScheduleEntries(DEFAULT_INTERVALS);
  return entries;
}

export function scheduleHours(intervals) {
  return parseScheduleEntries(intervals).map((entry) => entry.hours);
}

export function formatIntervals(intervals) {
  return normalizeIntervals(intervals).join(', ');
}

/**
 * First review of a new article is simply the first entry of the same
 * unified timeline; there is no separate first-review time axis.
 */
export function initialSchedule(intervals, now = Date.now()) {
  const hours = parseScheduleEntries(intervals)[0].hours;
  return {
    stage: 0,
    intervalHours: hours,
    intervalDays: Math.round((hours / 24) * 1000) / 1000,
    dueAt: new Date(now + hours * HOUR).toISOString()
  };
}

export function scheduleNext(article, score, intervals, now = Date.now()) {
  const hoursList = scheduleHours(intervals);
  let stage = Math.max(0, Math.min(hoursList.length - 1, Number(article && article.stage) || 0));
  let hours;
  let action;

  if (score >= 90) {
    stage = Math.min(hoursList.length - 1, stage + 1);
    hours = hoursList[stage];
    action = 'up';
  } else if (score >= 70) {
    hours = hoursList[stage];
    action = 'stay';
  } else if (score >= 50) {
    hours = Math.max(RESET_HOURS, hoursList[stage] * 0.5);
    stage = Math.max(0, stage - 1);
    action = 'shrink';
  } else {
    stage = 0;
    hours = RESET_HOURS;
    action = 'reset';
  }

  return {
    stage,
    intervalHours: hours,
    intervalDays: Math.round((hours / 24) * 1000) / 1000,
    action,
    dueAt: new Date(now + hours * HOUR).toISOString()
  };
}
