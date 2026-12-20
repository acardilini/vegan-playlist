# Text audit of the public site

Generated 2026-12-20 from the pages as they render on the local site (1280 px, suggestions open), plus the Markdown files they come from.
This is a reading copy of the site's general text so you can read it in one place and mark what to change.

## How to mark it

1. Read a section. Each line is one block of text with an id such as `HOME-3`.
2. In the **Your edit** column write `OK` (nothing to change), the replacement wording, or `CUT` (remove it). Leave a line blank if you have no view.
3. Text tagged **[live number]** contains a digit. Most are figures that come from the data (edit the words around them, never the number; I will keep them live); a few are fixed, such as a date or "3D". Tell me if one should change.
4. The **Source** line under each heading says which file holds the text, so I can apply the edits exactly.
5. Tell me when you have finished. I apply the edits in a later step and mark each line `Applied`.

Browse results (`/search`) are the same page as Home with a query, so they are covered by the Home section.

What is not here: the individual song, artist and word data; the chart marks and numbers inside charts; hover tooltips and the contents of drawers (open them on the site if you want them reviewed); the admin area; the codebook glossary entries on the Reference page.


## Site frame (header and footer on every page)

Source: frontend/src/components/NavigationMenu.jsx, frontend/src/App.jsx, frontend/src/utils/suggestNudge.js

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| SITE-1 | li | Home | |
| SITE-2 | li | Artists | |
| SITE-3 | li | My playlist | |
| SITE-4 | li | Explore | |
| SITE-5 | li | Suggest | |
| SITE-6 | li | About | |
| SITE-7 | li | Admin | |
| SITE-8 | div | The Vegan Playlist | |
| SITE-9 | footer | © 2026 The Vegan Playlist · Accessibility Know a song we are missing? Suggest it. | |

## Home

Source: frontend/src/pages/HomePage.jsx (+ the Browse filters in frontend/src/components/SearchAndFilter.jsx; facet names in backend/data/master_metadata_codebook.json and acoustic_codebook.json)

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| HOME-1 | h1 | A searchable database of vegan & animal-liberation songs | |
| HOME-2 | p | Tagged by theme, genre, artist, and date. | |
| HOME-3 | div | 70 Hours **[live number]** | |
| HOME-4 | div | 1,347 Songs 643 Artists **[live number]** | |
| HOME-5 | h2 | Featured songs | |
| HOME-6 | h2 | Browse the collection | |
| HOME-7 | p | Search by title, artist, or use filters to narrow by genre and theme. | |
| HOME-8 | button | Filters | |
| HOME-9 | label | Sort by: | |
| HOME-10 | button | Newest | |
| HOME-11 | h2 | Filters | |
| HOME-12 | button | Genre | |
| HOME-13 | p | 123 songs have no genre tag. **[live number]** | |
| HOME-14 | div | to | |
| HOME-15 | div | Year | |
| HOME-16 | button | Short (< 2 min) 257 **[live number]** | |
| HOME-17 | button | Medium (2–4 min) 769 **[live number]** | |
| HOME-18 | button | Long (4+ min) 304 **[live number]** | |
| HOME-19 | div | Length | |
| HOME-20 | button | Themes | |
| HOME-21 | button | The lyrics | |
| HOME-22 | button | Sound | |
| HOME-23 | button | Show only | |
| HOME-24 | button | Language | |
| HOME-25 | p | 1347 songs found, page 1 **[live number]** | |

## Artists list

Source: frontend/src/components/ArtistSearchResults.jsx

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| ARTISTS-1 | h1 | Artists | |
| ARTISTS-2 | p | Discover vegan advocacy artists and their songs | |
| ARTISTS-3 | button | Filters | |
| ARTISTS-4 | label | Sort by: | |
| ARTISTS-5 | h2 | Found 643 artists **[live number]** | |

## A song page (sample song; the song's own data is not copy)

Source: frontend/src/pages/SongDetailPage.jsx and its components

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| SONG-1 | button | ← Back | |
| SONG-2 | button | Share | |
| SONG-3 | h1 | Dead Tradition | |
| SONG-4 | div | Abattoirblues Abattoir Blues | |
| SONG-5 | div | Year 2018 | |
| SONG-6 | div | Duration 1:22 **[live number]** | |
| SONG-7 | div | Genre metalcore | |
| SONG-8 | div | Sung in English | |
| SONG-9 | div | Listen on Spotify | |
| SONG-10 | div | Listen on Bandcamp | |
| SONG-11 | div | Explicit | |
| SONG-12 | h2 | Music video | |
| SONG-13 | div | Watch on YouTube ↗ | |
| SONG-14 | h2 | Song analysis | |
| SONG-15 | h3 | Through the song | |
| SONG-16 | button | Grit | |
| SONG-17 | button | Beat Pulse | |
| SONG-18 | div | 0:04 / 10:21 Loudness 74% Grit 42% Pulse 95% **[live number]** | |
| SONG-19 | h3 | The Lyrics | |
| SONG-20 | p | In shortRefusing to accept eating flesh as normal, the speaker rejects society's comfortable excuses and chooses compassion over convenience. | |
| SONG-21 | h4 | What it’s about | |
| SONG-22 | button | Show quotes | |
| SONG-23 | div | Lvl of Animal Focus Central (Explicit) | |
| SONG-24 | div | Themes Apathy & Denial ; Societal Hypocrisy ; Systemic Violence | |
| SONG-25 | div | Subjects Consumer Demand ; Social Conditioning ; Apathy | |
| SONG-26 | div | Actions & advocacy Vegan Lifestyle | |
| SONG-27 | div | Moral frames Ethical Veganism ; Moral Consistency ; Care Ethics | |
| SONG-28 | h4 | Style & tone | |
| SONG-29 | div | Point of view Third-Person Critic | |
| SONG-30 | div | Attitude Indictment | |
| SONG-31 | div | Speaking to Meat & Dairy Consumers | |
| SONG-32 | div | Emotions Outrage; Defiance; Disillusionment | |
| SONG-33 | h3 | The Sound | |
| SONG-34 | p | In shortPounding drums and heavy distorted guitars shift through fast screamed verses, shouted group vocals, and slow chugging breakdowns. | |
| SONG-35 | div | Musical mood Aggressive ; Empowering | |
| SONG-36 | div | Intensity Heavy | |
| SONG-37 | div | Production Distorted | |
| SONG-38 | div | Dynamics Tempo Shifts | |
| SONG-39 | div | Vocals Screamed / Growled ; Group Chants | |
| SONG-40 | div | Rhythm Breakdowns | |
| SONG-41 | div | Instruments Distorted Guitar ; Clean Guitar ; Live Drums | |
| SONG-42 | div | Tempo · Key 143 BPM · D major **[live number]** | |
| SONG-43 | h2 | You might also like | |
| SONG-44 | button | Similar message | |
| SONG-45 | button | Similar sound | |
| SONG-46 | p | Spotted a mistake? Tell us about a link that does not work or something wrong about this song. | |

## An artist page (sample artist; the artist's own data is not copy)

Source: frontend/src/components/ArtistDetailPage.jsx

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| ARTIST-1 | button | ← Back | |
| ARTIST-2 | button | Share artist | |
| ARTIST-3 | div | Open in Spotify | |
| ARTIST-4 | h1 | Abattoirblues | |
| ARTIST-5 | div | melodic hardcore | |
| ARTIST-6 | div | Songs 7 **[live number]** | |
| ARTIST-7 | div | Albums 1 **[live number]** | |
| ARTIST-8 | div | Spotify followers 86 **[live number]** | |
| ARTIST-9 | h2 | Songs (7) **[live number]** | |
| ARTIST-10 | button | Add all 7 songs to my playlist **[live number]** | |
| ARTIST-11 | p | Spotted a mistake? Tell us about something wrong about this artist or whether the band is vegan. | |

## My playlist

Source: frontend/src/pages/MyPlaylistPage.jsx

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| PLAYLIST-1 | h1 | My playlist | |
| PLAYLIST-2 | p | 0 songs **[live number]** | |
| PLAYLIST-3 | p | Saved in this browser only. | |
| PLAYLIST-4 | p | Your playlist is empty. Press Add on a song to start one. | |
| PLAYLIST-5 | p | Browse songs or explore the collection. | |

## Suggest

Source: frontend/src/pages/SuggestPage.jsx

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| SUGGEST-1 | h1 | Suggest a song | |
| SUGGEST-2 | p | Suggestions are read by a person before anything changes. No account is needed. | |
| SUGGEST-3 | p | needed before you can send | |
| SUGGEST-4 | label | Song title | |
| SUGGEST-5 | label | Artist | |
| SUGGEST-6 | label | Album | |
| SUGGEST-7 | label | Year | |
| SUGGEST-8 | label | A link to the song (optional) | |
| SUGGEST-9 | label | Anything else we should know | |
| SUGGEST-10 | button | Send | |

