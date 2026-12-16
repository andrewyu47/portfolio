# FOR Portfolio: how andrewyu.app works now

This site used to look like a lab manual, with teal and pink ink and a separate page for every project. Now I've built it as a single long page you scroll through, walking through my work in the order I'd tell it over coffee: Claude Dojo, Salesforce, Pinecone, Splunk, the Mental Models workshop, the other things I've built, where I come from, and a thank-you.

It opens calmly like a normal portfolio, borrowing the warm serif editorial feel of anniekoo.com. Then it gets wild in the style of "The Last Boring Slide", where the page you're reading tips backward and becomes the floor of a 3D room. At the end, the paper flies back in and the page goes flat again.

## The one rule: the words live in one file

Every sentence on the home page comes from `src/content/story.md`. `src/lib/story.ts` parses that file at build time and puts each line where it belongs, so nobody types copy directly into the page code.

If you want to change what the page says, edit `story.md` and leave everything else alone. Keep the shapes it already uses:

- `## 1. Claude Dojo` starts a section, and the page finds it by that number and name.
- `Eyebrow:` is the small label above the big title, which also sits in the top right corner while you're in that section.
- `Title:` is the big sentence that stays pinned while the 3D scene plays.
- Plain paragraphs become the reading text.
- `Numbers: a · b · c` turns into the big amber figures (only Splunk has them right now).
- `Media:` lines are the captions under the three videos.
- `Chart data` rows build the Pinecone chart, and the bar whose label starts with "one carefully" gets the amber color.
- The `- ` lines under "More things I've built" make up the cards, with the first sentence of each card set large.

The top of `story.md` lays out the house rules: short sentences, plain words, no em dashes, no rhythmic lists of three, no sales words, and no new numbers. Running `node scripts/check-copy.mjs` catches any stray dashes or banned words.

That same file also feeds `llms.txt`, `llms-full.txt`, and the social card, so they never drift from the page.

## How the scroll works

Three layers sit on top of each other:

1. **The 3D world** (`src/scripts/story/world.ts`). One fixed three.js canvas sits behind everything, with a single camera moved by your scroll position. Instead of separate slides, all the scenes share one dusk landscape, close enough together that the next scene is already visible in the fog before you leave the current one:
   - **Dojo:** 103 chairs rise out of the paper floor, and about 70 of them light up.
   - **Salesforce:** the camera slides sideways while the pen writes pages out of its nib into an open paper box, which folds shut around them and lights up as the skill, showing docs and trusted knowledge going into the AI.
   - **Pinecone:** the camera pushes forward to bars rising to 11, 89, 18, and 4, with the large model's bars standing as glass behind them.
   - **Splunk:** it climbs to 64 small cubes, one per writer taught, which snap into a neat grid and turn teal as they settle.
   - **Workshop:** a compass rose is drawn in light on the floor, surrounded by 216 lights in rings that light up as ripples move out from the pivot. The pen fades out as it nears the compass so it never lies over the rose, then comes back at the pivot to launch down the last branch toward the side projects while the rose turns slowly with the scroll. (We tried a lamp and then a crossroads first, before I picked the compass. For a while the pen itself was the needle, then a paper boat, and then the rose drew into a needle of light, though I found all of that too busy.)
   - **Side projects:** the camera slides sideways while paper drifts past.
2. **The page** (`src/pages/index.astro`). Transparent text sections sit over the canvas. Each act starts with a tall "stage" that pins the title in place while its scene plays, followed by the reading column scrolling up with a dusk shade down the left to keep the type readable.
3. **The glue** (`src/scripts/story/main.ts`). This script handles the loading bar, smooth scrolling via Lenis, fade-ins, and the sideways card rail, where cards rise and tilt as they move like paper caught in a draft. It measures where every section sits and hands those numbers to the world, turning scroll position into camera position.

### The signature move: the page tips over

