# Main-Project Handoff Specification: Brand Logo & Icon Identity (`F2` Primary, `F1` Secondary)

> **Curator Direction — Start With `F2` (Light Kiss, Moss-Tip V):**
> Deploy **`F2` (Light Kiss, Moss-Tip V + Lighter Refined Circle + Tight `THE` Lockup)** and its dark/light/mono/favicon variants on **The Vegan Playlist** website first.
>
> **`F1` (Light Kiss, Clean V)** is packaged alongside it in `docs/brand_logo_assets/` as an approved 2-tone alternative (e.g., for simplified treatments or future A/B comparison).

> **Visual Proof Sheet:** Open [`docs/brand_logo_assets/preview.html`](./brand_logo_assets/preview.html) in any browser to inspect all 22 standalone SVG files (embedded inline with deduplicated masks so they render reliably even in local file previews) across **Dark Charcoal (`#0d0b09`)**, **Dark Glass (`#1c1713`)**, **Warm Parchment (`#fbf7ef`)**, **Pure White (`#ffffff`)**, and a transparency checkerboard at `48px / 32px / 24px / 16px`.

> **Boundary Note:** All assets live in `docs/brand_logo_assets/`. Nothing was written into `frontend/`. Please copy the files you wire up into `frontend/public/` or `frontend/src/assets/brand/` as shown in Section 2.

---

## 1. Design Summary & Technical Craft

- **Light-Kiss Interlock (Full Right Leg Unbroken):** The Ember play arrow (`▶`, `M37.4 33.2 L48.4 39.3 L37.4 45.4 Z`) lightly kisses the outer flank of the **V** without slicing through the leg—keeping both shapes effortless to read at every scale.
- **True SVG `<mask>` Transparency Knockout:** Every SVG cuts the `4.2px` light-kiss channel around the play arrow using a real `<mask>` rather than an opaque background-colored stroke. This prevents halo artifacts on glassmorphic navbars, headers, dark charcoal, warm parchment, pure white, or photography.
- **Whisper-Hairline Refined Circle:** Softened circle (`stroke-width="1.5"`, `30%` / `0.30` opacity across every lockup, icon, tile, and adaptive favicon).
- **Tight `THE` Lockup:** `THE` sits cleanly above `VEGAN PLAYLIST` (`y="29.5"`, `letter-spacing="0.24em"` vs. `y="52"` baseline).
- **Zero Font Dependency on Icons/Favicons:** All `64×64` icon, favicon, and tile SVGs are 100% pure vector `<path>` geometry. Only the `360×72` horizontal lockups reference the site's loaded webfonts (`Manrope` 800 + `IBM Plex Mono` 500) with clean system fallbacks.

---

## 2. Asset Package Inventory (`docs/brand_logo_assets/`)

All **22 standalone SVG files** (11 `f2_*` primary + 11 `f1_*` secondary) plus `preview.html`:

| File (`f2_*` primary; `f1_*` secondary) | `viewBox` | Surface / Use Case | Suggested Main-Repo Destination |
|---|---|---|---|
| `f2_lockup_dark.svg` / `f1_lockup_dark.svg` | `0 0 360 72` | Dark Charcoal, `#161310`, Dark Glass navbars & footers | `frontend/src/assets/brand/` |
| `f2_lockup_light.svg` / `f1_lockup_light.svg` | `0 0 360 72` | Pure White (`#ffffff`) & Warm Parchment (`#fbf7ef`, `#efe6d5`) | `frontend/src/assets/brand/` |
| `f2_lockup_mono_dark.svg` / `f1_lockup_mono_dark.svg` | `0 0 360 72` | 1-color light ink (`#f5f0e8`) on dark backgrounds/photos | `frontend/src/assets/brand/` |
| `f2_lockup_mono_light.svg` / `f1_lockup_mono_light.svg` | `0 0 360 72` | 1-color dark ink (`#241c14`) on white/light backgrounds & print | `frontend/src/assets/brand/` |
| `f2_icon_dark.svg` / `f1_icon_dark.svg` | `0 0 64 64` | Compact transparent mark on dark surfaces | `frontend/src/assets/brand/` |
| `f2_icon_light.svg` / `f1_icon_light.svg` | `0 0 64 64` | Compact transparent mark on white & parchment surfaces | `frontend/src/assets/brand/` |
| `f2_icon_mono_dark.svg` / `f1_icon_mono_dark.svg` | `0 0 64 64` | 1-color light mark / watermark on dark surfaces | `frontend/src/assets/brand/` |
| `f2_icon_mono_light.svg` / `f1_icon_mono_light.svg` | `0 0 64 64` | 1-color dark mark / stamp on light surfaces | `frontend/src/assets/brand/` |
| `f2_favicon_adaptive.svg` / `f1_favicon_adaptive.svg` | `0 0 64 64` | Browser tab icon (`prefers-color-scheme: dark` aware) | `frontend/public/favicon.svg` (`f2`) |
| `f2_tile_dark.svg` / `f1_tile_dark.svg` | `0 0 64 64` | Dark rounded-square app/PWA/social avatar tile (`rx="14"`) | `frontend/public/` (or PNG export source) |
| `f2_tile_light.svg` / `f1_tile_light.svg` | `0 0 64 64` | Warm parchment rounded-square tile (`rx="14"`) for light cards/press | `frontend/public/` (or PNG export source) |
| `preview.html` | — | Visual proof sheet across 4 surfaces + transparency checker | Keep in `docs/brand_logo_assets/` |

