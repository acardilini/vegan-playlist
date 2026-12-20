const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parseAudit } = require('../scripts/importTextAudit');

// Pure and read-only: no database, no sentinel.
const FIXTURE = [
  '# Audit', '', '## How to mark it', '', '1. read', '',
  '## Home', '', 'Source: frontend/src/pages/HomePage.jsx', '',
  '| ID | Element | Text | Your edit |', '| --- | --- | --- | --- |',
  '| HOME-1 | h1 | A searchable database | |',
  '| HOME-2 | p | Pipes \\| inside a cell | |',
  '| HOME-3 | div | 70 Hours **[live number]** | |',
  '| HOME-4 | p |  | |',
  '| HOME-5 | footer | Feedback on this page | |',
  '', '## Things I noticed (no edits made)', '', '1. **Typos**', '',
].join('\n');

test('parseAudit reads sections, sources, rows, escaped pipes and skips empty rows', () => {
  const { sections } = parseAudit(FIXTURE, { 'footer.feedback': 'Feedback on this page' });
  assert.strictEqual(sections.length, 1);
  const s = sections[0];
  assert.strictEqual(s.id, 'HOME');
  assert.strictEqual(s.title, 'Home');
  assert.strictEqual(s.source, 'frontend/src/pages/HomePage.jsx');
  assert.strictEqual(s.route, '/');
  assert.deepStrictEqual(s.blocks.map((b) => b.id), ['HOME-1', 'HOME-2', 'HOME-3', 'HOME-5']);
  assert.strictEqual(s.blocks[1].text, 'Pipes | inside a cell');
  assert.strictEqual(s.blocks[2].text, '70 Hours');            // the live-number tag is not part of the text
  assert.strictEqual(s.blocks[3].key, 'footer.feedback');
  assert.strictEqual(s.blocks[0].key, null);
});

test('a title in the registry only keys an exact text match, and inherited keys never match', () => {
  const { sections } = parseAudit(FIXTURE, { constructor: 'x', other: 'A searchable' });
  assert.ok(sections[0].blocks.every((b) => b.key === null));
});

const dataDir = path.join(__dirname, '..', 'data');
const inv = JSON.parse(fs.readFileSync(path.join(dataDir, 'text_inventory.json'), 'utf8'));
const registry = JSON.parse(fs.readFileSync(path.join(dataDir, 'site_text_keys.json'), 'utf8'));

test('the shipped inventory has unique ids and every section a source and blocks', () => {
  const ids = inv.sections.flatMap((s) => s.blocks.map((b) => b.id));
  assert.strictEqual(new Set(ids).size, ids.length);
  assert.ok(ids.length > 600);
  for (const s of inv.sections) { assert.ok(s.source, s.title); assert.ok(s.blocks.length > 0, s.title); }
});

test('the shipped inventory loses no row of the audit', () => {
  const md = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'TEXT_AUDIT.md'), 'utf8');
  const rows = md.split('\n').filter((l) => /^\| [A-Z0-9]+-\d+ \|/.test(l)).length;
  const blocks = inv.sections.reduce((n, s) => n + s.blocks.length, 0);
  assert.strictEqual(blocks, rows);
});

test('every registry fallback is exactly one block carrying its key', () => {
  for (const [key, fallback] of Object.entries(registry)) {
    const hits = inv.sections.flatMap((s) => s.blocks).filter((b) => b.text === fallback);
    assert.ok(hits.length >= 1, key);
    assert.strictEqual(hits.filter((b) => b.key === key).length, 1, key);
  }
});
