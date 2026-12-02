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
 * blue-teal and black world (Andrew's reference, Nov 30 2026: a deep blue-teal, the mint of
 * a wave, black, white and grey), where teal stands for a person or a result (lit seats, the key bar).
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
      // Day: the world in daylight, like the reference video's bright beats. A pale blue-teal
      // sky over a mint-white haze, white paper and grey-teal pages, teal for what is lit, and
      // black type over it all.
      css: {
        paper: '#f2ede3', paper2: '#e4dac7', ink: '#0b0d0e', ink2: '#555d5f', amberInk: '#1f5a69',
        dusk: '#dcebe8', dusk2: '#cfe2de', onDusk: '#0b1417', mist: '#3a4a4d', amber: '#1f5a69',
      },
      world: {
        day: true, skyTop: '#8dbcc4', skyMid: '#d6e8e4', skyGlow: '#eef7f4',
        hemiSky: '#ffffff', hemiGround: '#8fb3b0', hemi: 1.9, sun: '#ffffff', sunI: 1.5,
        seat: '#b9c8c7', lit: '#2a8a83', litGlow: '#9fdcc3', bar: '#c9d5d4', ghost: '#6fa8a1',
        gridA: '#a9c1bd', gridB: '#bfd3cf', stage: '#c4d4d1', floor: '#e1ecea', post: '#8fa8a6',
        star: '#ffffff', spark: '#2a8a83', lamp: '#2a8a83', beam: '#2a8a83',
        page: '#c9d8d5', pageInk: '#0b0d0e', floorShade: 0.9,
      },
    },
    dark: {
      css: {
        paper: '#0d171b', paper2: '#162329', ink: '#e8efed', ink2: '#a3b1b0', amberInk: '#8fd3ba',
        dusk: '#050b0e', dusk2: '#0d1b21', onDusk: '#e8efed', mist: '#a3b3b3', amber: '#8fd3ba',
      },
      world: {
        day: false, skyTop: '#02070a', skyMid: '#081a22', skyGlow: '#1f525c',
        hemiSky: '#8fa9a8', hemiGround: '#060d10', hemi: 1.3, sun: '#c9e8e1', sunI: 1.1,
        seat: '#39474a', lit: '#6fbfa9', litGlow: '#1a4c58', bar: '#6c7a7c', ghost: '#78aaa3',
        gridA: '#1c2d33', gridB: '#132126', stage: '#1c2c31', floor: '#0e1d23', post: '#030607',
        star: '#eef6f4', spark: '#8fd3ba', lamp: '#aee0cc', beam: '#6fbfa9',
        page: '#dfe6e5', pageInk: '#0d171b', floorShade: 0.62,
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
