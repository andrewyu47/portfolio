/**
 * The site's color themes, each in a light and a dark mode. This file is the only place a
 * color is chosen: Page.astro turns `css` into the page's custom properties (applied before
 * first paint), and the 3D world (src/scripts/story/world.ts) reads `world` for its sky,
 * fog, lights and materials, and recolors itself live when the visitor switches.
 *
 * Every theme keeps the page's one idea, a paper page that tips back into a lit world, and
 * changes what that paper and that world are made of:
 *
 *   dusk       linen paper, an indigo dusk, lamplight amber (the original)
 *   bluehour   cool fog paper, the blue after sunset, ice-white streetlights
 *   morning    bright paper, a pale morning sky, sunlight gold and garden green
 *   ink        pure white and black, one cobalt pen
 *   vesper     rose-grey paper, a wine-dark evening, rose lamps and pale candle flames
 *
 * Light mode keeps the paper light. Dark mode turns the paper dark too, and the world
 * goes to night. In light mode, morning and ink have a daylight world (`day: true`):
 * text over it is dark, and its glows are painted instead of added as light.
 *
 * Token names keep their first meaning: `paper` and `ink` for the calm page, `dusk` and
 * `onDusk` for the world's ground and the type set over it, `amber` for the accent on the
 * world, `amberInk` for the accent on paper.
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
    id: 'dusk',
    name: 'Dusk',
    light: {
      css: {
        paper: '#eee8dc', paper2: '#e3dccd', ink: '#221e2b', ink2: '#5e5866', amberInk: '#8a4f0f',
        dusk: '#15192f', dusk2: '#20264a', onDusk: '#f1ebdf', mist: '#c9c4d6', amber: '#e7a33e',
      },
      world: {
        day: false, skyTop: '#0c0f22', skyMid: '#1d2145', skyGlow: '#5b3f52',
        hemiSky: '#b9c4e4', hemiGround: '#1a1d38', hemi: 1.6, sun: '#ffd8a6', sunI: 1.6,
        seat: '#59608c', lit: '#e7a33e', litGlow: '#6b3c08', bar: '#8e93b8', ghost: '#9db8da',
        gridA: '#3a4070', gridB: '#2a2f58', stage: '#3a3f72', floor: '#2a2f5c', post: '#15182e',
        star: '#f4ead6', spark: '#f3d7a0', lamp: '#ffe3b0', beam: '#ffc46e',
        page: '#eee8dc', pageInk: '#221e2b', floorShade: 0.5,
      },
    },
    dark: {
      css: {
        paper: '#1a1722', paper2: '#24202e', ink: '#ede5d6', ink2: '#b3abba', amberInk: '#efb35a',
        dusk: '#0b0d1c', dusk2: '#161a36', onDusk: '#f1ebdf', mist: '#bdb8cc', amber: '#efb04e',
      },
      world: {
        day: false, skyTop: '#05060f', skyMid: '#121531', skyGlow: '#3f2a3e',
        hemiSky: '#8d98c0', hemiGround: '#0e1024', hemi: 1.3, sun: '#f5c993', sunI: 1.1,
        seat: '#454c78', lit: '#efb04e', litGlow: '#6b3c08', bar: '#6f7499', ghost: '#8098bb',
        gridA: '#2a2f58', gridB: '#1c2044', stage: '#2a2e58', floor: '#1a1e40', post: '#0a0c1c',
        star: '#f4ead6', spark: '#f3d7a0', lamp: '#ffe3b0', beam: '#ffc46e',
        page: '#e2dbcc', pageInk: '#1a1722', floorShade: 0.62,
      },
    },
  },
  {
    id: 'bluehour',
    name: 'Blue hour',
    light: {
      css: {
        paper: '#e7ebef', paper2: '#d8dfe6', ink: '#121c2a', ink2: '#4a5666', amberInk: '#1b5670',
        dusk: '#0d1e33', dusk2: '#163150', onDusk: '#eef3f7', mist: '#b9c8d8', amber: '#93d4e8',
      },
      world: {
        day: false, skyTop: '#071324', skyMid: '#173452', skyGlow: '#56709a',
        hemiSky: '#a9c3e0', hemiGround: '#0f2036', hemi: 1.6, sun: '#d2e4ff', sunI: 1.4,
        seat: '#4b6283', lit: '#a3e4f5', litGlow: '#1e5a6b', bar: '#7f93ad', ghost: '#c6d8ea',
        gridA: '#2c4a6a', gridB: '#1f3854', stage: '#2a4466', floor: '#183049', post: '#0a1626',
        star: '#e6f0ff', spark: '#c4ecf7', lamp: '#e8f8ff', beam: '#a8dcf0',
        page: '#e7ebef', pageInk: '#121c2a', floorShade: 0.5,
      },
    },
    dark: {
      css: {
        paper: '#0f1722', paper2: '#172231', ink: '#e3eaf1', ink2: '#a3b3c4', amberInk: '#8fd0e5',
        dusk: '#060e1a', dusk2: '#0f1d33', onDusk: '#e3eaf1', mist: '#a6b7c8', amber: '#8fd0e5',
      },
      world: {
        day: false, skyTop: '#030812', skyMid: '#0e2138', skyGlow: '#304a6b',
        hemiSky: '#7d97b6', hemiGround: '#08121f', hemi: 1.3, sun: '#b8d2f0', sunI: 1.1,
        seat: '#3a4f6c', lit: '#8fd0e5', litGlow: '#1b4a59', bar: '#62768f', ghost: '#a9c0d6',
        gridA: '#213a56', gridB: '#162a42', stage: '#20375a', floor: '#11233a', post: '#050c16',
        star: '#e6f0ff', spark: '#bfe6f3', lamp: '#e8f8ff', beam: '#a0d4ea',
        page: '#d6dee6', pageInk: '#0f1722', floorShade: 0.62,
      },
    },
  },
  {
    id: 'morning',
    name: 'Morning',
    light: {
      css: {
        paper: '#fbf9f4', paper2: '#efebe2', ink: '#1b2230', ink2: '#4e5767', amberInk: '#2d6541',
        dusk: '#dce8ef', dusk2: '#c8d9e4', onDusk: '#142030', mist: '#3b495a', amber: '#2a603d',
      },
      world: {
        day: true, skyTop: '#93bbd9', skyMid: '#dce8ef', skyGlow: '#fbe2b6',
        hemiSky: '#ffffff', hemiGround: '#a7b39c', hemi: 1.5, sun: '#fff1d6', sunI: 1.7,
        seat: '#b3c0cb', lit: '#f0b12a', litGlow: '#7a5200', bar: '#a1b0c0', ghost: '#4f7da3',
        gridA: '#93a9bb', gridB: '#b9c8d4', stage: '#b5c3ce', floor: '#cddae2', post: '#4f5b68',
        star: '#ffffff', spark: '#e69c12', lamp: '#f4c443', beam: '#ffe39a',
        page: '#ffffff', pageInk: '#1b2230', floorShade: 0.88,
      },
    },
    dark: {
      css: {
        paper: '#13181d', paper2: '#1c232a', ink: '#eef0ea', ink2: '#abb4af', amberInk: '#a2d5ab',
        dusk: '#0f1920', dusk2: '#1a2833', onDusk: '#eef0ea', mist: '#adb9c0', amber: '#f2c14e',
      },
      world: {
        day: false, skyTop: '#091117', skyMid: '#1b2b36', skyGlow: '#7a6141',
        hemiSky: '#a0b3be', hemiGround: '#10181e', hemi: 1.4, sun: '#ffe2a8', sunI: 1.3,
        seat: '#4f5f6a', lit: '#f2c14e', litGlow: '#6e4f06', bar: '#77878f', ghost: '#a2bac4',
        gridA: '#2c3d48', gridB: '#1f2d36', stage: '#2b3b46', floor: '#1a2832', post: '#0b1217',
        star: '#eef3f0', spark: '#f6dc94', lamp: '#fff0c4', beam: '#ffd77a',
        page: '#e9ece6', pageInk: '#13181d', floorShade: 0.6,
      },
    },
  },
  {
    id: 'ink',
    name: 'Ink',
    light: {
      css: {
        paper: '#ffffff', paper2: '#f1f1ef', ink: '#0b0b0c', ink2: '#3d3d40', amberInk: '#1b3ccf',
        dusk: '#f2f2ee', dusk2: '#e4e4df', onDusk: '#0b0b0c', mist: '#38383b', amber: '#1a37c2',
      },
      world: {
        day: true, skyTop: '#e4e4df', skyMid: '#f2f2ee', skyGlow: '#ffffff',
        hemiSky: '#ffffff', hemiGround: '#b9b9b3', hemi: 1.6, sun: '#ffffff', sunI: 1.4,
        seat: '#1c1c1f', lit: '#1d3fd6', litGlow: '#0b1d70', bar: '#1c1c1f', ghost: '#1c1c1f',
        gridA: '#bdbdb7', gridB: '#d9d9d4', stage: '#1c1c1f', floor: '#e2e2dd', post: '#0b0b0c',
        star: '#000000', spark: '#1d3fd6', lamp: '#1d3fd6', beam: '#8fa2f0',
        page: '#111113', pageInk: '#ffffff', floorShade: 0.9,
      },
    },
    dark: {
      css: {
        paper: '#0a0a0a', paper2: '#171717', ink: '#f5f5f2', ink2: '#c6c6c1', amberInk: '#a3b4ff',
        dusk: '#000000', dusk2: '#121212', onDusk: '#f5f5f2', mist: '#c6c6c1', amber: '#a3b4ff',
      },
      world: {
        day: false, skyTop: '#000000', skyMid: '#0b0b0b', skyGlow: '#1d1d1d',
        hemiSky: '#ffffff', hemiGround: '#111111', hemi: 1.5, sun: '#ffffff', sunI: 1.2,
        seat: '#d9d9d4', lit: '#8ea3ff', litGlow: '#22308a', bar: '#d9d9d4', ghost: '#e8e8e4',
        gridA: '#303030', gridB: '#1c1c1c', stage: '#d9d9d4', floor: '#101010', post: '#d9d9d4',
        star: '#ffffff', spark: '#a3b4ff', lamp: '#ffffff', beam: '#c8d2ff',
        page: '#f5f5f2', pageInk: '#0a0a0a', floorShade: 0.7,
      },
    },
  },
  {
    id: 'vesper',
    name: 'Vesper',
    light: {
      css: {
        paper: '#efe6ea', paper2: '#e4d8de', ink: '#26141f', ink2: '#634957', amberInk: '#7a2757',
        dusk: '#24101d', dusk2: '#361a2c', onDusk: '#f6e9e4', mist: '#d8c1ca', amber: '#f19cb4',
      },
      world: {
        day: false, skyTop: '#12060f', skyMid: '#3a1a2f', skyGlow: '#a2565a',
        hemiSky: '#e0b8c4', hemiGround: '#2a1022', hemi: 1.5, sun: '#ffcf9a', sunI: 1.6,
        seat: '#6e4560', lit: '#f19cb4', litGlow: '#6e2340', bar: '#a07e95', ghost: '#e7b8c8',
        gridA: '#4d2742', gridB: '#3a1d33', stage: '#4d2744', floor: '#331a2d', post: '#160810',
        star: '#fbe9df', spark: '#f2c98a', lamp: '#fff0d8', beam: '#f6b7c6',
        page: '#efe6ea', pageInk: '#26141f', floorShade: 0.52,
      },
    },
    dark: {
      css: {
        paper: '#1c1118', paper2: '#281923', ink: '#f2e6e3', ink2: '#c0aab4', amberInk: '#f1aed2',
        dusk: '#12070f', dusk2: '#22101c', onDusk: '#f2e6e3', mist: '#cbb3be', amber: '#ee94ae',
      },
      world: {
        day: false, skyTop: '#080307', skyMid: '#251020', skyGlow: '#6d3540',
        hemiSky: '#b993a2', hemiGround: '#1a0915', hemi: 1.3, sun: '#f5c48e', sunI: 1.2,
        seat: '#57364c', lit: '#ee94ae', litGlow: '#5e1d37', bar: '#84667a', ghost: '#d3a6b6',
        gridA: '#3b1d33', gridB: '#2b1426', stage: '#3b1d35', floor: '#240f1f', post: '#0d040a',
        star: '#fbe9df', spark: '#f2c98a', lamp: '#fff0d8', beam: '#f2adc0',
        page: '#e6dbe0', pageInk: '#1c1118', floorShade: 0.62,
      },
    },
  },
];

export const DEFAULT_PALETTE = 'dusk';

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
