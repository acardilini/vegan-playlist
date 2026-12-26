import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { optionForPath } from './exploreOptions.js';

// The curator-editable Markdown (About pages, stories) links into Explore by path. A link written as exactly /explore means
// the landing page of cards. Any other Explore link must name a real view (/explore/map, /explore/words, ...), or the reader
// lands on the cards instead of what the words promised.
const DATA = fileURLToPath(new URL('../../../backend/data/', import.meta.url));
const files = [
  ...readdirSync(DATA).filter(f => f.endsWith('.md')).map(f => DATA + f),
  ...readdirSync(DATA + 'stories/').filter(f => f.endsWith('.md')).map(f => DATA + 'stories/' + f),
];

test('every Explore link in the shipped Markdown is the cards page or a real Explore view', () => {
  assert.ok(files.length > 0);
  const bad = [];
  for (const file of files) {
    for (const m of readFileSync(file, 'utf8').matchAll(/\]\((\/explore[^)\s]*)\)/g)) {
      const path = m[1].split(/[?#]/)[0];
      if (m[1] !== '/explore' && !optionForPath(path)) bad.push(`${file.split('/data/')[1]}: ${m[1]}`);
    }
  }
  assert.deepEqual(bad, []);
});
