# FOR Portfolio: andrewyu.app as a talk

## The one-sentence version

The home page is a presentation you drive by scrolling: it opens on the most boring slide in the world, pulls back to show that slide standing in a dusk landscape, and then walks through the work in thirteen 3D scenes, one beat per stretch of scroll, until it flies back into a plain Arial slide that says thanks.

It's built the way Andrew's Limits of Language talk deck is built (same type, same editor-chrome joke, same synthesized score, same habit of making every number a picture of itself), but where the deck is clicked through in a room, this one is scrolled through by someone deciding whether to hire you.

## What a visitor sees, in order

| # | Part | What the 3D does |
| --- | --- | --- |
| 00 | Hello | The loading slide ("Andrew Yu / An Overview", Arial, a progress bar) hands off to an identical slide in 3D. A blue selection box grabs it, a cursor drags its corner, and the camera pulls back: it's a little white card on two legs in a dusk desert. Its face turns over (the deck's checkerboard wipe) to a dull "about me" slide with the photo. Then "Hi! I'm *Andrew.*" rises. |
| 01 | Builder Signal | 595 points of light (issues) settle into 33 rings (blockers); exactly 34 fly into one that turns gold, and a selection box grabs it: AGENT MEMORY · 34 REPORTS. A memo and a starter; a 734-line column collapses to 38; the server blinks through a restart while the memory store stays lit. |
| 02 | Claude Dojo | A warm night hall with a tatami floor. 100 lights come on in a ripple. 49 lesson tiles rise as a staircase in one continuous belt gradient, white to black, beside a film strip of 46 frames. The group photo starts blank on an easel, a selection box grabs it, and it develops while 70 lights gather in front. 57 of them lift (all improved, with no invented individual scores) as a 40-tick dial fills from 15 to 30. Then a lit stage under the clip, and the 15 terms from the rap rolling like credits. |
| 03 | Salesforce | A constellation in a wire shell; a gold path hops node to node to an answer. The plugin as a hub (CLAUDE CODE, SKILLS, MCP SERVERS, OTHER PLUGINS), the same task run twice (WITH DOCS, WITHOUT DOCS) with no outcome drawn, then telemetry peeling into an atom and the guide landing: LIVE · TWO WEEKS IN. |
| 04 | Pinecone | Blue hour over dark water. Four platforms rise, one per setup, with the 15 tasks on each; the small model's bars rise as voxel columns to 11, 89, 18 and 4 percent on one scale from zero, and the 4 gets the selection box; then the large model's gold bars beside them. |
| 05 | Splunk | 60 lights, six of them closer (the team). They wander, four rails draw themselves (the four ground rules), the lights fall into lanes, and all 60 pass a gold ring (a person reviews every AI draft) into a 10 by 6 grid. None strays. |
| 06 | Essay | Borrowed from the Limits of Language deck, since this essay is that talk's seed: a blue path and an amber path meet in a flare (2022, twice); a small voxel island is flattened into two lines of letters, most of it lost; wordless chat bubbles stream under the 2012 line; the words come apart into drifting letters; and the mess settles into a column of text. |
| 07 | Workshop | Exactly 200 seats in eight raked arcs, lighting front to back, with the photo on an easel on the stage. Then the speaker's view: one gold light tries positions on a grid and settles on the strongest. |
| 08 | Livestream | A quiet night between the warm workshop and the cool side projects. A frame of the stream stands as a print on an easel in a dark field, lit by one warm lamp, and faint star trails grow around the pole through 225 degrees, because the sky turns 15 degrees an hour and the reading took 15 hours. A clock at the pole counts 00:00 to 15:00; Greek letters rise from the lamp toward it. |
| 09 | Side projects | A carousel of fourteen plain slide thumbnails turning in the dark, one per card. Point at a card and its slide turns to face you in selection blue. |
| 10 | The whole timeline | One road across dark country before dawn, laid out to scale: each stop stands at its date, so the gaps between posts are the gaps between years. Reading down the list walks the camera back along the road, and dawn comes up as you near 2014. |
| 11 | Where I come from | A spiral galaxy made of letters, Latin and Greek, turning slowly. On the second beat the same letters leave the spiral and build a tower, a campanile like Berkeley's, with a warm light in the belfry: words becoming something built. |
| 12 | The end | Dawn over the landscape and a slide on two legs that already says thanks. The camera flies into it until it fills the window, the world goes white, and the page is a plain slide again: Arial, blue underlined links, a page number in the corner. |