---

## 3. Color & Contrast Reference

| Token | Dark Background (`#0d0b09` / `#161310`) | Light Background (`#ffffff` / `#fbf7ef`) | Mono Dark | Mono Light |
|---|---|---|---|---|
| **Ink (`V` & `VEGAN PLAYLIST`)** | `#f5f0e8` | `#241c14` | `#f5f0e8` | `#241c14` |
| **Ember (`▶` play arrow)** | `#e88c5a` | `#b84a22` | `#f5f0e8` | `#241c14` |
| **Moss (`F2` bevel tip)** | `#77b887` | `#2f6e40` *(rich forest green for WCAG AA contrast on white & cream)* | `#f5f0e8` | `#241c14` |
| **`THE` eyebrow** | `#f5f0e8` @ `46%` | `#241c14` @ `50%` | `#f5f0e8` @ `50%` | `#241c14` @ `50%` |
| **Circle ring (`r="25.5"`)** | `#f5f0e8` @ `30%` (`1.5px`) | `#241c14` @ `30%` (`1.5px`) | `#f5f0e8` @ `30%` (`1.5px`) | `#241c14` @ `30%` (`1.5px`) |
| **Favicon ring (`16px` adaptive)** | `#f5f0e8` @ `30%` (`1.5px`) | `#241c14` @ `30%` (`1.5px`) | — | — |
| **Tile background (`rx="14"`)** | `#161310` (border `#2c251e`) | `#fbf7ef` (border `#dfd3be`) | — | — |

---

## 4. Drop-In React Component (`frontend/src/components/BrandLogo.jsx`)

Use an inline React component when you want live theme switching, zero extra HTTP requests, and collision-free `<mask>` IDs via `React.useId()`:

