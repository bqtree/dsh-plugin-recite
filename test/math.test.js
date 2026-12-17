import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdownMath, renderTex } from '../client/math-markdown.js';

test('Markdown and KaTeX render inline and block math', () => {
  const html = renderMarkdownMath('**bold** and $a_i + b_j = c$\n\n$$\n\\int_0^1 x^2 dx = \\frac{1}{3}\n$$');
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /class="katex"/);
  assert.match(html, /class="katex-display"/);
  assert.match(html, /rc-math-block/);
  assert.doesNotMatch(html, /a<em>i|b<em>j/, 'underscores inside math stay TeX');
  assert.match(renderMarkdownMath('\\(x^2 + y^2\\)'), /class="katex"/);
  assert.match(renderMarkdownMath('\\[\\frac{1}{2}\\]'), /class="katex-display"/);
});

test('raw HTML is escaped and unsafe links are neutralised', () => {
  const html = renderMarkdownMath('<script>alert(1)</script>\n\n[bad](javascript:alert(1)) [ok](https://example.com)');
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /href="javascript:/);
  assert.match(html, /href="https:\/\/example\.com"/);
});

test('invalid TeX does not throw', () => {
  assert.doesNotThrow(() => renderTex('\\frac{', false));
  const html = renderMarkdownMath('$\\frac{$');
  assert.equal(typeof html, 'string');
  assert.ok(html.length > 0);
});
