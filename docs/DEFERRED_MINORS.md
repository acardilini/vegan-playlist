# Deferred minors sweep (2026-12-20)

Every "deferred minor" recorded in `docs/PROJECT_STATE.md` since 2026-11, plus the loose ends noticed this session, with a verdict. **fix** = done in this sweep; **drop** = will not be done before launch (kept here with the reason; moved to the post-launch backlog); **ask** = needs the curator's decision.

| # | Item | Where it was recorded | Verdict | Outcome |
|---|------|-----------------------|---------|---------|
| 1 | Dead CSS for the retired public Playlists pages (`.playlists-grid`, `.playlist-card-name/meta/desc/cover`, `.playlist-detail-meta`) | My playlist work, 2026-12-20 | fix | Removed from `components.css`; `.playlist-card` stays because the admin Manage Playlists tab uses it. |
| 2 | Two undefined CSS tokens (`--accent-ember`, `--text-body`) | PROJECT_STATE Watch-outs (triage 6) | fix | The facet labels now say `font: inherit` (what the browser already did); the sort-direction toggle's hover border uses `--accent-ember-60` (its evident intent; a small visible change on hover). |
| 3 | `/api/spotify/songs/featured?limit=-1` and `/artists/search?min_songs=abc` answered 500 | Security review-fix pass, 2026-12-06 | fix | Junk or negative numbers now fall back to the defaults. Test `test/publicInputMinors.test.js`. |
| 4 | Merged local branches `session-data-stories`, `session-data-story-2` | This plan | fix | Deleted (both were merged into `main`). |
| 5 | `session-reddit-thread` branch (unmerged; thread skill awaiting the curator's smoke) | PROJECT_STATE | decided | Curator 2026-12-21: leave it for now. |
| 6 | My playlist's shared view: "Add these to my playlist" adds every shared song at once | My playlist design | decided | Curator 2026-12-21: the button was removed; the shared view only shows and exports the list. |
| 7 | World map Flat view sits narrower than its stage on wide screens | World smoke, 2026-12-20 | decided | Curator 2026-12-20: leave it. |
| 8 | Filter hover text on a real phone, and the Spotify check bar when the Spotify read fails, never tested | PROJECT_STATE loose ends | ask | Needs a phone; optional smoke step in the hand-over. |
| 9 | `useModalFocus` repeats the focus logic inside `SongDrawer` | World build review | drop | An invisible refactor with accessibility risk; post-launch backlog. |
| 10 | "Coming soon" tag sits before the card's `h2` | Explore landing, 2026-12-09 | drop | No card is "coming soon" any more (World is live); the mechanism stays unused. |
| 11 | Any query string (even `?utm_...`) redirects `/explore` to the map, and the redirect drops a `#hash` | Explore landing | drop | Only odd shared links are affected; post-launch backlog. |
| 12 | The story page has two `h1`s (shell title and the story's own) | Explore landing | drop | Not an axe failure and the accessibility review passed; post-launch backlog. |
| 13 | Security: role SQL does not REVOKE CREATE/TEMP; `artists.manual_data`, `albums.manual_data`, `songs.audio_review_url` are empty public columns not in the hidden list; migration 032 has no TRUNCATE trigger; `verifySnapshot` assumes the public schema | Security review-fix pass | drop | Re-check at the Render hosting session (Phase 5.2), where the hosted Postgres version and roles decide whether they matter. |
| 14 | Data lens contracts (`rankKeys` needs Maps, `formatOverTime` validates on read only, `buildLanes(songs, null)` throws, jitter assumes non-negative ids, etc.) | Data phases 2-6 reviews | drop | Internal contracts, documented, every caller is tested; no visitor effect. |
| 15 | Admin-only minors (Band check insert/reject not one transaction, double-click races covered by BUSY, a11y labels in admin lists, Duplicate Manager layout, etc.) | Band check, cross-check, duplicates reviews | drop | Curator-only screens, none block anything; see `NEXT_TASKS_ARCHIVE.md`. |
| 16 | Dashboard's Playlists card is thin (the public playlists table is empty) | PROJECT_STATE loose ends | drop | Accurate as is. |
| 17 | The phone "View" drop-down on Explore > Data changes page as soon as its value changes, so arrowing through the closed list with a keyboard (only possible under 640 px, such as at high zoom) navigates on each press | Phone figures, 2026-12-24 | drop | Opening the list first works normally; revisit at the next accessibility review. |
| 18 | A few long names are still cut short on the narrowest phones (320 px), such as "Slaughterhouses" under its bubble | Phone figures, 2026-12-24 | drop | The full name is in the card and the Table view. |

## YouTube Music links (final review, 2026-12-26)

Not fixed; each is **ask** (curator decides) or **later**.

| # | Item | Verdict | Effect |
|---|------|---------|--------|
| 19 | A confirmed link cannot be removed from the admin. A link from a stored video goes when that video is removed; a confirmed link found by search (and any Deezer or Apple Music link) stays, even if a visitor reports it broken | ask | A wrong link stays on the song page. A "Remove link" button would fix it. |
| 20 | A link from a stored video is confirmed on the loose title rule, and the first matching video wins, so "Song (Live)" can be picked for "Song" when both are stored. A rejected first match also stops a second one being tried | later | The link can point to another version of the song. |
| 21 | When a song was already searched, and later gets a link from a stored video that is then removed, it is not searched again | later | That song ends with no YouTube Music link. |
| 22 | A video removed while a run is reading YouTube can still be saved as a confirmed link (a window of seconds) | later | A link to a removed video, which item 19 cannot take away. |
| 23 | One failed request for stored videos ends the YouTube part of that run | later | Press Find links again. |
| 24 | The card reads "Looked at 0 of ... songs" during the YouTube part | later | Looks stuck for a minute or so. |
| 25 | `scripts/dataProgress.js` counts Apple Music links only | later | No YouTube Music figure in that report. |
