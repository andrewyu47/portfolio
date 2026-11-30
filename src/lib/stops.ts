/**
 * The home page's two timelines, built from story.md and nothing else.
 *
 * - The rail (src/components/story/Rail.astro): every part of the page in the order you
 *   scroll it, named by its eyebrow, with its year where it has one. It sits at the right
 *   edge and glides you to any part.
 * - The whole timeline ("7b. The whole timeline" in story.md): the same stops, newest
 *   first, right after the side projects, over the world seen from high above. Each one
 *   links back up to its part.
 *
 * A stop names its part by the name story.md gives it ("Splunk"). TARGETS says which part
 * of the page that is. A name with no target fails the build, so story.md can't add a
 * stop that leads nowhere.
 */
import { section, type Section } from './story';

export type Stop = { id: string; when: string; name: string; line: string };
export type RailStop = { id: string; label: string; when?: string };

const TARGETS: Record<string, string> = {
  'UC Berkeley': 'roots',
  Workday: 'roots',
  Splunk: 'splunk',
  'The essay': 'essay',
  'The workshop': 'workshop',
  'The livestream': 'livestream',
  Pinecone: 'pinecone',
  'Claude Dojo': 'dojo',
  Salesforce: 'salesforce',
};

/** The part of story.md that each part of the page is made from. */
const PARTS: Record<string, string> = {
  dojo: '1. Claude Dojo',
  salesforce: '2. Salesforce',
  pinecone: '3. Pinecone',
  splunk: '4. Splunk',
  essay: '4b.',
  workshop: '5. The decision-making',
  livestream: '5b.',
  more: '6. More things',
  timeline: '7b. The whole timeline',
  roots: '7. Where I come from',
};

/** The whole timeline, newest first (as story.md lists it). */
export function wholeTimeline(): Stop[] {
  return section(PARTS.timeline).items.map((item) => {
    const [when, name, own] = item.split(' · ');
    const id = TARGETS[name];
    if (!when || !id) throw new Error(`story.md: the whole timeline has a stop no part of the page matches: "${item}"`);
    const line = own ?? section(PARTS[id]).title;
    if (!line) throw new Error(`story.md: the stop "${name}" needs its own words, since its part has no title`);
    return { id, when, name, line };
  });
}

const nameOf = (s: Section) => s.eyebrow ?? s.heading.replace(/^\d+b?\.\s*/, '');

/** The rail: every part of the page in scroll order, with the year of its earliest stop. */
export function railStops(): RailStop[] {
  const stops = wholeTimeline();
  // The whole timeline is not on the rail: it is the list itself (Andrew).
  return Object.entries(PARTS).filter(([id]) => id !== 'timeline').map(([id, start]) => ({
    id,
    label: nameOf(section(start)),
    // The year a part began: its oldest stop, which comes last in a newest-first list.
    when: [...stops].reverse().find((s) => s.id === id)?.when,
  }));
}
