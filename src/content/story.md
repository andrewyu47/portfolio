# The words on the home page, in order

This file is the only source of copy for the new one-page portfolio. Use it word for word.
Rules for anyone editing it: write like Andrew talking to a friend who asked "so what do you do?"
Use short sentences and plain words. Leave out em dashes and sales words, and avoid lists of three for rhythm.
Every number here is checked, so do not add new ones.

---

## Loading screen

Andrew Yu
(a thin progress bar, then the page)

---

## Opening (calm, a normal portfolio)

Hi! I'm Andrew.

I teach people how to build with AI and write the docs they learn from.

Right now I work at Salesforce as a Lead Technical Writer in AI Developer Experience. I'm also Director of AI Enablement at Claude Dojo, a nonprofit that teaches people to use Claude Code.

Below is some of the work I've done and a few other things I spend time on. The buttons at the top right switch to day mode or turn on sound.

---

## 0. Recent project

Eyebrow: Recent project
Title: I market to builders by building.

Builder Signal is an agent I built on Google Cloud to read where builders get stuck on Google's agent tools. It ships a code sample for what builders can do today, and it writes up what only the product team can fix in a memo.

On its first run, it read 595 GitHub issues and found 33 blockers. Agent memory was the top one, with 34 reports. Most of those are bugs for Google's engineers, so they went in the memo. For builders, it wrote a starter that keeps memory outside the server. The first draft ran to 734 lines and used an old version of the kit, so I grounded the agent in one page of current facts. The next draft was 38 lines, and its memory survives a server restart.

Media: the demo video, from the first real run

Links (recent): See the code on GitHub

---

## 1. Claude Dojo

Eyebrow: Claude Dojo
Title: I've taught 100+ people to build with Claude Code.

Alongside the other instructors, I teach Claude Code to people who may never have opened a terminal. Our community is on Skool.

I co-wrote the course, which runs through 49 lessons and 46 short videos organized like martial arts belts so you can see your progress.

In July 2026, we ran a two-day, in-person intensive for 70+ people returning to the job market after a year of foreign missions. They came to get set up and start building with Claude.

Many in the room were developers, though some worked in finance or outside tech altogether. We walked through what had changed in AI and what is possible with it now. Everyone rated themselves on eight Claude skills before and after, and all 57 people who answered both times improved, with the average score doubling from 15 to 30 out of 40.

I led two of the sessions, starting with one on Claude Skills, which are small packets of instructions that Claude follows. I showed the skill I use to tailor my resume, and the people who were job hunting built their own. My second session kicked off the final project, where everyone builds a small tool showing they can do the work before they get the job they want.

I also wrote a rap with Claude about the 15 Claude Code terms worth remembering, and it got the right reactions from the crowd.

Media: the 55-second clip of me opening the final project · Rap of 15 Claude Terms · The full 2:54 walkthrough of how I made the rap

---

## 2. Salesforce

Eyebrow: Salesforce
Title: Helping AI agents answer developers well.

At Salesforce, I'm on a Tiger Team figuring out what our work looks like now with AI. We write starter code and examples, and we put together demos showing developers real use cases. Alongside that, we build evals for agent skills.

I work on the Salesforce Development Plugin for Claude Code, which calls skills and relevant MCP servers and suggests other plugins that help a Salesforce developer. I also build evals to test an agent under different conditions, like running a real task with the docs and again without them, since unchanged results mean the docs aren't helping.

I keep an eye on what builders are doing in practice, too. During the plugin's first weeks, skill-call telemetry showed developers trying to build React apps. After I made the case to the team and wrote the guide, Build an Internal React App went live two weeks in.

---

## 3. Pinecone

Eyebrow: Pinecone
Title: Testing whether docs actually help.

Before Salesforce I was a contract technical writer at Pinecone. Some industry scores claim to show how readable your docs are to an agent, so I wanted to test whether the docs help an agent at all.

I gave coding agents 15 real developer tasks under four setups: no docs, one carefully written docs file, browsing the live docs, and reading the docs through MCP.

With no docs, the small model finished 11% of the tasks, compared to 89% with the docs file and 18% browsing the live docs. Through MCP it dropped to 4%, worse than having no docs at all, because it kept hallucinating and timed out.

I rebuilt that test as agent-docs-eval and made it public so anyone can run it on their own docs.

Chart data (share of tasks finished):
- Small model: no docs 11% · one carefully written file 89% · browsing the live docs 18% · through MCP 4%
- Large model: no docs 84% · one carefully written file 100% · browsing the live docs 84% · through MCP 51%

---

## 4. Splunk

Eyebrow: Splunk
Title: Getting 60+ writers onto AI safely.

I spent more than five years at Splunk, first as a Senior Staff Technical Writer and later managing a team of six writers.

