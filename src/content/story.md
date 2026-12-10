# The words on the home page, in order

This file is the only source of copy for the new one-page portfolio. Use it word for word.
Rules for anyone editing it: write like Andrew talking to a friend who asked "so what do you do?"
Short sentences. Plain words. No em dashes. No lists of three for rhythm. No sales words.
Every number here is checked. Do not add new ones.

---

## Loading screen

Andrew Yu
(a thin progress bar, then the page)

---

## Opening (calm, a normal portfolio)

Hi! I'm Andrew.

I teach humans how to build with AI, and I write the docs they learn from.

Currently I'm a Lead Technical Writer at Salesforce, in AI Developer Experience. I'm also Director of AI Enablement at Claude Dojo, a nonprofit that teaches people how to use Claude Code.

Here are some highlights of my work and interests. You can switch to day mode or turn on sound with the buttons at the top right.

---

## 0. Recent project

Eyebrow: Recent project
Title: I market to builders by building.

Builder Signal is an agent I built on Google Cloud. It reads where builders get stuck on Google's agent tools, then ships a fix: a working code sample, live on Cloud Run, plus a memo for the product team.

Its first run read 595 GitHub issues and found 33 blockers. The first sample, written from memory, was 734 lines and didn't fix the problem. After I grounded it in one page of current facts, the next one was 38 lines and did.

Media: the demo video, from the first real run

Links (recent): See the code on GitHub

---

## 1. Claude Dojo

Eyebrow: Claude Dojo
Title: I've taught 100+ people to build with Claude Code.

Along with my fellow instructors, I teach Claude Code to people who might never have opened a terminal. Our community lives on Skool.

I co-wrote the course. It's 49 lessons and 46 short videos, ordered like belts in a martial art so you can see your progress.

In July 2026 we ran a two-day, in-person intensive for 70+ people who had just come back into the job market after a year of foreign missions. They came to get set up and start building with Claude.

Many were developers, and some worked in finance or outside tech entirely. We showed them what's changed and what's possible now with AI. Before and after, everyone rated themselves on eight Claude skills. Of the 57 who answered both times, every one improved, and the average score doubled, from 15 to 30 out of 40.

I led two sessions. The first was on Claude Skills, which are small packets of instructions Claude follows. I showed the one I use to tailor my resume, and the people who were job hunting built their own. The second kicked off the final project, where everyone builds a small tool that shows they can do the job, even before they get the job they want.

I also wrote a rap with Claude about the 15 Claude Code terms worth remembering. It got the right reactions from the crowd.

Media: the 55-second clip of me opening the final project · Rap of 15 Claude Terms · The full 2:54 walkthrough of how I made the rap

---

## 2. Salesforce

Eyebrow: Salesforce
Title: Helping AI agents give developers the right answer.

I'm on a Tiger Team at Salesforce that's reshaping what our work looks like in the age of AI. We write starter code and examples, build evals of agent skills, and produce demos that show developers real use cases.

I work on the Salesforce Development Plugin for Claude Code, which calls skills and relevant MCP servers, and recommends other plugins that help a Salesforce developer. I also build evals that give an agent different conditions, like a real task with the docs and again without them. If the result doesn't change, the docs aren't actually helping.

I also watch what builders actually do. In the plugin's first weeks, skill-call telemetry showed developers reaching to build React apps. I made the case to the team, wrote the guide, and Build an Internal React App went live two weeks in.

---

## 3. Pinecone

Eyebrow: Pinecone
Title: Agent-readiness isn't enough.

Before Salesforce I was a contract technical writer at Pinecone. Some industry scores claim to show how readable your docs are to an agent, but the real question is whether the docs help an agent at all.

So I ran a test. Coding agents got 15 real developer tasks under four conditions: no docs, one carefully written docs file, browsing the live docs, and the docs through MCP.

With no docs, the small model finished 11% of the tasks. With the docs file, 89%. Browsing the live docs, 18%. Through MCP, 4%, worse than no docs at all, because it kept hallucinating and timed out.

I rebuilt the idea as agent-docs-eval, which is public, so anyone can run it on their own docs.

Chart data (share of tasks finished):
- Small model: no docs 11% · one carefully written file 89% · browsing the live docs 18% · through MCP 4%
- Large model: no docs 84% · one carefully written file 100% · browsing the live docs 84% · through MCP 51%

---

## 4. Splunk

