// TEMPORARY adapter. The dataset payload now carries full code arrays for frm, act, emo and avoc; the current Arguments
// tab (flowModel) still reads ONE code per song. SliceLayout maps the payload through this until the old Over time and
// Arguments views are deleted (Explore > Data sketchbook, Phase 7), and then this file goes too.
const FIRST_OF = ['frm', 'act', 'emo', 'avoc'];

export function legacySongs(songs) {
  return songs.map(song => {
    const out = { ...song };
    for (const key of FIRST_OF) {
      if (Array.isArray(song[key])) out[key] = song[key][0] ?? null;
    }
    return out;
  });
}
