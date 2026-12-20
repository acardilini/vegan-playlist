// Site text review (admin): the curator's review state for each text block of the audit inventory, plus the database
// overrides for the few registered keys (site_text). Admin only: no public route may name text_review.
//   inventory  backend/data/text_inventory.json  { sections: [{ id, title, source, route, blocks: [{ id, element, text, key }] }] }
//   registry   backend/data/site_text_keys.json  { key: fallback text }
// Tests inject both, so they never touch a real block id or a real registry key.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const DECISIONS = new Set(['ok', 'change', 'cut']);
const MAX_EDIT = 1000;      // wording for a block that is only a note for the curator to apply in code
const MAX_LIVE = 500;       // a live override (site_text) is shorter: it is one line of page text

const coded = (code, message) => Object.assign(new Error(message), { code });

// Digits are masked so a live number (1,347 songs becoming 1,357) never makes a review stale; wording changes do.
const textHash = (text) => crypto.createHash('sha1').update(String(text).replace(/\d[\d,.]*/g, '#')).digest('hex');

function loadDefaults() {
  const dir = path.join(__dirname, '..', 'data');
  return {
    inventory: JSON.parse(fs.readFileSync(path.join(dir, 'text_inventory.json'), 'utf8')),
    registry: JSON.parse(fs.readFileSync(path.join(dir, 'site_text_keys.json'), 'utf8')),
  };
}

function createTextReview(deps = {}) {
  let defaults = null;
  const get = () => {
    if (deps.inventory && deps.registry) return deps;
    if (!defaults) defaults = loadDefaults();
    return { inventory: deps.inventory || defaults.inventory, registry: deps.registry || defaults.registry, _hooks: deps._hooks };
  };
  const hooks = deps._hooks || {};

  const findBlock = (id) => {
    for (const s of get().inventory.sections) for (const b of s.blocks) if (b.id === id) return b;
    return null;
  };

  async function list(db) {
    const { inventory } = get();
    const state = new Map((await db.query(`SELECT text_id, text_hash, reviewed, decision, edit FROM text_review`)).rows.map((r) => [r.text_id, r]));
    const live = new Map((await db.query(`SELECT text_key, text FROM site_text`)).rows.map((r) => [r.text_key, r.text]));
    return {
      sections: inventory.sections.map((s) => {
        const blocks = s.blocks.map((b) => {
          const row = state.get(b.id) || null;
          const stale = Boolean(row) && row.text_hash !== textHash(b.text);
          return {
            id: b.id, element: b.element, text: b.text, key: b.key || null,
            reviewed: Boolean(row && row.reviewed && !stale), decision: row ? row.decision : null,
            edit: row ? row.edit : null, stale,
            live: b.key && live.has(b.key) ? live.get(b.key) : null,
          };
        });
        return {
          id: s.id, title: s.title, source: s.source, route: s.route || null,
          total: blocks.length,
          reviewed: blocks.filter((b) => b.reviewed).length,
          changes: blocks.filter((b) => !b.stale && (b.decision === 'change' || b.decision === 'cut')).length,
          blocks,
        };
      }),
    };
  }

  async function save(db, id, body) {
    const block = typeof id === 'string' && Object.prototype.hasOwnProperty.call({ [id]: 1 }, id) ? findBlock(id) : null;
    if (!block) throw coded('NOT_FOUND', 'No such text block');
    if (!body || typeof body !== 'object') throw coded('BAD_INPUT', 'Send reviewed and decision');
    const { reviewed, decision } = body;
    if (typeof reviewed !== 'boolean') throw coded('BAD_INPUT', 'reviewed must be true or false');
    if (decision !== undefined && decision !== null && decision !== '' && !DECISIONS.has(decision)) throw coded('BAD_INPUT', 'decision must be ok, change or cut');
    const dec = DECISIONS.has(decision) ? decision : null;
    let edit = null;
    if (dec === 'change') {
      if (typeof body.edit !== 'string' || !body.edit.trim()) throw coded('BAD_INPUT', 'Write the new wording');
      edit = body.edit.trim();
      if (edit.length > (block.key ? MAX_LIVE : MAX_EDIT)) throw coded('BAD_INPUT', `The wording is too long (at most ${block.key ? MAX_LIVE : MAX_EDIT} characters)`);
    }
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `INSERT INTO text_review (text_id, text_hash, reviewed, decision, edit, reviewed_at, updated_at)
         VALUES ($1,$2,$3,$4,$5, CASE WHEN $3 THEN CURRENT_TIMESTAMP END, CURRENT_TIMESTAMP)
         ON CONFLICT (text_id) DO UPDATE SET text_hash = EXCLUDED.text_hash, reviewed = EXCLUDED.reviewed, decision = EXCLUDED.decision,
           edit = EXCLUDED.edit, reviewed_at = CASE WHEN EXCLUDED.reviewed THEN CURRENT_TIMESTAMP END, updated_at = CURRENT_TIMESTAMP`,
        [block.id, textHash(block.text), reviewed, dec, edit]);
      if (block.key) {
        if (dec === 'change') {
          await client.query(
            `INSERT INTO site_text (text_key, text, updated_at) VALUES ($1,$2,CURRENT_TIMESTAMP)
             ON CONFLICT (text_key) DO UPDATE SET text = EXCLUDED.text, updated_at = CURRENT_TIMESTAMP`, [block.key, edit]);
        } else {
          await client.query(`DELETE FROM site_text WHERE text_key = $1`, [block.key]);
        }
      }
      if (hooks.beforeCommit) hooks.beforeCommit();
      await client.query('COMMIT');
    } catch (e) {
      try { await client.query('ROLLBACK'); } catch { /* the original error is the one to report */ }
      throw e;
    } finally {
      client.release();
    }
    for (const s of (await list(db)).sections) { const b = s.blocks.find((x) => x.id === block.id); if (b) return b; }
    return null;
  }

  return { list, save };
}

const defaultService = createTextReview();
module.exports = { createTextReview, textHash, MAX_EDIT, MAX_LIVE, list: (db) => defaultService.list(db), save: (db, id, body) => defaultService.save(db, id, body) };
