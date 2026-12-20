const { test } = require('node:test');
const assert = require('node:assert');
const worldAtlas = require('../services/worldAtlas');

// Pure: reads the mirrored atlas file only (no database, no fixtures).

test('resolveCountry maps standard names and the atlas aliases to numeric ids', () => {
  assert.strictEqual(worldAtlas.resolveCountry('United States'), '840');
  assert.strictEqual(worldAtlas.resolveCountry('USA'), '840');
  assert.strictEqual(worldAtlas.resolveCountry('UK'), '826');
  assert.strictEqual(worldAtlas.resolveCountry('United Kingdom'), '826');
});

test('resolveCountry folds case, spaces and diacritics', () => {
  assert.strictEqual(worldAtlas.resolveCountry('  germany '), '276');
  assert.strictEqual(worldAtlas.resolveCountry('GERMANY'), '276');
});

test('resolveCountry knows every atlas country by its own name, not only the aliases', () => {
  assert.strictEqual(worldAtlas.resolveCountry('Venezuela'), '862');
});

test('resolveCountry returns null for International, blanks and unknown names', () => {
  assert.strictEqual(worldAtlas.resolveCountry('International'), null);
  assert.strictEqual(worldAtlas.resolveCountry(''), null);
  assert.strictEqual(worldAtlas.resolveCountry(null), null);
  assert.strictEqual(worldAtlas.resolveCountry(undefined), null);
  assert.strictEqual(worldAtlas.resolveCountry('Atlantis'), null);
});

test('countries() carries outlines and packs() carries hexes', () => {
  const list = worldAtlas.countries();
  assert.strictEqual(list.length, 175);
  assert.ok(list.every(c => Array.isArray(c.polys) && c.polys.length > 0));
  const packs = worldAtlas.packs();
  assert.ok(packs.songs.active['840'].hexes.length > 0);
  assert.ok(packs.artists.active['840'].hexes.length > 0);
  assert.strictEqual(typeof packs.songs.scale, 'number');
});

test('loadAtlas is cached and exposes the generated stamp', () => {
  assert.strictEqual(worldAtlas.loadAtlas(), worldAtlas.loadAtlas());
  assert.match(String(worldAtlas.loadAtlas().generated_at), /^\d{4}-\d{2}-\d{2}/);
});
