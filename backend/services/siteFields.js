// Admin > Site text, "Site pages": the editable static text of a few public pages. backend/data/site_text_pages.json lists each
// page and its fields (key + label); backend/data/site_text_keys.json holds the text written in the code for each key (the
// fallback the page shows when there is no override). An override lives in the PUBLIC table site_text and is read by
// services/siteText.js. Tests inject pages and registry, so they never touch a real key.
const fs = require('fs');
const path = require('path');

const MAX_LEN = 500;
const coded = (code, message) => Object.assign(new Error(message), { code });

function loadDefaults() {
  const dir = path.join(__dirname, '..', 'data');
  return {
    pages: JSON.parse(fs.readFileSync(path.join(dir, 'site_text_pages.json'), 'utf8')),
    registry: JSON.parse(fs.readFileSync(path.join(dir, 'site_text_keys.json'), 'utf8')),
  };
}

function createSiteFields(deps = {}) {
  let defaults = null;
  const get = () => {
    if (deps.pages && deps.registry) return deps;
    if (!defaults) defaults = loadDefaults();
    return { pages: deps.pages || defaults.pages, registry: deps.registry || defaults.registry };
  };
  // Keys that are on a page AND in the registry, as a Map (an inherited name such as "constructor" is never a key).
  const known = () => {
    const { pages, registry } = get();
    const m = new Map();
    for (const p of pages) for (const f of p.fields) if (Object.prototype.hasOwnProperty.call(registry, f.key)) m.set(f.key, registry[f.key]);
    return m;
  };
  const need = (key) => {
    const fallback = typeof key === 'string' ? known().get(key) : undefined;
    if (fallback === undefined) throw coded('NOT_FOUND', 'No such text');
    return fallback;
  };

  async function list(db) {
    const { pages, registry } = get();
    const rows = (await db.query(`SELECT text_key, text FROM site_text`)).rows;
    const live = new Map(rows.map((r) => [r.text_key, r.text]));
    return {
      pages: pages.map((p) => ({
        id: p.id, title: p.title, route: p.route || null,
        fields: p.fields
          .filter((f) => Object.prototype.hasOwnProperty.call(registry, f.key))
          .map((f) => ({ key: f.key, label: f.label, fallback: registry[f.key], value: live.has(f.key) ? live.get(f.key) : null })),
      })),
    };
  }

  async function save(db, key, text) {
    const fallback = need(key);
    if (typeof text !== 'string' || !text.trim()) throw coded('BAD_INPUT', 'Write the text');
    if (text.includes('\0')) throw coded('BAD_INPUT', 'The text contains an unusable character');
    const value = text.trim();
    if (value.length > MAX_LEN) throw coded('BAD_INPUT', `The text is too long (at most ${MAX_LEN} characters)`);
    if (value === fallback) { await db.query(`DELETE FROM site_text WHERE text_key = $1`, [key]); return { key, value: null }; }
    await db.query(
      `INSERT INTO site_text (text_key, text, updated_at) VALUES ($1,$2,CURRENT_TIMESTAMP)
       ON CONFLICT (text_key) DO UPDATE SET text = EXCLUDED.text, updated_at = CURRENT_TIMESTAMP`, [key, value]);
    return { key, value };
  }

  async function reset(db, key) {
    need(key);
    await db.query(`DELETE FROM site_text WHERE text_key = $1`, [key]);
    return { key, value: null };
  }

  return { list, save, reset };
}

const defaultService = createSiteFields();
module.exports = { createSiteFields, MAX_LEN, list: (db) => defaultService.list(db), save: (db, k, t) => defaultService.save(db, k, t), reset: (db, k) => defaultService.reset(db, k) };