## About

Source: backend/data/about.md (served live; bundled fallback is the same file)

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| ABOUT-1 | h1 | About The Vegan Playlist | |
| ABOUT-2 | nav | About How the analysis works Reference | |
| ABOUT-3 | p | Since 2017 I've been collecting songs about animals, animal liberation, and veganism. | |
| ABOUT-4 | h2 | The Purpose | |
| ABOUT-5 | p | The Vegan Playlist is a searchable database of songs with vegan, animal-rights, animal-liberation, care, and appreciation themes. | |
| ABOUT-6 | p | Music has power and can deeply effect how we feel and think. Song lyrics tell stories and motivate action, they can demand justice and drive passion, and we can learn from them. | |
| ABOUT-7 | p | I started collecting songs about animals, veganism, animal liberation, and activism becuse they inspired me. Their pleas for justice and unflinching conviction that animals matter articulated what I feel. I wanted to find as many songs as I could. | |
| ABOUT-8 | p | When I started looking I found hundreds of songs that advocated for animals. Songs that I thought others might find inspiration in or learn from. They include many genres, cover dozens of topics and messages. | |
| ABOUT-9 | p | A simple long list of songs wasn't really accessible because it didn't allow people to find the type of song they were looking for. So I decided to make the songs accessible to others by categorising them by their sound and lyrics. | |
| ABOUT-10 | p | Right now it holds 1,347 songs by 643 artists. **[live number]** | |
| ABOUT-11 | h2 | What we include | |
| ABOUT-12 | li | Songs that directly advocate for animal rights and liberation | |
| ABOUT-13 | li | Songs that promote plant-based living and veganism | |
| ABOUT-14 | li | Songs addressing environmental issues tied to animal agriculture | |
| ABOUT-15 | li | Songs of compassion and empathy for animals | |
| ABOUT-16 | li | Songs that critique animal exploitation | |
| ABOUT-17 | h2 | Our approach | |
| ABOUT-18 | p | Every song is described along several dimensions, so you can find music by what it says and how it says it: | |
| ABOUT-19 | li | Advocacy style: direct, educational, subtle, or storytelling | |
| ABOUT-20 | li | Animal focus: all animals, a domain such as factory farming, or specific species | |
| ABOUT-21 | li | Themes: animal rights, health, ethics | |
| ABOUT-22 | li | Musical genre: rock, hip-hop, punk, electronic, and more | |
| ABOUT-23 | p | For how those descriptions are actually produced — and where AI is involved — see How the analysis works. | |
| ABOUT-24 | h2 | Get involved | |
| ABOUT-25 | p | Know a song with vegan, animal-rights/liberation, or animal-appreciation themes we're missing? Suggest it — together we can build the most complete collection of animal advocacy music. | |
| ABOUT-26 | div | Suggest a song | |
| ABOUT-27 | div | 1,347 Songs curated **[live number]** | |
| ABOUT-28 | div | 2017 Playlist started | |
| ABOUT-29 | div | 643 Artists featured **[live number]** | |

## About > How the analysis works

Source: backend/data/analysis.md

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| ANALYSIS-1 | h1 | About The Vegan Playlist | |
| ANALYSIS-2 | nav | About How the analysis works Reference | |
| ANALYSIS-3 | p | Every song here is described in three ways: by what its lyrics say, by how its recording sounds, and by where it sits relative to every other song. This page explains how each of those is produced, and says plainly which parts involve AI. | |
| ANALYSIS-4 | h2 | The codebooks are human work | |
| ANALYSIS-5 | p | Before anything could be coded, there had to be something to code it with. The taxonomy behind this site — the themes, the subjects, the kinds of advocacy, the moral framings — was designed, tested and revised over multiple rounds until it described this music rather than music in general. That is the part with a person's judgement in it, and everything below depends on it. | |
| ANALYSIS-6 | p | You can read the whole vocabulary, definition by definition, on the Reference page. | |
| ANALYSIS-7 | h2 | Reading the lyrics | |
| ANALYSIS-8 | p | A large language model reads each song's lyrics and applies that codebook: it picks the thematic codes that fit, and makes a set of judgements about how the song speaks — its narrative perspective, its tone, how direct it is, who it seems to be addressing. | |
| ANALYSIS-9 | p | Each song shows its most recent coding pass. When the codebook improves and the songs are coded again, what a song carries can change. | |
| ANALYSIS-10 | h2 | Listening to the sound | |
| ANALYSIS-11 | p | The sound of each song is described by an AI model that listens to the recording itself. It applies a second codebook, written by hand like the first, covering the mood of the music, its intensity, its production style, its vocal delivery, its rhythm, its instruments, how it moves from start to finish, and any non-musical audio samples in it (a speech clip, a news report, animal sounds). It also writes a one-sentence summary of how the track sounds. The Reference page lists every code with its definition. | |
| ANALYSIS-12 | p | Alongside that, audio-analysis software measures the things that can be measured directly: the tempo, the loudness and an estimate of the musical key. Those are numbers taken from the waveform, not judgements, although a key estimate in particular can be wrong. | |
| ANALYSIS-13 | p | Where a song contains audio samples, whether their details appear on its page is the curator's decision. | |
| ANALYSIS-14 | h2 | Placing songs next to each other | |
| ANALYSIS-15 | p | Each song's lyrics are turned into an embedding — a long list of numbers that puts songs saying similar things near one another. That embedding is what positions a song on the Explore map's Thematic space. Its Sound space is positioned by an audio model's reading of the recording together with the sound codes, and its Holistic space using both the lyric reading and the audio reading. The map is a flattened picture of whichever space you're looking at, and the "You might also like" suggestions on a song page read from the same sources directly. | |
| ANALYSIS-16 | p | There are two of those, and they measure different things. One compares what songs say, using the lyric embedding; the other compares what they sound like, using that audio reading. A song can be a close match on one and nowhere near on the other, which is usually the interesting case. | |
| ANALYSIS-17 | h2 | Where the rest of the information comes from | |
| ANALYSIS-18 | p | A song's genre starts from Spotify's genre for the artist; the curator can set it by hand or accept the genre the AI hears in the audio, and the choice is recorded. Album and release date come from Spotify. | |
| ANALYSIS-19 | p | The mood badge on a song card is the first mood the AI hears in the recording. Languages and the highlighted lyrics on a song page are entered by hand. | |
| ANALYSIS-20 | h2 | Where AI is used | |
| ANALYSIS-21 | p | Plainly, so there is no guessing: | |
| ANALYSIS-22 | li | The codebooks — human. Designed and revised by a person over multiple rounds. | |
| ANALYSIS-23 | li | The per-song lyric coding — AI. A language model applies the codebook to each song. | |
| ANALYSIS-24 | li | The per-song sound coding — AI. A Gemini model listens to the audio and applies the sound codebook, and writes the sound summary. Tempo, loudness and key — measured by software. The audio reading also places a song on the Explore map's Sound space and drives the "Similar sound" tab on a song page. | |
| ANALYSIS-25 | li | The song positions and similarity everywhere else — AI. An embedding model reading the lyrics; it drives the "Similar message" tab and the Explore map's Thematic space. The Holistic space is positioned using both that lyric reading and the audio reading. | |
| ANALYSIS-26 | li | Curation — human. Which songs are here at all, and whether a song belongs, is always a person's decision. | |
| ANALYSIS-27 | p | As of December 2026, each song's most recent coding pass came from gemini-4-hydrogen and gemini-3.5-flash-lite. The sound analysis dates from December 2026 and came from gemini-4-hydrogen. **[live number]** | |
| ANALYSIS-28 | h2 | What this doesn't tell you | |
| ANALYSIS-29 | p | Not every song has been analysed. 1,013 of 1,347 songs currently carry a coding pass (75%), and 1,315 appear on the Explore map. The rest are in the collection and searchable, but have no codes yet. **[live number]** | |
| ANALYSIS-30 | p | Not every song has been listened to. 1,297 of 1,347 songs have a sound analysis (96%). Some recordings could not be fetched, so those songs have no sound description yet. **[live number]** | |
| ANALYSIS-31 | p | The per-song coding is machine-generated and currently unchecked. The codebooks were built and refined by hand, but no one has gone through song by song to confirm that the model applied them correctly. Human checking — and human coding — may follow. | |
| ANALYSIS-32 | p | The sound coding is machine-generated and unchecked, like the lyric coding. The key estimate is the least reliable number on a song page. | |
| ANALYSIS-33 | p | The codes describe what a song says, not whether it is any good. Nothing here is a rating. | |

## About > Reference (intro and headings; the glossary entries are codebook data)

