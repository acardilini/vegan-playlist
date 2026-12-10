// Pure logic behind useEraDraft: which era the lens shows while a hover preview waits to be written to the URL.
// A draft is { era, from }: `from` is the URL era when the preview started. No React, no DOM.

// A new preview of era i, started while the URL holds urlEra. An identical draft is returned as is.
export function startDraft(draft, i, urlEra) {
  if (draft && draft.era === i && draft.from === urlEra) return draft;
  return { era: i, from: urlEra };
}

// The draft to keep and the era to show, for the URL era now.
// - URL still at `from`: the preview has not been written yet; keep showing it.
// - URL reached the draft: settle it (from = era), so a later change back to the old value is not mistaken for "not
//   written yet".
// - Anything else: the URL changed elsewhere and wins.
export function resolveDraft(draft, urlEra) {
  if (!draft) return { draft: null, era: urlEra };
  if (urlEra === draft.era) {
    const settled = draft.from === draft.era ? draft : { era: draft.era, from: draft.era };
    return { draft: settled, era: draft.era };
  }
  if (urlEra === draft.from) return { draft, era: draft.era };
  return { draft: null, era: urlEra };
}
