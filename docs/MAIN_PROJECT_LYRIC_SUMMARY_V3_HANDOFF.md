# Lyric Summary V3.1.1 Refresh Handoff (`vegan-playlist`)

All **1,022 / 1,022 `status = 'included'` songs** (**1,010 / 1,010 published** + 12 unpublished included) are **already updated live** in shared PostgreSQL (`song_lyric_analysis.lyric_summary`). No database migration, backend code change, or UMAP re-projection is required to serve the new summaries.

---

## 1. Executive Summary & Live Database Status (Already Applied)

- **Target updated:** Strictly `song_lyric_analysis.lyric_summary` on each song's active `(song_id, model_used)` row selected by `LATEST_LYRIC_ANALYSIS_SQL` (`1,022` rows updated; **`0`** legacy V2 summaries remaining across published included songs; **`0`** NULL/empty summaries).
- **Untouched tables & columns:** All qualitative codes (`themes`, `topics`, `advocacy`, `moral_frames`, scalars, `emotions`), verbatim evidence quotes, `detected_languages`, `analyzed_at`, `song_embeddings`, `song_coordinates`, `song_lyrics`, `song_audio_analysis`, and `song_summaries` (migration 033) were **left completely untouched**.
- **No UMAP / export rerun needed:** `lyric_summary` is read live from PostgreSQL and is **not** embedded in `song_embeddings` or `song_coordinates`, so `project_and_export.py` does not need to be rerun.
- **Cost & provenance:** **`$0.00`** external Gemini API spend (rewritten and cold-reader audited in batches of `<= 20` songs per agent).
- **Future songs locked in:** `src/core/run_gemini_lyric_coding.py` and `src/core/lyric_utils.py` in `vegan-playlist-analysis` have been upgraded to V3.1.1 so all newly coded or re-coded songs follow the same standard automatically.

---

## 2. Quality & Contract Metrics (V2 → V3.1.1)