The page number in the bottom right counts beats like slides ("17 / 49"). **Play** (or the A key) makes the page present itself at reading pace, and **Overview** (or O) shows every part as a grid, the way a deck's slide sorter does. The arrow keys step one beat at a time. The speaker turns on the score, which is synthesized in code like the deck's: a pad for each scene, a soft tick on each beat, a whoosh between scenes.

## How it's put together

Think of it as a theater with thirteen sets and the scroll bar as the stage manager.

- **`src/content/story.md`** is still the only place words come from. `src/pages/index.astro` reads it (through `src/lib/story.ts`) and places each line into a section. A paragraph can be cut at a sentence so its halves land on different beats; the `cut()` helper fails the build if a cut would change a single word. Straight quotes become typographer's quotes on the way out, and nothing else changes.
- **Sections and beats.** Each part of the page is a `<section class="sc" data-scene="pinecone">`. Inside it, each block of words is a `.bt` with `data-b` (the beat it appears on), optional `data-to` (the last beat it stays for), and `data-pos` (where it sits: bottom left, top right, and so on). A section is as tall as its beats (`--beat-h`, about 90% of the window each), and its words are pinned over the world.
- **`src/scripts/talk/engine.js`** reads the scroll position each frame, works out which scene and beat the reader is on, and does three things: animates each beat from 0 to 1 over time (so a fast scroll still looks deliberate), lifts the beat's words into place one word at a time, and crossfades between scenes with a shader (wipe, iris, dissolve, dip to black). It also watches frame times and lowers the resolution if the machine is struggling.
- **`src/scripts/talk/scenes/`** holds one file per set. Each is a plain object: its look (background, bloom, vignette), its music, how it enters, its beats, and a `create()` that builds the 3D and returns an `update(s)` that poses it every frame. The header of `scenes/index.js` is the contract.
- **`src/scripts/talk/lib.js`** is the prop shop, mostly from the deck: sky domes that can be dusk or pencil on paper, terrain that can be lit or drawn as contours, water, stars, motes, tubes of light that draw themselves, a glyph atlas for fields of letters, photo prints, voxel boxes.
- **`src/scripts/talk/ui.js`** wires the keys, Play, Overview, the speaker, and one quiet courtesy: when a keyboard user tabs to a link in a later beat, the talk scrolls to that beat so the focused thing is actually on screen.

## Day and night

Night is the default for everyone. The half-moon switches to day, and day isn't a different palette: the world is redrawn on paper. Scenes with sky and terrain (the opener, the end, the timeline, Pinecone's sea) switch their shaders to pencil, with contour lines, cross-hatching and a sun drawn as a ring. Night scenes made of light are inverted by the final pass into ink on paper, so a galaxy of glowing letters becomes a galaxy of printed ones.

## Everyone else

- **Reduced motion** (a system setting): no loading slide and no pinned beats. The page flows like a normal page over a *still* world: each scene shown finished, its clock stopped, swapping as you scroll into its part.
- **WebGL without a GPU** (drawn in software, as in some VMs and remote desktops): the same flowing page over a still world, since the moving talk would crawl.
- **No WebGL or no script:** the same flowing page over plain grounds, with every photo and video player in place.
- **Phones:** the words sit low and full-width with a soft shade behind them, and every scene reframes its subject into the top half. Particle counts drop on phones and small machines; counts that are facts (595, 34, 734, 60) never do.
- **Old links** (`/work/the-score-that-lied` and about 30 more) redirect to their part of the page (`/#pinecone`), which skips the opener and lands there.

## Decisions worth knowing

- **Every drawn number is a fact from story.md.** 595 points, 33 rings, 34 gold, 734 lines, 38 kept, 49 lessons, 60 writers, the chart's eight bars at their true heights. Where story.md doesn't give a number, the scene draws no number: the 32 other blocker rings are empty rings, and the with-docs and without-docs runs show no outcome.
- **The selection box is the joke and the pointer.** It grabs the opening slide, and after that it only ever lands on the one thing that matters in a scene (the memory cluster, the 4% bar).
- **The ends mirror each other.** The talk starts as a slide that becomes a world and ends as a world that becomes a slide, so the plainest possible page is also the last word.

