import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compare, scheduleNext, initialSchedule, splitClauses, normalizeIntervals, DEFAULT_INTERVALS,
  parseIntervals, scheduleHours, SCORE_WEIGHTS, HOUR
} from '../lib/engine.js';

const ORIG = '庆历四年春，滕子京谪守巴陵郡。越明年，政通人和，百废具兴，乃重修岳阳楼，增其旧制，刻唐贤今人诗赋于其上，属予作文以记之。\n\n予观夫巴陵胜状，在洞庭一湖。衔远山，吞长江，浩浩汤汤，横无际涯；朝晖夕阴，气象万千。此则岳阳楼之大观也，前人之述备矣。';

test('identical text scores 100 and misses nothing', () => {
  const r = compare(ORIG, ORIG);
  assert.equal(r.score, 100);
  assert.equal(r.missingClauses.length, 0);
  assert.equal(r.charF1, 1);
  assert.ok(r.ops && r.ops.every((op) => op.t === 'eq'));
});

test('a missing clause is named and costs score', () => {
  const typed = '庆历四年春，滕子京谪守巴陵郡。越明年，政通人和，百废具兴，乃重修岳阳楼，增其旧制，刻唐贤今人诗赋于其上，属予作文以记之。\n\n予观夫巴陵胜状，在洞庭一湖。衔远山，吞长江，浩浩汤汤，横无际涯；朝晖夕阴，气象万千。此则岳阳楼之大观也。';
  const r = compare(ORIG, typed);
  assert.ok(r.score >= 60 && r.score <= 98, 'score ' + r.score);
  assert.equal(r.missingClauses.length, 1);
  assert.match(r.missingClauses[0].text, /前人之述备矣/);
  assert.equal(r.extra.length, 0);
});

test('blank recall scores zero', () => {
  const r = compare(ORIG, '   ');
  assert.equal(r.score, 0);
  assert.equal(r.empty, true);
});

test('unrelated text scores low', () => {
  const r = compare(ORIG, '今天天气很好，我们去公园散步，顺便买了两杯咖啡。');
  assert.ok(r.score < 10, 'score ' + r.score);
  assert.ok(r.extra.length > 0);
});

test('punctuation is ignored unless strict', () => {
  const loose = compare('庆历四年春。', '庆历四年春');
  assert.ok(loose.charRecall > 0.9);
  const strict = compare('庆历四年春。', '庆历四年春', { strictPunct: true });
  assert.ok(strict.charRecall < loose.charRecall);
});

test('clause splitter keeps clause text', () => {
  const clauses = splitClauses('越明年，政通人和，百废具兴。');
  assert.deepEqual(clauses, ['越明年', '政通人和', '百废具兴']);
});

test('schedule climbs, holds, shrinks, resets', () => {
  const iv = DEFAULT_INTERVALS;
  const up = scheduleNext({ stage: 0 }, 95, iv);
  assert.equal(up.stage, 1);
  assert.equal(up.action, 'up');
  assert.equal(up.intervalHours, 24);
  assert.equal(up.intervalDays, 1);

  const stay = scheduleNext({ stage: 2 }, 75, iv);
  assert.equal(stay.stage, 2);
  assert.equal(stay.action, 'stay');
  assert.equal(stay.intervalHours, 48);
  assert.equal(stay.intervalDays, 2);

  const shrink = scheduleNext({ stage: 2 }, 55, iv);
  assert.equal(shrink.stage, 1);
  assert.equal(shrink.action, 'shrink');
  assert.equal(shrink.intervalHours, 24);
  assert.equal(shrink.intervalDays, 1);

  const reset = scheduleNext({ stage: 4 }, 20, iv);
  assert.equal(reset.stage, 0);
  assert.equal(reset.action, 'reset');
  assert.equal(reset.intervalHours, 6);
  assert.equal(reset.intervalDays, 0.25);
});

test('top rung stays at the top', () => {
  const top = DEFAULT_INTERVALS.length - 1;
  const r = scheduleNext({ stage: top }, 99, DEFAULT_INTERVALS);
  assert.equal(r.stage, top);
});

