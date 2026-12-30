import { satteri } from '@astrojs/markdown-satteri';
import react from '@astrojs/react';
import { defineConfig } from 'astro/config';

export default defineConfig({
  integrations: [react()],
  // Not Astro's usual `_astro`: Vercel tells browsers to keep anything asked for there for a year, even a "not found"
  // during an update, and that leaves the site broken for whoever got it. Here they check with the server first.
  build: { assets: 'assets' },
  // The notes live one folder up, next to each project.
  vite: { server: { fs: { allow: ['..'] } } },
  // Keep the quotes and dashes exactly as they were written.
  markdown: { processor: satteri({ features: { smartPunctuation: false } }) },
});
