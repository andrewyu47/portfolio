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
   - **Salesforce:** the camera slides sideways. Docs pages fan out and stream sparks into one small amber "skill" cube.
   - **Pinecone:** it pushes forward to bars rising to 11, 89, 18 and 4, with the large model's bars as glass behind them.
   - **Splunk:** it climbs to 64 scattered pages that snap into a neat grid.
   - **Workshop:** it drops down over 216 little lights facing one lamp on a small stage.
   - **Side projects:** it slides sideways while paper drifts past.
2. **The page** (`src/pages/index.astro`). The text sections are see-through over the canvas. Each act has a tall "stage" where the title pins in place while its scene plays. Then the reading column scrolls up over the scene, with a dusk shade down the left so it stays readable.
3. **The glue** (`src/scripts/story/main.ts`). It runs the loading bar, smooth scrolling (Lenis), the fade-ins, and the sideways card rail. The cards rise and tilt as they travel, like paper in a draft. It measures where every section sits and hands that to the world, which turns scroll position into camera position.

### The signature move: the page tips over

When you reach the end of the opening, `main.ts` takes a picture of what's on screen: your words, the arched portrait, the dotted path and its amber dot. It draws that picture onto the 3D paper sheet (that's `paperPicture`). At that exact moment the real page hides its copy, and the sheet tips back on its bottom edge with your words still on it. It lands as the floor, its far edge fades into the dusk, and the chairs rise out of it.

At the end it runs backwards. A sheet with the same dotted path and dot flies in from the distance and fills the screen. Once it covers everything, the page lays down an identical flat copy, and "Where I come from" scrolls up on plain paper.

## What happens on other devices

- **Reduced motion** (a system setting): no loading screen, no 3D, nothing animates. Every section shows on its own still ground of paper or dusk, with all the words, photos and videos in place.
- **No WebGL:** the same as reduced motion, except the gentle fade-ins and the card rail still run.
- **Phones:** the same scenes with fewer stars and pages, one card at a time with a peek of its neighbours on each side, and a solid backing behind the reading text.
- **Old links** (`/work/the-score-that-lied` and about 30 more) redirect to their spot on the home page, such as `/#pinecone`. The page waits until the 3D layout is final and then jumps there itself, because the browser's own jump would land in the wrong place. The full list is in `src/lib/old-urls.mjs`. The redirects, llms.txt and the MCP server all read that one file.

## The look, in one breath

Two grounds. Paper is `#EEE8DC` with ink `#221E2B`. Dusk is deep indigo (`#15192F`) with cream type. Lamplight amber `#E7A33E` is for anything that stands for a person or a result: lit chairs, crowd lights, the key bar. The type is Literata everywhere, light and big for titles. Anybody, set wide and small in capitals, is the only other voice, used for labels. Every page (home, /resume, /404, the unlisted /for/ pages) uses `src/styles/story.css`, so it all reads as one system.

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
- **Keep the section ids** (`dojo`, `salesforce`, `pinecone`, `splunk`, `workshop`, `more`, `roots`, `end`). Redirects, llms.txt and the MCP server point at them.
- **The break overlaps the opening on purpose** (`margin-top: -100vh`). That's what lets the sheet tip while your words are still on screen.
- **Never show anyone but Andrew,** and no email address anywhere.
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
- **Robot-sounding copy hides in labels.** One-word eyebrows like "Leading" and "Speaking", stat bars like "0 compliance incidents", and tidy morals at the ends of paragraphs. Plain names and the prose's own words fixed them.

## Loose ends

- `AGENTS.md`, `CLAUDE.md` and `README.md` still describe the old lab-manual site. Rewrite them before another agent works here, or it may "restore" the old design.
- `src/pages/404.astro` has two short lines that aren't in `story.md` ("Nothing is here." and a pointer home). Approve them or add a 404 section to `story.md`.
- The unlisted `/for/` page's evidence links still use old URLs (its data is in `private/`, which this pass didn't touch). They redirect and now land in the right place.
- The recorded Claude API traces in `src/data/traces/` aren't used on the page. The agent-loop lesson is only a card for now.
- The old components, `global.css`, `tokens.css`, `Base.astro`, and the React and motion packages are unused but still installed. The old pages are in `_archive/2026-11-story/`.
