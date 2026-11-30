/**
 * Reads src/content/story.md, the only source of words for the home page, and hands
 * the page its sections as data. Nothing here writes copy: every string a visitor sees
 * on the home page is a line, or a piece of a line, of story.md.
 *
 * Lines that describe the page instead of speaking to the reader are dropped:
 * "(a thin progress bar, then the page)", "Short cards, one or two sentences each:",
 * "One short paragraph, no timeline grid:". Field lines are parsed:
 *   Eyebrow: / Title: / Numbers: a · b · c / Media: a · b · c / Chart data (...): - rows
 *   Links (...): a · b · c
 * "Stops (...):" introduces the whole timeline's list, read by src/lib/stops.ts.
 */
import fs from 'node:fs';
import path from 'node:path';

export type Section = {
  heading: string;
  eyebrow?: string;
  title?: string;
  paragraphs: string[];
  numbers: string[];
  media: string[];
  items: string[];
  chart?: { caption: string; series: { name: string; bars: { label: string; value: number }[] }[] };
  links: string[];
};

const DIRECTIONS = [/^\(.*\)$/, /^Short cards, /, /^One short paragraph, /, /^Two short paragraphs, /, /^Stops \(/];

function parse(md: string): Section[] {
  const chunks = md.split(/^## /m).slice(1);
  return chunks.map((chunk) => {
    const [headLine, ...rest] = chunk.split('\n');
    const s: Section = { heading: headLine.trim(), paragraphs: [], numbers: [], media: [], items: [], links: [] };
    let inChart = false;
    for (const raw of rest) {
      const line = raw.trim();
      if (!line || line === '---') continue;
      if (DIRECTIONS.some((re) => re.test(line))) continue;
      const field = /^(Eyebrow|Title|Numbers|Media):\s*(.+)$/.exec(line);
      if (field) {
        const [, key, value] = field;
        if (key === 'Eyebrow') s.eyebrow = value;
        else if (key === 'Title') s.title = value;
        else if (key === 'Numbers') s.numbers = value.split(' · ');
        else s.media = value.split(' · ');
        continue;
      }
      const chart = /^Chart data \((.+)\):$/.exec(line);
      if (chart) {
        s.chart = { caption: chart[1][0].toUpperCase() + chart[1].slice(1), series: [] };
        inChart = true;
        continue;
      }
      const links = /^Links \(.*\):\s*(.+)$/.exec(line);
      if (links) {
        s.links = links[1].split(' · ');
        continue;
      }
      if (line.startsWith('- ')) {
        const item = line.slice(2);
        if (inChart && s.chart) {
          const [name, data] = item.split(': ');
          const bars = data.split(' · ').map((part) => {
            const m = /^(.+) (\d+)%$/.exec(part);
            if (!m) throw new Error(`story.md: cannot read chart value "${part}"`);
            return { label: m[1], value: Number(m[2]) };
          });
          s.chart.series.push({ name, bars });
        } else s.items.push(item);
        continue;
      }
      s.paragraphs.push(line);
    }
    return s;
  });
}

const file = path.resolve(process.cwd(), 'src/content/story.md');
let cache: { stamp: number; sections: Section[] } | null = null;

/**
 * story.md's sections. A build reads the file once. The dev server checks the file's
 * modified time on every page render and parses it again only when it changed, so an
 * edit shows on the next reload (astro.config.mjs reloads the browser on save).
 */
export function getStory(): Section[] {
  if (cache && !import.meta.env.DEV) return cache.sections;
  const stamp = import.meta.env.DEV ? fs.statSync(file).mtimeMs : 0;
  if (!cache || cache.stamp !== stamp) cache = { stamp, sections: parse(fs.readFileSync(file, 'utf8')) };
  return cache.sections;
}

/** Find a section by the start of its heading, e.g. "1. Claude Dojo" or "Opening". */
export function section(start: string): Section {
  const s = getStory().find((x) => x.heading.startsWith(start));
  if (!s) throw new Error(`story.md has no section starting "${start}"`);
  return s;
}

/** Split a line in two at its first sentence end: the lead sentence and the rest. */
export function lead(text: string): [string, string] {
  const i = text.search(/\.\s/);
  if (i < 0) return [text, ''];
  return [text.slice(0, i + 1), text.slice(i + 2)];
}

/** Turn a number line like "about 70 at the intensive" into its parts, every word kept. */
export function figure(text: string): { pre: string; num: string; label: string } {
  const m = /^(\D*?)(\d[\d,.]*\+?%?)\s(.*)$/.exec(text);
  if (!m) return { pre: '', num: text, label: '' };
  return { pre: m[1].trim(), num: m[2], label: m[3] };
}

/** Pieces of a sentence with some phrases set as links, for rendering in order. */
export function linkify(text: string, links: { phrase: string; href: string }[]) {
  const out: { text: string; href?: string }[] = [];
  let rest = text;
  for (const l of links) {
    const i = rest.indexOf(l.phrase);
    if (i < 0) continue;
    if (i > 0) out.push({ text: rest.slice(0, i) });
    out.push({ text: l.phrase, href: l.href });
    rest = rest.slice(i + l.phrase.length);
  }
  if (rest) out.push({ text: rest });
  return out;
}
