// The round logo mark beside the site title (F2 in docs/brand_logo_assets/). Decorative: the link's text names it.
// Inline so it needs no request and its colours come from the tokens. The mask cuts a clear gap around the play
// arrow; its id is fixed because the header shows the mark once. public/favicon.svg draws the same shapes.
const PLAY = 'M37.4 33.2 L48.4 39.3 L37.4 45.4 Z';

export default function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="4.5 4.5 55 55" aria-hidden="true" focusable="false">
      <mask id="brand-mark-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
        <rect width="64" height="64" fill="white" />
        <path d={PLAY} fill="black" stroke="black" strokeWidth="4.2" strokeLinejoin="round" />
      </mask>
      <circle className="brand-mark-ring" cx="32" cy="32" r="25.5" />
      <g mask="url(#brand-mark-cut)">
        <path className="brand-mark-v" d="M16.1 18.5 H22.8 L28.6 37.8 L32 26.5 H38.4 L31.9 45.5 H25.3 Z" />
        <path className="brand-mark-leaf" d="M32.7 24.3 H39.1 C40.5 20.8 41.6 18 42.4 15.6 C37.7 16 34.5 18.8 32.7 24.3 Z" />
      </g>
      <path className="brand-mark-play" d={PLAY} strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}
