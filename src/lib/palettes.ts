/**
 * The site's colors: one palette, black, teal, white and grey, in a light and a dark mode.
 * This file is the only place a color is chosen: Page.astro turns `css` into the page's
 * custom properties (applied before first paint), and the 3D world
 * (src/scripts/story/world.ts) reads `world` for its sky, fog, lights and materials, and
 * recolors itself live when the visitor switches mode.
 *
 * The teal is the one from the earlier lab-manual site (#0b5f69 on paper), with its bright
 * form made deeper and less milky on Nov 29 2026 at Andrew's request (#2cb8bd in the world,
 * #3fc6ca at night; a greener try was rolled back). The page's one idea stays: a white-grey paper page that tips back into a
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
        paper: '#f3f5f5', paper2: '#e4e9e9', ink: '#0d1314', ink2: '#525d5e', amberInk: '#0b5f69',
        dusk: '#0a1112', dusk2: '#132021', onDusk: '#eef2f2', mist: '#b6c3c3', amber: '#2cb8bd',
      },
      world: {
        day: false, skyTop: '#04080a', skyMid: '#0f1e1f', skyGlow: '#1d4547',
        hemiSky: '#b4cccc', hemiGround: '#0b1415', hemi: 1.6, sun: '#dff4f2', sunI: 1.4,
        seat: '#4b5a5c', lit: '#2cb8bd', litGlow: '#0b5f69', bar: '#8b9b9c', ghost: '#7fb0b4',
        gridA: '#2a3a3b', gridB: '#1c2829', stage: '#2a3a3c', floor: '#172829', post: '#060b0c',
        star: '#eef6f5', spark: '#7fd6d8', lamp: '#8fe4e6', beam: '#4fc6c9',
        page: '#f3f5f5', pageInk: '#0d1314', floorShade: 0.5,
      },
    },
    dark: {
      css: {
        paper: '#0e1617', paper2: '#172122', ink: '#e6eded', ink2: '#a2b0b0', amberInk: '#3fc6ca',
        dusk: '#060a0b', dusk2: '#0f1819', onDusk: '#e6eded', mist: '#a4b2b2', amber: '#3fc6ca',
      },
      world: {
        day: false, skyTop: '#020405', skyMid: '#0a1516', skyGlow: '#163536',
        hemiSky: '#8aa3a3', hemiGround: '#070d0e', hemi: 1.3, sun: '#c4e6e3', sunI: 1.1,
        seat: '#3a4849', lit: '#3fc6ca', litGlow: '#0b4f57', bar: '#6b7b7c', ghost: '#6f9ea2',
        gridA: '#1f2d2e', gridB: '#152021', stage: '#1e2c2e', floor: '#102021', post: '#040808',
        star: '#eef6f5', spark: '#7fd4d6', lamp: '#8fe2e4', beam: '#4cc2c6',
        page: '#dde4e4', pageInk: '#0e1617', floorShade: 0.62,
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
