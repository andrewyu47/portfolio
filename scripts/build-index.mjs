#!/usr/bin/env node
// Builds one machine-readable index of the whole portfolio from the same files the pages render from.
//
//   node scripts/build-index.mjs
//
// Reads   src/content/story.md (the home page's words, in order),
//         src/content/{work,lessons,writing}/*.mdx  and  src/data/{profile,timeline}.json
// Writes  src/data/generated/portfolio-index.json   (imported by the MCP endpoint)
//         public/llms.txt                           (short map of the site for language models)
//         public/llms-full.txt                      (the home page as plain text, then the longer notes)
//
// The site is one page now. Every URL written here is a place on it (https://andrewyu.app/#pinecone),
// taken from src/lib/old-urls.mjs, the same map the redirects use, so nothing points at a redirect.
//
// Runs before `astro build` and `astro dev` (see package.json), so the MCP server,
// llms.txt, and the pages can never disagree about a fact.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { OLD_URLS } from '../src/lib/old-urls.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://andrewyu.app';

const readJson = (rel, fallback) => {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
};

/** Split an MDX file into frontmatter data and body. */
function splitFrontmatter(source, file) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source);
  if (!m) throw new Error(`${file}: missing frontmatter`);
  return { data: parseYaml(m[1]) ?? {}, body: source.slice(m[0].length) };
}

/** Turn MDX into plain readable text: keep prose, headings, and list items; drop imports, JSX, and markup. */
export function mdxToText(body) {
  let out = body;
  // Fenced code blocks: keep the code, drop the fences.
  out = out.replace(/```[^\n]*\n([\s\S]*?)```/g, (_, code) => code.trimEnd() + '\n');
  out = out
    .split('\n')
    .filter((line) => !/^\s*(import|export)\s/.test(line))
    .join('\n');
  // JSX comments and self-closing components.
  out = out.replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
  out = out.replace(/<[A-Z][\w.]*\b[^>]*\/>/g, '');
  // Paired components and HTML tags: keep the children.
  out = out.replace(/<\/?[A-Za-z][\w.:-]*\b[^>]*>/g, '');
  // Markdown images, then links (keep the label).
  out = out.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
  out = out.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  // Emphasis and inline code markers.
  out = out
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/\*(?=\S)(.*?)(?<=\S)\*/g, '$1')
    // An underscore is emphasis only at the edges of a word. Inside one it is part of a
    // name, such as search_portfolio or stop_reason, and has to survive.
    .replace(/(?<![A-Za-z0-9_])_(?=\S)(.*?)(?<=\S)_(?![A-Za-z0-9_])/g, '$1')
    .replace(/`([^`]+)`/g, '$1');
  // Headings keep their text on their own line.
  out = out.replace(/^#{1,6}\s+/gm, '');
  // Leftover JSX expressions.
  out = out.replace(/\{[^{}\n]*\}/g, '');
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function readCollection(name, urlFor) {
  const dir = path.join(root, 'src/content', name);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.mdx'))
    .map((f) => {
      const slug = f.replace(/\.mdx$/, '');
      const { data, body } = splitFrontmatter(fs.readFileSync(path.join(dir, f), 'utf8'), `${name}/${f}`);
      return { slug, url: SITE + urlFor(slug, data), ...data, text: mdxToText(body) };
    })
    .filter((entry) => !entry.draft)
    .sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || String(a.title).localeCompare(String(b.title)));
}

const profile = readJson('src/data/profile.json', {});
const timeline = readJson('src/data/timeline.json', []);
/** Where an old page's content lives on the one-page site now. */
const place = (oldPath) => {
  const to = OLD_URLS[oldPath];
  if (!to) throw new Error(`src/lib/old-urls.mjs has no place for ${oldPath}`);
  return to;
};
const work = readCollection('work', (slug) => place(`/work/${slug}`));
const lessons = readCollection('lessons', (slug) => place(`/teaching/${slug}`));
const writing = readCollection('writing', (slug, d) => d.externalUrl ? '' : place(`/writing/${slug}`)).map((w) => ({
  ...w,
  url: w.externalUrl || w.url,
}));

// ---- story.md: the home page's sections, with the anchor each one lives at ----

const ANCHORS = { 'Opening': 'top', '1.': 'dojo', '2.': 'salesforce', '3.': 'pinecone', '4.': 'splunk', '4b.': 'essay', '5.': 'workshop', '5b.': 'livestream', '6.': 'more', '7.': 'roots', '7b.': 'timeline', '8.': 'end' };
const DIRECTIONS = [/^\(.*\)$/, /^Short cards, /, /^One short paragraph, /, /^Two short paragraphs, /, /^Links \(/, /^Stops \(/];
const story = fs
  .readFileSync(path.join(root, 'src/content/story.md'), 'utf8')
  .split(/^## /m)
  .slice(1)
  .map((chunk) => {
    const [heading, ...rest] = chunk.split('\n');
    const key = Object.keys(ANCHORS).find((k) => heading.startsWith(k));
    const s = { heading: heading.trim(), url: key ? `${SITE}/#${ANCHORS[key]}` : SITE, lines: [] };
    for (const raw of rest) {
      const l = raw.trim();
      if (!l || l === '---' || DIRECTIONS.some((re) => re.test(l))) continue;
      const field = /^(Eyebrow|Title):\s*(.+)$/.exec(l);
      if (field) s[field[1].toLowerCase()] = field[2];
      else if (!/^Media:/.test(l)) s.lines.push(l.replace(/^- /, '- '));
    }
    return s;
  })
  .filter((s) => s.heading !== 'Loading screen');

