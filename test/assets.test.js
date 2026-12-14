import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SAMPLE_ARTICLES } from '../lib/samples.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('icon is a transparent 36px official-style glyph and matches the market data URI', () => {
  const svg = fs.readFileSync(path.join(root, 'icon.svg'), 'utf8');
  assert.match(svg, /width="36"/);
  assert.match(svg, /height="36"/);
  assert.match(svg, /viewBox="0 0 36 36"/);
  assert.doesNotMatch(svg, /<rect\b/i, 'no self-drawn tile background; the host supplies the tile');
  assert.match(svg, /#67C7FE/i);
  assert.match(svg, /#3F77D8/i);
  assert.doesNotMatch(svg, /<script|<style|<image|<foreignObject/i);

  const market = JSON.parse(fs.readFileSync(path.join(root, 'market', 'index.json'), 'utf8'));
  const expected = 'data:image/svg+xml;base64,' + Buffer.from(svg, 'utf8').toString('base64');
  assert.equal(market.plugins[0].icon, expected, 'market icon stays in sync with icon.svg');
});

test('cold-start samples contain six varied bilingual texts', () => {
  assert.equal(SAMPLE_ARTICLES.length, 6);
  assert.deepEqual(
    SAMPLE_ARTICLES.map((s) => s.title),
    ['岳阳楼记', '陋室铭', '爱莲说', '春晓', 'If—', 'Sonnet 18']
  );
  const lengths = SAMPLE_ARTICLES.map((s) => Array.from(s.content.replace(/\s+/g, '')).length);
  assert.ok(Math.min(...lengths) < 30, 'a short poem for quick practice');
  assert.ok(Math.max(...lengths) > 400, 'a long prose piece for the diff report');
  assert.ok(SAMPLE_ARTICLES.some((s) => /[\u4e00-\u9fff]/.test(s.content)), 'Chinese samples');
  assert.ok(SAMPLE_ARTICLES.some((s) => /[A-Za-z]{4,}/.test(s.content)), 'English samples');
  for (const sample of SAMPLE_ARTICLES) {
    assert.ok(sample.title && sample.content.trim());
    assert.ok(Array.isArray(sample.tags) && sample.tags.length);
  }
});
