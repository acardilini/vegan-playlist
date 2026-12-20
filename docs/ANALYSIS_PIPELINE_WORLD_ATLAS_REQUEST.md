# Request to the analysis project: keep the World Hex atlas current

The website's **Explore > World** page draws a hex map in which one hexagon is one song (or one artist). The hexes come from `world_hex_atlas.json`, which the analysis project exports and the curator copies into the website at `backend/data/world_hex_atlas.json`. The layout depends on how many songs and artists each country has, so **the atlas goes stale whenever those counts move**.

## The requirement (regular, not one-off)

Re-export `world_hex_atlas.json` from the live data whenever any of these happens, and at least before every publish of a data snapshot:

- songs are added, rejected, published or unpublished;
- an artist's country is confirmed or changed (Review countries, the artist page, a merge);
- an artist gains or loses a credit on a live song.

## What the export must contain

- The same format as version 1.0 (`version`, `generated_at`, `meta`, `geo.countries`, `hex_atlas.songs`, `hex_atlas.artists`; each pack has `scale`, `active`, `ghosts`, `nzIslands`). The website reads it as it is.
- Counts come from the website's database, not from staged proposals: a country is `artists.country` of an artist credited on a live song (`songs.status = 'included'` and `songs.published = true`). `International`, blank and unrecognised names are left out (they are not on the map). A song credited to artists of two countries counts once in each.
- One hexagon per live song (songs pack) and per artist (artists pack), per country.
- `meta.countryNameToId` keeps its alias names (USA, UK, Czech Republic ...).

## How to check whether an export is due

From the website's `backend` folder: `node scripts/checkWorldAtlas.js`. It prints every country whose live count differs from the hexes in the current atlas and ends with either "Every country matches the live data" or the number of countries out of step. The website also shows the count in the payload (`meta.atlasDrift`) and, below the hex map, names countries it cannot fully draw.

## Hand-off

1. Run the export.
2. Copy `world_hex_atlas.json` over `backend/data/world_hex_atlas.json` in the website.
3. Run `node scripts/checkWorldAtlas.js`; it should report no drift.
4. Commit the file with the rest of the data-side changes.
