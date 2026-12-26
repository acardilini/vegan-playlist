import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const server = createRequire(import.meta.url)('../../../backend/utils/pageWords.js');
const appSource = () => readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');

// Full paths of every <Route> in App.jsx, joining nested ones.
function routePaths(src) {
  const out = [], stack = [];
  for (let i = 0; i < src.length; i++) {
    if (src.startsWith('</Route>', i)) { stack.pop(); continue; }
    if (!/^<Route[\s/>]/.test(src.slice(i, i + 7))) continue;
    let depth = 0, j = i + 6;
    for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') depth--; else if (src[j] === '>' && !depth) break; }
    const tag = src.slice(i, j + 1);
    const path = /\spath="([^"]*)"/.exec(tag)?.[1];
    const parent = stack.at(-1) ?? '';
    const full = path === undefined ? parent : path.startsWith('/') ? path : `${parent}/${path}`;
    if (path !== undefined) out.push(full);
    if (!tag.endsWith('/>')) stack.push(full);
    i = j;
  }
  return out;
}

test('the server knows every public page the app has', () => {
  const paths = routePaths(appSource())
    .filter((p) => !p.startsWith('/admin') && !p.includes('*'))
    .map((p) => p.replace(/:\w+/g, '1'));
  assert.ok(paths.includes('/explore/data/over-time') && paths.includes('/about/reference'), paths.join(' '));
  assert.deepEqual(paths.filter((p) => server.classifyPath(p).type === 'unknown'), []);
});

test('there is a top-level page for unknown addresses', () => {
  assert.match(appSource(), /<Route path="\*" element=\{<NotFoundPage \/>\}/);
});
