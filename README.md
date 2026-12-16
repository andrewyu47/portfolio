# andrewyu.app

I'm Andrew Yu, and this is the source for my portfolio at [andrewyu.app](https://andrewyu.app).

The home page is a talk you scroll through: it opens on a plain slide that pulls back into a 3D landscape, then each part of my work is its own three.js scene, with the words rising beat by beat and every number drawn to scale. It works the same way as my Limits of Language talk deck. Press Play to let it present itself. The featured lesson steps through a real agent run recorded from the Claude API, and you can also use the site as an MCP server: add `https://andrewyu.app/mcp` to an MCP client and ask it about my work.

## What is here

| Path | What it is |
| --- | --- |
| `src/pages/` | Pages. `index.astro` is the talk; `mcp.ts` is the MCP endpoint. |
| `src/content/story.md` | Every word on the home page, in order. |
| `src/scripts/talk/` | The talk's engine (scroll to beat, word reveal, transitions, score) and one file per scene in `scenes/`. |
| `src/content/` | MDX files for case studies and lessons, plus other writing. |
| `src/components/explainer/` | The agent-loop figure. |
| `src/lib/portfolio-tools.mjs` | The three read-only tools shared by the MCP endpoint and the trace recorder. |
| `src/data/traces/` | Recorded Claude API requests and responses rendered by the agent lesson. |
| `scripts/` | Generators (index, traces, resume PDF, social card), checks (copy rules, links), and the talk's screenshot and frame-time tools (`talk-shots.mjs`, `talk-perf.mjs`). |
| `tests/` | Browser checks for every page along with tests for the MCP endpoint. |

`FORPortfolio.md` explains how everything fits together and why. If you are working on the site, `AGENTS.md` holds the design and writing rules alongside the fact rules.

## Run it

You will need Node 24.

```sh
npm install
npm run dev          # http://localhost:4321
npm run build
npm run check:copy   # writing rules, after a build
npm run check:links  # links, after a build
npm test             # browser checks, against the running dev server
npm run test:mcp     # MCP endpoint tests, against the running dev server
```

Run this script if you want to record the agent traces again, which takes about six API requests.

```sh
node --env-file=<file with ANTHROPIC_API_KEY> scripts/record-traces.mjs
```

## How it was built

I built this with Claude Code. The talk is one engine and thirteen scenes; agents built scenes in parallel against one written scene contract, and every beat was screenshotted on a desktop, a phone, and in day mode and reviewed before it stayed. Every factual claim was checked against a source file before publishing.
