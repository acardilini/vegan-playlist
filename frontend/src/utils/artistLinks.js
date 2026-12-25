// Pure model for the artist page's links: one row per page about the act, the same rows feeding the table and the line of
// links in the pinned bar. No DOM here, so node --test covers it. Only an http(s) address ever becomes a `url`.
import { isSafeHttpUrl } from './safeUrl.js';
import { bandcampSearchUrl } from './bandcampLabelNote.js';
import { spotifyArtistLink } from './enrichmentText.js';
import { sourceLink } from './factSources.js';

const LABELS = [
  ['bandcamp', 'Bandcamp'], ['website', 'Website'], ['wikipedia', 'Wikipedia'],
  ['musicbrainz', 'MusicBrainz'], ['spotify', 'Spotify'], ['metalarchives', 'Metal Archives'],
];
const UNDECIDED = new Set(['pretrusted', 'needs-approval']);
const q = encodeURIComponent;

// Searches opened in the curator's own browser; the server fetches none of them.
const SEARCHES = new Map([
  ['bandcamp', (n) => bandcampSearchUrl(n)],
  ['website', (n) => `https://www.google.com/search?q=${q(`"${n}" band official website`)}`],
  ['wikipedia', (n) => `https://en.wikipedia.org/w/index.php?search=${q(`${n} band`)}`],
  ['musicbrainz', (n) => `https://musicbrainz.org/search?query=${q(n)}&type=artist`],
  ['spotify', (n) => `https://open.spotify.com/search/${q(n)}/artists`],
  ['metalarchives', (n) => `https://www.metal-archives.com/search?searchString=${q(n)}&type=band_name`],
]);
export const searchUrl = (key, name) => SEARCHES.get(key)(String(name || '').trim());
export const suggestionKey = (row, url) => `${row}:${url}`;
// An address as the table shows it: no scheme, no www, no closing slash. Anything that is not http(s) is shown as it is.
export const shortAddress = (url) => (isSafeHttpUrl(url) ? url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, '') : url);

const DOUBT = 'may be a different band';

function sourceText(from) {
  const analysis = from.includes('analysis'), songs = from.includes('songs');
  if (analysis && songs) return 'from the analysis and your song links';
  return songs ? 'from your song links' : 'from the analysis';
}

function warningsOf(s) {
  const out = [];
  const others = s.also_used_by || 0;
  if (others > 0) out.push(`also used by ${others} other ${others === 1 ? 'artist' : 'artists'} (may be a label or a split)`);
  else if (s.from.length === 1 && s.from[0] === 'songs') out.push('may be a label or compilation page');
  if (s.unsure) out.push(DOUBT);
  return out;
}

const linksOf = (review) => (review && review.links) || null;
// The Bandcamp and website suggestions still waiting: not skipped, and safe to open.
function waiting(review, row, skipped) {
  const links = linksOf(review);
  return ((links && links[row]) || []).filter((s) => isSafeHttpUrl(s.url) && !skipped.has(suggestionKey(row, s.url)));
}

function savedOf(key, artist) {
  if (key === 'bandcamp' || key === 'website') {
    const text = key === 'bandcamp' ? artist.bandcamp_url : artist.website_url;
    return text ? { text, url: isSafeHttpUrl(text) ? text : null } : null;
  }
  if (key === 'musicbrainz') return artist.musicbrainz_id ? { text: artist.musicbrainz_id, url: sourceLink('MusicBrainz', artist) } : null;
  if (key === 'spotify') return artist.spotify_id ? { text: artist.spotify_id, url: spotifyArtistLink(artist.spotify_id) } : null;
  return null; // Wikipedia and Metal Archives are never saved
}

function suggestionsOf(key, review, saved, skipped) {
  if (key === 'bandcamp' || key === 'website') {
    return waiting(review, key, skipped).map((s) => ({
      url: s.url, source: sourceText(s.from), warnings: warningsOf(s), acceptable: true, replaces: !!saved,
    }));
  }
  // The proposed MusicBrainz page is only opened from the row; the match box under it decides.
  const match = key === 'musicbrainz' && review && review.has_proposal ? review.match : null;
  if (!match || saved || !UNDECIDED.has(match.state) || !isSafeHttpUrl(match.url)) return [];
  return [{ url: match.url, source: 'from the analysis', warnings: [], acceptable: false, replaces: false }];
}

export function linkRows(artist, review, skipped) {
  const links = linksOf(review);
  return LABELS.map(([key, label]) => {
    const saved = savedOf(key, artist);
    const suggestions = suggestionsOf(key, review, saved, skipped);
    const wiki = key === 'wikipedia' && links && links.wikipedia && isSafeHttpUrl(links.wikipedia.url) ? links.wikipedia : null;
    const state = saved ? 'saved' : suggestions.length ? 'suggested' : wiki ? 'read' : 'none';
    return {
      key, label, state, saved, suggestions,
      readUrl: wiki ? wiki.url : null,
      readWarnings: wiki && wiki.unsure ? [DOUBT] : [],
      searchUrl: searchUrl(key, artist.name),
    };
  });
}

// The best page for each row: the saved one, else the first suggestion, else a search.
export function topLinks(rows) {
  return rows.map((r) => {
    const { key, label } = r;
    if (r.saved && r.saved.url) return { key, label, url: r.saved.url, kind: 'saved' };
    const suggested = (r.suggestions[0] && r.suggestions[0].url) || r.readUrl;
    return suggested ? { key, label, url: suggested, kind: 'suggested' } : { key, label, url: r.searchUrl, kind: 'search' };
  });
}

// The finder's own way out to a search: the row's button opens the saved or suggested page, which may be the wrong one.
const FINDER_SEARCHES = new Map([['bandcamp', 'Search Bandcamp'], ['website', 'Search the web']]);
export function finderSearch(source, name) {
  return FINDER_SEARCHES.has(source) ? { text: FINDER_SEARCHES.get(source), url: searchUrl(source, name) } : null;
}
// The proposed MusicBrainz match the finder lists first: not the saved one, and never one the curator rejected.
export function proposedCandidate(match, saved) {
  return match && match.proposed_mbid && match.proposed_mbid !== saved && match.state !== 'rejected' ? match : null;
}

// The link rows with a suggestion still waiting.
export const waitingRows = (review, skipped) => ['bandcamp', 'website'].filter((row) => waiting(review, row, skipped).length > 0);

export function pendingLinkCount(review, skipped) {
  return waiting(review, 'bandcamp', skipped).length + waiting(review, 'website', skipped).length;
}

// The location was read from the page the analysis suggests: it goes when the curator skips that page, and names it when a
// different page is saved.
export function locationLine(review, saved, skipped = new Set()) {
  const links = linksOf(review);
  const at = links && links.location;
  if (!at || !at.text) return '';
  const page = (links.bandcamp || []).find((s) => s.from.includes('analysis'));
  if (page && skipped.has(suggestionKey('bandcamp', page.url))) return '';
  const who = page && saved ? `${shortAddress(page.url)} says` : 'Bandcamp says';
  return `${who}: ${at.text}${at.unsure ? ` (${DOUBT})` : ''}`;
}
