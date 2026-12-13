import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compare, scheduleNext, initialSchedule, splitClauses, normalizeIntervals, DEFAULT_INTERVALS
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
  assert.equal(up.intervalDays, 2);

  const stay = scheduleNext({ stage: 2 }, 75, iv);
  assert.equal(stay.stage, 2);
  assert.equal(stay.action, 'stay');
  assert.equal(stay.intervalDays, iv[2]);

  const shrink = scheduleNext({ stage: 2 }, 55, iv);
  assert.equal(shrink.stage, 1);
  assert.equal(shrink.action, 'shrink');
  assert.equal(shrink.intervalDays, iv[2] * 0.5);

  const reset = scheduleNext({ stage: 4 }, 20, iv);
  assert.equal(reset.stage, 0);
  assert.equal(reset.action, 'reset');
  assert.equal(reset.intervalDays, 0.25);
});

test('top rung stays at the top', () => {
  const top = DEFAULT_INTERVALS.length - 1;
  const r = scheduleNext({ stage: top }, 99, DEFAULT_INTERVALS);
  assert.equal(r.stage, top);
});

test('intervals normalize and fall back', () => {
  assert.deepEqual(normalizeIntervals([4, '2', -1, 'x']), [2, 4]);
  assert.deepEqual(normalizeIntervals([]), DEFAULT_INTERVALS);
  const first = initialSchedule([3, 9]);
  assert.equal(first.stage, 0);
  assert.equal(first.intervalDays, 3);
});
