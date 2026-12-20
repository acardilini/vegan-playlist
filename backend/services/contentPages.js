// The curator-editable Markdown pages (backend/data/*.md) as the admin edits them. The public read stays in routes/content.js
// and uses the same Map. The slug is looked up in the Map and mapped to a file name; the request string never reaches
// path.join, so traversal is impossible by construction, and a Map (not an object) means `constructor` is just an unknown slug.
const fs = require('fs/promises');
const path = require('path');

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
function fileFor(dir, slug) {
  const file = typeof slug === 'string' ? PAGES.get(slug) : undefined;
  if (!file) throw fail('NOT_FOUND', 'Unknown page');
  return path.join(dir, file);
}

function list() {
  return [...PAGES.keys()].map((slug) => ({ slug, title: TITLES.get(slug) }));
}

// The editor always sees LF, whatever the file holds; writePage puts the file's own line endings back.
async function readPage(dir, slug) {
  const file = fileFor(dir, slug);
  const raw = await fs.readFile(file, 'utf8');
  return { slug, markdown: raw.replace(/\r\n/g, '\n') };
}

async function writePage(dir, slug, markdown, _deps = {}) {
  const file = fileFor(dir, slug);
  if (typeof markdown !== 'string' || !markdown.trim()) throw fail('BAD_INPUT', 'The page cannot be empty');
  if (markdown.length > MAX_CHARS) throw fail('BAD_INPUT', `The page is longer than ${MAX_CHARS} characters`);
  if (markdown.includes('\0')) throw fail('BAD_INPUT', 'The page contains an unusable character');
  const existing = await fs.readFile(file, 'utf8');
  const eol = existing.includes('\r\n') ? '\r\n' : '\n';
  const text = markdown.replace(/\r\n/g, '\n').replace(/\n/g, eol);
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  const rename = _deps.rename || fs.rename;
  try {
    await fs.writeFile(tmp, text, 'utf8');
    await rename(tmp, file);
  } catch (e) {
    await fs.rm(tmp, { force: true }).catch(() => {});
    throw e;
  }
  return { slug, markdown: markdown.replace(/\r\n/g, '\n') };
}

module.exports = { PAGES, DATA_DIR, list, readPage, writePage, MAX_CHARS };
