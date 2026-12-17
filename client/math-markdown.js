/**
 * Markdown + LaTeX rendering for formula articles.
 *
 * Uses `marked` for Markdown and KaTeX for math. Raw HTML is escaped and
 * links/images are limited to safe schemes, so article source cannot inject
 * markup into the DSH page. Math spans are tokenized before Markdown emphasis
 * handling, so underscores in `$a_i + b_j$` stay inside the formula.
 */
import { Marked } from 'marked';
import katex from 'katex';

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderTex(tex, displayMode) {
  try {
    return katex.renderToString(String(tex == null ? '' : tex), {
      displayMode: !!displayMode,
      throwOnError: false,
      strict: 'ignore',
      trust: false
    });
  } catch {
    return '<code class="rc-tex-fallback">' + escapeHtml(tex) + '</code>';
  }
}

function safeUrl(href) {
  const url = String(href || '').trim();
  return /^(https?:|mailto:|#|\/|\.\.?\/)/i.test(url) ? url : '';
}

function createMarkdown() {
  const md = new Marked({ gfm: true, breaks: true });
  md.use({
    extensions: [
      {
        name: 'mathBlock',
        level: 'block',
        start(src) {
          const m = src.match(/(^|\n)[ \t]*(?:\$\$|\\\[)/);
          return m ? m.index : undefined;
        },
        tokenizer(src) {
          let m = /^( {0,3})\$\$([\s\S]+?)\$\$[ \t]*(?:\n+|$)/.exec(src);
          if (!m) m = /^( {0,3})\\\[([\s\S]+?)\\\][ \t]*(?:\n+|$)/.exec(src);
          if (!m) return undefined;
          return { type: 'mathBlock', raw: m[0], text: m[2].trim() };
        },
        renderer(token) {
          return '<div class="rc-math-block">' + renderTex(token.text, true) + '</div>\n';
        }
      },
      {
        name: 'mathInline',
        level: 'inline',
        start(src) {
          const m = src.match(/\$|\\\(/);
          return m ? m.index : undefined;
        },
        tokenizer(src) {
          let m = /^\$\$([\s\S]+?)\$\$/.exec(src);
          if (m) return { type: 'mathInline', raw: m[0], text: m[1].trim(), display: true };
          m = /^\$([^\s$](?:\\\$|[^$\n])*?)\$(?!\d)/.exec(src);
          if (m) return { type: 'mathInline', raw: m[0], text: m[1].trim() };
          m = /^\\\(([\s\S]+?)\\\)/.exec(src);
          if (m) return { type: 'mathInline', raw: m[0], text: m[1].trim() };
          return undefined;
        },
        renderer(token) {
          return renderTex(token.text, token.display);
        }
      }
    ],
    renderer: {
      html(token) {
        return escapeHtml(token.text);
      },
      link(token) {
        const href = safeUrl(token.href);
        const text = this.parser.parseInline(token.tokens);
        if (!href) return text;
        const title = token.title ? ` title="${escapeHtml(token.title)}"` : '';
        const external = /^https?:/i.test(href);
        return `<a href="${escapeHtml(href)}"${title}${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${text}</a>`;
      },
      image(token) {
        const src = safeUrl(token.href);
        if (!src || !/^(https?:|\/|\.\.?\/)/i.test(src)) return escapeHtml(token.text || '');
        const alt = escapeHtml(token.text || '');
        const title = token.title ? ` title="${escapeHtml(token.title)}"` : '';
        return `<img src="${escapeHtml(src)}" alt="${alt}"${title}>`;
      },
      code(token) {
        const cls = token.lang ? ` class="language-${escapeHtml(token.lang)}"` : '';
        return `<pre><code${cls}>${escapeHtml(token.text)}</code></pre>\n`;
      }
    }
  });
  return md;
}

const markdown = createMarkdown();

/** Render Markdown with inline/block LaTeX to sanitized-ready HTML. */
export function renderMarkdownMath(source) {
  const text = String(source == null ? '' : source);
  try {
    const html = markdown.parse(text);
    return typeof html === 'string' ? html : '';
  } catch {
    return '<pre>' + escapeHtml(text) + '</pre>';
  }
}
