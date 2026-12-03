// Pure display helpers for the Duplicate songs screen (components/DuplicateManager.jsx). No DOM.

// The pill that tells the curator how far along a song is, so they can judge which duplicate has the work on it.
export function statusPill(song) {
  if (song.status === 'included') {
    return song.published ? { label: 'Live', tone: 'ok' } : { label: 'Included', tone: 'todo' };
  }
  if (song.status === 'pending') return { label: 'Pending', tone: '' };
  return { label: String(song.status), tone: '' };
}

export function yesNo(flag) {
  return flag ? 'Yes' : '-';
}

const isLive = (song) => song.status === 'included' && !!song.published;

// Rejecting unpublishes a song and Re-include does not publish it again, so a live song is the one case
// where Reject is not a clean undo: it gets a confirm and a note.
export function needsRejectConfirm(song) {
  return isLive(song);
}

export function rejectConfirmText(song) {
  return `Reject "${song.title}"? It is live, so it comes off the site now. Re-include brings it back, but you will have to publish it again.`;
}

export function rejectedMessage(song) {
  const base = `Rejected "${song.title}". To bring it back, open it in Songs > All songs and use Re-include.`;
  return isLive(song) ? `${base} It was live, so publish it again afterwards.` : base;
}

export function rejectFailureMessage(status, body) {
  if (status === 404) return 'That song no longer exists; refreshing.';
  const text = body && typeof body.error === 'string' ? body.error.trim() : '';
  return text || 'Could not reject the song.';
}

export function formatAdded(createdAt) {
  if (!createdAt) return '-';
  const d = new Date(createdAt);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString();
}