When you reach the end of the opening, `main.ts` takes a snapshot of what's on screen, including the words, the arched portrait, and the dotted path with its amber dot, and draws that onto the 3D paper sheet (`paperPicture`). Right then, the real page hides its copy while the 3D sheet tips backward on its bottom edge with the words still on it. It settles in as the floor, its far edge fading into the dusk just as the chairs rise out of it.

At the end, the whole trick runs in reverse. A sheet carrying that same dotted path and dot flies in from the distance to fill the screen, and once it covers everything, the page swaps in an identical flat copy so "Where I come from" scrolls up on plain paper.

### The thread: what makes it one trip, and what it spells

Early on, the scenes were separate sets the camera flew between, so the page felt choppy. Our reference video, "The Last Boring Slide", flows well because a single object stays with you, turns into everything else, and finally zooms out to show the whole path.

To get that continuity, one teal thread (`world.ts`, "The thread") runs through every set, drawn by a fountain pen (a nod to my English major, after we tried a pencil first) with its nib right on the line. The pen flies like a missile along the line it just drew, aimed from a point two and a half pen lengths back along the thread on screen to the nib so the trail leaves its tail. Its turns are eased and capped at about 150 degrees a second, because a faster missile spun wildly at every kink and turnaround, which I thought was too much rotation. At first it looked a step ahead of the nib, which flipped it backward on the Salesforce cube branch, and then we tried aiming it at the next set, which left the line coming off the pen at an awkward angle until I asked for the missile behavior. The thread itself is a dashed route, brightest right behind the pen. Between sets, the pen moves with your scroll without ever leaving the screen or hiding behind the reading column (`headAt()`), and an automated test walks the whole page to verify that.

The sets sit along the trunk and branches of a tree (`TW()` and the `T_*` points in `world.ts`), so the pen grows an evergreen as you scroll: one trunk rising from the Dojo with branches splitting left and right for Salesforce, Pinecone, Splunk, and the essay at their tips, the compass and its light rings forming the crown at the top, and the side projects sitting out on the last branch. Because the branches droop slightly, the pen travels out to a set and straight back to the trunk, keeping the trunk ahead of the camera. Past the sets, the camera climbs and the fog thins until you see the whole route was growing a tree the entire time, and the pen vanishes the instant the climb starts, with no fade, leaving just the tree. From up high, the route renders as crisp dots spaced a fixed distance apart (`dots` in world.ts), matching the opening's dotted path and the compass rings so it reads like a map route rather than the solid glowing line we had before, which I found too heavy. The tree grows away from the camera (-z) so most trips move forward and the final overview stands upright; before landing on the tree, we tried spelling "AY", along with a knot, a star, and loops. Pointing at any stop in the list lights up its set below, and then the paper flies back in to end the page flat. (We cut a version where the returning paper carried an ink drawing of the tree, since dark mode turned the paper dark and made it look like a stray frame, and I thought the full timeline view was plenty.)

The music follows the thread too (`src/scripts/sound.ts`, muted until you press the speaker), playing soft plucks over each scene's chord, picking up a little at each stop, playing the full run at the overview, and ringing a chime at every new stop.

### Finding your way: the rail and the whole timeline

For a while we had two separate layouts: this vertical story and the same story laid out sideways as a horizontal timeline. I liked both, so on Nov 29 2026 we merged them into one page, archived the sideways version in `_archive/2026-11-timeline/`, and pointed `/timeline` and `/story` back home.

