// Pure helpers for the Language review screen (Songs > Review languages): the tier tabs, which rows start ticked, what
// Save sends and the result message. No DOM, no fetch. The server re-reads each suggestion; the client names only song ids.

export const TIERS = [['english', 'English'], ['other', 'Other languages'], ['low', 'Low confidence']];
const TIER_IDS = new Set(TIERS.map(([id]) => id));
const LABELS = new Map(TIERS);

export const tierFrom = (value) => (typeof value === 'string' && TIER_IDS.has(value) ? value : 'english');
export const tierLabel = (tier) => LABELS.get(tier) || '';

// State is { [songId]: ticked }. English and Other rows start ticked; Low rows do not (the curator decides each).
export function initialState(rows) {
  const state = {};
  for (const r of rows) state[r.id] = r.tier === 'english' || r.tier === 'other';
  return state;
}

export function toggle(state, id) {
  if (!(id in state)) return state;
  return { ...state, [id]: !state[id] };
}

export function tickAll(state, rows, on) {
  const next = { ...state };
  for (const r of rows) next[r.id] = Boolean(on);
  return next;
}

export const tickedCount = (state) => Object.values(state).filter(Boolean).length;

export function savePayload(state) {
  const items = Object.entries(state).filter(([, on]) => on).map(([id]) => ({ songId: Number(id) })).sort((a, b) => a.songId - b.songId);
  return { items };
}

const CONFIDENCE = new Map([['HIGH', 'High'], ['MEDIUM', 'Medium'], ['LOW', 'Low']]);
export const confidenceLabel = (c) => CONFIDENCE.get(c) || 'None';
// The YouTube page of the video the audio analysis heard (only a well-formed 11-character id goes into a link), else null.
export const listenHref = (row) => (row && /^[a-zA-Z0-9_-]{11}$/.test(String(row.youtube_id || '')) ? `https://www.youtube.com/watch?v=${row.youtube_id}` : null);
export const languagesText = (langs) => (Array.isArray(langs) ? langs.join(', ') : '');

const REASONS = [
  ['not_found', 'not found'],
  ['not_live', 'not live'],
  ['has_language', 'already had a language'],
  ['no_suggestion', 'no suggestion any more'],
];

export function skippedMessage(result) {
  const saved = result?.saved || 0;
  const skipped = result?.skipped || [];
  if (!saved && !skipped.length) return 'Nothing to save.';
  let msg = `Saved ${saved} ${saved === 1 ? 'song' : 'songs'}.`;
  if (skipped.length) {
    const counts = new Map();
    for (const s of skipped) counts.set(s.reason, (counts.get(s.reason) || 0) + 1);
    const known = REASONS.filter(([key]) => counts.has(key)).map(([key, phrase]) => `${phrase} (${counts.get(key)})`);
    const unknown = [...counts].filter(([key]) => !REASONS.some(([k]) => k === key)).map(([key, n]) => `${key} (${n})`);
    msg += ` ${skipped.length} not saved: ${[...known, ...unknown].join(', ')}.`;
  }
  return msg;
}
