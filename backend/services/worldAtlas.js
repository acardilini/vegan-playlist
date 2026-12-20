// The mirrored World atlas (backend/data/world_hex_atlas.json, exported by the analysis project): country outlines,
// the name -> numeric id aliases and the baked hex packs of the World Hex view. Read-only and catalogue-free: it holds
// no song, artist or lyric text. The hex packs depend on per-country counts, so the file is refreshed whenever those
// move (see docs/ANALYSIS_PIPELINE_WORLD_ATLAS_REQUEST.md).
const fs = require('fs');
const path = require('path');

const DEFAULT_FILE = path.join(__dirname, '..', 'data', 'world_hex_atlas.json');

const cache = new Map(); // file -> { atlas, index }

// Case, spacing and diacritics folded, so 'Türkiye', ' turkiye ' and 'TURKIYE' meet.
function fold(name) {
  return String(name == null ? '' : name)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}

function load(file) {
  if (!cache.has(file)) {
    const atlas = JSON.parse(fs.readFileSync(file, 'utf8'));
    const index = new Map();
    for (const c of atlas.geo.countries) index.set(fold(c.name), c.id);
    // Aliases (USA, UK, Czech Republic ...) win over a name clash.
    for (const [name, id] of Object.entries(atlas.meta.countryNameToId || {})) index.set(fold(name), id);
    cache.set(file, { atlas, index });
  }
  return cache.get(file);
}

function loadAtlas(file = DEFAULT_FILE) {
  return load(file).atlas;
}

// The numeric id of a country named as artists.country stores it, or null (blank, International, unknown).
function resolveCountry(name, atlas) {
  const entry = atlas ? [...cache.values()].find(e => e.atlas === atlas) || load(DEFAULT_FILE) : load(DEFAULT_FILE);
  const key = fold(name);
  if (!key) return null;
  return entry.index.get(key) || null;
}

function countries(atlas = loadAtlas()) {
  return atlas.geo.countries;
}

function packs(atlas = loadAtlas()) {
  return { songs: atlas.hex_atlas.songs, artists: atlas.hex_atlas.artists };
}

module.exports = { loadAtlas, resolveCountry, countries, packs, fold };