- **The rail** (`src/components/story/Rail.astro`, behavior in `src/scripts/story/rail.ts`). A vertical line of dots sits along the right edge, clear of the reading column, with one dot for each part of the page in scroll order. Your current section's dot turns amber as the line fills down to it, and hovering or tabbing onto the rail brings up a small panel with the names and years. Clicking a dot glides you there smoothly through the scenes in between so it feels like travel instead of a hard cut. On phones and touch screens, the rail folds into a small Timeline button at the bottom right that opens the same list, and it stays hidden on the opening screen so the page starts calm.
- **The hash follows you.** Scrolling updates the URL to `#pinecone`, `#splunk`, and so on via `replaceState`, meaning the Back button still leaves the page while a copied link drops someone right where you were.
- **The whole timeline** (`#timeline`, section "7b" in `story.md`). Near the bottom, right after "Where I come from", every stop appears newest first, from Salesforce July 2026 back to Berkeley 2014, with each row linking up to its section. Those stops, their years, and two short lines for Berkeley and Workday live in `story.md` alongside the rest of the prose, and `src/lib/stops.ts` builds both lists while failing the build if a stop names a missing section.
- **Project cards link out** whenever something public exists (`src/lib/cards.ts`), covering agent-docs-eval, the labs, DocOps Workbench, QuickRamp, Fold, and the agent-loop lesson at `/lesson/agent-loop`. The whole card acts as the link, marked with ↗ to open outside sites in a new tab and → for the lesson, while SAGE and the YouTube pipeline stay plain text since neither has anything public to open.

## What happens on other devices

- **Reduced motion** (a system setting): skips the loading screen, turns off 3D, and stops all animation, placing every section on a still ground of paper or dusk with every word, photo, and video intact.
- **No WebGL:** matches reduced motion, except the gentle fade-ins and the card rail still work.
- **Phones:** runs the same scenes with fewer stars and pages, shows one card at a time with its neighbors peeking in on either side, and puts a solid backing behind the reading text.
- **Old links** (`/work/the-score-that-lied` and about 30 others) redirect to their matching spot on the home page, like `/#pinecone`. Instead of letting the browser jump early and miss the mark, the page waits until the 3D layout settles and then jumps itself, pulling from `src/lib/old-urls.mjs`, which feeds the redirects, llms.txt, and the MCP server.

## The look, in one breath

The site uses one palette of black, teal, white, and grey across light and dark modes, controlled by the half-moon in the masthead after defaulting to your system setting. Light mode pairs white-grey paper (`#F3F5F5`) and near-black ink with a black-teal world. We kept the teal from the old lab-manual site after trying and rolling back a greener shade (`#0B5F69` on paper, a deeper, less milky `#2CB8BD` in the world, and `#3FC6CA` at night), using it to mark people and results like lit chairs, crowd lights, the key bar, and links. Titles are set large and light in Literata, while wide Anybody handles everything else, from small-cap labels to the heavy "Andrew." on the opening that replaced an italic serif on Nov 29 2026. Every route (home, /resume, /404, and the unlisted /for/ pages) shares `src/styles/story.css` with all colors kept in `src/lib/palettes.ts`, while the five earlier themes and theme picker from Nov 28 to 29 sit in `_archive/2026-11-palettes/`.

## How to change things

- **Change a sentence:** edit `src/content/story.md`, and nothing else.
- **Add a card:** add a `- ` line under section 6 in `story.md`.
- **Reorder sections:** move them in `story.md`, move the matching `<Act>` blocks in `index.astro`, and update the scene's position in `world.ts` if you want the camera path to stay sensible.
- **Tweak a 3D scene:** find its block in `world.ts` under its `// ---------- Name ----------` comment, adjust camera angles in `setLayout()` via the `station(...)` lines, and edit scroll animations inside `frame()`.
- **Change pacing:** open `src/styles/home.css`, where `.gl .act__stage` sets how long titles stay pinned, `.gl .act__body` controls the gap after the reading text, and `.gl .break` plus `.gl .return` time the tip-over and fly-back.
- **New social card:** run `node scripts/make-og.mjs`, which pulls the opening line straight from `story.md`.

## What not to break

