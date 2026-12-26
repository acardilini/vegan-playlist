import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// A standing guard: every search or filter box sits inside a ClearableField, so it has a ✕ to empty it.
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function jsxFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return jsxFiles(full);
    return name.endsWith('.jsx') ? [full] : [];
  });
}

// Each <input …> tag with where it starts. A ">" inside braces (an arrow function) does not end the tag.
function inputTags(source) {
  const tags = [];
  for (let at = source.indexOf('<input'); at !== -1; at = source.indexOf('<input', at + 1)) {
    let depth = 0;
    let end = at;
    for (; end < source.length; end += 1) {
      if (source[end] === '{') depth += 1;
      else if (source[end] === '}') depth -= 1;
      else if (source[end] === '>' && depth === 0) break;
    }
    tags.push({ at, tag: source.slice(at, end + 1) });
  }
  return tags;
}

const isSearch = (tag) => /type="search"/.test(tag)
  || /(placeholder|aria-label)=(\{[^}]*?)?["'`](Search|Find|Filter)\b/.test(tag);

const isWrapped = (source, at) => source.lastIndexOf('<ClearableField', at) > source.lastIndexOf('</ClearableField>', at);

test('every search box has a clear button', () => {
  let found = 0;
  const bare = [];
  for (const file of jsxFiles(root)) {
    const source = readFileSync(file, 'utf8');
    for (const { at, tag } of inputTags(source)) {
      if (!isSearch(tag)) continue;
      found += 1;
      if (!isWrapped(source, at)) bare.push(`${relative(root, file).replace(/\\/g, '/')}:${source.slice(0, at).split('\n').length}`);
    }
  }
  assert.ok(found >= 10, `scan found only ${found} search boxes`);
  assert.deepEqual(bare, []);
});
