import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import { isDraft } from './src/lib/site.ts';

export default defineConfig({
  site: 'https://bradfulford.co.uk',
  output: 'static',
  // Only src/pages/api/grid.ts runs on demand.
  adapter: vercel(),
  integrations: [sitemap({ filter: (url) => !isDraft(new URL(url).pathname) })],
});
