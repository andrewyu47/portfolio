// Every page the one-page story replaced, and where on the home page it now lands.
// astro.config.mjs turns these into 301 redirects, and scripts/build-index.mjs uses them
// to give llms.txt and the MCP server the same addresses, so nothing points at a redirect.
export const OLD_URLS = {
  '/work': '/#dojo',
  '/work/claude-dojo': '/#dojo',
  '/work/launch-day-labs': '/#more',
  '/work/salesforce': '/#salesforce',
  '/work/the-score-that-lied': '/#pinecone',
  '/work/pinecone-search-docs': '/#pinecone',
  '/work/ix-ai-council': '/#splunk',
  '/work/sage': '/#more',
  '/work/docops-governance-workbench': '/#more',
  '/work/quickramp': '/#more',
  '/work/fold': '/#more',
  '/work/youtube-content-pipeline': '/#more',
  '/teaching': '/#dojo',
  '/teaching/fifteen-terms': '/#dojo',
  '/teaching/agent-loop': '/lesson/agent-loop',
  '/teaching/connect': '/#more',
  '/writing': '/#essay',
  '/writing/lecun-lewis-limits-of-language': '/#essay',
  '/path': '/#roots',
  '/colophon': '/#end',
  '/case-studies': '/#dojo',
  '/docs/case-studies': '/#dojo',
  '/docs/case-studies/project-sage': '/#more',
  '/docs/case-studies/docops-governance-workbench': '/#more',
  '/docs/case-studies/youtube-content-pipeline': '/#more',
  '/docs/case-studies/ix-ai-council': '/#splunk',
  '/docs/case-studies/quickramp': '/#more',
  '/docs/case-studies/fold': '/#more',
  '/docs/case-studies/writing-lecun-lewis': '/#essay',
  '/docs/case-studies/writing-pinecone-docs': '/#pinecone',
};

// Addresses of this site's own earlier layouts. The timeline and the story were one page
// each for a while; now there is one page, so both go home.
export const MOVED = {
  '/timeline': '/',
  '/story': '/',
};
