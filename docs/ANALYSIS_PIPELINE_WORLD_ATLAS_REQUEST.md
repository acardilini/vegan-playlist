# Request to the analysis project: keep the World Hex atlas current

> **Decision (curator, 2027-01-01):** whatever the pipeline produces for the atlas is correct, and the pipeline updates it accordingly. The website uses the file as it is: it does not check it, ask for re-exports or hold a publish over it.

The website's **Explore > World** page draws a hex map in which one hexagon is one song (or one artist). The hexes come from `world_hex_atlas.json`, which the analysis project exports and the curator copies into the website at `backend/data/world_hex_atlas.json`. The layout depends on how many songs and artists each country has, so **the atlas goes stale whenever those counts move**.

## The requirement (regular, not one-off)

The pipeline re-exports `world_hex_atlas.json` as part of its own run when any of these happens:

- songs are added, rejected, published or unpublished;
- an artist's country is confirmed or changed (Review countries, the artist page, a merge);
- an artist gains or loses a credit on a live song.

## What the export must contain

- The same format as version 1.0 (`version`, `generated_at`, `meta`, `geo.countries`, `hex_atlas.songs`, `hex_atlas.artists`; each pack has `scale`, `active`, `ghosts`, `nzIslands`). The website reads it as it is.
- Counts come from the website's database, not from staged proposals: a country is `artists.country` of an artist credited on a live song (`songs.status = 'included'` and `songs.published = true`). `International`, blank and unrecognised names are left out (they are not on the map). A song credited to artists of two countries counts once in each.
- One hexagon per live song (songs pack) and per artist (artists pack), per country.
- `meta.countryNameToId` keeps its alias names (USA, UK, Czech Republic ...).

## Comparing with the website (information only)

From the website's `backend` folder, `node scripts/checkWorldAtlas.js` lists countries whose live count differs from the hexes in the current atlas (the payload carries the same number as `meta.atlasDrift`). A difference is not a fault. On the hex map spare hexes are drawn faint, and songs without a hex are named in a note.

## Hand-off

1. Run the export.
2. Copy `world_hex_atlas.json` over `backend/data/world_hex_atlas.json` in the website.
3. Commit the file with the rest of the data-side changes.
