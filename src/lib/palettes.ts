/**
 * The site's colors: one palette, black, teal, white and grey, in a light and a dark mode.
 * This file is the only place a color is chosen: Page.astro turns `css` into the page's
 * custom properties (applied before first paint), and the 3D world
 * (src/scripts/story/world.ts) reads `world` for its sky, fog, lights and materials, and
 * recolors itself live when the visitor switches mode.
 *
 * Dec 16 2026, at Andrew's request: the site takes the look of his Limits of Language talk deck.
 * Night is the default: a blue-black world where warm gold stands for a person or a result
 * (lit seats, the key bar), under warm off-white type. Day is the plain white slide, with the
 * editor's selection blue. The teal palette (Nov 29 to Dec 16 2026) is kept in
 * _archive/2026-12-teal-palette/palettes-teal.ts.
 *
 * There used to be five themes with a picker (dusk, blue hour, morning, ink, vesper). Andrew
 * chose this one palette on Nov 29 2026; the five are kept in
 * _archive/2026-11-palettes/palettes-five-themes.ts.
 *
 * Token names keep their first meaning: `paper` and `ink` for the calm page, `dusk` and
 * `onDusk` for the world's ground and the type set over it, `amber` for the accent on the
 * world and `amberInk` for the accent on paper (both teal now).
 */

export type Mode = 'light' | 'dark';

export type PageColors = {
  paper: string;
  paper2: string;
  ink: string;
  ink2: string;
  amberInk: string;
  dusk: string;
  dusk2: string;
  onDusk: string;
  mist: string;
  amber: string;
};

export type WorldColors = {
  /** A daylight world: glows are painted (normal blending), no stars, a lighter floor. */
  day: boolean;
  skyTop: string;
  /** Horizon and fog. */
  skyMid: string;
  skyGlow: string;
  hemiSky: string;
  hemiGround: string;
  hemi: number;
  sun: string;
  sunI: number;
  /** Unlit seats, and the lit seats, the key bar, the skill and the lamp shade. */
  seat: string;
  lit: string;
  litGlow: string;
  bar: string;
  ghost: string;
  gridA: string;
  gridB: string;
  stage: string;
  floor: string;
  post: string;
  star: string;
  spark: string;
  lamp: string;
  beam: string;
  /** Pages in the world, and the ink on them (the essay's words). */
  page: string;
  pageInk: string;
  /** How far the paper floor darkens once it lands. */
  floorShade: number;
};

export type Variant = { css: PageColors; world: WorldColors };
export type Palette = { id: string; name: string; light: Variant; dark: Variant };

export const palettes: Palette[] = [
  {
    id: 'deck',
    name: 'Deck',
    light: {
      // Day: the plain white slide before it pulls back into the world. Near-white paper,
      // near-black type, the editor's selection blue for what is lit or chosen. Small blue
      // text uses a deeper blue (#1f4ae0) so it clears 4.5:1 on both papers; #2b5cff fell
      // just short on paper2 (Dec 16 2026).
      css: {
        paper: '#f7f7f5', paper2: '#ebebe8', ink: '#0f1115', ink2: '#5b606b', amberInk: '#1f4ae0',
        dusk: '#e9ecf2', dusk2: '#dde2ea', onDusk: '#0f1115', mist: '#4a505c', amber: '#2b5cff',
      },
      world: {
        day: true, skyTop: '#9fb7d9', skyMid: '#e6e9ef', skyGlow: '#ffffff',
        hemiSky: '#ffffff', hemiGround: '#a8b0bf', hemi: 1.9, sun: '#ffffff', sunI: 1.5,
        seat: '#c3c8d2', lit: '#2b5cff', litGlow: '#a9bcff', bar: '#cfd4dc', ghost: '#7f95c9',
        gridA: '#b9c0cc', gridB: '#cdd2db', stage: '#cfd4dc', floor: '#eceef2', post: '#98a0ae',
        star: '#ffffff', spark: '#2b5cff', lamp: '#2b5cff', beam: '#2b5cff',
        page: '#dfe3ea', pageInk: '#0f1115', floorShade: 0.9,
      },
    },
    dark: {
      // Night: the deck's stage. Blue-black sky, warm gold light for anything that stands
      // for a person or a result, warm off-white type.
      css: {
        paper: '#0a0b0f', paper2: '#14161c', ink: '#f3f1ec', ink2: '#a3a8b4', amberInk: '#ffc78f',
        dusk: '#05060a', dusk2: '#0e1018', onDusk: '#f3f1ec', mist: '#a3a8b4', amber: '#ffc27a',
      },
      world: {
        day: false, skyTop: '#020308', skyMid: '#0b0f1e', skyGlow: '#2a3560',
        hemiSky: '#9aa6c8', hemiGround: '#05060a', hemi: 1.3, sun: '#ffe2c0', sunI: 1.1,
        seat: '#3a3f4c', lit: '#ffc27a', litGlow: '#5a3a1a', bar: '#6f7482', ghost: '#8f9bc8',
        gridA: '#1c2133', gridB: '#131726', stage: '#1c2130', floor: '#0d1020', post: '#030407',
        star: '#f3f1ec', spark: '#ffc27a', lamp: '#ffd9a8', beam: '#ffc27a',
        page: '#e6e3dc', pageInk: '#0a0b0f', floorShade: 0.62,
      },
    },
  },
];

export const DEFAULT_PALETTE = 'deck';

export function variant(id: string, mode: Mode): Variant {
  const p = palettes.find((x) => x.id === id) ?? palettes[0];
  return p[mode];
}

/** The variant the page is showing now, from <html data-palette data-mode>. */
export function currentVariant(): Variant {
  const d = document.documentElement.dataset;
  return variant(d.palette || DEFAULT_PALETTE, d.mode === 'dark' ? 'dark' : 'light');
}

const kebab = (k: string) => k.replace(/([a-z])([0-9A-Z])/g, '$1-$2').toLowerCase();

/** One variant as custom properties: --paper, --paper-2, --amber-ink, --on-dusk, ... */
function props(v: Variant, mode: Mode) {
  const c = v.css;
  const lines = Object.entries(c).map(([k, val]) => `--${kebab(k)}:${val};`);
  // The hair of paper around a photo on the world: light on a night world, white by day.
  lines.push(`--frame:${v.world.day ? '#ffffff' : c.onDusk};`);
  // On a phone the title sits over the scene. A daylight world is as pale as the paper and
  // its seats and pages are dark, so the title's ground is deeper and runs further down,
  // and the reading column's ground is near solid.
  lines.push(v.world.day ? '--pin-a:94%;--pin-hold:44%;--pin-end:66%;--body-a:95%;' : '--pin-a:85%;--pin-hold:34%;--pin-end:56%;--body-a:82%;');
  lines.push(`color-scheme:${mode};`);
  return lines.join('');
}

/**
 * The stylesheet for every theme and mode. Without script the page follows the system
 * setting in the default theme; with script <html> carries data-palette and data-mode.
 */
export function paletteCss() {
  const def = palettes[0];
  const out = [
    `:root{${props(def.light, 'light')}}`,
    `@media (prefers-color-scheme: dark){:root:not([data-mode]){${props(def.dark, 'dark')}}}`,
  ];
  for (const p of palettes) {
    for (const mode of ['light', 'dark'] as Mode[]) {
      out.push(`html[data-palette="${p.id}"][data-mode="${mode}"]{${props(p[mode], mode)}}`);
    }
  }
  return out.join('\n');
}
