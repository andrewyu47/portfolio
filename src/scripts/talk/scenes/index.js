/**
 * Every scene of the talk, by the name a section gives in data-scene. The order on the page
 * is the order of the <section>s in src/pages/index.astro.
 *
 * Writing a scene. Export one object:
 *   id          the section's data-scene
 *   look        { bg, tone (0 flat to 1 filmic), exp, bloom: [strength, radius, threshold], grain, vig }
 *   music       a pad from audio.js MUSIC; enterWith: fade | wipe | iris | dip | flash | dissolve | zoom
 *   day         'ink' (the grade pass draws night as ink on paper) or 'pencil' (the scene redraws itself in setDay)
 *   beats       one { dur, delay, sfx, sfxo, music, hud, auto } per beat; the section's .bt blocks say which words show when
 *   create(ctx) builds once and returns { scene, camera, update(s), enter?(s), exit?(), resize?(view), setDay?(on) }
 * In update(s): s.beat is the current beat, s.e(i, a, b) eases beat i's progress, s.k(i, a, b)
 * eases between a and b seconds after beat i began, s.t is the scene clock, s.f the scroll
 * fraction through the section. ctx gives sel(), cursor(), tag(text, cls), sfx(name),
 * toScreen(), rectOf(), img(name), view, look (mutable), el (the section).
 * Numbers drawn in a scene come from story.md and nowhere else.
 */
import opener from './opener.js';
import recent from './recent.js';
import dojo from './dojo.js';
import salesforce from './salesforce.js';
import pinecone from './pinecone.js';
import splunk from './splunk.js';
import essay from './essay.js';
import workshop from './workshop.js';
import livestream from './livestream.js';
import more from './more.js';
import timeline from './timeline.js';
import roots from './roots.js';
import end from './end.js';

export const SCENES = { opener, recent, dojo, salesforce, pinecone, splunk, essay, workshop, livestream, more, timeline, roots, end };
