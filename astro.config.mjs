// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import { fileURLToPath } from 'node:url';
import { OLD_URLS, MOVED } from './src/lib/old-urls.mjs';

// Pages under this prefix are reachable by link but never listed: not in the nav, not in the sitemap.
const UNLISTED_PREFIX = '/for/';

/**
 * story.md is read with fs (src/lib/story.ts), not imported, so Vite does not know the
 * pages depend on it. In dev, watch it and reload the browser when it is saved; story.ts
 * parses it again on the next render. A build never runs this.
 */
function storyReload() {
  return {
    name: 'story-md-reload',
    apply: /** @type {const} */ ('serve'),
    /** @param {import('vite').ViteDevServer} server */
    configureServer(server) {
      const file = fileURLToPath(new URL('./src/content/story.md', import.meta.url));
      server.watcher.add(file);
      server.watcher.on('change', (changed) => {
        if (changed === file) server.ws.send({ type: 'full-reload' });
      });
    },
  };
}

// https://astro.build/config
export default defineConfig({
  site: 'https://andrewyu.app',
  trailingSlash: 'never',
  integrations: [
    react(),
    mdx(),
    sitemap({
      filter: (page) => !new URL(page).pathname.startsWith(UNLISTED_PREFIX),
    }),
  ],
  adapter: vercel(),
  // The home page is one long story now. Every page it replaced sends visitors to the
  // matching place on it, and the previous site's (Docusaurus) URLs go straight there too.
  // /timeline and /story, two earlier layouts of this page, go home.
  redirects: {
    ...OLD_URLS,
    ...Object.fromEntries(Object.entries(MOVED).map(([from, to]) => [from, { status: 301, destination: to }])),
  },

  devToolbar: { enabled: false },
  vite: { plugins: [storyReload()] },
});
