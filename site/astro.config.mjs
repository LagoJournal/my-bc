import { satteri } from '@astrojs/markdown-satteri';
import react from '@astrojs/react';
import { defineConfig } from 'astro/config';

export default defineConfig({
  integrations: [react()],
  // Vercel tells browsers to keep these files for a year, even a "not found" during an update, which leaves the site
  // broken for whoever got it. vercel.json makes them check first. The folder isn't Astro's usual `_astro` so that
  // browsers already holding a bad answer ask again.
  build: { assets: 'assets' },
  // The notes live one folder up, next to each project.
  vite: { server: { fs: { allow: ['..'] } } },
  // Keep the quotes and dashes exactly as they were written.
  markdown: { processor: satteri({ features: { smartPunctuation: false } }) },
});
