# Phone layouts for the Data and Story figures

Date: 2026-12-24. Approved by the curator from the review page
(`docs/design/2026-12-24-phone-figures-review/index.html`): "Yes, build all of them and show me first".

## Why

Most visitors are on phones. Below a width limit every Data figure was swapped for a text table, so phone visitors
never saw the pictures.

## Goals

- Every Data and Story figure is a picture at 390px wide, and still readable at 320px.
- The table stays one tap away (the Table button).
- Computer screens look as they did.

## Non-goals

- No change to what any figure counts or claims.
- No new dependency, no backend change.
- The two small Song map faults (a clipped label, the year slider over some dots) are not part of this.

## Approaches considered

1. Keep the tables and add a "show picture anyway" button. Cheap, but the pictures are unreadable as they are.
2. Shrink the desktop drawings with a scaled viewBox. Text becomes too small to read.
3. **Chosen:** each figure draws a second, narrow layout from the same data model when its chart is narrower than the
   old table limit.

## The one rule

A figure uses its phone layout when its own chart width is below the limit that used to force the table (560px for
Over Time, Sound Shape and the story figures, 760px for Animals, 720px for Theme Arcs, the grid's minimum for the
Punchcard). At or above the limit nothing changes.

## Layouts

| Figure | Phone layout |
|---|---|
| Over Time | The same two charts. Short year labels that do not collide; wider space for names. |
| Sound Shape | The group name on its own line above each lane; dots use the full width. |
| Punchcard | Turned: rows of the grid across the top, columns down the side (when that gives fewer columns). Dot size still means share of that row's songs. |
| Theme Arcs | Ideas listed down the left under their family headings, arcs on the right. Tapping an idea highlights every idea it shares songs with; the card below lists them. |
| Animals & Industries | The three groups stacked, three bubbles across, name and count under each. Tapping a bubble opens its songs (a single dot is too small to tap). |
| Highlight songs, view buttons | A drop-down ("Highlight songs", "View") instead of rows of buttons. |
| Who is speaking? | The dot blocks, with smaller dots, instead of a list. |
| Who and what gets named | Bars grouped under each world, every group named; tapping a bar shows its numbers and example songs under it. |
| Animals and industries (links) | The linked picture with narrow side columns and names on two lines. |
| What changes (slopegraph) | One row per measure: three dots on a 0 to 100% line, the three values underneath. |

## Left to the builder

Exact spacing, font sizes and label truncation, checked in a real browser at 390px and 320px.
