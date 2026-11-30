/**
 * Where each "Other things I've made" card on the home page goes. A card links only when
 * something real and public is there to open; every other card stays plain, with no arrow.
 *
 * Cards are matched by how their story.md line starts, so the words stay exactly as
 * story.md has them. A rule that no longer matches a line fails the build, so an edit to
 * story.md can never quietly drop a link.
 */

export type CardLink = { href: string; external: boolean };

const RULES: { starts: string; href: string }[] = [
  { starts: 'agent-docs-eval.', href: 'https://github.com/andrewyu47/agent-docs-eval' },
  { starts: 'An interactive lesson on how an AI agent works', href: '/lesson/agent-loop' },
  { starts: 'A launch-day demo of MCP', href: '/demo/mcp-skills-tasks' },
  { starts: 'DocOps Workbench.', href: 'https://github.com/andrewyu47/docops-workbench' },
  { starts: 'QuickRamp.', href: 'https://quickramp.vercel.app' },
  { starts: 'Fold.', href: 'https://fold-public.vercel.app' },
  { starts: 'Six hands-on labs', href: 'https://github.com/andrewyu47/launch-day-labs' },
  { starts: 'making sense of modern mess.', href: 'https://andrewyu3.substack.com/' },
];

/** Each card's line with its link, or no link. */
export function cardLinks(items: string[]): { item: string; link: CardLink | null }[] {
  for (const r of RULES) {
    if (!items.some((item) => item.startsWith(r.starts))) throw new Error(`story.md has no "Other things I've made" card starting "${r.starts}"`);
  }
  return items.map((item) => {
    const rule = RULES.find((r) => item.startsWith(r.starts));
    return { item, link: rule ? { href: rule.href, external: /^https?:/.test(rule.href) } : null };
  });
}