## Checking and changing it

```
node scripts/talk-shots.mjs --out /tmp/shots --scenes pinecone          # every beat, clock stepped
node scripts/talk-shots.mjs --out /tmp/shots --mobile --day             # phone, day mode
node scripts/talk-shots.mjs --out /tmp/shots --scenes opener --beats 0 --times 0.5,2,4,6
node scripts/talk-perf.mjs                                              # frame times, real loop
node scripts/make-og.mjs                                                # social card from the opener
npx playwright test                                                     # needs the dev server on :4321
```

- **Change a sentence:** edit `story.md`. If you add or remove a paragraph in a section, `index.astro` fails the build and tells you which section to update.
- **Tweak a scene:** open its file in `scenes/`. Every animation reads the beat's progress (`s.e(beat)`) or seconds since the beat began (`s.k(beat, from, to)`), never the wall clock, which is what lets the screenshot tool step through time exactly.
- **Add a beat:** add a `.bt` block in `index.astro` with the next `data-b`, raise the section's `--n`, and add an entry to the scene's `beats`.

## Bugs that taught something

- **Text that was there and wasn't.** The pinned words were set to `visibility: hidden` in CSS and "unhidden" by clearing the inline style, which simply fell back to the CSS. Nothing showed. An explicit `.is-on` rule fixed it.
- **A smudge before hello.** The opening block's dark backing showed four seconds before its words did, as a grey blob over the white slide. Blocks now fade in with their first words, and the backing became opt-in, since a dark wash over a bright dusk sky reads as dirt.
- **Parallel work, one dev server.** Four agents built scenes at once against one dev server, which reloads the page whenever anyone saves. Test runs flaked until everyone had finished. The screenshot tool and the live loop both now survive a scene that throws: it shows empty instead of stopping the page.
- **The click that missed.** Clicking a stop on the timeline did nothing. Pressing the mouse focused the link, a handler meant for keyboard users moved the page nine pixels to "bring the beat on screen", and by the time the button came up a gap between rows was under the pointer, so the click landed on the list. Focus from a pointer is now left alone.
- **Hidden means untabbable.** Parts not on screen were `visibility: hidden`, which also takes their links out of the tab order, so a keyboard user could never tab into the next part. They're now only see-through, and focusing a link in one brings its beat on screen.
- **No GPU, no talk.** The test browser drew WebGL in software at a few frames a second, and since one frame advances the talk's clock by at most a tenth of a second, everything ran in slow motion. Real visitors on a software renderer (some VMs and remote desktops) now get the flowing page over a still world, and the tests run in GPU-backed Chromium.
- **Twice the same picture.** Two scenes ended in a spiral of letters (the essay and "Where I come from"). The essay's letters now settle into a column of text, and the galaxy builds a tower.
- **No grain.** The deck's film grain (random noise redrawn every frame) came along at first; Andrew didn't like it, so it's gone, along with day mode's paper mottle. Grain had also been hiding banding in smooth dark skies, so the last pass adds a fixed dither of half a brightness step: it never moves and measures no noisier than no dither at all.
- **The loud night.** The first livestream scene filled the sky with bright trails over an electric blue no other scene used, with a hard black horizon and a busy screenshot on a desk outdoors. Andrew said it looked weird and didn't flow. It now uses the talk's deep navy, keeps the trails faint and gathered around the pole (away from the words), lets the hills dissolve into haze, and shows the frame as a lit print on an easel like the Dojo's and the workshop's. The frame's burned-in caption is cropped off.

## History

This is the fourth home page. The lab-manual site (teal and pink riso) gave way on Nov 29 2026 to one long scroll through a dusk world with a pen drawing a tree, which gave way on Dec 16 to a restyle in the deck's type and colors, which gave way the same day to this. Each earlier version is in `_archive/` (`2026-11-*`, `2026-12-deck-hybrid/`), including that era's FOR file.
