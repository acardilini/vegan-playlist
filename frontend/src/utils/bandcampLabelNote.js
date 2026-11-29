// The Bandcamp row's label note: plain text for a probe result `label` ({ total, mine, noMatch, others }) from
// GET /api/admin/band-check/bands/:id/bandcamp-page (and a candidate's `page.label`). null when the address is not a label page.
// kind 'warn' = nothing on the page is credited to the band (the address, or the band's spelling, is probably wrong).
export function labelNote(label, bandName) {
  if (!label || !Number.isFinite(label.total)) return null;
  const name = bandName || 'this band';
  const others = (label.others || []).map(o => `${o.artist} (${o.count})`).join(', ');
  if (label.noMatch) {
    return { kind: 'warn', text: `Label page: none of its ${label.total} releases are credited to ${name}. Check the address, or how Bandcamp spells the band.`, others };
  }
  const plural = label.total === 1 ? 'release' : 'releases';
  return { kind: 'info', text: `Label page: Band check will read ${label.mine} of its ${label.total} ${plural} (the ones credited to ${name}).`, others };
}

// The link that opens Bandcamp's own search for the band, in the curator's browser (our server cannot search it: Bandcamp refuses automated requests).
export function bandcampSearchUrl(name) {
  return `https://bandcamp.com/search?q=${encodeURIComponent(String(name || '').trim())}`;
}
