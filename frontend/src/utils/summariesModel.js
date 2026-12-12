// Pure helpers for the workbench's Summaries panel (the curator's wording of the two AI "In short" summaries).
// A side view is { available, ai, curator, decision } with decision 'edited' | 'kept' | null, as the server sends it.

export const MAX_LENGTH = 300;

// What the server stores: whitespace (tabs, line breaks) collapsed to single spaces, ends trimmed.
const clean = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();

// The editor starts on the curator's text when there is one, else on the AI text, so the curator edits it in place.
export function startText(side) {
  if (!side) return '';
  if (side.decision === 'edited' && side.curator) return side.curator;
  return side.ai || '';
}

export function counterText(text) {
  return `${[...clean(text)].length} / ${MAX_LENGTH}`;
}

// Save needs a side that is on the page and 1-300 characters that differ from what is stored: the curator's text on an
// edited side, the AI text otherwise (keeping the AI text as it stands is the "AI text is fine" button, which, unlike a
// saved copy, lets a better AI re-run show later).
export function canSave(side, text) {
  if (!side || !side.available) return false;
  const t = clean(text);
  const n = [...t].length;
  if (n < 1 || n > MAX_LENGTH) return false;
  if (side.decision === 'edited') return t !== side.curator;
  return t !== clean(side.ai);
}

// The curator has typed something: the box differs from where it started (used to save on leaving the box).
export function isDirty(side, text) {
  return clean(text) !== clean(startText(side));
}

export function tagText(side) {
  if (!side) return null;
  if (side.decision === 'edited') return 'Edited';
  if (side.decision === 'kept') return 'AI text kept';
  return null;
}

// Every side that is on the page has a decision, and at least one is.
export function allDecided(summaries) {
  if (!summaries) return false;
  const sides = [summaries.lyrics, summaries.sound].filter((s) => s && s.available);
  return sides.length > 0 && sides.every((s) => s.decision);
}