- **Don't type copy into components.** Home page words belong in `story.md`, and the Playwright story test checks that every title shows up in order.
- **Keep the `.motion` and `.gl` gates.** Every animation depends on those `<html>` classes, which is how reduced motion and no-WebGL stay complete and still.
- **Keep the section ids** (`dojo`, `salesforce`, `pinecone`, `splunk`, `essay`, `workshop`, `more`, `roots`, `timeline`, `end`), since redirects, the rail, llms.txt, and the MCP server all point to them.
- **The break overlaps the opening on purpose.** `main.ts` calculates that overlap from the opening's final line so the sheet stays flat on any screen size until the text scrolls under the masthead; earlier versions tipped at mid-screen or a fifth of the way down, which looked to me like the page was squishing too soon.
- **People in photos:** only me, plus the Claude Dojo group photo I added on Nov 29 2026 right after "About 70 people came". Never add anyone else's face without asking me first, and keep email addresses off the site completely.
- **Main is iCloud-synced:** always build and test out of `~/portfoliobuild/portfolio`, never inside Main.

## Checks to run before shipping

```
npm run build
npx tsc --noEmit
node scripts/check-copy.mjs
node scripts/check-links.mjs
npx playwright test                       # needs the dev server on :4321
MCP_URL=http://localhost:4321/mcp node --test tests/mcp.test.mjs
```

The Playwright suite also checks these:
- Old links land on the right section with motion on.
- The skip link moves keyboard focus.
- axe passes with the 3D world running.
- llms.txt never points at a redirect.

## Lessons from building it

- **A 3D sheet tipping over looks like "a grey rectangle" until it carries the page.** Copying the actual words and photo onto the mesh is what sells the illusion of the page falling away.
- **Empty sky between scenes reads as a cut.** Pulling the sets closer together so the next one already looms in the fog made the camera moves feel like a single trip.
- **During a fast scroll, a browser can show a frame it hasn't painted yet.** Over a dark scene that flashed white paper, so now the page background switches to dusk whenever the masthead sits over the dusk world.
- **A crossfade between paper and dusk is grey.** Swapping the masthead's two backgrounds in a single frame avoids that muddy middle state.
- **Glide with a number, not an element.** Lenis measures elements against its own internal scroll record, which drifted by about 500px on touch screens until we measured the target against `window.scrollY` in `main.ts` and passed the raw number.
- **Two layouts of one story split attention.** Putting a rail on the single page kept the best part of the timeline, jumping straight to any date, without maintaining a second layout.
- **Robot-sounding copy hides in labels.** One-word eyebrows like "Leading" and "Speaking", stat bars like "0 compliance incidents", and tidy morals tacked onto the ends of paragraphs all sounded stiff until we replaced them with plain names and words pulled from the prose.

## Loose ends

- `AGENTS.md`, `CLAUDE.md`, and `README.md` still describe the old lab-manual site, so rewrite them before letting another agent loose in here or it might try to "restore" the old design.
- `src/pages/404.astro` holds two short hardcoded lines ("Nothing is here." and a link home) that aren't in `story.md`; either sign off on them or give `story.md` a 404 section.
- Evidence links on the unlisted `/for/` page still use old URLs that rely on redirects, and while its labs links now point to the public repo in `private/unlisted.json`, Vercel's `UNLISTED_PAGES_B64` variable needs to be updated from that file before the next deploy will show them.
- The portfolio answer on `/for/` still says the labs live "on the Teaching page", which matches the live site (`5d712bc`) right now, so update that line when this branch ships.
- Unused old components, `global.css`, `tokens.css`, `Base.astro`, and the React and motion packages are still installed, while the retired pages sit in `_archive/2026-11-story/`.

### Each set becomes the next, and what each part means (Nov 29 to 30 2026)

My rule for the transitions was to make it obvious what each part does and how one flows into the next, with the pen standing in for me and the box standing in for the AI.

- **Salesforce.** Pages write out of the pen's nib, lifting in a small arc before settling flat inside an open paper cube net, which then folds shut on six hinges, lid last, and lights up to show docs and trusted knowledge becoming an AI skill.
- **To Pinecone.** That lit box rides right behind the pen and stretches up to become the 89% bar (the small model given one carefully written file), and whichever condition you pick in the chart above eases to teal, swells slightly, and glows while the other bars dim.
- **To Splunk.** Those bars break into 64 small cubes, one for each writer I taught, flying behind the pen before scattering and dropping into a neat teal grid.
- **The workshop is water.** Drops fall onto the compass pivot, sending out ripples that stop at each ring of the crowd to light it up (`RIPPLE_AT`, `ripples`, `drops`).

