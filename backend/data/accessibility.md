## Our aim

We want The Vegan Playlist to be usable by everyone, including people who use a keyboard, a screen reader, zoom or a phone. We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.2, level AA. We have not had the site audited by an outside expert, and we do not claim it is perfect. What follows is what we checked and what we know is still limited.

## What we checked

Last reviewed: 20 December 2026.

- **Automated checks.** We ran the axe-core accessibility checker on every public page, both on a desktop-width window and on a phone-width window, and fixed what it found.
- **Keyboard.** We used the main journeys with the keyboard alone: browsing and searching, opening a song or an artist, the Suggest form, the Explore map, Words, the Data charts and the Stories.
- **Zoom and narrow screens.** We checked that every public page fits a 320 pixel wide window without scrolling sideways, and that text still reads when its spacing is increased.
- **Not tested.** We did not test with a real screen reader (such as NVDA, JAWS, VoiceOver or TalkBack) or on a physical phone, and we only tested in Chrome. Please treat the screen reader and phone experience as less certain than the rest.

## What works

- A "Skip to main content" link is the first thing a keyboard user reaches, and every page has a clear title and one main heading.
- Every button, link and form control can be reached and used with the keyboard, and the focus outline is visible. The one visual exception is the dots on the Explore map, see below.
- Song, artist and playlist cards are real links, not clickable boxes.
- Every chart on the Data and Stories pages has a **Table** view with the same numbers. On a narrow screen the picture is redrawn to fit, and the Table view is still there.
- The Explore map can be moved and zoomed without dragging: arrow keys move it, plus and minus zoom, 0 resets, and there are on-screen buttons.
- Charts do not rely on colour alone: the important marks also have a label, a ring or a different shape.
- If your device asks for reduced motion, the site's animations and transitions are switched off or made instant.
- Text and controls meet the contrast levels WCAG asks for, and buttons and other controls are at least 24 pixels tall.

## Known limitations

- **The Explore map is a visual tool.** Each dot is a song positioned by how similar it is to the others, and its colour shows a property such as the genre or the intensity. There is no text list of every dot. To get the same information without seeing the map, type a title or artist into "Find a song", choose a match from the list, and read the selected song card, which states the song's colour category in words. Song pages hold the full detail for every song. The 3D view is turned with the arrow keys.
- **The Words picture** is drawn on a canvas. The same words are available as a list of buttons that you can reach with the keyboard or a screen reader.
- **The Data and Stories charts** are drawings, and we do not describe every mark in them. Use the **Table** view for the exact figures.
- **Embedded and third-party parts are not ours.** The YouTube video player on song pages and the Cloudflare check on the Suggest form are made by other companies and we cannot change how accessible they are. If the Suggest form's check does not work for you, email us instead (see below).
- **The curator's private tools** (the admin area) are not part of this review.

## Tell us about a problem

If something on the site is hard or impossible for you to use, please tell us. It helps if you say which page it was, what you were trying to do, and what you use (for example your browser and any assistive technology). We will do our best to fix it and to reply.

Email: theveganplaylist@gmail.com
