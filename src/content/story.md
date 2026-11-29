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

Hi, I'm Andrew.

I teach people how to build with AI, and I write the guides they learn from.

Right now I'm a Lead Technical Writer at Salesforce. On the side, I'm Director of AI Enablement at Claude Dojo, a nonprofit that teaches people to use Claude Code.

This page is my work, in the order I'd tell it to you over coffee. Scroll down. It gets more fun.

---

## 1. Claude Dojo

Eyebrow: Claude Dojo
Title: I've helped teach 100+ people to build with Claude Code.

Claude Dojo is a nonprofit. A few of us teach people how to use Claude Code, even if they have never opened a terminal before.

I co-wrote the course. It has 49 lessons and 46 short videos, set up like belts in a martial art, so you always know what to learn next.

In July 2026 we ran a two-day, in-person intensive. About 70 people came, laptops open the whole time. Some were developers. Others worked in finance, or outside tech altogether.

I led two of the sessions. In the first, I showed how I use a Claude Skill, a small packet of instructions Claude follows, to tailor my own resume, and the people who were job hunting built one for themselves. In the second, I kicked off the final project: build a small tool that proves you can do the job you want.

I also made a rap with Claude to help people remember the 15 Claude Code terms you run into on day one. Honestly, it worked better than any slide I've made.

Media: the 55-second clip of me opening the final project · the rap itself · the full 2:54 walkthrough of how I made the rap

---

## 2. Salesforce

Eyebrow: Salesforce
Title: Helping AI agents give developers the right answer.

I'm on a three-person team at Salesforce that makes the starter code, examples, agent skills and demos developers use to get going.

Here's a problem I'm working on. When an AI agent helps a developer, it often reads a skill. Someone has to keep that skill correct after it ships.

Here's what I think: write the docs first, and build the skill from them. Then prove it works. Give an agent a real task once with the docs and once without. If the docs don't change the result, they aren't doing their job.

I use Claude at work every day, through Amazon Bedrock, and I teach my coworkers what I learn in short talks.

---

## 3. Pinecone

Eyebrow: Pinecone
Title: The score that lied.

Before Salesforce, I was a contract technical writer at Pinecone. They asked me a big question: are our docs ready for AI agents?

My first answer was a score I invented. It rated how "agent-ready" a page looked. My manager asked why I trusted it. I didn't have a good answer.

So I threw it out and ran a real test. I gave coding agents 15 real developer tasks and changed only one thing: how they got to the docs.

With no docs, the small model finished 11% of the tasks. With one carefully written docs file, it finished 89%. Letting it browse the live docs barely helped (18%). Reaching the docs through MCP, a plug-in that lets an agent ask a service for things directly, made it worse (4%).

Turns out how the docs are written matters way more than how the agent gets to them.

That test belongs to Pinecone, so I rebuilt the idea from scratch, in public, for anyone to run on their own docs. It's called agent-docs-eval.

Chart data (share of tasks finished):
- Small model: no docs 11% · one carefully written file 89% · browsing the live docs 18% · through MCP 4%
- Large model: no docs 84% · one carefully written file 100% · browsing the live docs 84% · through MCP 51%

---

## 4. Splunk

Eyebrow: Splunk
Title: Getting 60+ writers onto AI, safely.

I spent more than five years at Splunk. First as a Senior Staff Technical Writer, then as a manager leading a team of six writers.

When generative AI showed up, people were already using it in random ways. So I started the IX AI Council, a small group in Splunk's Information Experience team that set the rules for using AI. We picked approved tools, wrote a data policy, built a shared prompt library, and made one rule: a person reviews every AI draft.

Then I taught more than 60 technical writers how to use it. We started shipping docs about 25% faster, and in the whole trial we had zero legal or compliance problems.

Numbers: 60+ writers taught · 25% faster to ship · 0 legal or compliance problems

---

## 4b. An essay on why AI makes things up