On Nov 30 I cut several pieces that made the world feel cluttered when combined: light streams between sets (`carriers`, now hidden), sparks flying into the skill, bars toppling into sheets, Splunk's grid folding up into a page, the pen acting as the compass needle, a paper boat, the rose drawing into a needle of light, a plain of thousands of seat lights past the Dojo, nine extra light rings past the workshop, and the ink tree on the returning paper.

## Four things from the reference video (Nov 30 2026)

When I asked what else would bring the site closer to our reference video ("The Last Boring Slide", a three.js presentation) and said "build all", we found four things it did that my site didn't, though we later cut the scale idea of thousands of seat lights and extra rings for being too busy:

- **A world per beat.** Every act gets its own lighting mood within the single teal palette (`MOODS` and `applyMood` in world.ts), blending as you scroll: horizon light brightens toward Pinecone and dims at Splunk, fog thickens around the essay, stars and a moon come out at the workshop, and a clear starry night backs the full tree. We tried a warm dawn and a rose dusk first, then scrapped them because the orange glow right after the opening looked like a rendering bug.
- **Film.** Bright lights get a soft bloom pass, while wide screens add a bokeh pass (`composer`) that softens anything far from the pen, though bloom stays off whenever the paper fills the screen so its color matches the CSS. If frame rates drop, `degrade` sheds soft focus first, sharpness second, and bloom last.
- **Sound for each change.** Turning sound on enables one-shot synth effects (`cue` in sound.ts) triggered via `onCue` only during normal forward scrolling, never on jumps: paper folding as the skill box shuts, a whoosh as the Pinecone bars shatter into cubes, a water drip for every drop hitting the compass, and a low swell as the camera climbs over the full tree.


## Later on Nov 30 2026

- **Salesforce framing.** Instead of centering on the middle of the set and leaving the box near the edge of the screen, the camera now frames the skill box directly, and the open paper sheet is slightly smaller so it clears the title.
- **Splunk pages come from the bars.** We swapped the cubes back to the plain grey pages I liked better: about one screen before Splunk's title, the Pinecone bars shorten from the top as pages peel off in proportion to 11, 89, 18, and 4, flying behind the pen before scattering into the grid, all timed from Splunk's section (`tripInto`) so the Pinecone chart stays intact while you're still reading it.
- **Palette.** Based on a reference image I shared, the palette shifted to blue-teal, mint, black, white, and grey, pairing a deep blue-teal sky with mint highlights on seats, bars, the skill, and the thread, plus `#1f5a69` for teal ink on paper across every page.
- **The tree points both ways.** Hovering over a set on the tree from the high overview now lights it up and highlights its timeline entry, and clicking jumps straight to that section (`pickStop` in world.ts, wired in main.ts), matching how hovering a list item already lit its 3D set.
- **Day and night.** The site now opens in dark mode for everyone regardless of system settings, while clicking the toggle switches to a remembered day mode modeled after the reference video's bright look: pale blue-teal sky, mint-white haze, white paper, grey-teal pages, teal highlights, and black type. Because lights can't glow against a bright sky, day mode swaps glow shaders for crisp dots, turns off bloom, hides the moon, limits moods to tinting the haze, and fades out the pale compass floor during the final climb so it doesn't sit there like a white disc.
- **A traditional compass.** Eight overlapping outlined kites made the old compass rose look too much like a pentagram to me, so now it's drawn like a classic map rose: four long cardinal points and four shorter intercardinal ones split into light and dark halves with north in teal, surrounded by a double ring ticked every 5 degrees and small N, E, S, and W labels that billboard toward the camera instead of turning upside down with the scroll. We also put the needle back on the pivot, where it tracks the pen while visible and then settles along the last branch where the pen relaunches.
