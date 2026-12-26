# YouTube Music (`youtube_music`) Platform Link Handoff (`vegan-playlist`)

**Date:** 2026-12-26  
**Scope:** Add `youtube_music` (`https://music.youtube.com/watch?v=<videoId>`) to `song_platform_links` ("Listen on" row on song pages) with two-tier verification matching Deezer (auto-confirmed) and Apple Music (proposed → `Check links` / `confirmExact`).  
**Audit script & local cache (analysis repo only, never copied to main repo):** `src/core/audit_youtube_music_links.py`, `data/youtube_music_audit_cache.json`.

---

## 1. Curator Decisions & Matching Semantics

1. **Platform key & URL:** `youtube_music`, label **`YouTube Music`**, URL `https://music.youtube.com/watch?v=<videoId>`.
2. **Tier 1 — Auto-confirmed (`status = 'confirmed'`, `source = 'youtube_video'`):**
   - Reuse existing curator-approved `youtube_videos.youtube_id` (checking `is_primary DESC, id ASC`) **only** when `music.youtube.com/youtubei/v1/player` confirms:
     - `videoDetails.musicVideoType === 'MUSIC_VIDEO_TYPE_ATV'` (official Audio Track Video), AND
     - the video is live/playable (see Section 4 guardrail), AND
     - basic title/artist cross-check passes (catches wrong videos already linked in `youtube_videos` — see the 3 real bugs caught below).
3. **Tier 2 — Proposed (`status = 'proposed'`, `source = 'search'`, storing `match_title` & `match_artist`):**
   - For songs with `OMV`, `UGC`/lyric/live/other, unavailable, or no `youtube_videos` row, run YouTube Music Songs-filtered search (`params: 'EgWKAQIIAWoMEAMQBBAJEAoQBRAV'`) on `artist + title`, match on `normTitle` + `creditNames` (same rule as `appleSearch`), verify `MUSIC_VIDEO_TYPE_ATV` via `player`, and stage as `proposed` for `Check links` / `confirmExact`.

---

## 2. Live Read-Only Audit Results (`2026-12-26`, `$0.00`, `0` HTTP 429s)

Polled all **`1,435`** unique `youtube_videos` IDs across **`1,380`** included (**`1,347`** published) songs (`1,435/1,435` OK, `0` rate limits, `0.18s` spacing):

### Pass 1 — Existing `youtube_videos` Classification

| Bucket | Published (`1,347`) | Share | All Included (`1,380`) | Action |
| --- | :---: | :---: | :---: | --- |
| `PRIMARY_ATV_OK` | **826** | 61.3% | 840 | Auto-confirm (`youtube_video`, after title/artist check) |
| `SECONDARY_ATV_OK` | **23** | 1.7% | 23 | Auto-confirm secondary `ATV` (`youtube_video`) |
| `OMV_ONLY` | **177** | 13.1% | 178 | Search for dedicated official `ATV` (`proposed`) |
| `UGC_OR_OTHER` | **255** | 18.9% | 258 | Search for dedicated official `ATV` (`proposed`) |
| `UNAVAILABLE_VIDEO` | **25** | 1.9% | 25 | Search for replacement `ATV` (`proposed`) |
| `NO_YOUTUBE_VIDEO` | **41** | 3.0% | 56 | Search for official `ATV` (`proposed`) |

- **Immediately auto-confirmable official `ATV` rows:** **`849 / 1,347` (`63.0%`)** published (`863 / 1,380` included).
- **`ATV` sanity check (`849` published checked):** `15` flagged (`1.77%`): `12` benign spelling/punctuation/alias diffs (`MDC` vs `M.D.C.`, typos like `P.C. Facist` / `Slaughter of Innocene`, `Turbulence` vs `Turbulance`, curly apostrophe in `Don’t`, `Animal Liberation Songs` project credit), **plus 3 real wrong videos currently linked in `youtube_videos`:**
  - **ID `91`** *Bikini Kill – Liar* → linked to `IueQg9Ff99o` (*Refused – Hook, Line and Sinker*, 165s vs 156s)
  - **ID `293`** *Guydence – Vegang* → linked to `1gMI8J4mg8E` (*Conflict – Tough Shit Mickey*, 162s vs 174s)
  - **ID `578`** *James Hoot – Vegans Are Strange* → linked to `1gMI8J4mg8E` (*Conflict – Tough Shit Mickey*, 162s vs 56s)

### Pass 2 — 50-Song Stratified Songs-Search Pilot (`498` published non-`ATV` songs)

