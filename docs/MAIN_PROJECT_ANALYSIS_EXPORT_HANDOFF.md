# Handoff for the analysis project: stop exporting into the website's `frontend/public/`

_Written 2026-12-06 by the main project (`vegan-playlist`), for `vegan-playlist-analysis`. Origin: security hardening Part A._

## Context

The main project (`vegan-playlist`) is being hardened before public hosting. Anything under `frontend/public/` is a static asset, so a hosted site serves it to anyone with no publish filter. `frontend/public/vector_space.json` leaked 22 unpublished and 2 pending songs. That is why the main project deleted it, and why it must never come back.

The cause is in the analysis project. `src/core/project_and_export.py` (`EXPORT_JSON_PATH`) writes `vector_space.json` to `frontend/public/` every time `process_new_audio.py` or `process_new_lyrics.py` runs without `--skip-project`. The main project now has a build guard, `frontend/scripts/checkPublic.js`, which runs before `npm run build`. It allows only `vite.svg` in `frontend/public/` and aborts the build if anything else is there. So the next normal pipeline run would otherwise break the website's build.

## How the website gets your data (this does not change)

- The website reads PostgreSQL: `song_coordinates`, `song_embeddings`, `song_audio_analysis`, `song_lyric_analysis`, `word_cloud_words`, `song_word_cloud`, `artist_enrichment_proposals`. Every public read filters on `status='included' AND published=true`.
- It reads the codebook and lexicon files mirrored into `backend/data/` (`master_metadata_codebook.json`, `acoustic_codebook.json`, `genre_hierarchy.json`, `word_cloud_lexicon.json`).
- It no longer reads `vector_space.json` at all. `/api/analysis/explore/points` supersedes it and is publish-filtered. Nothing in the website depends on the file, so removing the export loses nothing.

## What the analysis project needs to do

1. **Stop writing to the main repo's `frontend/` tree.**
   - Remove the `frontend/public/vector_space.json` target from `project_and_export.py`. Keep the DB sync (`song_coordinates`) exactly as it is.
   - If you still want the JSON as a local debug or prototype artefact, write it inside the analysis project (for example `output/vector_space.json`, gitignored). Make the path configurable by an env var or constant and default it to a location inside the analysis repo.
   - Add a hard guard in the export code. If the resolved output path lies inside the main project's `frontend/` directory, or any `public/` directory, raise an error instead of writing.
2. **Add a test or assertion** in the analysis project that fails if any export path resolves under `vegan-playlist/frontend/`, so the target can't regress.
3. **Delete any stale copy now.** If `frontend/public/vector_space.json` exists in the main repo, remove it. The main project's `.gitignore` already ignores it and Part A deleted it, but a rerun would recreate it.
4. **Keep `--skip-project` working** as a documented flag, so a run that skips the export step is still supported.
5. **Update the analysis project's docs** that still describe the old behaviour:
   - `backend/docs/PIPELINE_ARCHITECTURE.md` (the "Payload Compiler" diagram node and the "synchronized to `frontend/public/` and `dashboard_prototype/`" line)
   - `docs/LYRICS_VECTOR_ANALYSIS_INTEGRATION.md` (JSON location and the `fetch('/vector_space.json')` example)
   - `docs/MAIN_PROJECT_LYRIC_V2_HANDOFF.md` (the line saying sonic summaries were "synced into `frontend/public/vector_space.json`")

   State that the integration contract is the PostgreSQL tables plus the mirrored files under `backend/data/`.

## Rules for any future output into the main repo

You may write only:

- The mirrored codebook, lexicon and hierarchy JSON in `backend/data/`.
- Handoff documents in `docs/`.
- Rows in the PostgreSQL tables the website reads.

You must never write any of these into the main repo:

- Anything under `frontend/` (especially `frontend/public/`, `frontend/src/` or `frontend/dist/`).
- Song, lyric, transcript or translation text in a file.
- Audio samples or embeddings dumps.
- CSVs of the catalogue.

If a new file type is needed, ask the main project first. The build guard is deliberately strict, and a failing build means a file is in the wrong place.

## Data-update checklist for every pipeline run

- Rows reach the website through the DB only. Write each pass as one complete row per song (a partial newer row overrides a richer one in the main project's "latest pass" read).
- Don't leave `PENDING` or `ERROR` rows hiding good data. The site picks the newest `OK` audio row and the newest coding pass.
- After the run, confirm `frontend/public/` in the main repo still holds only `vite.svg`. A one-line check from the analysis project is enough, for example listing that directory.
- Keep evidence quotes at 400 characters or fewer. The main project's long-evidence report (`backend/scripts/longEvidenceReport.js`) found none above that in the currently served pass, but 20 exist in older passes (longest 799).
- The web DB role needs `SELECT` on any new table the site reads. Tell the main project the table name in the handoff.

## How to verify this is done

- Run `process_new_lyrics.py` and `process_new_audio.py` without `--skip-project`. Afterwards `frontend/public/` in the main repo must be unchanged, and `song_coordinates` must still update in the DB.
- In the main project, `cd frontend && npm run build` must succeed (the prebuild guard prints "frontend/public/ is clean.").
- The new test or guard must fail if the export target is pointed back at `frontend/public/`.

Report back with the file(s) changed, the guard added, and the verification output.
