// Which dots enter or leave when the layout changes (Measure or Group by). Pure: no React, no DOM.
// A dot is identified by its key (`${songId}:${occurrence}`); a key in both layouts just moves.

// True when two layouts hold exactly the same dot keys (a resize, not a Measure or Group by change).
export function sameKeys(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  const keys = new Set(a.map((d) => d.key));
  return b.every((d) => keys.has(d.key));
}

// before: the previous layout's dots (null on the first render); after: the new layout's dots.
// enter: key -> where the dot starts (the song's :0 dot in `before`), or null to fade in place.
// leaving: dots that glide to the song's :0 dot in `after`, or fade where they are.
export function dotDiff(before, after) {
  const enter = new Map();
  const leaving = [];
  if (!before) return { enter, leaving };

  const beforeByKey = new Map(before.map((d) => [d.key, d]));
  const afterByKey = new Map(after.map((d) => [d.key, d]));

  for (const d of after) {
    if (beforeByKey.has(d.key)) continue;
    const origin = beforeByKey.get(`${d.id}:0`);
    enter.set(d.key, origin ? { fromX: origin.x, fromY: origin.y } : null);
  }

  for (const d of before) {
    if (afterByKey.has(d.key)) continue;
    const target = afterByKey.get(`${d.id}:0`);
    leaving.push({
      key: d.key,
      id: d.id,
      laneKey: d.laneKey,
      colourIndex: d.colourIndex,
      x: d.x,
      y: d.y,
      toX: target ? target.x : d.x,
      toY: target ? target.y : d.y,
      r: d.r,
    });
  }

  return { enter, leaving };
}
