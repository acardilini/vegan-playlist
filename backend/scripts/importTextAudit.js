// Builds backend/data/text_inventory.json (the Site text review page's list of text blocks) from docs/TEXT_AUDIT.md.
//   cd backend && node scripts/importTextAudit.js
// The audit is generated from the rendered pages; this only reads that Markdown. Block ids are the audit's ids (HOME-3).
// A block whose text equals a registry fallback (data/site_text_keys.json) gets that `key`: it is live-editable.
const fs = require('fs');
const path = require('path');

const ROUTES = new Map([
  ['Home', '/'],
  ['Artists list', '/artists'],
  ["A song page (sample song; the song's own data is not copy)", '/song/341'],
  ["An artist page (sample artist; the artist's own data is not copy)", '/artist/192'],
  ['My playlist', '/my-playlist'],
  ['Suggest', '/suggest'],
  ['About', '/about'],
  ['About > How the analysis works', '/about/analysis'],
  ['About > Reference (intro and headings; the glossary entries are codebook data)', '/about/reference'],
  ['Accessibility statement', '/accessibility'],
  ['Explore landing', '/explore'],
  ['Explore > Song map', '/explore/map'],
  ['Explore > World map', '/explore/world'],
  ['Explore > Data landing', '/explore/data'],
  ['Data > Over time', '/explore/data/over-time'],
  ['Data > Sound shape', '/explore/data/sound'],
  ['Data > Punchcard', '/explore/data/punchcard'],
  ['Data > Animals and industries', '/explore/data/animals'],
  ['Data > Who is holding the mic', '/explore/data/voices'],
  ['Data > Which ideas travel together', '/explore/data/themes'],
  ['Explore > Words (the word buttons themselves are data)', '/explore/words'],
  ['Stories index', '/explore/stories'],
  ['Story: From shouts to growls', '/explore/stories/from-shouts-to-growls'],
  ['Story: Who do we hear from?', '/explore/stories/who-do-we-hear-from'],
  ['Story: Who gets named?', '/explore/stories/who-gets-named'],
]);

// A table row's cells, honouring "\|" inside a cell. Leading and trailing pipes are dropped.
function cells(line) {
  const out = [];
  let cur = '';
  for (let i = 1; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '\\' && line[i + 1] === '|') { cur += '|'; i += 1; continue; }
    if (ch === '|') { out.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  return out;
}

// Pure: audit Markdown (and the registry { key: fallback }) -> { sections }. Only "## " sections that carry an ID table count.
function parseAudit(markdown, registry = {}) {
  const byText = new Map(Object.entries(registry).map(([k, v]) => [v, k]));
  const sections = [];
  let cur = null;
  let inTable = false;
  for (const raw of String(markdown).replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    if (line.startsWith('## ')) { cur = { id: '', title: line.slice(3).trim(), source: '', route: null, blocks: [] }; sections.push(cur); inTable = false; continue; }
    if (!cur) continue;
    if (line.startsWith('Source:')) { cur.source = line.slice('Source:'.length).trim(); continue; }
    if (!line.startsWith('|')) { if (inTable && line === '') inTable = false; continue; }
    const c = cells(line);
    if (c[0] === 'ID') { inTable = true; continue; }
    if (!inTable || /^-+$/.test(c[0])) continue;
    const [id, element, textRaw] = c;
    const text = String(textRaw || '').replace(/\s*\*\*\[live number\]\*\*$/, '').trim();
    if (!id || !text) continue;
    cur.blocks.push({ id, element: element || '', text, key: byText.get(text) || null });
  }
  const out = sections.filter((s) => s.blocks.length);
  for (const s of out) {
    s.id = s.blocks[0].id.replace(/-\d+$/, '');
    s.route = ROUTES.get(s.title) || null;
  }
  return { sections: out };
}

function main() {
  const root = path.join(__dirname, '..', '..');
  const registry = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'site_text_keys.json'), 'utf8'));
  const md = fs.readFileSync(path.join(root, 'docs', 'TEXT_AUDIT.md'), 'utf8');
  const { sections } = parseAudit(md, registry);
  const inventory = { generated: new Date().toISOString().slice(0, 10), sections };
  fs.writeFileSync(path.join(__dirname, '..', 'data', 'text_inventory.json'), `${JSON.stringify(inventory, null, 1)}\n`);
  const blocks = sections.reduce((n, s) => n + s.blocks.length, 0);
  const keyed = sections.reduce((n, s) => n + s.blocks.filter((b) => b.key).length, 0);
  console.log(`${sections.length} sections, ${blocks} blocks, ${keyed} live-editable.`);
}

if (require.main === module) main();
module.exports = { parseAudit, ROUTES };
