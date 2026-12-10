# andrewyu.app

I'm Andrew Yu, and this is the source for my portfolio at [andrewyu.app](https://andrewyu.app).

I built the site like a lab manual. The home page opens with a one-question lab, while the featured lesson steps through a real agent run recorded from the Claude API. You can also use the site as an MCP server if you add `https://andrewyu.app/mcp` to an MCP client and ask it about my work.

## What is here

| Path | What it is |
| --- | --- |
| `src/pages/` | Pages. `mcp.ts` is the MCP endpoint. |
| `src/content/` | MDX files for case studies and lessons, plus other writing. |
| `src/components/explainer/` | The agent-loop figure. |
| `src/lib/portfolio-tools.mjs` | The three read-only tools shared by the MCP endpoint and the trace recorder. |
| `src/data/traces/` | Recorded Claude API requests and responses rendered by the agent lesson. |
| `scripts/` | Generators (index, portrait, textures, traces, resume PDF, social card) and checks (copy rules, links). |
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

I built this with Claude Code, starting by prototyping four design directions and judging them from screenshots. Agents working in parallel under one written brief built the winner. Every factual claim was checked against a source file before publishing, and the colophon on the site has the details.
