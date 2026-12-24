// What the public artist page (and the Artists list's pictures) show, worked out from the API's answer. Pure.
import { isSafeHttpUrl } from './safeUrl.js';
import { releaseRange } from './artistFactsText.js';

const OTHER = 'Other songs';
const yearOf = (date) => (date ? new Date(date).getUTCFullYear() : null);
const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const plural = (n) => `${n} song${n === 1 ? '' : 's'}`;

// The smallest picture at least `width` pixels wide, else the widest there is: sharp enough, and no heavier.
export function thumbnail(images, width) {
  if (!images || images.length === 0) return null;
  const bySize = [...images].sort((a, b) => a.width - b.width);
  return (bySize.find((i) => i.width >= width) || bySize[bySize.length - 1]).url;
}

function smallImage(images) {
  if (!images || images.length === 0) return null;
  return (images.find((i) => i.width <= 100) || images[0]).url;
}

// The songs grouped by release, newest first; songs without one come last. A release with a single song is shown as
// one row, so its subtitle says where the song came from; a longer release gets a heading above its songs.
export function groupReleases(songs) {
  const byName = new Map();
  songs.forEach((song) => {
    const name = song.album_name || OTHER;
    if (!byName.has(name)) byName.set(name, { name, date: null, cover: null, songs: [] });
    const group = byName.get(name);
    group.songs.push(song);
    if (!group.date && song.release_date) group.date = song.release_date;
    if (!group.cover) group.cover = smallImage(song.album_images);
  });
  const time = (g) => (g.date ? new Date(g.date).getTime() : 0);
  return [...byName.values()]
    .sort((a, b) => (a.name === OTHER) - (b.name === OTHER) || time(b) - time(a))
    .map((g) => {
      const single = g.songs.length === 1;
      const year = yearOf(g.date);
      let parts;
      if (!single) parts = [year, plural(g.songs.length)];
      else if (g.name === OTHER) parts = [year];
      else parts = [sameName(g.name, g.songs[0].title) ? 'Single' : g.name, year];
      return { name: g.name, cover: g.cover, songs: g.songs, single, subtitle: parts.filter(Boolean).join(' · ') };
    });
}

// "Australia · 31 songs · Released 2013–2026": only the parts that are recorded.
export function factsLine(facts, totalSongs) {
  return [facts?.country, plural(Number(totalSongs)), releaseRange(facts?.first_release_year, facts?.last_release_year)]
    .filter(Boolean).join(' · ');
}

export function listenLinks(artist) {
  const links = [];
  const add = (label, url) => { if (isSafeHttpUrl(url) && !links.some((l) => l.url === url)) links.push({ label, url }); };
  add('Spotify', artist.spotify_url);
  add('Bandcamp', artist.bandcamp_url);
  const site = artist.website_url;
  if (site && site.includes('bandcamp.com')) {
    if (!links.some((l) => l.label === 'Bandcamp')) add('Bandcamp', site);
  } else add('Website', site);
  return links;
}

export function formatDuration(ms) {
  if (!ms) return '';
  return `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
}