Source: frontend/src/pages/about/AnalysisReference.jsx, backend/data/master_metadata_codebook.json, acoustic_codebook.json

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| REF-1 | h1 | About The Vegan Playlist | |
| REF-2 | nav | About How the analysis works Reference | |
| REF-3 | p | Every word the site uses to describe a song, with its definition and how many songs currently carry it. Terms no song carries yet are listed too — the vocabulary is larger than the part of the collection that has been coded. How these are produced is on How the analysis works. | |
| REF-4 | nav | Themes The lyrics Sound | |
| REF-5 | h2 | Themes | |
| REF-6 | button | Core Sentiments & Themes | |
| REF-7 | button | Targets & Species | |
| REF-8 | button | Actions & Advocacy | |
| REF-9 | button | Moral Frames & Ethical Justifications | |
| REF-10 | h2 | The lyrics | |
| REF-11 | button | Point of view | |
| REF-12 | button | Attitude | |
| REF-13 | button | How direct | |
| REF-14 | button | How central | |
| REF-15 | button | Speaking to | |
| REF-16 | button | Emotions | |
| REF-17 | h2 | Sound | |
| REF-18 | button | Musical mood | |
| REF-19 | button | Intensity | |
| REF-20 | button | Production | |
| REF-21 | button | Dynamics | |
| REF-22 | button | Vocals | |
| REF-23 | button | Rhythm | |
| REF-24 | button | Instruments | |
| REF-25 | button | Audio samples | |
| REF-26 | button | Measured by software | |

## Accessibility statement

Source: backend/data/accessibility.md

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| ACCESS-1 | h1 | Accessibility | |
| ACCESS-2 | h2 | Our aim | |
| ACCESS-3 | p | We want The Vegan Playlist to be usable by everyone, including people who use a keyboard, a screen reader, zoom or a phone. We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.2, level AA. We have not had the site audited by an outside expert, and we do not claim it is perfect. What follows is what we checked and what we know is still limited. **[live number]** | |
| ACCESS-4 | h2 | What we checked | |
| ACCESS-5 | p | Last reviewed: 20 December 2026. **[live number]** | |
| ACCESS-6 | li | Automated checks. We ran the axe-core accessibility checker on every public page, both on a desktop-width window and on a phone-width window, and fixed what it found. | |
| ACCESS-7 | li | Keyboard. We used the main journeys with the keyboard alone: browsing and searching, opening a song or an artist, the Suggest form, the Explore map, Words, the Data charts and the Stories. | |
| ACCESS-8 | li | Zoom and narrow screens. We checked that every public page fits a 320 pixel wide window without scrolling sideways, and that text still reads when its spacing is increased. **[live number]** | |
| ACCESS-9 | li | Not tested. We did not test with a real screen reader (such as NVDA, JAWS, VoiceOver or TalkBack) or on a physical phone, and we only tested in Chrome. Please treat the screen reader and phone experience as less certain than the rest. | |
| ACCESS-10 | h2 | What works | |
| ACCESS-11 | li | A "Skip to main content" link is the first thing a keyboard user reaches, and every page has a clear title and one main heading. | |
| ACCESS-12 | li | Every button, link and form control can be reached and used with the keyboard, and the focus outline is visible. The one visual exception is the dots on the Explore map, see below. | |
| ACCESS-13 | li | Song, artist and playlist cards are real links, not clickable boxes. | |
| ACCESS-14 | li | Every chart on the Data and Stories pages has a Table view with the same numbers. On a narrow screen the table is shown instead of the picture. | |
| ACCESS-15 | li | The Explore map can be moved and zoomed without dragging: arrow keys move it, plus and minus zoom, 0 resets, and there are on-screen buttons. **[live number]** | |
| ACCESS-16 | li | Charts do not rely on colour alone: the important marks also have a label, a ring or a different shape. | |
| ACCESS-17 | li | If your device asks for reduced motion, the site's animations and transitions are switched off or made instant. | |
| ACCESS-18 | li | Text and controls meet the contrast levels WCAG asks for, and buttons and other controls are at least 24 pixels tall. **[live number]** | |
| ACCESS-19 | h2 | Known limitations | |
| ACCESS-20 | li | The Explore map is a visual tool. Each dot is a song positioned by how similar it is to the others, and its colour shows a property such as the genre or the intensity. There is no text list of every dot. To get the same information without seeing the map, type a title or artist into "Find a song", choose a match from the list, and read the selected song card, which states the song's colour category in words. Song pages hold the full detail for every song. The 3D view is turned with the arrow keys. **[live number]** | |
| ACCESS-21 | li | The Words picture is drawn on a canvas. The same words are available as a list of buttons that you can reach with the keyboard or a screen reader. | |
| ACCESS-22 | li | The Data and Stories charts are drawings, and we do not describe every mark in them. Use the Table view for the exact figures. | |
| ACCESS-23 | li | Embedded and third-party parts are not ours. The YouTube video player on song pages and the Cloudflare check on the Suggest form are made by other companies and we cannot change how accessible they are. If the Suggest form's check does not work for you, email us instead (see below). | |
| ACCESS-24 | li | The curator's private tools (the admin area) are not part of this review. | |
| ACCESS-25 | h2 | Tell us about a problem | |
| ACCESS-26 | p | If something on the site is hard or impossible for you to use, please tell us. It helps if you say which page it was, what you were trying to do, and what you use (for example your browser and any assistive technology). We will do our best to fix it and to reply. | |
| ACCESS-27 | p | Email: theveganplaylist@gmail.com | |

## Explore landing

Source: frontend/src/utils/exploreOptions.js, frontend/src/pages/ExploreLanding.jsx

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| EXPLORE-1 | h1 | Explore | |
| EXPLORE-2 | p | Five ways into the catalogue. | |
| EXPLORE-3 | h2 | World map | |
| EXPLORE-4 | p | Where the artists come from: a globe that unfolds into a map, and a hex map where one hexagon is one song. | |
| EXPLORE-5 | h2 | Song map | |
| EXPLORE-6 | p | Every song as a dot, placed by how alike they sound or what they say. Zoom in, take a guided walk, or view it in 3D. **[live number]** | |
| EXPLORE-7 | h2 | Data | |
| EXPLORE-8 | p | Charts of the whole catalogue by decade and genre: who sings what, and how it changed. | |
| EXPLORE-9 | h2 | Words | |
| EXPLORE-10 | p | The words songs actually use, in islands. Click words to narrow to the songs that use them. | |
| EXPLORE-11 | h2 | Stories | |
| EXPLORE-12 | p | Short guided reads, one question each, answered with charts and songs. | |
| EXPLORE-13 | p | Spotted something wrong in the data, or a song missing? Tell us. | |

## Explore > Song map

Source: frontend/src/components/explore/ExploreMap.jsx and its parts

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| MAP-1 | h1 | Song map | |
| MAP-2 | header | Explore | |
| MAP-3 | button | Thematic | |
| MAP-4 | button | Sound | |
| MAP-5 | button | Holistic | |
| MAP-6 | label | Colour by | |
| MAP-7 | label | Find a song | |
| MAP-8 | div | Space | |
| MAP-9 | p | Positioned by an analysis of the lyrics. | |
| MAP-10 | button | 2D **[live number]** | |
| MAP-11 | button | 3D **[live number]** | |
| MAP-12 | button | Reset | |
| MAP-13 | button | Labels | |
| MAP-14 | button | Lines | |
| MAP-15 | button | Play | |
| MAP-16 | div | All years | |
| MAP-17 | div | Intensity | |
| MAP-18 | button | Quiet (39) **[live number]** | |
| MAP-19 | button | Moderate (140) **[live number]** | |
| MAP-20 | button | Energetic (218) **[live number]** | |
| MAP-21 | button | Heavy (460) **[live number]** | |
| MAP-22 | button | Extreme (138) **[live number]** | |
| MAP-23 | button | Not coded (18) **[live number]** | |
| MAP-24 | div | Selected | |
| MAP-25 | p | Click a song to see what it is. | |
| MAP-26 | p | Showing 1,013 of 1,347 songs — only songs the analysis has mapped appear here. **[live number]** | |
| MAP-27 | p | Spotted something wrong in the data, or a song missing? Tell us. | |

## Explore > World map

