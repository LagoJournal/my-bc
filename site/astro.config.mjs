import { satteri } from '@astrojs/markdown-satteri';
import react from '@astrojs/react';
import { defineConfig } from 'astro/config';

export default defineConfig({
  integrations: [react()],
  // The notes live one folder up, next to each project.
  vite: { server: { fs: { allow: ['..'] } } },
  // Keep the quotes and dashes exactly as they were written.
  markdown: { processor: satteri({ features: { smartPunctuation: false } }) },
});
