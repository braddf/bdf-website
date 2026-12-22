import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { isDraft } from './src/lib/site.ts';

export default defineConfig({
  site: 'https://bradfulford.co.uk',
  output: 'static',
  integrations: [sitemap({ filter: (url) => !isDraft(new URL(url).pathname) })],
});
