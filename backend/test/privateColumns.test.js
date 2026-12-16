const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { buildWhere, escapeLike } = require('../services/browseFilters');
const { HIDDEN_COLUMNS } = require('../database/dataBoundary');

// Public text search must not look inside the curator's private notes: the live site's database role cannot read
// those columns (Postgres rejects any query that merely names one), and locally a LIKE over a private column lets a
// visitor recover its text by guessing.

test('text search matches title, artist and album only', () => {
  const { where } = buildWhere({ q: 'anything' });
  const sql = where.join(' ');
  for (const [table, cols] of Object.entries(HIDDEN_COLUMNS)) {
    for (const c of cols) assert.ok(!sql.includes(c), `${table}.${c} must not be searched`);
  }
  assert.ok(sql.includes('s.title') && sql.includes('a.name') && sql.includes('al.name'));
});

test('LIKE wildcards in a search are literal, so a visitor cannot probe with % and _', () => {
  assert.strictEqual(escapeLike('50%_off'), String.raw`50\%\_off`);
  assert.strictEqual(escapeLike(String.raw`a\b`), String.raw`a\\b`);
  const { params } = buildWhere({ q: '_a%' });
  assert.deepStrictEqual(params, [String.raw`%\_a\%%`]);
});

test('a repeated ?q= is ignored, not a crash', () => {
  assert.doesNotThrow(() => buildWhere({ q: ['a', 'b'] }));
  assert.deepStrictEqual(buildWhere({ q: ['a', 'b'] }).where, []);
});

// Source guard: no file that serves a public request may name a hidden column.
const PUBLIC_FILES = [
  'routes/spotify.js', 'routes/analysis.js', 'routes/analytics.js', 'routes/playlists.js', 'routes/youtube.js',
  'routes/content.js', 'routes/stories.js', 'routes/suggestions.js', 'services/suggestions.js',
  'services/browseFilters.js', 'services/analysis.js', 'services/explore.js', 'services/dataset.js', 'services/words.js',
  'services/audioAnalysis.js', 'services/genres.js', 'services/referenceCodebook.js', 'services/stories.js',
  'services/facetSql.js', 'services/liveSongs.js',
];

test('no public route or service names a column the restricted role cannot read', () => {
  const root = path.join(__dirname, '..');
  const hits = [];
  for (const f of PUBLIC_FILES) {
    const src = fs.readFileSync(path.join(root, f), 'utf8');
    for (const cols of Object.values(HIDDEN_COLUMNS)) {
      for (const c of cols) if (new RegExp(String.raw`\b${c}\b`).test(src)) hits.push(`${f}: ${c}`);
    }
  }
  assert.deepStrictEqual(hits, []);
});