Once generative AI arrived, people were already using it in their own ways, so I started a small group in Splunk's Information Experience team called the IX AI Council to set some ground rules. We picked approved tools and wrote a data policy, then built a shared prompt library and agreed that a person would review every AI draft.

From there, I trained more than 60 technical writers. During the trial, we shipped docs about 25% faster with zero legal or compliance problems.

Numbers: 60+ writers taught · 25% faster to ship · 0 legal or compliance problems

---

## 4b. An essay on why AI makes things up

Eyebrow: Writing
Title: LeCun, C.S. Lewis, and the limits of language.

In 2022, I gave a lightning talk at Splunk titled "The Limitations of Language." Later on, I found out Yann LeCun and Jacob Browning had published nearly the same argument about AI a few months before my talk.

Their point was that words are a compressed copy of the world, with a lot lost along the way. Decades earlier, C.S. Lewis made a similar observation in his essay "Transposition."

For me, the idea went back to 2012, when I was studying English at Berkeley and got into a heated argument over chat. Out of frustration, I typed, "The limitations of language force people to say things they don't mean and mean things they don't say." That line became the core of my research.

I had no idea at the time, yet that same dynamic is the mechanism behind AI hallucination. Because an AI works entirely on the surface layer of language, when it hallucinates it is literally saying things it doesn't mean.

An AI optimizes for probability, whereas humans care about what's true.

I still write, mostly on my Substack, making sense of modern mess. Lately I've focused on AI and how it's affecting our jobs and attention.

Links (essay): Read the essay on LinkedIn · Read my Substack

---

## 5. The decision-making workshop

Eyebrow: Workshop
Title: A workshop for 200+ people.

In July 2024, I gave a workshop called Positioning Yourself to Optimize Decision-Making to more than 200 people at an All-Team Training Retreat.

The workshop focuses on being deliberate about how you position yourself so you're ready to succeed. I try to take the same approach when I teach AI, showing job applicants how to use it to prepare and put themselves on stronger footing.

---

## 5b. The livestream

Eyebrow: Livestream
Title: The whole New Testament, out loud, in 15 hours.

In June 2023, I spent 15 hours on a livestream reading the whole New Testament out loud from start to finish as a fundraiser for Children's Hunger Fund.

Links (livestream): Watch the livestream

---

## 6. More things I've built

Eyebrow: Side projects
Title: Other things I've made.

Short cards, one or two sentences each:

- 2026: Builder Signal. A Google Cloud agent that finds where builders get stuck on Google's agent tools. It ships a starter sample and writes up the rest for the product team. Demo video is at the top of this page.
- 2026: Six hands-on labs for the Claude platform. You guess what will happen, then build it to find out.
- 2026: agent-docs-eval. The public version of my Pinecone test, where both models scored 0 of 42 without docs and 42 of 42 with them.
- 2026: An interactive lesson on how an AI agent works, built from recorded Claude API traffic.
- 2026: Rust from first principles, a six-module interactive course on reading Rust, memory, ownership, algorithms, and auditing AI-generated code.
- 2026: TypeScript from first principles, a six-module interactive course on compile vs. runtime safety, the event loop, security, and auditing AI-generated web code.
- 2026: A launch-day demo of MCP's newest features, explained like you're five.
- 2026: QuickRamp. Started with a physician assistant to write day-by-day onboarding plans for new hires at small medical clinics.
- 2026: Fold. Paste a messy list of names to get a clean roster you can query in plain English.
- 2026: A YouTube pipeline that cuts one long video into captioned shorts for about 8 cents a run.
- 2026: This site. Connect your own Claude to andrewyu.app/mcp to ask about my work.
- 2026: making sense of modern mess. My Substack on AI and what it's doing to our jobs and attention.
- 2025: DocOps Workbench. Checks developer docs against the live API and style guide, then suggests fixes.
- 2025: SAGE. Draw a box around anything on screen and an agent explains it from the docs. Won People's Choice and 2nd overall at a hackathon.

---

## 7b. The whole timeline

Eyebrow: The whole timeline
Title: Everything, newest first.

Stops (newest first, each one links back to its part of the page; the words after the second dot are optional, and without them the part's title shows):
- July 2026 · Salesforce
- July 2026 · Claude Dojo
- 2026 · Pinecone
- July 2024 · The workshop
- June 2023 · The livestream
- 2022 · The essay
- 2020 · Splunk
- 2015 · Workday · My first job writing docs.
- 2014 · UC Berkeley · I studied English.

---

## 7. Where I come from

Two short paragraphs, no timeline grid:

This started for me in 2014, when I graduated from UC Berkeley in English.

Over the years I've found that people from the humanities, if they're willing to build with agents, are in the best spot to do well with AI.

---

## 8. Ending

Thanks for scrolling this far.

For the short version, here's my resume, and if you're looking for the code, it's on GitHub.

Links (small, at the very end only): LinkedIn · Substack
