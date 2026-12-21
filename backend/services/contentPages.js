// The curator-editable Markdown the admin edits under Site text: the three pages (backend/data/*.md) and the Data stories
// (backend/data/stories/*.md). The public reads stay in routes/content.js and routes/stories.js. Every id is looked up in a
// Map built here and mapped to a file; the request string never reaches path.join, so traversal is impossible by construction,
// and a Map (not an object) means `constructor` is just an unknown id. A story id is `story:<slug>`.
const fs = require('fs/promises');
const fsSync = require('fs');
const os = require('os');
const path = require('path');
const stories = require('./stories');

const DATA_DIR = path.join(__dirname, '..', 'data');
const PAGES = new Map([
  ['about', 'about.md'],
  ['analysis', 'analysis.md'],
  ['accessibility', 'accessibility.md'],
]);
const TITLES = new Map([
  ['about', 'About'],
  ['analysis', 'How the analysis works'],
  ['accessibility', 'Accessibility statement'],
]);
const MAX_CHARS = 100000;

function fail(code, message) { const e = new Error(message); e.code = code; return e; }

function storyTitle(file, slug) {
  try { return stories.parseStory(fsSync.readFileSync(file, 'utf8')).meta.title || slug; } catch { return slug; }
}

// id -> { id, file, title, group }
function entries(dir) {
  const m = new Map();
  for (const [slug, name] of PAGES) m.set(slug, { id: slug, file: path.join(dir, name), title: TITLES.get(slug), group: 'pages' });
  for (const [slug, file] of stories.storyFiles(path.join(dir, 'stories'))) {
    m.set(`story:${slug}`, { id: `story:${slug}`, file, title: storyTitle(file, slug), group: 'stories', slug });
  }
  return m;
}
function entryFor(dir, id) {
  const entry = typeof id === 'string' ? entries(dir).get(id) : undefined;
  if (!entry) throw fail('NOT_FOUND', 'Unknown page');
  return entry;
}

function list(dir = DATA_DIR) {
  return [...entries(dir).values()].map(({ id, title, group }) => ({ slug: id, title, group }));
}

// The editor always sees LF, whatever the file holds; writePage puts the file's own line endings back.
async function readPage(dir, id) {
  const entry = entryFor(dir, id);
  const raw = await fs.readFile(entry.file, 'utf8');
  return { slug: id, markdown: raw.replace(/\r\n/g, '\n') };
}

// A story is checked the way the public reads it: parsed, then loaded against the database in a temporary copy of the stories
// folder holding the candidate text, so a bad block or an unresolvable {{token}} is refused before the file is touched.
async function checkStory(db, dir, slug, markdown) {
  const tmp = fsSync.mkdtempSync(path.join(os.tmpdir(), 'vp-story-'));
  try {
    for (const [s, file] of stories.storyFiles(path.join(dir, 'stories'))) fsSync.copyFileSync(file, path.join(tmp, `${s}.md`));
    fsSync.writeFileSync(path.join(tmp, `${slug}.md`), markdown, 'utf8');
    await stories.loadStory(db, slug, tmp);
  } catch (e) {
    if (e instanceof stories.StoryError) throw fail('BAD_INPUT', `This story would not load: ${e.message}`);
    throw e;
  } finally {
    fsSync.rmSync(tmp, { recursive: true, force: true });
  }
}

async function writePage(dir, id, markdown, _deps = {}) {
  const entry = entryFor(dir, id);
  if (typeof markdown !== 'string' || !markdown.trim()) throw fail('BAD_INPUT', 'The page cannot be empty');
  if (markdown.length > MAX_CHARS) throw fail('BAD_INPUT', `The page is longer than ${MAX_CHARS} characters`);
  if (markdown.includes('\0')) throw fail('BAD_INPUT', 'The page contains an unusable character');
  const lf = markdown.replace(/\r\n/g, '\n');
  if (entry.group === 'stories' && _deps.db) await checkStory(_deps.db, dir, entry.slug, lf);
  const existing = await fs.readFile(entry.file, 'utf8');
  const eol = existing.includes('\r\n') ? '\r\n' : '\n';
  const text = lf.replace(/\n/g, eol);
  const tmp = `${entry.file}.${process.pid}.${Date.now()}.tmp`;
  const rename = _deps.rename || fs.rename;
  try {
    await fs.writeFile(tmp, text, 'utf8');
    await rename(tmp, entry.file);
  } catch (e) {
    await fs.rm(tmp, { force: true }).catch(() => {});
    throw e;
  }
  return { slug: id, markdown: lf };
}

module.exports = { PAGES, DATA_DIR, list, readPage, writePage, checkStory, MAX_CHARS };
