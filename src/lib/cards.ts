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
  { starts: 'Builder Signal.', href: 'https://github.com/andrewyu47/buildersignal' },
  { starts: 'agent-docs-eval.', href: 'https://github.com/andrewyu47/agent-docs-eval' },
  { starts: 'An interactive lesson on how an AI agent works', href: '/lesson/agent-loop' },
  { starts: 'Rust from first principles', href: '/lesson/rust-first-principles' },
  { starts: 'TypeScript from first principles', href: '/lesson/typescript-first-principles' },
  { starts: 'A launch-day demo of MCP', href: '/demo/mcp-skills-tasks' },
  { starts: 'DocOps Workbench.', href: 'https://github.com/andrewyu47/pineapple' },
  { starts: 'QuickRamp.', href: 'https://quickramp.vercel.app' },
  { starts: 'Fold.', href: 'https://fold-public.vercel.app' },
  { starts: 'Six hands-on labs', href: 'https://github.com/andrewyu47/launch-day-labs' },
  { starts: 'making sense of modern mess.', href: 'https://andrewyu3.substack.com/' },
];

/** A card line may open with its year, "2026: ...". The year shows as a small label. */
function splitYear(line: string): { year: string | null; item: string } {
  const m = line.match(/^(\d{4}): (.*)$/s);
  return m ? { year: m[1], item: m[2] } : { year: null, item: line };
}

/** Each card's line with its year (or none) and its link, or no link. */
export function cardLinks(lines: string[]): { item: string; year: string | null; link: CardLink | null }[] {
  const parts = lines.map(splitYear);
  const items = parts.map((p) => p.item);
  for (const r of RULES) {
    if (!items.some((item) => item.startsWith(r.starts))) throw new Error(`story.md has no "Other things I've made" card starting "${r.starts}"`);
  }
  return parts.map(({ item, year }) => {
    const rule = RULES.find((r) => item.startsWith(r.starts));
    return { item, year, link: rule ? { href: rule.href, external: /^https?:/.test(rule.href) } : null };
  });
}