// The side-project cards' links, read from src/lib/cards.ts so an agent gets the same URL a
// visitor clicks. A card line may open with its year ("2026: ..."), kept as `year`.
const cardRules = [...fs.readFileSync(path.join(root, 'src/lib/cards.ts'), 'utf8').matchAll(/\{ starts: '((?:[^'\\]|\\.)*)', href: '([^']+)' \}/g)].map(
  (m) => ({ starts: m[1].replace(/\\'/g, "'"), href: m[2].startsWith('/') ? SITE + m[2] : m[2] }),
);
// The home page, section by section, for the MCP search (it is the newest telling of the work).
const home = story
  .filter((s) => s.title || s.lines.length)
  .map((s) => ({
    title: s.title ?? s.heading.replace(/^\d+\.\s*/, '').replace(/\s*\(.*\)$/, ''),
    url: s.url,
    text: s.lines.join('\n\n'),
    cards: s.url.endsWith('#more')
      ? s.lines
          .filter((l) => l.startsWith('- '))
          .map((l) => {
            const m = /^- (?:(\d{4}): )?(.*)$/.exec(l);
            const rule = cardRules.find((r) => m[2].startsWith(r.starts));
            return { year: m[1] ?? null, text: m[2], url: rule?.href ?? s.url };
          })
      : undefined,
  }));

const index = { site: SITE, profile, work, lessons, writing, timeline, home };

const outDir = path.join(root, 'src/data/generated');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'portfolio-index.json'), JSON.stringify(index, null, 2) + '\n');

// ---- llms.txt ---------------------------------------------------------------

const line = (title, url, note) => `- [${title}](${url})${note ? `: ${note}` : ''}`;
const llms = [
  `# ${profile.name ?? 'Andrew Yu'}`,
  '',
  `> ${profile.oneLine ?? ''}`.trimEnd(),
  '',
  profile.about ?? '',
  '',
  '## The home page, in order',
  ...story.filter((s) => s.title).map((s) => line(s.title, s.url, s.lines[0]?.replace(/^- /, ''))),
  line('Where I come from', `${SITE}/#roots`),
  '',
  '## Longer notes on the same work',
  ...work.map((w) => line(w.title, w.url, w.outcome)),
  ...lessons.map((l) => line(l.title, l.url, l.idea)),
  ...writing.map((w) => line(w.title, w.url, w.summary)),
  '',
  '## More',
  line('Resume', `${SITE}/resume`),
  line('MCP server', `${SITE}/mcp`, 'this portfolio as read-only tools for any MCP client'),
  line('Full text', `${SITE}/llms-full.txt`, 'every page as plain text'),
  '',
].join('\n');

const section = (heading, entries, render) =>
  entries.length ? [`# ${heading}`, '', ...entries.flatMap(render)] : [];

const full = [
  `# ${profile.name ?? 'Andrew Yu'}`,
  '',
  profile.oneLine ?? '',
  '',
  profile.about ?? '',
  '',
  '# The home page, in order',
  '',
  ...story.flatMap((s) => [
    `## ${s.title ?? s.heading.replace(/^\d+\.\s*/, '').replace(/\s*\(.*\)$/, '')}`,
    `URL: ${s.url}`,
    '',
    ...s.lines.flatMap((l) => [l, '']),
  ]),
  '# Longer notes',
  '',
  ...section('Work', work, (w) => [
    `## ${w.title}`,
    `URL: ${w.url}`,
    `Where: ${w.org}. Role: ${w.role}. When: ${w.period}.`,
    `Outcome: ${w.outcome}`,
    ...(w.metrics?.length ? [`Numbers: ${w.metrics.map((m) => `${m.value} ${m.label}`).join('; ')}`] : []),
    '',
    w.text,
    '',
  ]),
  ...section('Lessons', lessons, (l) => [`## ${l.title}`, `URL: ${l.url}`, `Idea: ${l.idea}`, '', l.text, '']),
  ...section('Writing', writing, (w) => [`## ${w.title}`, `URL: ${w.url}`, w.summary, '', w.text, '']),
  ...section('Timeline', timeline, (t) => [`- ${t.when}: ${t.title}${t.detail ? `. ${t.detail}` : ''}`]),
  '',
].join('\n');

fs.writeFileSync(path.join(root, 'public/llms.txt'), llms.replace(/\n{3,}/g, '\n\n'));
fs.writeFileSync(path.join(root, 'public/llms-full.txt'), full.replace(/\n{3,}/g, '\n\n'));

console.log(
  `portfolio index: ${work.length} work, ${lessons.length} lessons, ${writing.length} writing, ${timeline.length} timeline entries`,
);