test('intervals normalize and fall back', () => {
  assert.deepEqual(parseIntervals('12h, 24h, 2d, 4d'), ['12h', '24h', '2d', '4d']);
  assert.deepEqual(parseIntervals('0.5, 12, 2, 4'), ['0.5h', '12h', '2d', '4d']);
  assert.deepEqual(parseIntervals('5h 30h 1.5d 3d'), ['5h', '30h', '1.5d', '3d']);
  assert.deepEqual(normalizeIntervals(['12h', '24h', '2d']), ['12h', '24h', '2d']);
  assert.deepEqual(normalizeIntervals([]), DEFAULT_INTERVALS);
  assert.deepEqual(normalizeIntervals(['nonsense']), DEFAULT_INTERVALS);
  assert.throws(() => parseIntervals('12h'), /Invalid review schedule/);
  assert.throws(() => parseIntervals('12d, 24h, 2d'), /Invalid review schedule/, 'first entry must be hours');
  assert.throws(() => parseIntervals('12h, 2d, 4d'), /Invalid review schedule/, 'second entry must be hours');
  assert.throws(() => parseIntervals('12h, 24h, 1h'), /Invalid review schedule/, 'third entry must be days');
  assert.throws(() => parseIntervals('12h, 24h, 1d'), /Invalid review schedule/, '1d equals 24h, not strictly increasing');
  assert.throws(() => parseIntervals('12h, 12h, 2d'), /Invalid review schedule/, 'duplicate timing');
  assert.throws(() => parseIntervals('12h, 24h, 4d, 2d'), /Invalid review schedule/, 'days must increase');
  assert.throws(() => parseIntervals('12h, 24h, 999999999999999999d'), /Invalid review schedule/, 'absurd day count');
  assert.throws(() => parseIntervals('12h, 24h, 36501d'), /Invalid review schedule/, 'above the 100-year cap');
  assert.deepEqual(parseIntervals('12h, 24h, 36500d'), ['12h', '24h', '36500d'], 'the 100-year cap itself is usable');
  const far = scheduleNext({ stage: 2 }, 95, ['12h', '24h', '36500d']);
  assert.ok(Number.isFinite(Date.parse(far.dueAt)), 'a capped schedule still produces a valid due date');
});

test('the timeline has one ordered set of hours', () => {
  assert.deepEqual(
    scheduleHours(DEFAULT_INTERVALS),
    [12, 24, 48, 96, 168, 360, 720, 1440, 2880]
  );
  assert.equal(DEFAULT_INTERVALS[0], '12h');
  assert.equal(DEFAULT_INTERVALS[1], '24h');
  assert.ok(DEFAULT_INTERVALS.slice(2).every((x) => x.endsWith('d')));
});

test('new articles use the first timeline entry', () => {
  const now = Date.UTC(2026, 0, 2, 0, 0, 0);
  const first = initialSchedule(DEFAULT_INTERVALS, now);
  assert.equal(first.stage, 0);
  assert.equal(first.intervalDays, 0.5);
  assert.equal(new Date(first.dueAt).getTime() - now, 12 * HOUR);

  const custom = initialSchedule(['6h', '12h', '1d', '3d', '7d'], now);
  assert.equal(custom.intervalDays, 0.25);
  assert.equal(new Date(custom.dueAt).getTime() - now, 6 * HOUR);
});

test('score weights are explicit, sum to one, and produce the headline score', () => {
  const weights = Object.values(SCORE_WEIGHTS);
  assert.equal(weights.length, 4);
  assert.ok(Math.abs(weights.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  const typed = ORIG.replace('前人之述备矣', '');
  const r = compare(ORIG, typed);
  const raw = SCORE_WEIGHTS.charF1 * r.charF1
    + SCORE_WEIGHTS.wordF1 * r.wordF1
    + SCORE_WEIGHTS.sentRecall * r.sentRecall
    + SCORE_WEIGHTS.clauseRecall * r.clauseRecall;
  assert.equal(r.score, Math.round(Math.max(0, Math.min(1, raw)) * 100));
});
