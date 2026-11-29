/**
 * Build-time helpers for the timeline page (src/pages/timeline.astro). They only cut
 * story.md's lines into pieces; they never write a word of their own.
 */

import { getStory, type Section } from '../../lib/story';

/**
 * Find a story.md section by a phrase in its heading, ignoring its number, so the timeline
 * keeps working when the home page reorders its sections ("4b." can become "3b.").
 */
export function part(phrase: string): Section {
  const want = phrase.toLowerCase();
  const s = getStory().find((x) => x.heading.replace(/^[\dA-Za-z]{1,3}\.\s+/, '').toLowerCase().startsWith(want));
  if (!s) throw new Error(`story.md has no section called "${phrase}"`);
  return s;
}

/**
 * Split paragraphs into columns for the sideways track: paragraphs stay whole and in
 * order, and a column takes paragraphs until the next one would push it past `budget`
 * characters. A paragraph longer than the budget gets a column to itself.
 */
export function columns(paragraphs: string[], budget = 560): string[][] {
  const out: string[][] = [];
  let col: string[] = [];
  let size = 0;
  for (const p of paragraphs) {
    if (col.length && size + p.length > budget) {
      out.push(col);
      col = [];
      size = 0;
    }
    col.push(p);
    size += p.length;
  }
  if (col.length) out.push(col);
  return out;
}

/**
 * "Where I come from" is one running sentence through the years. The timeline sets it
 * down a piece at a time, each piece at its own stop:
 *   0 the Berkeley sentence, 1 Workday, 2 Splunk, 3 Pinecone, 4 Salesforce, 5 the closing thought.
 */
export function thread(text: string): string[] {
  const parts = text.split(/(?<=[,.])\s+/);
  if (parts.length !== 6) throw new Error(`story.md "Where I come from" no longer splits into its six pieces (got ${parts.length})`);
  return parts;
}

/** Pair up cards, two to a column. */
export function pairs<T>(items: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += 2) out.push(items.slice(i, i + 2));
  return out;
}
