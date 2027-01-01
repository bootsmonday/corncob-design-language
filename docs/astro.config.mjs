import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import react from '@astrojs/react';
import vue from '@astrojs/vue';
import mdx from '@astrojs/mdx';
import rehypeClassNames from 'rehype-class-names';
import remarkGfm from 'remark-gfm';

export default defineConfig({
  base: (process.env.BASE_PATH ?? '/').replace(/([^/])$/, '$1/'),
  integrations: [react(), vue(), mdx()],
  outDir: './dist',
  publicDir: './public',
  markdown: {
    remarkPlugins: [remarkGfm],
    rehypePlugins: [[rehypeClassNames, { h1: 'corn-h1', h2: 'corn-h2', h3: 'corn-h3', h4: 'corn-h4', h5: 'corn-h5', h6: 'corn-h6' }]],
  },
  vite: {
    resolve: {
      alias: {
        '@bootsmonday/corncob-design-language': fileURLToPath(new URL('./src/js/corn-core-gated.js', import.meta.url)),
      },
    },
  },
});
