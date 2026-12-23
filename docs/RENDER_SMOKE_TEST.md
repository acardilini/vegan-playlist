# Render first-deploy smoke test

_Written 2026-12-23. For the curator. Site: `https://vegan-playlist.onrender.com`. The code is deployed and the catalogue is loaded (snapshot restored, restricted role created, `verifySnapshot.js` said `clean`). This is the look-through before the guards are tuned and before the domain and Cloudflare (plan Task 8b). Work through it in Chrome with the console open (F12 > Console)._

Write down anything that does not match its "Expected" line, with the address of the page, and tell the assistant. Nothing here changes data.

## 1. The basics (desktop)

1. Open `https://vegan-playlist.onrender.com`. Expected: the home page with the stats tiles (Songs, Artists, Hours) and four featured songs with cover art. The Songs figure is about 1,370 (a little under 1,371 is fine).
2. **Console check, once, on this page.** F12 > Console. Expected: no red lines. If you see `Refused to load` or `violates the following Content Security Policy directive`, copy the whole line (it names the blocked address).
3. Search for `vegan` in the search box. Expected: results appear with cover art and a count; paging works.
4. Open any song card. Expected: the song page with cover art, the genre and facts, a YouTube video that **shows a thumbnail with a play button** (press play: it plays; if it says "Video player configuration error", tell me), and an analysis section.
5. **Refresh that song page** (F5). Expected: it loads again (not a "Not found" page).
6. Open an artist page (from a song's artist name). Expected: the artist's songs and details.
7. Open each Explore card: **Song map, Stories, Data, Words, World map**. Expected for each: it loads and draws. Song map: dots appear and you can click one. Stories: the cards show; open one. Data: the six question cards; open one lens (for example Over Time). Words: the word cloud. World map: the globe turns.
8. Open **About**, then **About > How the analysis works** and **Reference**. Expected: text shows, no blank pages. Also the footer's **Accessibility** link.
9. **My playlist:** press the "+" on two songs, open **My playlist (2)**, press **Open in YouTube**. Expected: a YouTube list opens with those songs.

## 2. Things that must NOT be there

10. Open `https://vegan-playlist.onrender.com/admin`. Expected: the public site's usual page or a not-found message, **no login form and no admin screen**. The nav has no **Admin** link.
11. Open `https://vegan-playlist.onrender.com/api/admin/session`. Expected: a short message `{"error":"Not found"}`. Not a login or a session answer.
12. Open `https://vegan-playlist.onrender.com/suggest`. Expected: "not open yet" (suggestions are switched off for now). The nav has no Suggest link.
13. Open `https://vegan-playlist.onrender.com/api/test`. Expected: a short JSON answer saying the API works (this is the health check Render uses).

## 3. Phone

14. On your phone (mobile data, not your home wifi, so it is a different network), open the site. Expected: the home page fits the screen, no sideways scrolling; a song page plays its video; Explore > Data shows its question cards; the nav menu works.

## 4. Check the numbers match your PC

15. On your PC, open `http://localhost:5173/explore/data` (your local site) and note the song count shown on the Data page, then the same page on the live site. Expected: the same number. Do the same for the first few words on Explore > Words.

## 5. Render's own view

16. Render dashboard > `vegan-playlist` web service > **Logs**. Expected near the top of the latest deploy: `Server running on 0.0.0.0:...`, no lines mentioning a password or connection string. Also check the build log (Events > the latest deploy > View logs) for the Node version line; it should say Node 22.
17. Render > the service > **Events**: the latest deploy says **Live**.

## 6. Set the first guard value (log only, no effect on visitors)

18. Render > the service > **Environment** > **Add Environment Variable**: name `BANDWIDTH_BUDGET_MB`, value `2048`. Leave `BANDWIDTH_BUDGET_MODE` unset (that means "log only": it counts, it never turns anyone away). Save; the service restarts. Do **not** add the other switches now (`CDN_CACHE` waits for the domain; the heavy-payload limit is already on at its default of 20 a minute).
19. Wait for **Live**, click through steps 1 to 9 again, quickly. Expected: nothing looks different to a visitor.
20. After a few minutes in Logs, you should see a start-up line `Bandwidth budget: 2048 MB a day (log)`. Later, when use reaches 50%, 80% or 100% of the day's allowance, a line `bandwidth budget: N% of today's allowance used` appears (percentages only). It is normal not to see one yet.

## 7. The first-month routine (from now on)

On the first of each month, read the **bandwidth** figure in Render (dashboard > Account > Billing / usage) and write it in `docs/PROJECT_STATE.md`. Also note the first invoice's total (including whether GST was added). See "Cost guards: switches and rollback" in `docs/PUBLISH_SNAPSHOT.md`.

## What to tell the assistant

- Which numbers passed, and any that did not (page, what you saw, the red console line if any).
- What the step 15 counts were on each side.
- Whether the Node version line in the build log said 22.

If everything passes, the next stages are: confirm the auto-deploy works (it should already have run when the latest commits were pushed), then the domain and Cloudflare (plan Task 8b), then switching suggestions on.
