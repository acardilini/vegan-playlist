// Pure display model for the admin dashboard: turns the /api/admin/curation/overview payload into the
// area cards and "Jump back in" tiles. Every display decision (which rows show, the OK state, the cap) is
// here so it can be tested without a browser. A key missing from the payload reads as zero.

export const MAX_ROWS = 4;

const num = (v) => (Number.isFinite(v) ? v : 0);
const fmt = (n) => num(n).toLocaleString('en-US');
const songLink = (key) => `/admin/songs?queue=${key}`;
const artistLink = (key) => `/admin/artists?queue=${key}`;

// One list per card, in priority order: [queue key, label]. Counts come from the payload by key.
const SONG_ROWS = [
  ['inbox', 'Inbox'], ['reports', 'Reports'], ['to-process', 'To be processed'], ['to-finalise', 'To finalise'], ['needs-lyrics', 'Needs lyrics'],
  ['check-transcripts', 'Check transcripts'], ['needs-language', 'Needs language'], ['needs-genre', 'Needs genre'],
  ['needs-cover', 'Needs cover'], ['needs-album', 'Needs album'], ['needs-released', 'Needs released'],
];
const ARTIST_ROWS = [
  ['needs-identity', 'Needs identity'], ['needs-check', 'Needs catalogue check'], ['enr-review', 'Enrichment to review'],
  ['needs-bio', 'Needs bio'], ['needs-notes', 'Needs advocacy notes'],
];
const QUALITY_ROWS = [
  ['junk-lyrics', 'Junk lyrics'], ['broken-video', 'Broken video'], ['genre-conflicts', 'Genre conflicts'],
  ['needs-sample-approval', 'Needs sample approval'], ['check-links', 'Check links'],
];

// Non-zero rows in list order (capped), how many more did not fit, how many are clear.
function pick(all) {
  const shown = all.filter((r) => r.count > 0);
  return { rows: shown.slice(0, MAX_ROWS), more: Math.max(shown.length - MAX_ROWS, 0), clear: all.length - shown.length };
}

export function areaCards(overview) {
  if (!overview) return [];
  const songs = overview.songs || {};
  const sq = songs.queues || {};
  const stats = songs.stats || {};
  const artists = overview.artists || {};
  const aq = artists.queues || {};
  const leads = overview.leads || {};
  const playlists = overview.playlists || {};

  const songRows = SONG_ROWS.map(([key, label]) => ({ key, label, count: num(sq[key]), to: songLink(key) }));
  const artistRows = ARTIST_ROWS.map(([key, label]) => ({ key, label, count: num(aq[key]), to: artistLink(key) }));
  const leadRows = [
    { key: 'checked', label: 'Checked', count: num(leads.checked), to: '/admin/leads?status=checked' },
    { key: 'dismissed', label: 'Dismissed', count: num(leads.dismissed), to: '/admin/leads?status=dismissed' },
  ];
  const playlistRows = [
    { key: 'featured', label: 'Featured songs', count: num(sq.featured), to: songLink('featured') },
    { key: 'empty', label: 'Empty playlists', count: num(playlists.empty), to: '/admin/playlists' },
  ];
  const qualityRows = QUALITY_ROWS.map(([key, label]) => ({ key, label, count: num(sq[key]), to: songLink(key) }));
  const toFix = qualityRows.reduce((n, r) => n + r.count, 0);
  // No quality count in the payload at all means "unknown", which must not read as healthy.
  const qualityKnown = QUALITY_ROWS.some(([key]) => sq[key] !== undefined && sq[key] !== null);

  return [
    { key: 'songs', title: 'Songs', open: '/admin/songs',
      headline: { value: fmt(stats.total), sub: `${fmt(stats.live)} live`, tone: 'plain' }, ...pick(songRows) },
    { key: 'artists', title: 'Artists', open: '/admin/artists',
      headline: { value: fmt(artists.total), sub: '', tone: 'plain' }, ...pick(artistRows) },
    { key: 'leads', title: 'Leads', open: '/admin/leads',
      headline: { value: fmt(leads.new), sub: 'to look into', tone: 'plain' }, ...pick(leadRows) },
    { key: 'playlists', title: 'Playlists', open: '/admin/playlists',
      headline: { value: fmt(playlists.total), sub: 'playlists', tone: 'plain' }, ...pick(playlistRows) },
    { key: 'quality', title: 'Data quality', open: '/admin/data-quality',
      headline: !qualityKnown ? { value: '\u00b7', sub: '', tone: 'plain' }
        : toFix === 0 ? { value: 'OK', sub: '', tone: 'ok' } : { value: fmt(toFix), sub: 'to fix', tone: 'work' },
      ...pick(qualityRows) },
  ];
}

// Shortcuts into the tools the curator uses after a check; a tile with nothing to do is left out.
export function jumpBackIn(overview) {
  if (!overview) return [];
  const sq = (overview.songs && overview.songs.queues) || {};
  const aq = (overview.artists && overview.artists.queues) || {};
  const tiles = [
    { key: 'lyrics', title: 'Check lyrics', to: songLink('needs-lyrics'),
      parts: [[num(sq['needs-lyrics']), 'need lyrics'], [num(sq['check-transcripts']), 'transcripts to check']] },
    { key: 'enrichment', title: 'Review enrichment', to: artistLink('enr-review'),
      parts: [[num(aq['enr-review']), 'artists']] },
    { key: 'videos', title: 'Check videos', to: songLink('needs-video'),
      parts: [[num(sq['needs-video']), 'missing'], [num(sq['broken-video']), 'broken']] },
  ];
  return tiles
    .map(({ parts, ...t }) => ({ ...t, detail: parts.filter(([n]) => n > 0).map(([n, text]) => `${fmt(n)} ${text}`).join(' · ') }))
    .filter((t) => t.detail)
    .map(({ key, title, detail, to }) => ({ key, title, detail, to }));
}
