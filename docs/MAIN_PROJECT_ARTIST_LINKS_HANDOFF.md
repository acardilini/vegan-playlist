# Artist Links Table & Bandcamp Stage 1 Handoff (`vegan-playlist`)

**Date:** 2026-12-25  
**Reviewed against:** `docs/superpowers/plans/2026-12-25-artist-links-table.md` and `docs/superpowers/specs/2026-12-25-artist-links-table-design.md`  
**Bottom line:** Full accord — zero schema changes, zero contract conflicts, and the Option A read-only boundary (`artist_enrichment_proposals` read strictly inside `services/artistEnrichment.js`) is completely preserved.

---

## 1. What Just Landed (Bandcamp Stage 1, `$0.00`)

- Ran `src/core/enrich_artist_free_v2.py --bandcamp-from-songs --collisions` to live-HTTP-verify **101** unique candidate Bandcamp pages from `songs.bandcamp_url` and existing caches/evidence.
- Strictly rejected **33** record-label, compilation, festival, zine, and split hosts (`HAS_ARTISTS_TAB`, `LABEL_OVERRIDES`, `SHARED_HOST`, `LABEL_SUBDOMAIN`) and staged **83 verified artist origins** (`81` from `songs.bandcamp_url`, `2` from `evidence_urls`; `82 ARTIST_MATCH`, `1 CATALOGUE_ALIAS_MATCH`) into `artist_enrichment_proposals.proposed_bandcamp_url` (plus NULL-only `bandcamp_location_raw`).
- `validate_artist_proposals.py --compliance-audit`: **10/10 PASS** (`18/18` golden set). `artists`, `artist_members`, and `artist_enrichment_review` remain completely untouched.

---

## 2. Live Snapshot of the 4 Staged Columns Read by `artistLinks.js`

Live PostgreSQL counts as of 2026-12-25 (**641** published / **655** included artists):

| Column | Published (`641`) | Data Hygiene & Notes |
| --- | :---: | --- |
| `proposed_bandcamp_url` | **262** (`243` unsaved) | `243` unsaved = **`107`** confirmed by `songs.bandcamp_url` + **`136`** analysis-only (`33` `unsure: true`); `18` match saved, `1` differs from saved. Included totals: `266` staged / `246` unsaved. **`0`** invalid, non-root, or non-`*.bandcamp.com` URLs; **`0`** custom-domain Bandcamp links in `songs.bandcamp_url` (`normalizeBandcampOrigin` drops nothing). |
| `proposed_website_url` | **197** (`195` offered) | `sameSite` hides **`2`** matches; **`3`** differ from saved. **`0`** non-`http(s)`, `> 500` chars, or accidental `*.bandcamp.com` URLs. Includes older L1–L3 `http://` links (`117/209` verified alive during backfill), so opening before accepting (never bulk auto-filling) is the right UX. |
| `wikipedia_url` | **124** | **`124/124`** valid `http(s)`, including **`6`** non-English Wikipedia pages. |
| `bandcamp_location_raw` | **242** | **`0`** over the `120`-char cap; **`0`** orphans without `proposed_bandcamp_url`. |

- **Live saved baseline on `artists` (`641` published):** **`22`** `bandcamp_url`, **`6`** `website_url` (`23` `bandcamp_url` across `655` included).
- **`0`** published artists currently lack an `artist_enrichment_proposals` row (Task 2's no-proposal fallback remains valuable for newly added artists).

---

## 3. Plan Alignment Notes & Subtle Edge Cases

1. **Clean synergy on `from: ['analysis', 'songs']`:** All **107** published unsaved artists where `proposed_bandcamp_url` matches `songs.bandcamp_url` collapse to a single `from the analysis and your song links` row and clear `unsure: false` automatically even when `mbid_confidence !== 'EXACT_ID'`. Minor benign note: `bandcamp_location_raw` (`location`) still inherits MBID-based `staged.unsure`, so a song-confirmed Bandcamp artist without an `EXACT_ID` MBID can still display `Bandcamp says: <loc> (may be a different band)` under Country — cautious and fine, not a data bug.
2. **Single-artist label/festival/split song links (`also_used_by: 0`):** Stage 1 intentionally rejected `33` label, festival, zine, and split hosts from `proposed_bandcamp_url`. Because `artistLinks.js` reads `songs.bandcamp_url` directly on unsaved artists, **45** `(artist, host)` pairs absent from `proposed_bandcamp_url` will still appear as `from your song links`: `20` have `also_used_by >= 1` (warned automatically), while **25** (`23` published — e.g. `kerrvillefolkfestival`, `crucialresponserecords`, `reactrecords`, `comedydynamics`, `estruendozine`, `lifelairregretrecords`, `lavidaesunmus`, `haloofflies`, `clusterbombunit`, `smorgasbordrecords`) have **`also_used_by === 0`** (no warning). Where Stage 1 staged the artist's real Bandcamp page (`Homeboy Sandman`, `Sect`, `Band of Mercy`, `Vegan Queen V`, `Futuro Vegan Pop`, `Youth Code`, `Destroy Babylon`), Task 1's ordering puts the verified artist page first (`from the analysis`) above the label/imprint song link. **Important for the next PR (bulk confirm / "Missing links" queue):** never auto-accept bare `from: ['songs']` without either `['analysis', 'songs']` (Stage 1 HTTP-verified) or a `/bandcamp-page` label probe.
3. **Pending songs scope (`status <> 'rejected'`):** `artistLinks.js` includes `pending` songs, whereas Stage 1 harvested `status = 'included'` songs (e.g. `System of slaves`, id `3992`, has a pending song link that `artistLinks.js` will still surface live).
4. **Queue & "Accept all" behaviour:** Keeping `HAS_SOMETHING` unchanged and stopping "Accept all" and "Fill safe facts" from auto-filling Bandcamp matches the staged data cleanly — the curator sees the Bandcamp suggestion in Section 1 and accepts deliberately.

---

## 4. Live Smoke-Test Artists (Ready for Task 6 Curator Verification)

- **Gojira (`id = 3544`)** — verifies both `sameSite` website suppression (`https://www.gojira-music.com/` vs `http://www.gojira-music.com`) and saved-Bandcamp `Replace` (`gojiraofficial.bandcamp.com` vs `gojira.bandcamp.com`).
- **Benjamin Zephaniah (`id = 360`)** — `sameSite` website suppression (`https` vs `http`).
- **Chucho Merchan (`id = 3761`), Maria Daines (`id = 3`), Antagonist A.D (`id = 4`)** — saved-Website `Replace` cases (path or TLD differs).
- **Homeboy Sandman (`id = 354`) / Sect (`id = 3964`)** — verified artist page first (`from the analysis`) + label-imprint song link second (`from your song links`).
- **Mindset (`id = 331`) / Preacher Lawson (`id = 3551`)** — single-artist label song link (`also_used_by: 0`) illustrating why opening before accepting matters.

---

## 5. Next Pipeline Phases (No Conflicts With This Plan)

- **Bandcamp Stage 2** (web search for the remaining **376** published artists lacking live/staged Bandcamp) and any future **Official Website** refresh will write strictly into existing `proposed_bandcamp_url`, `bandcamp_location_raw`, and `proposed_website_url` — zero main-project changes needed; the new Links Table will surface them automatically.
- **SoundCloud** is intentionally out of scope of `2026-12-25-artist-links-table.md` ("No new database fields", fixed 6-row table). The analysis repo will hold SoundCloud staging until the main project decides on `artists.soundcloud_url` / `artist_enrichment_proposals.proposed_soundcloud_url` and a 7th row.
