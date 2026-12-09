import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { optionForPath } from './exploreOptions.js';

// The curator-editable Markdown (About pages, stories) links into Explore by path. /explore itself is the landing page of
// cards, so a link meant to open a view must name that view (/explore/map, /explore/words, ...), or the reader lands one
// click short of it.
const DATA = fileURLToPath(new URL('../../../backend/data/', import.meta.url));
const files = [
  ...readdirSync(DATA).filter(f => f.endsWith('.md')).map(f => DATA + f),
  ...readdirSync(DATA + 'stories/').filter(f => f.endsWith('.md')).map(f => DATA + 'stories/' + f),
];

test('every Explore link in the shipped Markdown opens a real Explore view, not the landing page', () => {
  assert.ok(files.length > 0);
  const bad = [];
  for (const file of files) {
    for (const m of readFileSync(file, 'utf8').matchAll(/\]\((\/explore[^)\s]*)\)/g)) {
      const path = m[1].split(/[?#]/)[0];
      if (!optionForPath(path)) bad.push(`${file.split('/data/')[1]}: ${m[1]}`);
    }
  }
  assert.deepEqual(bad, []);
});
