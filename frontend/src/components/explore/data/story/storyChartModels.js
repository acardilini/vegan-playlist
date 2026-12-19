// Pure view models for the three Story 1 charts (unit-field, profile-shift, contrast-mirror). The server has already
// decided every figure and withheld any value built on fewer than 10 songs (null); nothing here recomputes a claim,
// it only turns the payload into rows, bar widths and words. No React, no DOM.

const MIN_SHARE_N = 10; // the server's MIN_N: a share of a total under this is not quoted
const NO_DATA = 'too few songs';

const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const round1 = (x) => Math.round(x * 10) / 10;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export function valueText(value, unit) {
  if (!isNum(value)) return NO_DATA;
  const n = Math.round(value);
  const u = String(unit || '').trim();
  if (!u) return String(n);
  return u === '%' ? `${n}%` : `${n} ${u}`;
}

// ---- unit field ---------------------------------------------------------------------------------------------
export function unitFieldRows(chart) {
  const groups = Array.isArray(chart && chart.groups) ? chart.groups : [];
  const dots = Array.isArray(chart && chart.dots) ? chart.dots : [];
  const total = isNum(chart && chart.total) ? chart.total : 0;
  return groups
    .map((g, i) => ({ g, i }))
    .sort((a, b) => b.g.count - a.g.count || a.i - b.i)
    .map(({ g }) => ({
      code: g.code,
      label: g.label,
      count: g.count,
      sharePct: total >= MIN_SHARE_N ? Math.round((g.count / total) * 100) : null,
      isHighlight: g.isHighlight === true,
      songs: dots.filter((d) => d.code === g.code),
    }));
}

export function unitFieldTable(chart) {
  return {
    head: ['Perspective', 'Songs', 'Share'],
    rows: unitFieldRows(chart).map((r) => [r.label, String(r.count), r.sharePct === null ? '–' : `${r.sharePct}%`]),
  };
}

export function dotLayout(count, columns) {
  const cols = Number.isInteger(columns) && columns > 0 ? columns : 1;
  const n = Number.isInteger(count) && count > 0 ? count : 0;
  return Array.from({ length: n }, (_, i) => ({ x: i % cols, y: Math.floor(i / cols) }));
}

// ---- profile shift ------------------------------------------------------------------------------------------
function deltaWords(value, average, unit) {
  if (!isNum(value) || !isNum(average)) return null;
  const d = Math.round(value - average);
  if (d === 0) return 'same as the average';
  const u = String(unit || '').trim();
  const what = u === '%' ? 'points' : u;
  return `${d > 0 ? '+' : '-'}${Math.abs(d)} ${what} vs the average`.replace(/ {2,}/g, ' ');
}

// Where a value sits on a metric's axis, 0..100; null when there is no value or the axis has no width.
function axisPct(value, m) {
  const span = m.max - m.min;
  if (!isNum(value) || !(span > 0)) return null;
  return round1(clamp(((value - m.min) / span) * 100, 0, 100));
}

function valueOf(profile, key) {
  const v = profile && profile.values ? profile.values[key] : null;
  return isNum(v) ? v : null;
}

export function profileRows(chart, code, compareCode) {
  const profiles = Array.isArray(chart && chart.profiles) ? chart.profiles : [];
  const find = (c) => profiles.find((p) => p.code === c) || null;
  const mine = find(code);
  const other = find(compareCode);
  const average = (chart && chart.catalogueAverage) || {};
  return (Array.isArray(chart && chart.metrics) ? chart.metrics : []).map((m) => {
    const value = valueOf(mine, m.key);
    const avg = isNum(average[m.key]) ? average[m.key] : null;
    const other_ = valueOf(other, m.key);
    return {
      key: m.key,
      label: m.label,
      unit: m.unit,
      note: m.note,
      value,
      compare: other_,
      average: avg,
      pct: axisPct(value, m) ?? 0,
      averagePct: axisPct(avg, m),
      comparePct: axisPct(other_, m),
      deltaText: deltaWords(value, avg, m.unit),
    };
  });
}

export function profileTable(chart) {
  const metrics = Array.isArray(chart && chart.metrics) ? chart.metrics : [];
  return {
    head: ['Point of view', 'Songs', ...metrics.map((m) => m.label)],
    rows: (Array.isArray(chart && chart.profiles) ? chart.profiles : []).map((p) => [
      p.label, String(p.n), ...metrics.map((m) => valueText(valueOf(p, m.key), m.unit)),
    ]),
  };
}

// ---- contrast mirror ----------------------------------------------------------------------------------------
export function mirrorBars(card) {
  const bars = Array.isArray(card && card.bars) ? card.bars : [];
  return bars.map((b) => ({
    label: b.label,
    pct: isNum(b.value) ? clamp(b.value, 0, 100) : 0,
    comparePct: isNum(b.compareValue) ? clamp(b.compareValue, 0, 100) : 0,
    valueText: valueText(b.value, '%'),
    compareText: valueText(b.compareValue, '%'),
  }));
}

export function mirrorTable(chart) {
  const cards = Array.isArray(chart && chart.cards) ? chart.cards : [];
  const labels = cards.length && Array.isArray(cards[0].bars) ? cards[0].bars.map((b) => b.label) : [];
  const rows = cards.map((c) => [
    c.label, String(c.n), ...(c.bars || []).map((b) => valueText(b.value, '%')), isNum(c.medianBpm) ? valueText(c.medianBpm, 'BPM') : NO_DATA,
  ]);
  if (cards.length) {
    rows.push([chart.compareLabel, '', ...(cards[0].bars || []).map((b) => valueText(b.compareValue, '%')), '']);
  }
  return { head: ['Point of view', 'Songs', ...labels, 'Median speed'], rows };
}