### What Changed
Retired the legacy 6-opener `SUMMARY_STYLE_DIRECTIVES` rotation (which forced `72.7%` `-ing` participle openers that lifted literal first-line details rather than capturing a song's actual meaning) and replaced it with the **V3.1.1 House Style**:
- **Plain real subjects & early active SVO:** Artist, `The song`, or concrete speaker/animal; avoids stiff `This [label]` openers, fake abstract subjects, and `-ing` participle openers.
- **Max 2 breathable clauses:** One concise sentence (`14–23` words target, `11–26` hard bounds); no stacked participles or circular second-half tails.
- **Cold-reader standalone clarity & brief subject setup:** Self-explanatory without having heard the song; no unintroduced insider references, verse-by-verse timelines, or prop/species laundry lists.
- **Faithful irony & honest animal links:** Preserves satire/role-reversal logic without inversion; surfaces genuine textual animal links on indirect songs without inventing vegan claims where none exist.
- **Editorial guardrails preserved:** Zero banned animal terms (`cattle/livestock/pet/sacrifice/poultry/vermin/pest/harvest`), zero music/sound bleed (unless a music scene is literally critiqued), zero PR hype, zero academic jargon, and zero reviewer pet fluff (`cheeky`, `exuberant`, `sarcastically`, filler `here`, etc.).

### Verified Live Corpus Numbers
| Metric | Old (V2) | New (V3.1.1 Live) |
| --- | --- | --- |
| Included songs matched verbatim | 1,022 | **1,022 / 1,022** |
| Published songs matched verbatim | 1,010 | **1,010 / 1,010** |
| NULL / empty `lyric_summary` | 0 | **0** |
| Word count (min / median / max) | 15 / 19 / 24 | **14 / 20 / 25** |
| Character length (min / max / `> 300`) | — | **79 / 176 / 0** *(well under `MAX_LENGTH = 300`)* |
| `-ing` participle openers | **743 / 1,022 (72.7%)** | **0 / 1,022 (0.00%)** |
| Stiff `This [label]` openers | — | **1** *(intentional: curator-approved ID `79`, To The Grave – Wastage)* |
| Quote grounding (`audit_lyrics_db.py`) | — | **8,259 / 8,259 (100.0%)** |
| Off-codebook violations | — | **0** |

---

## 3. Main-Project Integration & Curator-Overlay Check (`vegan-playlist`)

### Automatic Live Pickup (Zero Code Changes Required)
Every existing consumer reads `song_lyric_analysis.lyric_summary` directly from PostgreSQL and serves the refreshed V3.1.1 summaries immediately:
- `backend/services/analysis.js` — selects `sla.lyric_summary` via `LATEST_ANALYSIS`, overlaid with `summaryOverlay.curatorText` and exposed as `summary`
- `backend/services/words.js` — `COALESCE(ssl.text, sla.lyric_summary)` for `Explore › Words` drawer snippets
- `backend/services/summaries.js` — `adminView` / `queueWhere` for the Polish summaries queue and `SummaryEditor.jsx`
- `frontend/src/components/LyricalAnalysis.jsx` & `frontend/src/components/workbench/LyricsPanel.jsx` — displays `"In short"`

### Curator Provenance (`song_summaries`, migration 033)
- **`song_summaries` was left untouched.**
- Current live rows on `side = 'lyrics'`: **`2`** curator-edited overrides (`song_id = 2` *Laika* and `song_id = 93` *Whispers of Your Death*) — both continue showing the curator's own wording on public routes.
- **`0`** `lyrics` rows were previously marked `accepted` (`text IS NULL`), so there is no stale acceptance drift from this refresh.
- *(Optional future enhancement, not required today:)* If the curator later clicks `accept` (`text = NULL`) across many songs and AI summaries are regenerated in bulk again, consider storing an AI summary hash or `ai_updated_at` in `song_summaries` so the Polish queue can detect updated AI text.

### 4 Uncoded / Stale Published Songs (Auto-V3.1.1 on Next Run)
These 4 published included songs currently have no fresh `gemini-4-hydrogen` lyric analysis row:
- **`4741`** — *Sentimentalists* (`analysis_stale_since IS NULL`, uncoded)
- **`4962`** — *Vivisectionist Die...* (`analysis_stale_since = 2026-12-24 22:54`)
- **`5439`** — *May All Beings Be* (`analysis_stale_since = 2026-12-24 22:14`)
- **`5571`** — *I Would* (`analysis_stale_since = 2026-12-24 22:46`)

Because `run_gemini_lyric_coding.py` and `lyric_utils.py` are already upgraded, running the standard lyric coding pipeline on these 4 songs will automatically generate V3.1.1 summaries.

---

## 4. Verification Checklist & Rollback

### Recommended Smoke Checks in `vegan-playlist`
1. Run existing summary-related test suites:
   - Backend: `analysis.test.js`, `summariesAdmin.test.js`, `summariesOverlay.test.js`, `summariesQueue.test.js`, `summariesRoutes.test.js`, `words.test.js`, `lyrics_privacy.test.js`
   - Frontend: `summariesModel.test.js`
2. Visually spot-check:
   - Public song pages (`/song/:id`) under **The Lyrics › In short** (verify clean wrapping at `79–176` chars).
   - Curator overrides on **`/song/2`** (*Laika*) and **`/song/93`** (*Whispers of Your Death*) remain intact.
   - `Explore › Words` drawer snippets and Admin Workbench `LyricsPanel` (`SummaryEditor`) display the new AI text cleanly.
   - Note: `world.test.js` / `lyrics_privacy.test.js` contracts are completely unchanged (no private fields exposed).

### Rollback Reference
Complete pre-v3 originals for all **1,022** included songs are preserved verbatim in the analysis repository at:
- `c:\Users\Owner\.gemini\antigravity\scratch\vegan-playlist-analysis\data\lyric_summary_backup_pre_v3.json`

Each entry records `{song_id, model_used, artist, title, lyric_summary}` so any individual song or the full catalogue can be reverted cleanly with:
```sql
UPDATE song_lyric_analysis
SET lyric_summary = $1
WHERE song_id = $2 AND model_used = $3;
```
