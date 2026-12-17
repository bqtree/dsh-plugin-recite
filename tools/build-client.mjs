/**
 * Build client.js from client.src.js.
 *
 * marked and KaTeX are bundled into the browser artifact so the plugin makes
 * no CDN requests. KaTeX's stylesheet is inlined as a generated JS string
 * (client/katex-css.js, ignored by git) and its woff2 fonts are copied to
 * assets/katex/fonts, served by DSH's package asset route.
 */
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const katexDist = path.join(root, 'node_modules', 'katex', 'dist');
const fontsSrc = path.join(katexDist, 'fonts');
const fontsOut = path.join(root, 'assets', 'katex', 'fonts');

fs.mkdirSync(fontsOut, { recursive: true });
for (const name of fs.readdirSync(fontsSrc)) {
  if (!name.endsWith('.woff2')) continue;
  fs.copyFileSync(path.join(fontsSrc, name), path.join(fontsOut, name));
}

let css = fs.readFileSync(path.join(katexDist, 'katex.min.css'), 'utf8');
// Keep only the woff2 source; those are the fonts shipped in assets/katex/fonts.
css = css.replace(
  /,url\(fonts\/[^)]+\.woff\) format\("woff"\),url\(fonts\/[^)]+\.ttf\) format\("truetype"\)/g,
  ''
);
css = css.replace(/url\(fonts\/([^)]+)\)/g, 'url(/plugins/dsh-plugin-recite/assets/katex/fonts/$1)');
fs.writeFileSync(
  path.join(root, 'client', 'katex-css.js'),
  'export const KATEX_CSS = ' + JSON.stringify(css) + ';\n'
);

await build({
  entryPoints: [path.join(root, 'client.src.js')],
  outfile: path.join(root, 'client.js'),
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  minify: true,
  legalComments: 'none',
  charset: 'utf8',
  logLevel: 'warning'
});