- **Overall:** **`34/50` (`68.0%`)** matched — **`34/34` (`100.0%`)** were genuine `MUSIC_VIDEO_TYPE_ATV` tracks (`32` anonymous-playable + `2` age-gated `Sign in to confirm your age`), **`31/34` (`91.2%`)** `strictTitle` exact-match (`confirmExact`-ready), and **`34/34` (`100.0%`)** within `±5s` of Spotify `duration_ms` (`0` over 5s).
  - `OMV_ONLY` (`20`): **`19/20` (`95.0%`)** verified `ATV` (`16` exact strict; sole miss: *Mobius Loop – May All Beings Be* vs `(Live)` typo).
  - `UGC_OR_OTHER` (`15`): **`11/15` (`73.3%`)** verified `ATV` (`11/11` exact strict).
  - `UNAVAILABLE_VIDEO` (`5`): **`4/5` (`80.0%`)** `ATV` (`2` working replacements: *To The Grave – Found Footage* `3WU05ZZEsTU`, *Der W – Fleisch* `UjIYiYf1UuA`; `2` age-gated: *disrupt* `8hXckp3Bq8M`, *Street Justice* `QMkDDExj7o0`).
  - `NO_YOUTUBE_VIDEO` (`10`): **`0/10` (`0.0%`)** (Bandcamp/niche releases absent from YouTube Music).
- **Projected total published coverage:** `~846` auto-confirmed `ATV` + `~355–380` search-proposed `ATV` ≈ **`~1,200+ / 1,347` (`89%–91%`)**.

---

## 3. Main-Project Implementation Checklist (`vegan-playlist`)

1. **Migration `backend/database/migrations/037_youtube_music_platform.sql`:**
   - Widen both CHECK constraints on `song_platform_links`:
     - `platform IN ('deezer', 'apple_music', 'tidal', 'youtube_music')`
     - `source IN ('isrc', 'search', 'youtube_video')`
   - No `webRoleSql.js` change needed (`song_platform_links` is already a public table).
2. **`backend/services/platformLinks.js`:**
   - Add `'youtube_music'` to `PLATFORMS` and `PUBLIC_ORDER` (`apple_music`, `youtube_music`, `deezer`, `tidal`; Spotify remains first on the frontend).
   - Add injected-`fetch` adapters `youtubeMusicCheckVideo(videoId)` and `youtubeMusicSearch({ title, artist })` (returning `null` on failure; never log URLs or fetch error messages).
   - Update `candidateSongs` so songs **without** `spotify_id` are still eligible for `youtube_music` (while Deezer/Apple still require `spotify_id IS NOT NULL`).
   - Update `execute`: check linked `youtube_videos` (`is_primary DESC, id ASC`) first → auto-confirm live matching `ATV` (`source = 'youtube_video'`), else search Songs tab → verify `ATV` → insert `proposed` (`source = 'search'`, `match_title`, `match_artist`).
   - Extend `exactCandidates` / `confirmExact` to `platform IN ('apple_music', 'youtube_music')` (keeping `opts.titleLike` test safety guard) and update `counts`.
   - Recommend polite pacing: `youtubePlayer: 200`, `youtubeSearch: 400` ms.
3. **Frontend (3 tiny edits):**
   - `frontend/src/utils/platformLinks.js`: add `['youtube_music', 'YouTube Music']` to `LABELS` and `ORDER` (`spotify`, `apple_music`, `youtube_music`, `deezer`, `tidal`).
   - `frontend/src/components/admin/PlatformLinksSection.jsx`: add `['youtube_music', 'YouTube Music']` to `NAMES`.
   - `frontend/src/components/admin/PlatformLinksCard.jsx`: include `YouTube Music` in the confirmed summary, run progress, and change the hardcoded `Apple Music links to check` label to `links to check`.
4. **Tests:** Extend `backend/test/platformLinks{Adapters,Run,Routes}.test.js` (keeping `titleLike` fixture scoping!) and `frontend/src/utils/platformLinks.test.js`.

---

## 4. Technical Pitfalls & Guardrails

- **Dead `ATV` videos still report `MUSIC_VIDEO_TYPE_ATV`:** Always check `playabilityStatus` before auto-confirming (`Video unavailable`, private, removed, copyright/terminated, or missing `videoDetails.title` → skip and fall through to search).
- **Unauthenticated `WEB_REMIX` `player` quirk:** Live playable videos currently return `playabilityStatus.status: "UNPLAYABLE"` with `reason: "The page needs to be reloaded."` — treat `status === 'OK'` **or** (`reason === 'The page needs to be reloaded.'` and non-empty `videoDetails.title`) as live. Age-gated (`Sign in to confirm your age`) `ATV` hits are real tracks for signed-in listeners; decide whether to accept them as `proposed` or skip.
- **Do NOT match on raw ISRC search on YouTube Music:** Probe returned unrelated tracks on 3/5 misses (60% noise). Match strictly on `normTitle` + `creditNames` (+ optional `duration_ms` sanity check) and verify `MUSIC_VIDEO_TYPE_ATV`.
- **Undocumented endpoint:** Like `watch_videos` in `My playlist`, `music.youtube.com/youtubei/v1/` is undocumented — keep adapters fail-closed (`null` on HTTP error or schema change) so YouTube Music issues never block Deezer/Apple runs.
- **Optional curator fix:** Review and replace the 3 wrong `youtube_videos` links caught above (`91`, `293`, `578`).
