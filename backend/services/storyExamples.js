// Fresh example songs for the story charts. A story never repeats a song another story already features (its @opening
// and @songs ids), and the picks are deterministic so a page does not reshuffle between requests. Public fields only.
const fs = require('fs');
const path = require('path');

// Every song id the OTHER stories feature (opening and @songs rows). A file that does not parse is skipped: the
// shipped-stories test is what catches a bad edit, not this.
function usedSongIds(dir, exceptSlug) {
  const { parseStory } = require('./stories'); // lazily: stories.js requires this file
  const used = new Set();
  let names = [];
  try { names = fs.readdirSync(dir); } catch { return used; }
  for (const name of names) {
    const m = /^([a-z0-9][a-z0-9-]*)\.md$/.exec(name);
    if (!m || m[1] === exceptSlug) continue;
    try {
      const { blocks } = parseStory(fs.readFileSync(path.join(dir, name), 'utf8'));
      for (const b of blocks) {
        if (b.type !== 'panel') continue;
        if (b.kind === 'opening') {
          for (const id of String((b.args && b.args.songs) || '').split(',')) if (/^\d+$/.test(id.trim())) used.add(Number(id));
        } else if (b.kind === 'songs') {
          for (const row of b.rows || []) used.add(row.id);
        }
      }
    } catch { /* a broken story file is skipped */ }
  }
  return used;
}

const firstArtist = (s) => String(s.artists || '').split(',')[0].trim();

// Up to n songs from `songs`, none in `exclude`, each pick preferring a genre not yet used, then a first artist not yet
// used, ties by lowest id. Songs need a title and a year (a card with neither is not an example).
function pickExamples(songs, n, exclude) {
  const skip = exclude || new Set();
  const pool = songs
    .filter((s) => s.title && Number.isFinite(s.year) && !skip.has(s.id))
    .sort((a, b) => a.id - b.id);
  const picked = [];
  const genres = new Set();
  const artists = new Set();
  while (picked.length < n && pool.length) {
    let best = 0;
    let bestScore = -1;
    pool.forEach((s, i) => {
      const score = (genres.has(s.genre) ? 0 : 2) + (artists.has(firstArtist(s)) ? 0 : 1);
      if (score > bestScore) { best = i; bestScore = score; }
    });
    const [chosen] = pool.splice(best, 1);
    picked.push(chosen);
    genres.add(chosen.genre);
    artists.add(firstArtist(chosen));
  }
  return picked;
}

const titleCase = (s) => String(s).replace(/(^|[ _-])([a-z])/g, (m, sep, c) => (sep === '_' ? ' ' : sep) + c.toUpperCase());

function publicExample(song) {
  return { id: song.id, title: song.title, artists: song.artists, year: song.year, genre: song.genre ? titleCase(song.genre) : null };
}

module.exports = { usedSongIds, pickExamples, publicExample };