Eyebrow: Writing
Title: LeCun, C.S. Lewis, and the limits of language.

This one goes back further. In 2022 I gave a lightning talk at Splunk called "The Limitations of Language." A few months earlier, without my knowing, Yann LeCun and Jacob Browning had published almost the same argument about AI.

Their point: words are a squeezed-down copy of the world, and a lot gets lost in the squeeze. C.S. Lewis got to the same place decades earlier, in an essay called "Transposition."

My own piece is about why language models make things up. When your words don't fit what you mean, you feel it. Something's off, so you stop and try again. A model never gets that feeling. A made-up answer is what you get when that feeling is missing.

I turned the talk into an essay. Years later, the Pinecone test felt like the same idea from the other side: give a model the right words, shaped well, and it does a lot better.

I still write. My Substack is called making sense of modern mess. Most of it is about AI: what it's doing to our jobs, and what it's doing to our attention.

Links (essay): Read the essay on LinkedIn · Read my Substack

---

## 5. The decision-making workshop

Eyebrow: Workshop
Title: A workshop for 200+ people.

In July 2024 I gave a workshop called Positioning Yourself to Optimize Decision-Making to more than 200 people at an All-Team Training Retreat.

It's about setting yourself up to make good decisions, so a hard choice doesn't freeze you. It's the same thing I try to do with AI: take something big and confusing and give people a couple of simple ways to get a grip on it.

---

## 5b. The livestream

Eyebrow: Livestream
Title: The whole New Testament, out loud, in 15 hours.

In June 2023 I tried an experiment. I livestreamed myself reading the whole New Testament out loud, start to finish. It took 15 hours, and it was a fundraiser for Children's Hunger Fund.

Links (livestream): Watch the livestream

---

## 6. More things I've built

Eyebrow: Side projects
Title: Other things I've made.

Short cards, one or two sentences each:

- Six hands-on labs for the Claude platform. You make a guess, build it, and see if you were right. All six worked against the real Claude API in November 2026.
- agent-docs-eval. The public version of my Pinecone test. Its first run asked both models 42 questions about this website. With no docs they got 0 right. With the docs, all 42.
- An interactive lesson on how an AI agent works, built from real recorded Claude API traffic.
- SAGE. At a Splunk hackathon, we designed a helper where you draw a box around any part of the screen and an agent explains it from the docs. It won People's Choice and 2nd place overall.
- DocOps Workbench. A tool that checks developer docs against the real API and the style guide, then suggests the fix.
- QuickRamp. With a physician assistant, I started a tool that writes a day-by-day onboarding plan for new hires at small medical clinics.
- Fold. Student group leaders paste in a messy list of names, and Fold turns it into a clean roster they can ask questions in plain English.
- A YouTube pipeline that turns one long video into captioned shorts, for about 8 cents a run.
- This site. You can connect your own Claude to it at andrewyu.app/mcp and ask it about my work.

---

## 7b. The whole timeline

Eyebrow: The whole timeline
Title: All of it, oldest first.

Stops (oldest first, each one links back to its part of the page; the words after the second dot are optional, and without them the part's title shows):
- 2012 · UC Berkeley · I studied English.
- 2015 · Workday · My first job writing docs.
- 2020 · Splunk
- 2022 · The essay
- June 2023 · The livestream
- July 2024 · The workshop
- 2026 · Pinecone
- July 2026 · Claude Dojo
- July 2026 · Salesforce

---

## 7. Where I come from

One short paragraph, no timeline grid:

I studied English at UC Berkeley. I started writing docs at Workday in 2015, moved to Splunk in 2020, spent the first half of 2026 at Pinecone, and joined Salesforce in July 2026. Somewhere along the way I realized that writing a good guide and teaching a good class are the same skill.

---

## 8. Ending

Thanks for scrolling this far.

If you want the short version, here's my resume. If you want the code, it's on GitHub.

Links (small, at the very end only): LinkedIn · Substack