Source: frontend/src/components/explore/world/*.jsx

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| WORLD-1 | h1 | World map | |
| WORLD-2 | header | Explore | |
| WORLD-3 | button | Globe / map | |
| WORLD-4 | button | World hex | |
| WORLD-5 | button | Globe | |
| WORLD-6 | button | Flat | |
| WORLD-7 | button | Songs | |
| WORLD-8 | button | Artists | |
| WORLD-9 | button | Map | |
| WORLD-10 | button | Table | |
| WORLD-11 | button | Find | |
| WORLD-12 | button | Layers | |
| WORLD-13 | h2 | Colour by | |
| WORLD-14 | button | Genre | |
| WORLD-15 | button | Vocals | |
| WORLD-16 | button | Tone | |
| WORLD-17 | button | Metal 296 **[live number]** | |
| WORLD-18 | button | Punk 128 **[live number]** | |
| WORLD-19 | button | Hardcore 119 **[live number]** | |
| WORLD-20 | button | Folk 48 **[live number]** | |
| WORLD-21 | button | Rock 41 **[live number]** | |
| WORLD-22 | button | Hip-Hop 29 **[live number]** | |
| WORLD-23 | button | Blues 17 **[live number]** | |
| WORLD-24 | button | Other 77 **[live number]** | |
| WORLD-25 | button | Not coded 4 **[live number]** | |
| WORLD-26 | h2 | Shade countries by | |
| WORLD-27 | button | Off | |
| WORLD-28 | button | Tempo | |
| WORLD-29 | button | Loudness | |
| WORLD-30 | button | Count | |
| WORLD-31 | button | Play | |
| WORLD-32 | label | First year | |
| WORLD-33 | label | Last year | |
| WORLD-34 | output | 1967 to 2026 **[live number]** | |
| WORLD-35 | p | 759 of 1,347 songs placed on a country · 265 of 643 artists. **[live number]** | |
| WORLD-36 | p | Spotted something wrong in the data, or a song missing? Tell us. | |

## Explore > Data landing

Source: frontend/src/utils/dataLenses.js, frontend/src/components/explore/data/DataLanding.jsx

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| DATA-1 | h1 | Data | |
| DATA-2 | header | Explore | |
| DATA-3 | p | Choose a question to explore the catalogue. Marks in each view open the songs behind them. | |
| DATA-4 | h2 | How do the genres sound? | |
| DATA-5 | p | Every song placed by speed or loudness, grouped by genre or voice. | |
| DATA-6 | div | Sound · 1,297 songs Open view → **[live number]** | |
| DATA-7 | h2 | How has the catalogue shifted across the decades? | |
| DATA-8 | p | Decade rankings on top, five-year volume below, with a shared era scrubber. | |
| DATA-9 | div | History · 1967–2026 Open view → **[live number]** | |
| DATA-10 | h2 | Which sounds carry which messages? | |
| DATA-11 | p | Compare voices, genres and moods against lyrical attitudes, or build your own grid. | |
| DATA-12 | div | Sound × Message · 995 songs Open view → **[live number]** | |
| DATA-13 | h2 | Which animals and industries do songs talk about? | |
| DATA-14 | p | Song-packed clusters, with the genres that focus on each target highlighted. | |
| DATA-15 | div | Targets · 1,013 songs Open view → **[live number]** | |
| DATA-16 | h2 | Who is holding the mic? | |
| DATA-17 | p | How emotions, vocals and genres shift from outside critic to captive animal or oppressor. | |
| DATA-18 | div | Perspectives · 1,013 songs Open view → **[live number]** | |
| DATA-19 | h2 | Which ideas travel together? | |
| DATA-20 | p | Which themes and moral arguments share the same songs, and which stand alone. | |
| DATA-21 | div | Ideas · 1,013 songs Open view → **[live number]** | |
| DATA-22 | p | Spotted something wrong in the data, or a song missing? Tell us. | |

## Data > Over time

Source: frontend/src/components/explore/data/OverTimeLens.jsx, overTimeText.js

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| OVERTIME-1 | h1 | Data | |
| OVERTIME-2 | header | Explore | |
| OVERTIME-3 | nav | ← All views Sound Shape Over Time Punchcard Animals & Industries Holding the Mic Theme Arcs | |
| OVERTIME-4 | button | Genres | |
| OVERTIME-5 | button | Voices | |
| OVERTIME-6 | button | Attitudes | |
| OVERTIME-7 | button | Flowing stream | |
| OVERTIME-8 | button | 100% share **[live number]** | |
| OVERTIME-9 | button | Metal | |
| OVERTIME-10 | button | Punk | |
| OVERTIME-11 | button | Hardcore | |
| OVERTIME-12 | button | Hip-Hop | |
| OVERTIME-13 | button | Rock | |
| OVERTIME-14 | button | Folk | |
| OVERTIME-15 | button | Other | |
| OVERTIME-16 | h2 | Decade rankings | |
| OVERTIME-17 | button | Table | |
| OVERTIME-18 | p | Based on 1316 dated songs with a genre, in decades with at least 10 of them: 1980s (41), 1990s (108), 2000s (213), 2010s (485), 2020s (469). Rank 1 is the most common of the top 6. **[live number]** | |
| OVERTIME-19 | label | Scrub era | |
| OVERTIME-20 | p | 2015–19 (295 songs): #1 Punk (27%) · #2 Metal (17%) · #3 Hardcore (16%) **[live number]** | |
| OVERTIME-21 | button | View era songs | |
| OVERTIME-22 | h2 | Five-year eras | |
| OVERTIME-23 | button | Table | |
| OVERTIME-24 | p | Based on 1323 dated songs with a genre, in five-year eras (except ≤1979 and 2025–26). The stream is as thick as the era is large. **[live number]** | |
| OVERTIME-25 | p | Spotted something wrong in the data, or a song missing? Tell us. | |

## Data > Sound shape

Source: frontend/src/components/explore/data/SoundLens.jsx, soundText.js

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| SOUND-1 | h1 | Data | |
| SOUND-2 | header | Explore | |
| SOUND-3 | nav | ← All views Sound Shape Over Time Punchcard Animals & Industries Holding the Mic Theme Arcs | |
| SOUND-4 | button | Speed (BPM) | |
| SOUND-5 | button | Loudness (LUFS) | |
| SOUND-6 | button | Genre | |
| SOUND-7 | button | Vocal style | |
| SOUND-8 | h2 | Sound shape | |
| SOUND-9 | button | Table | |
| SOUND-10 | p | 1,285 of 1,297 sound-analysed songs have a measured speed. 12 songs have no steady beat and are not drawn. Each song is in one lane. 7 lanes: the 7 largest genres, each with at least 10 measured songs. 111 songs belong to smaller groups and are not drawn. **[live number]** | |
| SOUND-11 | p | Spotted something wrong in the data, or a song missing? Tell us. | |

## Data > Punchcard

Source: frontend/src/components/explore/data/PunchcardLens.jsx, punchcardText.js

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| PUNCH-1 | h1 | Data | |
| PUNCH-2 | header | Explore | |
| PUNCH-3 | nav | ← All views Sound Shape Over Time Punchcard Animals & Industries Holding the Mic Theme Arcs | |
| PUNCH-4 | button | Voice × Attitude | |
| PUNCH-5 | button | Genre × Attitude | |
| PUNCH-6 | button | Mood × Attitude | |
| PUNCH-7 | button | Decade × Actions | |
| PUNCH-8 | button | Build your own | |
| PUNCH-9 | button | % of row | |
| PUNCH-10 | button | Song count | |
| PUNCH-11 | h2 | Punchcard | |
| PUNCH-12 | button | Table | |
| PUNCH-13 | p | Stands out: at least 1.35× the average, 5+ songs Typical **[live number]** | |
| PUNCH-14 | p | Based on 994 songs carrying both Vocal style and Attitude. A song can appear in several cells. 2 groups with fewer than 10 songs are left out. Only the largest groups are drawn. **[live number]** | |
| PUNCH-15 | p | Spotted something wrong in the data, or a song missing? Tell us. | |

## Data > Animals and industries

Source: frontend/src/components/explore/data/AnimalsLens.jsx, animalsText.js

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| ANIMALS-1 | h1 | Data | |
| ANIMALS-2 | header | Explore | |
| ANIMALS-3 | nav | ← All views Sound Shape Over Time Punchcard Animals & Industries Holding the Mic Theme Arcs | |
| ANIMALS-4 | button | Named animals | |
| ANIMALS-5 | button | Industries | |
| ANIMALS-6 | button | None (group colours) | |
| ANIMALS-7 | button | Metal | |
| ANIMALS-8 | button | Punk | |
| ANIMALS-9 | button | Hardcore | |
| ANIMALS-10 | button | Hip-Hop | |
| ANIMALS-11 | button | Indictment | |
| ANIMALS-12 | button | Mobilizing | |
| ANIMALS-13 | button | Resistance | |
| ANIMALS-14 | button | Lamentation | |
| ANIMALS-15 | button | Aggressive | |
| ANIMALS-16 | button | Empowering | |
| ANIMALS-17 | button | Dark | |
| ANIMALS-18 | h2 | Animals & industries | |
| ANIMALS-19 | button | Table | |
| ANIMALS-20 | p | 1 dot = 1 song, coloured by group: Farmed Animals Companion & Lab Wild & Marine **[live number]** | |
| ANIMALS-21 | p | Based on 1013 lyric-coded songs; 345 name an animal (34%) and 619 an industry (61%). Bubbles with fewer than 3 songs are left out (1 subject). A song that names several subjects is a dot in each: 524 dots stand for 345 songs. **[live number]** | |
| ANIMALS-22 | h3 | Cows | |
| ANIMALS-23 | div | 120 songs **[live number]** | |
| ANIMALS-24 | h4 | Top genres | |
| ANIMALS-25 | li | Hip-Hop 30 of 120 (25%) **[live number]** | |
| ANIMALS-26 | li | Punk 29 of 120 (24%) **[live number]** | |
| ANIMALS-27 | li | Metal 14 of 120 (12%) **[live number]** | |
| ANIMALS-28 | h4 | Top attitudes | |
| ANIMALS-29 | li | Indictment 58 of 120 (48%) **[live number]** | |
| ANIMALS-30 | li | Philosophical 22 of 120 (18%) **[live number]** | |
| ANIMALS-31 | li | Satirical 17 of 120 (14%) **[live number]** | |
| ANIMALS-32 | h4 | Paired industries | |
| ANIMALS-33 | li | Dairy Farming 37 of 120 (31%) **[live number]** | |
| ANIMALS-34 | li | Slaughterhouses 25 of 120 (21%) **[live number]** | |
| ANIMALS-35 | li | Mass Slaughter 20 of 120 (17%) **[live number]** | |
| ANIMALS-36 | button | Open 120 songs **[live number]** | |
| ANIMALS-37 | p | Spotted something wrong in the data, or a song missing? Tell us. | |

## Data > Who is holding the mic

Source: frontend/src/components/explore/data/MicLens.jsx, micText.js

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| VOICES-1 | h1 | Data | |
| VOICES-2 | header | Explore | |
| VOICES-3 | nav | ← All views Sound Shape Over Time Punchcard Animals & Industries Holding the Mic Theme Arcs | |
| VOICES-4 | button | Emotions | |
| VOICES-5 | button | Vocal delivery | |
| VOICES-6 | button | Genres | |
| VOICES-7 | h2 | Holding the mic | |
| VOICES-8 | button | Table | |
| VOICES-9 | p | Dot size = share of the voice's songs Stands out: at least 1.35× the average, 5+ songs Typical 10% 40% 80% **[live number]** | |
| VOICES-10 | button | Third-Person Critic | |
| VOICES-11 | p | Condemns society and slaughter from outside | |
| VOICES-12 | div | 436 songs · 43% **[live number]** | |
| VOICES-13 | div | 143 BPM -10.1 LUFS **[live number]** | |
| VOICES-14 | button | Activist / Liberator | |
| VOICES-15 | p | Collective "we" urging rescue and confrontation | |
| VOICES-16 | div | 224 songs · 22% **[live number]** | |
| VOICES-17 | div | 143 BPM -9.6 LUFS **[live number]** | |
| VOICES-18 | button | Personal Storyteller | |
| VOICES-19 | p | Personal vegan life, choices and reflections | |
| VOICES-20 | div | 201 songs · 20% **[live number]** | |
| VOICES-21 | div | 120 BPM -11.1 LUFS **[live number]** | |
| VOICES-22 | button | Captive Animal | |
| VOICES-23 | p | First-person voice inside the cage | |
| VOICES-24 | div | 71 songs · 7% **[live number]** | |
| VOICES-25 | div | 125 BPM -9.9 LUFS **[live number]** | |
| VOICES-26 | button | Eyewitness | |
| VOICES-27 | p | Observer bearing witness at gates and labs | |
| VOICES-28 | div | 36 songs · 4% **[live number]** | |
| VOICES-29 | div | 123 BPM -11.2 LUFS **[live number]** | |
| VOICES-30 | button | Oppressor Persona | |
| VOICES-31 | p | Dark satire wearing the hunter or butcher mask | |
| VOICES-32 | div | 27 songs · 3% **[live number]** | |
| VOICES-33 | div | 0% Compassion **[live number]** | |
| VOICES-34 | div | 0% Solidarity **[live number]** | |
| VOICES-35 | div | 143 BPM -10.1 LUFS **[live number]** | |
| VOICES-36 | button | Animal Revolutionary | |
| VOICES-37 | div | 10 songs · 1% **[live number]** | |
| VOICES-38 | div | 0% Compassion **[live number]** | |
| VOICES-39 | div | 128 BPM -9.6 LUFS **[live number]** | |
| VOICES-40 | button | Clinical Analyst (7) **[live number]** | |
| VOICES-41 | div | Smaller voices: | |
| VOICES-42 | p | Based on 1,012 lyric-coded songs with a narrative perspective. A song counts once per voice. **[live number]** | |
| VOICES-43 | p | Spotted something wrong in the data, or a song missing? Tell us. | |

## Data > Which ideas travel together

Source: frontend/src/components/explore/data/ThemesLens.jsx, themesText.js

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| THEMES-1 | h1 | Data | |
| THEMES-2 | header | Explore | |
| THEMES-3 | nav | ← All views Sound Shape Over Time Punchcard Animals & Industries Holding the Mic Theme Arcs | |
| THEMES-4 | button | Themes | |
| THEMES-5 | button | Moral arguments | |
| THEMES-6 | h2 | Theme arcs | |
| THEMES-7 | button | Table | |
| THEMES-8 | p | Orange arc: stands out (at least 1.35× chance, 5+ shared songs) Dashed blue arc, shown for the selected idea: shares 5+ songs, but under 1.35× chance (not a standout) Dot size = number of songs **[live number]** | |
| THEMES-9 | p | Based on 923 lyric-coded songs that carry at least one theme. A song counts once per idea; arcs join ideas that share a song. Human Health & Wellness stands alone in 22% of its songs. The biggest ideas appear in so many songs that they overlap with everything about as often as chance would; arcs show the pairings that go beyond that. **[live number]** | |
| THEMES-10 | p | Spotted something wrong in the data, or a song missing? Tell us. | |

## Explore > Words (the word buttons themselves are data)

Source: frontend/src/components/explore/ExploreWords.jsx

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| WORDS-1 | h1 | Words | |
| WORDS-2 | header | Explore | |
| WORDS-3 | div | 369 words across 1004 songs **[live number]** | |
| WORDS-4 | div | Move across the archipelago to lift each group · click words to combine | |
| WORDS-5 | h2 | Animals | |
| WORDS-6 | h2 | Places & Industry | |
| WORDS-7 | h2 | Harm & Body | |
| WORDS-8 | h2 | Food & Dairy | |
| WORDS-9 | h2 | Nature & Earth | |
| WORDS-10 | h2 | Ethics & Systems | |
| WORDS-11 | h2 | Emotion & Voice | |
| WORDS-12 | h2 | Action & Freedom | |
| WORDS-13 | button | ‹ Songs 1004 **[live number]** | |
| WORDS-14 | p | Spotted something wrong in the data, or a song missing? Tell us. | |

## Stories index

Source: frontend/src/pages/StoriesIndex.jsx; titles and subtitles in backend/data/stories/*.md

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| STORIES-1 | h1 | Stories | |
| STORIES-2 | header | Explore | |
| STORIES-3 | li | From shouts to growls How the voices of vegan music changed, 1980 to now | |
| STORIES-4 | li | Who do we hear from? From outside critics and allies to personal stories and animal viewpoints — how the narrator shapes the sound of a song. | |
| STORIES-5 | li | Who gets named? From cows and dogs to whales, labs, zoos, and fur — who actually shows up in vegan music, and how that choice shapes the song. | |
| STORIES-6 | p | Think we got something wrong, or have a song for a story? Tell us. | |

## Story: From shouts to growls

Source: backend/data/stories/from-shouts-to-growls.md

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| STORY1-1 | h1 | Stories | |
| STORY1-2 | header | Explore | |
| STORY1-3 | h1 | From shouts to growls | |
| STORY1-4 | p | How the voices of vegan music changed, 1980 to now | |
| STORY1-5 | p | A lot of the music in this catalogue is loud. What has changed over the decades is the kind of loud. | |
| STORY1-6 | p | We listened to every song in the catalogue that has a sound analysis and noted how it is sung: shouted, chanted by a crowd, sung cleanly, rapped, or growled and screamed. Counting the songs in each decade shows how the voices of the cause changed, though not why. | |
| STORY1-7 | p | In the 1980s, the voice was a shout. 73% of the songs from that decade were shouted, and 63% had a gang chant, a crowd answering the singer. Only 3% had a harsh growl or scream. **[live number]** | |
| STORY1-8 | h2 | The 1980s | |
| STORY1-9 | button | Table | |
| STORY1-10 | li | Shouted 73% **[live number]** | |
| STORY1-11 | li | Group Chants 63% **[live number]** | |
| STORY1-12 | li | Melodic 30% **[live number]** | |
| STORY1-13 | li | Screamed / Growled 3% **[live number]** | |
| STORY1-14 | p | Based on 40 sound-analysed songs from the 1980s. A song can have more than one vocal style, so shares add to more than 100%. **[live number]** | |
| STORY1-15 | p | Here are three songs from that decade, each both shouted and chanted. | |
| STORY1-16 | section | Animal Liberation Mob 47 · 1984 Shouted, with a chant. Pigman Subhumans · 1985 Shouted, with a chant. No More Youth Of Today · 1988 Shouted, with a chant. **[live number]** | |
| STORY1-17 | p | By the 1990s, the growl had arrived. 46% of the decade's songs had a harsh growl or scream. Shouting was still common, at 51%, but the gang chant had dropped to 33%. The grey ticks on the chart below show where each voice stood in the 1980s. **[live number]** | |
| STORY1-18 | h2 | The 1990s | |
| STORY1-19 | button | Table | |
| STORY1-20 | li | Screamed / Growled 46% +43 points since the 1980s **[live number]** | |
| STORY1-21 | li | Shouted 51% -22 points since the 1980s **[live number]** | |
| STORY1-22 | li | Group Chants 33% -30 points since the 1980s **[live number]** | |
| STORY1-23 | li | Melodic 21% -9 points since the 1980s **[live number]** | |
| STORY1-24 | p | Based on 107 sound-analysed songs from the 1990s. A song can have more than one vocal style, so shares add to more than 100%. **[live number]** | |
| STORY1-25 | p | Two songs from the end of that decade show the new voice. | |
| STORY1-26 | section | Morality Dictates Earth Crisis · 1996 Growled. Under The Knife Hatebreed · 1999 Growled and shouted together. **[live number]** | |
| STORY1-27 | p | Since then the growl has held its ground, and other voices have joined. In the 2020s, 59% of songs had a harsh growl or scream, against 19% with a shout and 25% with a chant. In the 2010s, rap appeared in 16% of songs, and clean singing is present in every decade. **[live number]** | |
| STORY1-28 | h2 | Across the decades | |
| STORY1-29 | button | Table | |
| STORY1-30 | li | Screamed / Growled | |
| STORY1-31 | li | Shouted | |
| STORY1-32 | li | Group Chants | |
| STORY1-33 | li | Melodic | |
| STORY1-34 | li | Rap / Flow | |
| STORY1-35 | p | Based on 1297 sound-analysed songs with a release year; decades with fewer than 10 songs are not plotted. A song can have more than one vocal style, so shares add to more than 100%. **[live number]** | |
| STORY1-36 | p | Three songs from recent years show the range. | |
| STORY1-37 | section | 40-Year-Old Vegan Chokeules · 2014 Rapped and sung. Killing Season Thy Art Is Murder · 2020 Growled. Axe of Kindness To The Grave · 2022 A growl and a shout in one song. **[live number]** | |
| STORY1-38 | p | This is a picture of the catalogue, not of all vegan music: it holds the songs curated here, and a song can carry more than one voice. Even so, it shows a shift that is hard to miss. | |
| STORY1-39 | div | Explore the growled songs | |
| STORY1-40 | article | All stories | |
| STORY1-41 | p | Think we got something wrong, or have a song for a story? Tell us. | |

## Story: Who do we hear from?

Source: backend/data/stories/who-do-we-hear-from.md

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| STORY2-1 | h1 | Stories | |
| STORY2-2 | header | Explore | |
| STORY2-3 | h1 | Who do we hear from? | |
| STORY2-4 | p | From outside critics and allies to personal stories and animal viewpoints — how the narrator shapes the sound of a song. | |
| STORY2-5 | p | When someone writes a song for animals, they make a quiet creative choice: who is telling the story? Most songwriters naturally speak from a human vantage point — as an outside critic, an ally rallying listeners, a personal storyteller, or an eyewitness. A smaller group steps into an animal's voice, or puts on an ironic persona. | |
| STORY2-6 | p | We read the lyric analysis for every published song in the catalogue with coded lyrics — 1013 songs — and checked the single main point of view each track speaks from. **[live number]** | |
| STORY2-7 | h2 | Who is speaking? | |
| STORY2-8 | button | Table | |
| STORY2-9 | li | One song | |
| STORY2-10 | li | The animal's own voice | |
| STORY2-11 | p | Point at or tap a dot to see the song. | |
| STORY2-12 | button | Third-Person Critic 436 **[live number]** | |
| STORY2-13 | button | Activist / Liberator 224 **[live number]** | |
| STORY2-14 | button | Personal Storyteller 201 **[live number]** | |
| STORY2-15 | button | Captive Animal 71 **[live number]** | |
| STORY2-16 | button | Eyewitness 36 **[live number]** | |
| STORY2-17 | button | Oppressor Persona 27 **[live number]** | |
| STORY2-18 | button | Animal Revolutionary 10 **[live number]** | |
| STORY2-19 | button | Clinical Analyst 7 **[live number]** | |
| STORY2-20 | div | Choose a perspective to inspect | |
| STORY2-21 | p | Based on 1013 published songs with coded lyrics; each song is assigned one primary point of view. **[live number]** | |
| STORY2-22 | p | Two human viewpoints make up nearly two-thirds of the catalogue: the third-person critic (43% of coded songs), looking at society from outside, and the activist or liberator (22%), speaking as an ally calling listeners to act. Both tend to move fast around a median 143 beats per minute, often with harsh screams or growls — and 45% of activist tracks bring in a gang chant. The personal storyteller (20%) takes a quieter, everyday angle: tempo eases to 120, clean singing (53%) and rap (31%) step forward, and 53% focus on daily vegan practice. **[live number]** | |
| STORY2-23 | section | Killing Season Thy Art Is Murder · 2020 Third-person critic. Growled, ferocious indictment. Show Some Heart (Go Vegan) Antagonist A.D · 2006 Activist ally. Growled, with a gang chant. Be Healthy Dead Prez · 2000 Personal storyteller. Rapped, calm and practical. **[live number]** | |
| STORY2-24 | p | What stands out is how closely the music follows the point of view. In songs written from the perspective of a captive animal (7%) or an eyewitness (4%), outrage is much less common, grief takes the lead (70% for captive animals; 69% for eyewitnesses), the pace eases, and clean melodic singing rises to 71%. **[live number]** | |
| STORY2-25 | h2 | How each voice sounds | |
| STORY2-26 | button | Table | |
| STORY2-27 | button | Third-Person Critic 436 **[live number]** | |
| STORY2-28 | button | Activist / Liberator 224 **[live number]** | |
| STORY2-29 | button | Personal Storyteller 201 **[live number]** | |
| STORY2-30 | button | Captive Animal 71 **[live number]** | |
| STORY2-31 | button | Eyewitness 36 **[live number]** | |
| STORY2-32 | button | Oppressor Persona 27 **[live number]** | |
| STORY2-33 | div | Choose a perspective to inspect | |
| STORY2-34 | h3 | Captive Animal 71 songs · 7% of coded songs **[live number]** | |
| STORY2-35 | li | Captive Animal | |
| STORY2-36 | li | Whole catalogue | |
| STORY2-37 | li | Third-Person Critic | |
| STORY2-38 | li | Clean singing · sound analysis 71% +31 points vs the average **[live number]** | |
| STORY2-39 | li | Growls and screams · sound analysis 29% -14 points vs the average **[live number]** | |
| STORY2-40 | li | Outrage · lyric analysis 34% -31 points vs the average **[live number]** | |
| STORY2-41 | li | Grief · lyric analysis 70% +48 points vs the average **[live number]** | |
| STORY2-42 | li | Median speed · sound analysis 125 BPM -11 BPM vs the average **[live number]** | |
| STORY2-43 | p | Most common tone: Lamentation. Most common genres: Punk (24%), Metal (20%), Blues (14%). **[live number]** | |
| STORY2-44 | li | Laika Wil Wagner · 2013 · Folk | |
| STORY2-45 | li | I Am the Owner of This Coat Maria Daines · 2006 · Rock | |
| STORY2-46 | p | Lyric emotions span all 1013 lyric-coded songs; vocal delivery and median speed use the 995 songs with both lyric and sound analyses. **[live number]** | |
| STORY2-47 | section | Laika Wil Wagner · 2013 Captive animal. Sung cleanly, mournful grief. 10.000 Tränen Berge · 2015 Captive animal. Sung cleanly, quiet lamentation. You Deserve to Be Free Do No Harm · 2020 Eyewitness. Sung cleanly, grief and compassion. **[live number]** | |
| STORY2-48 | p | Two smaller perspectives pull the form in sharper directions. In 27 songs (3%), writers adopt an oppressor persona — speaking ironically as a hunter, butcher, or consumer, leaning on satire (78%) and disgust (78%). And in 10 tracks (1%), an animal revolutionary speaks not in sorrow but in defiance — 90% resistance and 70% vengeance, half aimed directly at perpetrators. **[live number]** | |
| STORY2-49 | h2 | Small voices, sharp contrasts | |
| STORY2-50 | button | Table | |
| STORY2-51 | li | This voice | |
| STORY2-52 | li | Third-Person Critic | |
| STORY2-53 | p | Inside the cage | |
| STORY2-54 | h3 | Captive Animal 71 songs **[live number]** | |
| STORY2-55 | p | The animal speaks for itself, and the music turns toward sorrow. | |
| STORY2-56 | li | Grief 70% 25% **[live number]** | |
| STORY2-57 | li | Outrage 34% 86% **[live number]** | |
| STORY2-58 | li | Clean singing 71% 34% **[live number]** | |
| STORY2-59 | li | Growls and screams 29% 49% **[live number]** | |
| STORY2-60 | p | Median speed: 125 BPM. Most common genres: Punk, Metal. **[live number]** | |
| STORY2-61 | p | Fighting back | |
| STORY2-62 | h3 | Animal Revolutionary 10 songs **[live number]** | |
| STORY2-63 | p | The animal speaks in defiance, not only in grief. | |
| STORY2-64 | li | Grief 10% 25% **[live number]** | |
| STORY2-65 | li | Outrage 40% 86% **[live number]** | |
| STORY2-66 | li | Clean singing 40% 34% **[live number]** | |
| STORY2-67 | li | Growls and screams 50% 49% **[live number]** | |
| STORY2-68 | p | Median speed: 128 BPM. Most common genres: Metal, Folk. **[live number]** | |
| STORY2-69 | p | Wearing the villain's mask | |
| STORY2-70 | h3 | Oppressor Persona 27 songs **[live number]** | |
| STORY2-71 | p | The writer plays the hunter or the butcher, and the irony does the arguing. | |
| STORY2-72 | li | Grief 4% 25% **[live number]** | |
| STORY2-73 | li | Outrage 41% 86% **[live number]** | |
| STORY2-74 | li | Clean singing 26% 34% **[live number]** | |
| STORY2-75 | li | Growls and screams 67% 49% **[live number]** | |
| STORY2-76 | p | Median speed: 143 BPM. Most common genres: Metal, Punk. **[live number]** | |
| STORY2-77 | p | Caution with small numbers: Animal Revolutionary (10 songs) and Oppressor Persona (27 songs) are small pockets of the catalogue, so read these cards as portraits of a few songs, not as broad patterns. **[live number]** | |
| STORY2-78 | section | Skin Siouxsie and the Banshees · 1980 Oppressor persona. Sung cleanly, sharp satire. Sink the Nisshen Maru Sweet Goose · 2023 Animal revolutionary. Sung cleanly, with a gang chant. Penitence World of Pleasure · 2022 Animal revolutionary. Growled, fierce defiance. **[live number]** | |
| STORY2-79 | p | This is a picture of the songs curated in this catalogue that carry a lyric coding — and, where vocal delivery and speed appear, the subset that also has a sound analysis. Every song is given one main point of view, while vocal styles and emotions can overlap. Together they show how many ways songwriters choose to stand beside — or step inside — the cause, and how distinctly each choice sounds. | |
| STORY2-80 | div | Explore captive animal voices | |
| STORY2-81 | article | All stories | |
| STORY2-82 | p | Think we got something wrong, or have a song for a story? Tell us. | |

## Story: Who gets named?

Source: backend/data/stories/who-gets-named.md

| ID | Element | Text | Your edit |
| --- | --- | --- | --- |
| STORY3-1 | h1 | Stories | |
| STORY3-2 | header | Explore | |
| STORY3-3 | h1 | Who gets named? | |
| STORY3-4 | p | From cows and dogs to whales, labs, zoos, and fur — who actually shows up in vegan music, and how that choice shapes the song. | |
| STORY3-5 | p | Most people probably assume vegan songs are mostly about eating plants, animal rights slogans, or anger about slaughterhouses. Look closely at who actually shows up in the lyrics, though, and a much wider world opens up — 22 different animal groups and 22 industries stretching across factory farms, labs, oceans, forests, circuses, and the fur and leather trade. **[live number]** | |
| STORY3-6 | p | To map that out, we looked at every specific animal and industry named across the 1013 published songs with coded lyrics. **[live number]** | |
| STORY3-7 | h2 | Who and what gets named | |
| STORY3-8 | button | Table | |
| STORY3-9 | button | Animals 345 **[live number]** | |
| STORY3-10 | button | Industries 619 **[live number]** | |
| STORY3-11 | li | Farmed Animals | |
| STORY3-12 | li | Companion Animals | |
| STORY3-13 | li | Wild Land | |
| STORY3-14 | li | Ocean & Marine | |
| STORY3-15 | p | Block size shows how many songs name each group. | |
| STORY3-16 | h3 | Cows Farmed Animals | |
| STORY3-17 | p | Named in 120 of 1013 songs (12%). Farmed Animals: 20% of songs (199). Most often in Hip-Hop and Punk. **[live number]** | |
| STORY3-18 | li | The Truth About Dairy Cows Song a Day · 2011 · Folk | |
| STORY3-19 | li | Flesh and Blood Citizen Fish · 1999 · Punk | |
| STORY3-20 | p | Among 1013 published songs with coded lyrics. A song can name several animals and industries, so a world's share counts each song once and the worlds overlap. **[live number]** | |
| STORY3-21 | p | Unsurprisingly, industrialized farming and slaughter appear most often (41% of coded songs), yet plenty of tracks look beyond factory farms and slaughterhouses — into hunting, zoos, and entertainment (14%), animal testing and laboratories (12%), and fur, leather, and wool (7%). The animals named mirror that mix: farmed animals (20%), companion dogs and cats (8%), wild land animals from mice and primates to bears and foxes (8%), and ocean life from fish to whales (6%). **[live number]** | |
| STORY3-22 | section | Looking For Changes Paul McCartney · 1993 Cats, rabbits, and primates inside testing labs. Hands on Stance Ignite · 2000 Bears, circuses, and rodeos outside factory farms. Cruel Circus The Colourfield · 1985 Primates, fur, hunting, and vivisection in one song. **[live number]** | |
| STORY3-23 | p | When a song names a particular animal, it usually points straight to what happens to them. Cows show up most often alongside dairy farming (37 songs), even more than slaughterhouses (25). Dogs — the second most mentioned animal in the catalogue — turn up most alongside vivisection (18 songs), blood sports (9), and hunting (8). Vivisection brings several different animals together — dogs, primates, mice and rats, and rabbits — while whales and dolphins tie straight into whaling (10 songs). **[live number]** | |
| STORY3-24 | h2 | Which animals go with which industries | |
| STORY3-25 | button | Table | |
| STORY3-26 | button | All links | |
| STORY3-27 | button | Dogs | |
| STORY3-28 | button | Cows | |
| STORY3-29 | button | Vivisection | |
| STORY3-30 | button | Whales and Dolphins | |
| STORY3-31 | div | Trace a connection | |
| STORY3-32 | p | Following Dogs: 4 links to industries. **[live number]** | |
| STORY3-33 | h3 | Dogs and Vivisection 18 songs · strongest link shown **[live number]** | |
| STORY3-34 | li | Evolution Subhumans · 1999 · Punk | |
| STORY3-35 | li | Excuse Me The Decline · 2011 · Hardcore | |
| STORY3-36 | p | The 10 most-named animals and the 10 most-named industries, among 1013 published songs with coded lyrics. A ribbon joins an animal and an industry named together in at least 3 songs. **[live number]** | |
| STORY3-37 | section | Beef Boogie Down Productions · 1990 Cows, chickens, pigs, and slaughterhouses. Evolution Subhumans · 1999 Dogs and rabbits inside vivisection and cosmetic testing. Song Of The World's Last Whale Pete Seeger · 2008 Whales and whaling out on the open ocean. **[live number]** | |
| STORY3-38 | p | Different musical scenes also notice different parts of this world. Hip-hop and pop tend to put specific animals front and centre — cows, pigs, chickens, dairy, zoos, and whales — whereas metal focuses almost entirely on the industries themselves, like pharmaceutical testing and mass slaughter, with only minks and furbearers appearing near the top. | |
| STORY3-39 | h2 | What each musical scene names | |
| STORY3-40 | button | Table | |
| STORY3-41 | button | Metal 263 **[live number]** | |
| STORY3-42 | button | Punk 215 **[live number]** | |
| STORY3-43 | button | Hardcore 159 **[live number]** | |
| STORY3-44 | button | Hip-Hop 91 **[live number]** | |
| STORY3-45 | button | Rock 71 **[live number]** | |
| STORY3-46 | button | Folk 63 **[live number]** | |
| STORY3-47 | button | Pop 40 **[live number]** | |
| STORY3-48 | div | Choose a genre | |
| STORY3-49 | button | Most distinctive | |
| STORY3-50 | button | Most frequent | |
| STORY3-51 | p | Metal (263 songs) · how many times the catalogue-wide rate (needs 3 or more songs) **[live number]** | |
| STORY3-52 | button | Minks and Furbearersanimal 2.9x (3 songs) **[live number]** | |
| STORY3-53 | button | Pharmaceutical Testingindustry 1.7x (9 songs) **[live number]** | |
| STORY3-54 | button | Trappingindustry 1.6x (3 songs) **[live number]** | |
| STORY3-55 | button | Mass Slaughterindustry 1.6x (97 songs) **[live number]** | |
| STORY3-56 | button | Whalingindustry 1.5x (5 songs) **[live number]** | |
| STORY3-57 | button | Vivisectionindustry 1.3x (39 songs) **[live number]** | |
| STORY3-58 | button | Slaughterhousesindustry 1.3x (40 songs) **[live number]** | |
| STORY3-59 | button | Factory Farmingindustry 1.2x (33 songs) **[live number]** | |
| STORY3-60 | h3 | Metal: Minks and Furbearers Named animal | |
| STORY3-61 | p | Named in 3 of 263 metal songs (1%) — 2.9x the catalogue rate. **[live number]** | |
| STORY3-62 | li | Human Disgusting Species Animals Killing People · 2008 · Metal | |
| STORY3-63 | li | Ultramilitance Earth Crisis · 2008 · Metal | |
| STORY3-64 | p | Genres with at least 30 lyric-coded songs, among 1013 published songs with coded lyrics; smaller genres are left out. A song can name several animals and industries, so a genre's shares add to more than 100%. A lift needs at least 3 songs. **[live number]** | |
| STORY3-65 | section | My Veganism Sole · 2013 Hip-hop naming cows, pigs, dairy farming, and zoos. Talking Turkeys!! Benjamin Zephaniah · 2011 Spoken word giving centre stage to turkeys. The Devil Is Near Architects · 2014 Metal stepping outside farming to whales and whaling. **[live number]** | |
| STORY3-66 | p | That genre split hints at something deeper: focusing a song on who the animals are, versus focusing on the industry around them, changes the feel and message of the whole track. Songs naming only specific animals (89 songs) lean much more on compassion (46% vs. 20%), personal stories (40% vs. 7%), care ethics (34% vs. 21%), and clean singing (55%). **[live number]** | |
| STORY3-67 | p | Turn instead to songs naming only industries (363 songs) and the mood swings hard the other way: outrage climbs from 42% to 79%, indictment rises from 21% to 54%, and growled or screamed vocals triple from 17% to 56% — with songs that name both animals and industries (256 songs) bridging the middle. **[live number]** | |
| STORY3-68 | h2 | What changes as a song moves from animals to industries | |
| STORY3-69 | button | Table | |
| STORY3-70 | button | All trends | |
| STORY3-71 | button | Compassion and care | |
| STORY3-72 | button | Outrage and indictment | |
| STORY3-73 | button | Vocal sound | |
| STORY3-74 | div | Highlight a pattern | |
| STORY3-75 | h3 | Compassion down from 46% to 20% **[live number]** | |
| STORY3-76 | p | Animal-focused 46% · Both 29% · Industry-focused 20% **[live number]** | |
| STORY3-77 | p | 26 percentage points higher in animal-focused songs **[live number]** | |
| STORY3-78 | p | One song from each end | |
| STORY3-79 | li | Cats and Dogs Names animals only · Gorilla Biscuits · 1989 · Punk | |
| STORY3-80 | li | Some of My Best Friends Are Meat Eaters Names industries only · Antillectual · 2010 · Punk | |
| STORY3-81 | p | Lyric measures use the 708 songs that name an animal, an industry or both; vocal delivery uses the 698 of them with a sound analysis. Songs that name neither are left out. **[live number]** | |
| STORY3-82 | section | Animal Grace Laura Nyro · 2001 Animal-focused: dogs and birds, clean singing, compassion and care. Meat Is Murder The Smiths · 1985 Names cows and turkeys directly alongside mass slaughter. Wastage To The Grave · 2019 Industry-focused: mass slaughter and blood sports, growled outrage. **[live number]** | |
| STORY3-83 | p | This is a snapshot of the 1013 curated songs here with coded lyrics — and, where vocal sound appears, the 995 tracks that also have a sound analysis. Smaller genres are left out of the genre comparison. Because one song can name several animals and industries together, these worlds constantly overlap — showing both how wide the map reaches, and how much shifts when a song puts a creature or a system at the centre. **[live number]** | |
| STORY3-84 | div | Explore songs naming specific animals | |
| STORY3-85 | article | All stories | |
| STORY3-86 | p | Think we got something wrong, or have a song for a story? Tell us. | |

## Browser tab titles

Source: frontend/src/utils/pageTitles.js. The tab reads `<name> - The Vegan Playlist`.

| ID | Address | Tab name | Your edit |
| --- | --- | --- | --- |
| TITLE-1 | / | Home | |
| TITLE-2 | /search | Browse songs | |
| TITLE-3 | /artists | Artists | |
| TITLE-4 | /my-playlist | My playlist | |
| TITLE-5 | /suggest | Suggest a song or a correction | |
| TITLE-6 | /about | About | |
| TITLE-7 | /about/analysis | How the analysis works | |
| TITLE-8 | /about/reference | Analysis reference | |
| TITLE-9 | /explore | Explore | |
| TITLE-10 | /explore/map | Explore: Song map | |
| TITLE-11 | /explore/words | Explore: Words | |
| TITLE-12 | /explore/world | Explore: World | |
| TITLE-13 | /explore/stories | Explore: Stories | |
| TITLE-14 | /explore/data | Explore: Data | |
| TITLE-15 | /explore/data/over-time | Data: Over time | |
| TITLE-16 | /explore/data/sound | Data: Sound | |
| TITLE-17 | /explore/data/punchcard | Data: Punchcard | |
| TITLE-18 | /explore/data/animals | Data: Animals and industries | |
| TITLE-19 | /explore/data/voices | Data: Voices | |
| TITLE-20 | /explore/data/themes | Data: Themes | |
| TITLE-21 | /accessibility | Accessibility | |

## Things I noticed (no edits made)

Read these as questions, not decisions.

1. **Typos in the About text** (`backend/data/about.md`): "deeply effect" should probably be "affect" (ABOUT-6); "becuse" (ABOUT-7).
2. **I and we.** About speaks as "I" ("Since 2017 I've been collecting", ABOUT-3, ABOUT-7 to ABOUT-9) and then "we" ("What we include", "we're missing", ABOUT-11, ABOUT-25). Both can be right, but the page switches.
3. **Names for the same things.** The Data cards ask questions (DATA-4 to DATA-21) while the strip on each lens uses short names ("Sound Shape", "Holding the Mic", "Theme Arcs", "Animals & Industries"); the card "Which sounds carry which messages?" is the "Punchcard". The World map has a "Globe / map" toggle and a separate "Map | Table" toggle (WORLD-3, WORLD-9) that can read as the same thing.
4. **Every Data lens has the page heading "Data"** (OVERTIME-1 and the others), and the lens's own name is a smaller heading underneath ("Decade rankings", "Punchcard"). A visitor on a lens may not see which view they are on at a glance.
5. **Number formatting is inconsistent**: "1347 songs found" (HOME-25) and "369 words across 1004 songs" (WORDS-3) have no thousands separator, while "1,347 Songs" (HOME-4) and "1,013 songs" elsewhere do; the Over time lens says "1316 dated songs" (OVERTIME-18).
6. **Mapped songs.** How the analysis works says "1,315 appear on the Explore map" (ANALYSIS-29); the Song map says "Showing 1,013 of 1,347 songs" for the Thematic space (MAP-26). Different spaces map different numbers, but a reader may take them as a contradiction.
7. **Home says "vegan & animal-liberation songs"; the Artists page says "vegan advocacy artists"** (HOME-1, ARTISTS-2); About says "vegan, animal-rights, animal-liberation, care, and appreciation themes" (ABOUT-5). Three descriptions of what the collection is.
8. **The Suggest page shows one small line, "needed before you can send" (SUGGEST-3),** that reads as a fragment. It appears to be the check-in-progress text; read it on the live page to see whether it makes sense in context.
9. **Only the new-song Suggest form was captured.** The other forms (broken link, wrong details, artist details, vegan stance) open from the "Spotted a mistake?" links and are not in this document; their wording is in `frontend/src/utils/suggestForm.js` and `frontend/src/pages/SuggestPage.jsx`.
10. **Not captured:** the Browse filter options (their names and hover definitions come from the codebook files), tooltips, drawers, and the Stories' charts. Ask and I will add any of them.
