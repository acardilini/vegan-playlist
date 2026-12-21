# Curator data work before the freeze

The ordered list of data work to finish before the website freeze (23 December 2026) and the hosted launch. Each step names the screen, the number to expect (as of 2026-12-20, from the live database), when to stop, and how to see progress. Nothing here is built to run by itself: every save is your click.

**See where you are at any time:** open a terminal in the project folder and run

    cd backend
    node scripts/dataProgress.js

It prints one line per measure (countries, languages, lyrics, Apple Music links, bios, songs with no genre) and never prints lyric text. Run it before and after a session.

## 1. Countries (biggest effect: the World map and the geography pages)

Screen: **Admin > Artists > Countries > Review countries**.

- Today: 378 artists with a live song have no country: **Likely 92**, **Guess 265**, Conflict 3, None 18, Exact 0. 265 artists are placed on the World map today.
- Order: the **Likely** tab first (tick the rows you accept, Save), then the top of **Guess** (the list is sorted by live songs, so the first rows move the map most), then Conflict and None by hand with the **Search** link.
- Only Exact rows start ticked and there are none, so you tick what you trust. Picking a country in the select ticks the row.
- Stop when the coverage line on **Explore > World map** reaches the level you choose (it reads "N of 1,353 songs on the map"). A reasonable bar: every artist with 3 or more live songs.
- Progress: the `Countries:` line of the progress report.

## 2. Languages

Screen: **Admin > Songs > Language > Review languages**.

- Today: **English 524** (a single high-confidence "English" from the lyric analysis), **Other languages 28**, **Low confidence 223**, and 86 songs with no suggestion at all (those stay in **Needs language**).
- Order: the English tab (all rows start ticked: scan the list, untick any that look wrong, Save), then Other languages, then Low confidence by hand (none start ticked).
- Stop when the three tabs are empty; the 86 with no suggestion can wait.
- Progress: the `Languages:` line.

## 3. Apple Music links

Screen: **Admin > Dashboard > Platform links**.

- Today: **874** proposed links match the song's title and artist exactly. "Exactly" counts brackets and version suffixes, so "Song (Live)", "Song (Remastered 2014)", "Song (feat. X)" and "Song - Remastered" are NOT exact against "Song"; only case, accents and punctuation are ignored. About 90 more links differ and need your eye.
- Press **Confirm these 874** and then **Confirm** on the inline question ("They will appear on song pages"). That moves them to confirmed in one step.
- Then open **Check links** (Songs rail) for the rest: each shows what Apple called the track beside yours; Confirm or Reject. Many are a live, remastered, remixed or "feat." version of your song; reject those unless you want that version's link.
- Progress: the `Apple Music links:` line.

## 4. Artist facts and bios

Screen: **Admin > Artists > Enrichment > To review**.

- Today: **745 artists** have something the analysis proposed that can be filled safely (first release, last release, country, formed, bandcamp link, new members, and the MusicBrainz match where it is an exact id).
- Press **Fill safe facts for all artists**. It shows a preview first ("Would fill N facts and add M members across 100 artists"). **Apply to the next 100** writes it; press **Run again** until it says nothing is left. It never replaces a value you or a source already set, never approves a doubtful match, and never touches bios, advocacy notes or stance.
- Then the harder part: **bios, advocacy notes and stance** are one artist at a time in the artist page's Story section. Only 2 of 643 artists have a bio. Do these as time allows, starting with the artists with the most live songs.
- Progress: the `Bios:` line (and the To review count in the rail).

## 5. Genre from audio

Screen: **Admin > Songs > Genre from audio** (99 songs today). Each song shows the genre the audio analysis suggests; choose it or keep yours. Then, if you want, **Genre conflicts** (304) a pair of genres at a time.
Progress: the `Genre:` line (songs that show no genre at all).

## 6. Check transcripts (background work)

Screen: **Admin > Songs > Check transcripts** (296 AI drafts today, for songs with no lyrics). Sort **best** first: the high-confidence drafts need the least editing. Edit, then save as lyrics, or **Reject draft**. Do this whenever you have a spare ten minutes.
Progress: the `Lyrics:` line.

## 7. Needs sample approval (as time allows)

Screen: **Admin > Songs > Needs sample approval** (362 today). Decide per song whether the detected samples may be shown on its page.

## 8. Site text (read and edit the words on the public pages)

Screen: **Admin > Site text**. Pick a page on the left and edit its text.

- **Site pages** (Home, Explore, Explore > Data, Suggest, My playlist, Footer): each line of text is a box showing what the site shows now. **Save** puts your wording on the site (after a refresh); **Back to original** removes the change.
- **Pages** (About, How the analysis works, Accessibility statement): the whole page as Markdown, with a Preview. Save writes the file in `backend/data`; it shows after a refresh and is a change for git to commit.
- **Stories**: each Data story as its Markdown file. A story is checked before it is saved (a typed number or an unknown `{{token}}` is refused and the file is left alone).
- Song and artist pages are not here: their text comes from the song and artist records. Chart captions and labels that are built from the data are edited in the code; ask me.

## Data lock

Pick a **data-lock date** (suggested: the end of 2026-12-23, the feature freeze, or a date you choose after step 1 reaches your bar). From that date:

- No data changes in the live catalogue except through the publish routine in `docs/PUBLISH_SNAPSHOT.md` (snapshot, verify, restore, re-run the web-role SQL).
- Before the last snapshot: `node scripts/checkWorldAtlas.js` (the World hex atlas must be re-exported by the analysis project if it reports drift: `docs/ANALYSIS_PIPELINE_WORLD_ATLAS_REQUEST.md`), `npm run smoke:public`, and the publish gate (`docs/PUBLISH_SNAPSHOT.md`) so no visitor suggestion is lost.
- Work done after the lock goes into a later snapshot, not into the launch.
