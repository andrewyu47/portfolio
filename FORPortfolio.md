# FOR Portfolio: how andrewyu.app works now

This used to be a lab manual: teal and pink ink, lots of pages, a page per project. It isn't anymore. The site is now one long page you scroll, and it tells your work in the order you'd tell it over coffee: Claude Dojo, Salesforce, Pinecone, Splunk, the Mental Models workshop, the other things you've built, where you come from, and a thank-you.

It starts out calm, like a normal portfolio (the warm, serif, editorial feel of anniekoo.com). Then it gets wild, the way "The Last Boring Slide" does: the page you've been reading tips over backwards and becomes the floor of a 3D room. At the end the paper flies back and the page goes flat again.

## The one rule: the words live in one file

Every sentence on the home page comes from `src/content/story.md`. The page reads that file at build time (`src/lib/story.ts` parses it) and puts each line where it belongs. Nobody types copy into the page code.

So if you want to change what the page says, edit `story.md` and nothing else. Keep the shapes it already uses:

- `## 1. Claude Dojo` starts a section. The number and name are how the page finds it.
- `Eyebrow:` is the small label above the big title. It also shows in the top right corner while you're in that section.
- `Title:` is the big sentence that stays pinned while the 3D scene plays.
- Plain paragraphs are the reading text.
- `Numbers: a · b · c` becomes the big amber figures (only Splunk has them now).
- `Media:` lines are the captions under the three videos.
- `Chart data` rows are the Pinecone chart. The bar whose label starts "one carefully" is the amber one.
- The `- ` lines under "More things I've built" are the cards. The first sentence of each card is set large.

The top of `story.md` has the house rules: short sentences, plain words, no em dashes, no lists of three for rhythm, no sales words, no new numbers. `node scripts/check-copy.mjs` catches the dashes and the banned words.

The same file also feeds `llms.txt`, `llms-full.txt` and the social card, so they can't drift from the page.

## How the scroll works

Three layers sit on top of each other:

1. **The 3D world** (`src/scripts/story/world.ts`). It's one three.js canvas fixed behind everything. There's one camera, and your scroll position moves it. The world isn't a set of separate slides. All the scenes sit in one big dusk landscape, close enough together that the next one is already in the fog while you're still looking at the last one:
   - **Dojo:** 103 chairs rise out of the paper floor, and about 70 of them light up.
   - **Salesforce:** the camera slides sideways. The pen writes pages out of its nib into an open paper box, which folds shut around them and lights up as the skill: docs and trusted knowledge going into the AI.
   - **Pinecone:** it pushes forward to bars rising to 11, 89, 18 and 4, with the large model's bars as glass behind them.
   - **Splunk:** it climbs to 64 small cubes, one per writer taught, that snap into a neat grid and turn teal as they settle.
   - **Workshop:** a compass rose drawn in light on the floor, 216 lights in rings around it lit by ripples from the pivot. The pen fades out as it nears the compass, so it never lies over the rose, and comes back at the pivot to launch out along the last branch to the side projects. The rose turns slowly with the scroll. (A lamp, then a crossroads, came first; Andrew chose the compass. For a while the pen itself was the needle, then a paper boat, then the rose drew into a needle of light; Andrew found all of it busy.)
   - **Side projects:** it slides sideways while paper drifts past.
2. **The page** (`src/pages/index.astro`). The text sections are see-through over the canvas. Each act has a tall "stage" where the title pins in place while its scene plays. Then the reading column scrolls up over the scene, with a dusk shade down the left so it stays readable.
3. **The glue** (`src/scripts/story/main.ts`). It runs the loading bar, smooth scrolling (Lenis), the fade-ins, and the sideways card rail. The cards rise and tilt as they travel, like paper in a draft. It measures where every section sits and hands that to the world, which turns scroll position into camera position.

### The signature move: the page tips over

When you reach the end of the opening, `main.ts` takes a picture of what's on screen: your words, the arched portrait, the dotted path and its amber dot. It draws that picture onto the 3D paper sheet (that's `paperPicture`). At that exact moment the real page hides its copy, and the sheet tips back on its bottom edge with your words still on it. It lands as the floor, its far edge fades into the dusk, and the chairs rise out of it.

At the end it runs backwards. A sheet with the same dotted path and dot flies in from the distance and fills the screen. Once it covers everything, the page lays down an identical flat copy, and "Where I come from" scrolls up on plain paper.

### The thread: what makes it one trip, and what it spells

The scenes used to be separate sets the camera flew between, and the page didn't feel continuous. "The Last Boring Slide", the reference video, flows because one object persists and turns into everything, and because at the end it zooms out to show the whole path.