Eyebrow: Splunk
Title: Getting 60+ writers onto AI, safely.

I was at Splunk for more than five years, first as a Senior Staff Technical Writer and then managing a team of six writers.

When generative AI showed up, people were already using it, each in their own way. I started the IX AI Council, a small group in Splunk's Information Experience team, to set some ground rules. We picked approved tools, wrote a data policy, built a shared prompt library, and agreed that a person reviews every AI draft.

Then I trained more than 60 technical writers. We shipped docs about 25% faster, and the whole trial had zero legal or compliance problems.

Numbers: 60+ writers taught · 25% faster to ship · 0 legal or compliance problems

---

## 4b. An essay on why AI makes things up

Eyebrow: Writing
Title: LeCun, C.S. Lewis, and the limits of language.

In 2022 I gave a lightning talk at Splunk called "The Limitations of Language." I found out later that Yann LeCun and Jacob Browning had published nearly the same argument about AI a few months before.

They argued that words are a compressed copy of the world and a lot gets lost along the way. C.S. Lewis made a similar point decades earlier in an essay called "Transposition."

The idea started earlier, in 2012, when I was studying English at Berkeley and got into a heated argument over chat. In a moment of frustration, I typed a sentence that became the core of my research: "The limitations of language force people to say things they don't mean and mean things they don't say."

I didn't realize it at the time, but I was defining the exact mechanism of AI hallucination. An AI operates entirely on the surface layer of language. When it hallucinates, it is quite literally saying things it doesn't mean.

AI optimizes for the probable. Humans optimize for the true.

I still write, mostly on my Substack, making sense of modern mess. These days that means AI and what it's doing to our jobs and our attention.

Links (essay): Read the essay on LinkedIn · Read my Substack

---

## 5. The decision-making workshop

Eyebrow: Workshop
Title: A workshop for 200+ people.

In July 2024 I gave a workshop called Positioning Yourself to Optimize Decision-Making to more than 200 people at an All-Team Training Retreat.

It's about positioning yourself strategically so you're set up for success. I try to do the same thing when I teach AI, showing people how to use it as a positioning tool so they're prepared and well positioned to succeed as job applicants.

---

## 5b. The livestream

Eyebrow: Livestream
Title: The whole New Testament, out loud, in 15 hours.

In June 2023 I livestreamed myself reading the whole New Testament out loud, start to finish. It took 15 hours, and it was a fundraiser for Children's Hunger Fund.

Links (livestream): Watch the livestream

---

## 6. More things I've built

Eyebrow: Side projects
Title: Other things I've made.

Short cards, one or two sentences each:

- 2026: Builder Signal. An agent on Google Cloud that reads where builders get stuck on Google's agent tools and ships a working fix. The demo video is at the top of this page.
- 2026: Six hands-on labs for the Claude platform. You guess what will happen, then build it and find out.
- 2026: agent-docs-eval. The public version of my Pinecone test. Without docs, both models got 0 of 42 right. With docs, 42 of 42.
- 2026: An interactive lesson on how an AI agent works, built from real recorded Claude API traffic.
- 2026: A launch-day demo of MCP's newest features, explained like you're five.
- 2026: QuickRamp. With a physician assistant, I started a tool that writes a day-by-day onboarding plan for new hires at small medical clinics.
- 2026: Fold. Paste in a messy list of names and get a clean roster you can ask questions in plain English.
- 2026: A YouTube pipeline that turns one long video into captioned shorts, for about 8 cents a run.
- 2026: This site. You can connect your own Claude to it at andrewyu.app/mcp and ask it about my work.
- 2026: making sense of modern mess. My Substack, mostly about AI and what it's doing to our jobs and our attention.
- 2025: DocOps Workbench. A tool that checks developer docs against the real API and the style guide, then suggests the fix.
- 2025: SAGE. A hackathon helper: draw a box around anything on screen and an agent explains it from the docs. People's Choice and 2nd overall.

---

## 7b. The whole timeline

Eyebrow: The whole timeline
Title: All of it, newest first.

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

It all started in 2014, when I graduated in English from UC Berkeley.

I've come to learn that people in the humanities who are willing to build with agents are best positioned to thrive in the age of AI.

---

## 8. Ending

Thanks for scrolling this far.

If you want the short version, here's my resume. If you want the code, it's on GitHub.

Links (small, at the very end only): LinkedIn · Substack
