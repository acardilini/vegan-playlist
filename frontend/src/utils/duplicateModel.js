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

export function rejectedMessage(song) {
  return `Rejected "${song.title}". To bring it back, open it in Songs and use Re-include.`;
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