So one teal thread (`world.ts`, "The thread") runs through every set, drawn by a fountain pen (for the English major; a pencil came first) whose nib sits on the line. It flies like a missile: it lies along the line it has just drawn, aimed from the point two and a half pen lengths back along the thread (on screen) to the nib, so the trail leaves its tail. It turns eased and never faster than about 150 degrees a second, because a quick missile spun at every kink and turnaround (Andrew: too much rotation). It first looked a step ahead of the nib, which on a branch is the way back out, so on the Salesforce cube it flipped; then it aimed at the next set, which pointed at the cube but left the line coming off the pen at an angle (Andrew asked for the missile). The thread is a dashed route, brightest just behind the pen. Between two sets the pen moves with the scroll but never leaves the screen or hides behind the reading column (`headAt()`); a test walks the whole page and checks it.

The sets stand on a tree's trunk and branches (`TW()` and the `T_*` points in `world.ts`), so the route the pen draws, in scroll order, grows it: an evergreen, one trunk rising from the Dojo with branches leaving it in turn, left and right (Salesforce, Pinecone, Splunk, the essay at their tips), the compass at the top, its rings of light making the crown, and the side projects out the last branch. The branches droop a little, so the pen goes out to a set and straight back to the trunk, and the trunk is always ahead of the camera. After them the camera climbs until the whole route is in view and the fog thins, so the reveal is that it was growing a tree all along. The pen is gone the moment the camera starts to rise, with no fade, so the reveal is just the tree. From up there the route is a dotted line (`dots` in world.ts): crisp dots a fixed distance apart, like the dotted path in the opening and the compass's dotted rings, so the tree reads as a route on a map. It used to be a solid glowing line, which Andrew found heavy. The tree grows away from the camera (-z), so most trips go forward, and the overview looks down the same way so it stands upright. (Before the tree it spelled "AY"; a knot, a star and loops came earlier.) Pointing at a stop in the list lights its set below. Then the paper flies back in, and the page ends flat. (A version where the paper carried the tree in ink was cut: in dark mode the paper is dark and it read as a stray frame, and Andrew found the whole timeline's view enough.)

The music follows the thread too (`src/scripts/sound.ts`, off until the speaker is pressed): soft plucks over each scene's chord, a little busier at each stop, the full run at the overview, and a chime at each new stop.

### Finding your way: the rail and the whole timeline

For a while there were two layouts: this story, and the same story laid sideways as a horizontal timeline. Andrew liked both, so they became one page (Nov 29 2026). The sideways version is in `_archive/2026-11-timeline/`, and `/timeline` and `/story` now redirect home.

- **The rail** (`src/components/story/Rail.astro`, behavior in `src/scripts/story/rail.ts`). It's a vertical line of dots at the right edge, clear of the reading column, one per part of the page, in the order you scroll them. The dot for the part you're in is amber, and the line fills down to it as you read. Hover or Tab onto it and the names and years appear on one small panel. Click a dot and the page glides there. It eases in and out and passes through the scenes in between, so it feels like travel, not a cut. On a phone or a touch screen it folds into a small Timeline button at the bottom right that opens the same list. It hides on the opening screen so the page still starts calm.
- **The hash follows you.** As you scroll, the URL changes to `#pinecone`, `#splunk` and so on, with `replaceState`, so Back still leaves the page and a copied link lands where you were.
- **The whole timeline** (`#timeline`, section "7b" in `story.md`). Near the end, after "Where I come from", every stop is laid out newest first (Salesforce July 2026 back to Berkeley 2014). Each row is a link back up to its part. The stops, their years and two short lines (Berkeley, Workday) live in `story.md` like every other word, and `src/lib/stops.ts` turns them into both lists. A stop that names a part the page doesn't have fails the build.
- **Project cards link out** where something public exists (`src/lib/cards.ts`): agent-docs-eval, the labs, DocOps Workbench, QuickRamp, Fold, and the agent-loop lesson at `/lesson/agent-loop`. The whole card is the link, with ↗ for outside sites (new tab) and → for the lesson. SAGE and the YouTube pipeline stay plain because nothing public is there to open.

## What happens on other devices

- **Reduced motion** (a system setting): no loading screen, no 3D, nothing animates. Every section shows on its own still ground of paper or dusk, with all the words, photos and videos in place.
- **No WebGL:** the same as reduced motion, except the gentle fade-ins and the card rail still run.
- **Phones:** the same scenes with fewer stars and pages, one card at a time with a peek of its neighbours on each side, and a solid backing behind the reading text.
- **Old links** (`/work/the-score-that-lied` and about 30 more) redirect to their spot on the home page, such as `/#pinecone`. The page waits until the 3D layout is final and then jumps there itself, because the browser's own jump would land in the wrong place. The full list is in `src/lib/old-urls.mjs`. The redirects, llms.txt and the MCP server all read that one file.

## The look, in one breath

One palette, black, teal, white and grey, with a light and a dark mode (the half-moon in the masthead; it follows the system until you choose). In light mode the paper is a white grey (`#F3F5F5`) with near-black ink, and the world is a black teal. The teal (`#0B5F69` on paper, a deeper, less milky `#2CB8BD` in the world, `#3FC6CA` at night) is the earlier lab-manual site's (a greener version was tried and rolled back), and it marks anything that stands for a person or a result: lit chairs, crowd lights, the key bar, links. The type is Literata, light and big for titles. Anybody, set wide, is the only other voice: small capitals for labels, and big and heavy for the name on the opening ("Andrew."), which replaced an italic serif on Nov 29 2026. Every page (home, /resume, /404, the unlisted /for/ pages) uses `src/styles/story.css`, so it all reads as one system. Colors live only in `src/lib/palettes.ts`. The five themes and the picker that came before (Nov 28 to 29) are in `_archive/2026-11-palettes/`.

## How to change things

- **Change a sentence:** edit `src/content/story.md`. That's it.
- **Add a card:** add a `- ` line under section 6 in `story.md`.
- **Reorder sections:** move them in `story.md`, then move the matching `<Act>` blocks in `index.astro`. Also move the scene's position in `world.ts` if you want the camera path to still make sense.
- **Tweak a 3D scene:** each scene is its own block in `world.ts`, marked with a `// ---------- Name ----------` comment. A scene's camera angles are set in `setLayout()` (the `station(...)` lines). How the scene animates as you scroll is in `frame()`.
- **Change pacing:** in `src/styles/home.css`, `.gl .act__stage` sets how long each title stays pinned, and `.gl .act__body` sets the gap after the reading text. `.gl .break` and `.gl .return` set how long the tip-over and the fly-back take.
- **New social card:** run `node scripts/make-og.mjs`. It uses the opening line from `story.md`.

## What not to break

- **Don't type copy into components.** If it's on the home page, it comes from `story.md`. The Playwright story test checks that every title appears, in order.
- **Keep the `.motion` and `.gl` gates.** Every animation hangs off those classes on `<html>`. That's what keeps reduced motion and no-WebGL complete and still.
- **Keep the section ids** (`dojo`, `salesforce`, `pinecone`, `splunk`, `essay`, `workshop`, `more`, `roots`, `timeline`, `end`). Redirects, the rail, llms.txt and the MCP server point at them.
- **The break overlaps the opening on purpose.** `main.ts` sets its overlap from the opening's last line, so the sheet stays flat until that line has scrolled up under the masthead, on any screen size. Earlier versions started the tip with the words still on screen (mid-screen, then a fifth of the way down), and Andrew read both as the page compressing too early.
- **People in photos:** Andrew, plus the Claude Dojo group photo he chose to add on Nov 29 2026 (in the Claude Dojo part, after "About 70 people came"). Don't add other people's faces without asking him. No email address anywhere.
- **Main is iCloud-synced:** build and test from `~/portfoliobuild/portfolio`, not from inside Main.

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

- **A 3D sheet tipping over looks like "a grey rectangle" until it carries the page.** Copying the real words and photo onto it is what makes it feel like the page itself is falling.
- **Empty sky between scenes reads as a cut.** Moving the sets closer, so the next one is already in the fog, made the camera moves feel like one trip.
- **During a fast scroll, a browser can show a frame it hasn't painted yet.** Over a dark scene that flashed paper. So the page's own background turns dusk whenever the masthead is over the dusk world.
- **A crossfade between paper and dusk is grey.** The masthead swaps its two backgrounds in one frame instead.
- **Glide with a number, not an element.** Lenis measures an element against its own record of the scroll, and on a touch screen that record drifted about 500px. Measuring the target in `main.ts` against `window.scrollY`, then passing the number, fixed it.
- **Two layouts of one story split attention.** A rail on the one page gave the timeline's best part, jumping anywhere by date, without a second design to keep in step.
- **Robot-sounding copy hides in labels.** One-word eyebrows like "Leading" and "Speaking", stat bars like "0 compliance incidents", and tidy morals at the ends of paragraphs. Plain names and the prose's own words fixed them.

## Loose ends

- `AGENTS.md`, `CLAUDE.md` and `README.md` still describe the old lab-manual site. Rewrite them before another agent works here, or it may "restore" the old design.
- `src/pages/404.astro` has two short lines that aren't in `story.md` ("Nothing is here." and a pointer home). Approve them or add a 404 section to `story.md`.
- The unlisted `/for/` page's evidence links still use old URLs. They redirect and land in the right place. Its labs links now point at the public repository (in `private/unlisted.json`), and the Vercel variable `UNLISTED_PAGES_B64` needs setting again from that file before the next deploy shows them.
- `/for/`'s portfolio answer still says the labs are "on the Teaching page", which is true on the live site (5d712bc) but not here. Change it when this branch ships.
- The old components, `global.css`, `tokens.css`, `Base.astro`, and the React and motion packages are unused but still installed. The old pages are in `_archive/2026-11-story/`.

### Each set becomes the next, and what each part means (Nov 29 to 30 2026)

Andrew's rule for the transitions: make it clear what each part does and how it flows. The pen is Andrew; the box is the AI.

- **Salesforce.** The pen writes pages out of its nib, each lifting in a small arc and settling flat in an open box (a cube's net, in paper). Then the box folds shut around them on six hinges, lid last, and lights up: docs and trusted knowledge going into an AI skill.
- **To Pinecone.** The lit box rides just behind the pen and lands as the 89% bar (the small model with one carefully written file), stretching up into it before the bar takes over. The bar for the condition chosen in the chart above eases to teal, swells a little and glows; the others dim, so pointing at a row plainly changes the bars.
- **To Splunk.** The bars break apart into 64 small cubes, one per writer Andrew taught, which fly behind the pen, scatter, then fall into a grid, turning teal as they settle.
- **The workshop is water.** Drops fall on the compass's pivot; each drop's ripple stops at a ring of the crowd and lights it (`RIPPLE_AT`, `ripples`, `drops`).

Cut along the way, because together they made the world busy (Andrew, Nov 30): the streams of light between sets (`carriers`, now hidden), the sparks into the skill, the bars toppling into sheets, Splunk's grid folding into a page, the pen as the compass needle, a paper boat, the rose drawing into a needle of light, a plain of thousands of seat lights after the Dojo, nine more rings of lights after the workshop, and the ink tree on the returning paper.

## Four things from the reference video (Nov 30 2026)

Andrew asked what else would mimic the reference video ("The Last Boring Slide", a three.js presentation) and said "build all". Four things it does that the site did not (the scale one, a plain of seat lights and more rings, was later cut as busy):

- **A world per beat.** Each act has its own light (`MOODS` and `applyMood` in world.ts), all within the one teal: the horizon glow brightens toward Pinecone and dims at Splunk, the fog thickens for the essay, the stars come out and a moon rises at the workshop, and the whole tree stands under a clear starry night. They blend as you scroll. A warm dawn and a rose dusk came first; the orange right after the opening read as a bug, so they went.
- **Film.** A soft bloom pass makes bright lights glow, and on a wide screen a bokeh pass softens what is away from the pen (`composer`). The glow is off while the screen is the page's paper, because the paper must match the CSS exactly. When frames run slow, soft focus goes first, then sharpness, then the glow (`degrade`).
- **Sound for each change.** With sound on, each change has a one-shot sound from the synth (`cue` in sound.ts): a paper fold when the skill box closes, a whoosh when the Pinecone bars break into cubes, a drip for each drop on the compass, and a low swell for the climb to the whole tree. The world asks for them through `onCue`, only when a change happens going forward, never on a jump.


## Later on Nov 30 2026

- **Salesforce framing.** The camera frames the skill box itself (it used to frame the set's middle, left of the box, so the box sat at the screen's edge). The open sheet is a little smaller so it stays clear of the title.
- **Splunk pages come from the bars.** The cubes went back to the plain grey pages Andrew liked. About a screen before Splunk's title, the Pinecone bars peel apart from the top into those pages (as many from each bar as its share of 11, 89, 18 and 4), the bars shortening as their pages lift off; the pages fly on behind the pen, scatter and fall into the grid. Timed from Splunk's own section (`tripInto`), because the Pinecone act's chart is still being read until then.
- **Palette.** Blue-teal and mint, black, white and grey, after a reference Andrew showed: a deep blue-teal sky, mint for what is lit (seats, bars, the skill, the thread), `#1f5a69` for the teal on paper (also on the other pages).
- **The tree points both ways.** Pointing at a set on the tree from high above lights it and marks its stop in the list; a click goes to that part (`pickStop` in world.ts, wired in main.ts). Pointing at a stop in the list already lit its set.
- **Day and night.** Everyone starts at night (dark mode), whatever their system setting; the toggle switches to day, and choosing day is remembered. Day is the reference video's bright look: a pale blue-teal sky over a mint-white haze, white paper and grey-teal pages, teal for what is lit, black type. By day lights cannot glow, so the glow shader draws them as small crisp dots, the bloom is off, there is no moon, the moods only tint the haze, and the compass's pale floor fades as the camera climbs (from above it was a white disc).
- **A traditional compass.** The rose was eight outlined kites crossing each other, and Andrew found it read like a pentagram. Now it is a compass rose as maps draw it: four long cardinal points and four short ones between, each split into a lighter and a darker half, north in the teal; a double outer ring with a tick every 5 degrees; N, E, S and W as small labels that always face the camera (the rose turns with the scroll, so letters lying flat came out sideways or upside down). The needle is back on the pivot: it points at the pen while the pen is in sight, then settles down the last branch, where the pen relaunches.
