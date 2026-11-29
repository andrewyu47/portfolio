/**
 * The site's colors: one palette, black, teal, white and grey, in a light and a dark mode.
 * This file is the only place a color is chosen: Page.astro turns `css` into the page's
 * custom properties (applied before first paint), and the 3D world
 * (src/scripts/story/world.ts) reads `world` for its sky, fog, lights and materials, and
 * recolors itself live when the visitor switches mode.
 *
 * The teal started as the one from the earlier lab-manual site and was pushed greener on
 * Nov 29 2026 at Andrew's request (#086a55 on paper, #72d8b8 at night). The page's one idea stays: a white-grey paper page that tips back into a
 * black-teal world, where teal stands for a person or a result (lit seats, the key bar).
 * Light mode keeps the paper light; dark mode turns the paper near-black too.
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
    id: 'teal',
    name: 'Teal',
    light: {
      css: {
        paper: '#f3f5f4', paper2: '#e4e9e7', ink: '#0d1312', ink2: '#525d5a', amberInk: '#086a55',
        dusk: '#0a1211', dusk2: '#13211d', onDusk: '#eef2f0', mist: '#b6c4bf', amber: '#5fd1ae',
      },
      world: {
        day: false, skyTop: '#040908', skyMid: '#0f1f1b', skyGlow: '#1d4a3d',
        hemiSky: '#b4ccc4', hemiGround: '#0b1513', hemi: 1.6, sun: '#dff4ec', sunI: 1.4,
        seat: '#4b5a57', lit: '#5fd1ae', litGlow: '#086a55', bar: '#8b9b97', ghost: '#bcd4cc',
        gridA: '#2a3b36', gridB: '#1c2925', stage: '#2a3b37', floor: '#172924', post: '#060c0a',
        star: '#eef6f3', spark: '#bfeedc', lamp: '#e9fbf4', beam: '#8fe0c6',
        page: '#f3f5f4', pageInk: '#0d1312', floorShade: 0.5,
      },
    },
    dark: {
      css: {
        paper: '#0e1614', paper2: '#17221f', ink: '#e6edea', ink2: '#a2b0ab', amberInk: '#72d8b8',
        dusk: '#060b0a', dusk2: '#0f1916', onDusk: '#e6edea', mist: '#a4b2ad', amber: '#72d8b8',
      },
      world: {
        day: false, skyTop: '#020504', skyMid: '#0a1613', skyGlow: '#163a2f',
        hemiSky: '#8aa39b', hemiGround: '#070e0c', hemi: 1.3, sun: '#c4e6da', sunI: 1.1,
        seat: '#3a4845', lit: '#72d8b8', litGlow: '#0a5446', bar: '#6b7b77', ghost: '#a0bcb3',
        gridA: '#1f2e2a', gridB: '#15211d', stage: '#1e2d29', floor: '#10211c', post: '#040807',
        star: '#eef6f3', spark: '#b6e8d6', lamp: '#e9fbf4', beam: '#86dbc0',
        page: '#dde4e1', pageInk: '#0e1614', floorShade: 0.62,
      },
    },
  },
];

export const DEFAULT_PALETTE = 'teal';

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
