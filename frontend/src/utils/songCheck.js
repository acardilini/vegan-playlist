// Pure model for the artist page's playlist songs and the "Check songs" answer. No DOM here, so node --test covers it.
import { isSafeHttpUrl } from './safeUrl.js';

export const SONGS_SHOWN = 5;
export const visibleSongs = (songs, all) => (all ? songs : songs.slice(0, SONGS_SHOWN));
export const releaseLine = (song) => [song.release, song.year].filter(Boolean).join(', ');

// Only a bandcamp.com page has a "Check songs" button.
export const checkable = (url) => isSafeHttpUrl(url) && /^https?:\/\/[a-z0-9-]+\.bandcamp\.com([/?#]|$)/i.test(url);

function foundText(result, songs, artistName) {
  if (result.label_no_match) return `A label page with nothing credited to ${artistName}.`;
  const { total } = result;
  const found = result.songs.filter((s) => s.found).length;
  if (found === total) return `Found ${found} of ${total} ${total === 1 ? 'song' : 'songs'}`;
  if (found === 0) {
    return `${total === 1 ? "Didn't find your song" : `Found none of your ${total} songs`}. That doesn't rule the page out.`;
  }
  const missing = result.songs.filter((s) => !s.found).map((s) => songs.find((x) => x.id === s.id)?.title).filter(Boolean);
  const more = missing.length - 3;
  return `Found ${found} of ${total}. Not found: ${missing.slice(0, 3).join(', ')}${more > 0 ? ` and ${more} more` : ''}`;
}

// What the check says under the page's address.
export function checkSummary(result, songs, artistName) {
  const all = !result.label_no_match && result.songs.every((s) => s.found);
  let text = foundText(result, songs, artistName);
  const notes = [];
  if (result.partial) notes.push('Only the first 40 releases were read.');
  if (result.unread) notes.push(`${result.unread} ${result.unread === 1 ? 'release' : 'releases'} couldn't be read.`);
  if (notes.length) text = [text.replace(/\.?$/, '.'), ...notes].join(' ');
  return { text, tone: all ? 'ok' : 'warn' };
}

// The mark beside one listed song, or null when there is nothing to say about it.
export function songMark(result, songId) {
  if (!result || result.label_no_match) return null;
  const s = result.songs.find((x) => x.id === songId);
  if (!s) return null;
  if (!s.found) return { text: 'not found', found: false };
  return { text: s.same_release ? 'same release' : 'title found', found: true };
}
