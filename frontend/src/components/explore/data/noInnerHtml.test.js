import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// A standing guard: song titles, artists and labels in the Data area are text nodes, never markup.
const root = dirname(fileURLToPath(import.meta.url));

function sourceFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (/\.jsx?$/.test(name) && !name.endsWith('.test.js')) out.push(full);
  }
  return out;
}

test('no file under explore/data (including story/) uses innerHTML', () => {
  const files = sourceFiles(root);
  assert.ok(files.length > 10, `scan found only ${files.length} files`);
  assert.ok(files.some(f => f.includes(`${join('data', 'story')}`) || /[\\/]story[\\/]/.test(f)), 'scan did not reach story/');
  const bad = files.filter(f => /dangerouslySetInnerHTML|\.innerHTML/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(bad, []);
});
