// Pure helpers for the Countries review screen (Artists > Review countries): the tier tabs, which rows start ticked, what
// Save sends, the web-search link and the result message. No DOM, no fetch.

export const TIERS = [['exact', 'Exact'], ['likely', 'Likely'], ['guess', 'Guess'], ['conflict', 'Conflict'], ['none', 'None']];
const TIER_IDS = new Set(TIERS.map(([id]) => id));

export const tierFrom = (value) => (typeof value === 'string' && TIER_IDS.has(value) ? value : 'exact');

// State is { [artistId]: { ticked, country } }. Only exact rows that have a proposed country start ticked.
export function initialState(rows, tier) {
  const state = {};
  for (const r of rows) {
    const country = r.proposed || '';
    state[r.id] = { ticked: tier === 'exact' && country !== '', country };
  }
  return state;
}

// Picking a country ticks the row; clearing the pick unticks it.
export function chooseCountry(state, id, country) {
  if (!state[id]) return state;
  return { ...state, [id]: { ticked: country !== '', country } };
}

// A row with no country cannot be ticked.
export function toggle(state, id) {
  const cur = state[id];
  if (!cur) return state;
  return { ...state, [id]: { ...cur, ticked: cur.country !== '' && !cur.ticked } };
}

export const tickedCount = (state) => Object.values(state).filter((s) => s.ticked && s.country !== '').length;

export function savePayload(state) {
  const items = Object.entries(state)
    .filter(([, s]) => s.ticked && s.country !== '')
    .map(([id, s]) => ({ artistId: Number(id), country: s.country }))
    .sort((a, b) => a.artistId - b.artistId);
  return { items };
}

export const countrySearchUrl = (name) => `https://www.google.com/search?q=${encodeURIComponent(`${name} band country`)}`;

export function sourceLabel(row) {
  if (!row.source) return 'none';
  if (!row.confidence) return row.source;
  const conf = row.confidence === 'EXACT_ID' ? 'exact' : String(row.confidence).toLowerCase();
  return `${row.source} · ${conf}`;
}

const REASONS = [
  ['not_found', 'not found'],
  ['has_country', 'already had a country'],
  ['not_live', 'not live'],
  ['bad_name', 'not on the list'],
  ['no_country', 'no country chosen'],
];

export function skippedMessage(result) {
  const saved = result?.saved || 0;
  const skipped = result?.skipped || [];
  if (!saved && !skipped.length) return 'Nothing to save.';
  let msg = `Saved ${saved} ${saved === 1 ? 'country' : 'countries'}.`;
  if (skipped.length) {
    const counts = new Map();
    for (const s of skipped) counts.set(s.reason, (counts.get(s.reason) || 0) + 1);
    const known = REASONS.filter(([key]) => counts.has(key)).map(([key, phrase]) => `${phrase} (${counts.get(key)})`);
    const unknown = [...counts].filter(([key]) => !REASONS.some(([k]) => k === key)).map(([key, n]) => `${key} (${n})`);
    msg += ` ${skipped.length} not saved: ${[...known, ...unknown].join(', ')}.`;
  }
  return msg;
}
