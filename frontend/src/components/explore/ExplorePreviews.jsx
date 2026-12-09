// Small fixed drawings for the Explore landing cards. They hint at what each option looks like inside, are not live data,
// and carry no text, so they are hidden from assistive technology (the card's title and hint say it all).
const CLUSTERS = [
  { slot: 1, dots: [[22, 40], [30, 34], [36, 46], [44, 38], [28, 52]] },
  { slot: 3, dots: [[86, 20], [94, 28], [100, 16], [108, 26], [92, 36]] },
  { slot: 2, dots: [[150, 48], [158, 40], [166, 52], [174, 44], [160, 58]] },
  { slot: 5, dots: [[120, 52], [128, 60]] },
  { slot: 7, dots: [[64, 58], [72, 50]] },
  { slot: 4, dots: [[176, 18], [184, 26]] },
];

export function MapPreview() {
  return (
    <div className="explore-card-preview" aria-hidden="true">
      <svg viewBox="0 0 200 70" preserveAspectRatio="xMidYMid meet">
        {CLUSTERS.flatMap(c => c.dots.map(([x, y]) => (
          <circle key={`${c.slot}-${x}-${y}`} cx={x} cy={y} r="3" fill={`var(--explore-cat-${c.slot})`} />
        )))}
      </svg>
    </div>
  );
}

export function StoriesPreview() {
  return (
    <div className="explore-card-preview explore-preview-stories" aria-hidden="true">
      <span className="explore-preview-line explore-preview-line-strong" style={{ width: '62%' }} />
      <span className="explore-preview-line" style={{ width: '90%' }} />
      <span className="explore-preview-line" style={{ width: '80%' }} />
      <span className="explore-preview-tiles"><span /><span /><span /></span>
    </div>
  );
}

const BARS = [[18, 26, 12], [44, 34, 14], [70, 42, 10], [96, 50, 6], [122, 44, 10], [148, 52, 6]];

export function DataPreview() {
  return (
    <div className="explore-card-preview" aria-hidden="true">
      <svg viewBox="0 0 200 70" preserveAspectRatio="xMidYMid meet">
        {BARS.map(([x, lower, upper]) => (
          <g key={x}>
            <rect x={x} y={64 - lower} width="16" height={lower} fill="var(--explore-cat-1)" />
            <rect x={x} y={64 - lower - upper} width="16" height={upper} fill="var(--explore-cat-2)" />
          </g>
        ))}
        <line x1="12" y1="64" x2="190" y2="64" stroke="var(--border-hairline)" />
      </svg>
    </div>
  );
}

export function WordsPreview() {
  return (
    <div className="explore-card-preview explore-preview-words" aria-hidden="true">
      <span>
        <b style={{ fontSize: '1rem' }}>cow</b> <i style={{ fontSize: '0.7rem' }}>milk</i> <i style={{ fontSize: '0.85rem' }}>blood</i>{' '}
        <i style={{ fontSize: '0.6rem' }}>skin</i> <i style={{ fontSize: '0.95rem' }}>dead</i>
      </span>
      <span>
        <i style={{ fontSize: '0.65rem' }}>farm</i> <b style={{ fontSize: '1.1rem' }}>flesh</b> <i style={{ fontSize: '0.75rem' }}>cage</i>{' '}
        <i style={{ fontSize: '0.6rem' }}>eyes</i> <i style={{ fontSize: '0.9rem' }}>pain</i>
      </span>
    </div>
  );
}

const WORLD_DOTS = [
  [30, 22], [38, 22], [46, 24], [34, 30], [42, 32], [50, 34],
  [92, 20], [100, 22], [96, 30], [104, 32], [98, 40], [106, 46],
  [140, 22], [148, 24], [156, 26], [150, 32], [162, 36], [168, 52],
];

export function WorldPreview() {
  return (
    <div className="explore-card-preview explore-preview-world" aria-hidden="true">
      <svg viewBox="0 0 200 70" preserveAspectRatio="xMidYMid meet">
        {WORLD_DOTS.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2" fill="var(--text-muted)" opacity="0.45" />)}
      </svg>
    </div>
  );
}

const PREVIEWS = { map: MapPreview, stories: StoriesPreview, data: DataPreview, words: WordsPreview, world: WorldPreview };

export default PREVIEWS;
