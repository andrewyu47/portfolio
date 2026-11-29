// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import { OLD_URLS } from './src/lib/old-urls.mjs';

// Pages under this prefix are reachable by link but never listed: not in the nav, not in the sitemap.
const UNLISTED_PREFIX = '/for/';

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
  redirects: OLD_URLS,

  devToolbar: { enabled: false },
});
