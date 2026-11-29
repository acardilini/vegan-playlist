// Pure helpers for the artist workbench's Story section (stance labels, the section's status pill, evidence rows).

// The analysis project's six stance values, in the order the curator picks from. The labels are short plain-English readings.
const STANCES = new Map([
  ['EXPLICIT_VEGAN_BAND', 'Explicitly vegan'],
  ['VEGAN_MEMBERS', 'Vegan members'],
  ['VEGETARIAN_OR_ANIMAL_RIGHTS', 'Vegetarian or animal rights'],
  ['THEMATIC_OR_SINGLE_SONG', 'Themes in the songs only'],
  ['SEARCHED_UNVERIFIED', 'Searched, nothing reliable found'],
  ['NOT_SEARCHED', 'Not searched'],
]);
export const STANCE_OPTIONS = [...STANCES].map(([value, label]) => ({ value, label }));

// A Map, so an inherited name such as 'constructor' is never mistaken for a stance.
export function stanceLabel(value) {
  if (value === null || value === undefined || value === '') return 'Not set';
  return STANCES.has(value) ? STANCES.get(value) : String(value);
}

const isSet = (v) => typeof v === 'string' && v.trim() !== '';

// How many Story suggestions still wait on a blank field. A suggestion is still to review only while the curator's own field
// is blank; a filled field is the curator's call. `story` is the review's story block (undefined without a proposal).
export function storyPending(artist, story) {
  const a = artist || {};
  const open = (suggestion, stored) => suggestion !== null && suggestion !== undefined && !isSet(stored);
  return story
    ? [open(story.bio, a.bio), open(story.advocacy_notes, a.vegan_advocacy_notes), open(story.stance, a.vegan_stance)].filter(Boolean).length
    : 0;
}

// The Story section's status pill.
export function storyStatus(artist, story) {
  const a = artist || {};
  const pending = storyPending(a, story);
  if (pending > 0) return { label: `${pending} to review`, tone: 'todo' };
  const notesDone = isSet(a.vegan_advocacy_notes) || !!a.no_advocacy_notes_needed;
  if (isSet(a.bio) && isSet(a.vegan_stance) && notesDone) return { label: 'done', tone: 'ok' };
  if (!isSet(a.bio) && !isSet(a.vegan_advocacy_notes) && !isSet(a.vegan_stance)) return { label: 'not started', tone: 'todo' };
  return { label: 'in progress', tone: 'todo' };
}

export function evidenceDomain(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
}

// The first `limit` evidence rows (all of them once expanded) and how many are not shown.
export function visibleEvidence(rows, expanded, limit = 5) {
  const list = Array.isArray(rows) ? rows : [];
  if (expanded || list.length <= limit) return { shown: list, hidden: 0 };
  return { shown: list.slice(0, limit), hidden: list.length - limit };
}