```jsx
import { useId } from 'react';

const PLAY_D = 'M37.4 33.2 L48.4 39.3 L37.4 45.4 Z';
const F2_V_D = 'M16.1 18.5 H22.8 L28.6 37.8 L32.0 26.5 H38.4 L31.9 45.5 H25.3 Z';
const F2_MOSS_D = 'M32.7 24.3 H39.1 C40.5 20.8 41.6 18.0 42.4 15.6 C37.7 16.0 34.5 18.8 32.7 24.3 Z';
const F1_V_D = 'M16.1 18.5 H22.8 L28.6 37.8 L34.4 18.5 H41.1 L31.9 45.5 H25.3 Z';

const PALETTES = {
  dark: {
    ink: '#f5f0e8',
    ember: '#e88c5a',
    moss: '#77b887',
    theOpacity: 0.46,
    ringOpacity: 0.30,
  },
  light: {
    ink: '#241c14',
    ember: '#b84a22',
    moss: '#2f6e40',
    theOpacity: 0.50,
    ringOpacity: 0.30,
  },
  monoDark: {
    ink: '#f5f0e8',
    ember: '#f5f0e8',
    moss: '#f5f0e8',
    theOpacity: 0.50,
    ringOpacity: 0.30,
  },
  monoLight: {
    ink: '#241c14',
    ember: '#241c14',
    moss: '#241c14',
    theOpacity: 0.50,
    ringOpacity: 0.30,
  },
};

export function BrandLogo({
  variant = 'f2',          // 'f2' (default, Moss-Tip V) | 'f1' (Clean V)
  layout = 'lockup',       // 'lockup' (360×72) | 'icon' (64×64)
  surface = 'dark',        // 'dark' | 'light' | 'monoDark' | 'monoLight'
  ringWidth = 1.5,
  ringOpacity,
  className = '',
  title = 'The Vegan Playlist',
}) {
  const rawId = useId();
  const maskId = `vp-logo-cut-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const p = PALETTES[surface] || PALETTES.dark;
  const resolvedRingOpacity = ringOpacity ?? p.ringOpacity;

  const badge = (
    <>
      <circle
        cx="32"
        cy="32"
        r="25.5"
        fill="none"
        stroke={p.ink}
        strokeWidth={ringWidth}
        strokeOpacity={resolvedRingOpacity}
      />
      <g mask={`url(#${maskId})`}>
        <path d={variant === 'f2' ? F2_V_D : F1_V_D} fill={p.ink} />
        {variant === 'f2' && <path d={F2_MOSS_D} fill={p.moss} />}
      </g>
      <path
        d={PLAY_D}
        fill={p.ember}
        stroke={p.ember}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </>
  );

  const maskDef = (
    <defs>
      <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
        <rect x="0" y="0" width="64" height="64" fill="#ffffff" />
        <path
          d={PLAY_D}
          fill="#000000"
          stroke="#000000"
          strokeWidth="4.2"
          strokeLinejoin="round"
        />
      </mask>
    </defs>
  );

  if (layout === 'icon') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        className={className}
        role="img"
        aria-label={title}
      >
        <title>{title}</title>
        {maskDef}
        {badge}
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 360 72"
      className={className}
      role="img"
      aria-label={title}
    >
      <title>{title}</title>
      {maskDef}
      <g transform="translate(4, 4)">{badge}</g>
      <text
        x="82"
        y="29.5"
        fontFamily="'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace"
        fontSize="10.5"
        fontWeight="500"
        letterSpacing="0.24em"
        fill={p.ink}
        fillOpacity={p.theOpacity}
      >
        THE
      </text>
      <text
        x="81"
        y="52"
        fontFamily="'Manrope', 'Segoe UI', system-ui, -apple-system, sans-serif"
        fontSize="25"
        fontWeight="800"
        letterSpacing="0.02em"
        fill={p.ink}
      >
        VEGAN PLAYLIST
      </text>
    </svg>
  );
}

export default BrandLogo;
```

> **Navbar sizing recommendation:** Render `<BrandLogo />` at `height: 32px–36px; width: auto;` (`~160px–180px` wide) in the desktop navbar and `<BrandLogo layout="icon" />` at `32px` on compact mobile headers if horizontal space is tight.

---

## 5. Favicon, App Tile & Social Wiring (`frontend/index.html`)

Copy `docs/brand_logo_assets/f2_favicon_adaptive.svg` → `frontend/public/favicon.svg` (and optionally `f2_tile_dark.svg` / `f2_tile_light.svg` for app icons):

```html
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
```

- `f2_favicon_adaptive.svg` defaults to **light-background colors** (`#241c14` / `#b84a22` / `#2f6e40`) and automatically switches to **dark-background colors** (`#f5f0e8` / `#e88c5a` / `#77b887`) via `@media (prefers-color-scheme: dark)` in browsers that support dark-mode tab chrome.
- For **iOS Apple Touch Icon (`180×180`)**, **PWA icons (`192×192`, `512×512`)**, or **Open Graph / social avatars**, rasterize `f2_tile_dark.svg` (dark brand card) or `f2_tile_light.svg` (light parchment card) to PNG if your build requires raster fallbacks.

---

## 6. Usage Rules & Verification Checklist

- **Clear Space:** Maintain at least **`0.25×` the badge height** of unobstructed padding around the lockup or icon.
- **Minimum Sizes:** `16px × 16px` for icons/favicons; `140px` wide for the full horizontal lockup.
- **Surface Pairing:**
  - Dark UI (`#0d0b09`, `#161310`, dark glass) → `f2_*_dark.svg` (`surface="dark"`).
  - Pure white or warm parchment UI (`#ffffff`, `#fbf7ef`, `#efe6d5`) → `f2_*_light.svg` (`surface="light"`).
  - Busy photography / single-ink print → `f2_*_mono_dark.svg` or `f2_*_mono_light.svg`.
- **Never** distort aspect ratio, replace the `<mask>` cutout with a hardcoded background fill, or substitute an unapproved bright green for the Moss tip.
- **Zero Backend / Privacy Impact:** Pure static vector assets; `lyrics_privacy.test.js` and API routes are completely unaffected.
