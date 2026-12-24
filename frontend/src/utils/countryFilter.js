// Which rows the sidebar's Country list shows. The server sends the countries biggest first; a ticked country always
// stays visible, and is listed with 0 when nothing matches it, so it can be unticked.
export const COUNTRIES_SHOWN = 6;

export function countryRows(options = [], selected = [], showAll = false) {
  const missing = selected.filter((v) => !options.some((o) => o.value === v)).map((value) => ({ value, count: 0 }));
  const all = [...options, ...missing];
  const rows = showAll ? all : all.filter((o, i) => i < COUNTRIES_SHOWN || selected.includes(o.value));
  return { rows, hiddenCount: all.length - rows.length };
}
