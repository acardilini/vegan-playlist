// The public side of the site-text overrides: the curator's replacement wording for the few strings registered in
// data/site_text_keys.json. Read-only. Only registry keys are ever returned (a stray row for another key is ignored),
// and only non-blank plain text; the frontend renders it as text, never as HTML.
const fs = require('fs');
const path = require('path');

let registryCache = null;
function defaultRegistry() {
  if (!registryCache) registryCache = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'site_text_keys.json'), 'utf8'));
  return registryCache;
}

async function publicTexts(db, registry = defaultRegistry()) {
  const rows = (await db.query(`SELECT text_key, text FROM site_text`)).rows;
  const out = {};
  for (const r of rows) {
    if (Object.prototype.hasOwnProperty.call(registry, r.text_key) && typeof r.text === 'string' && r.text.trim()) out[r.text_key] = r.text;
  }
  return out;
}

module.exports = { publicTexts, defaultRegistry };
