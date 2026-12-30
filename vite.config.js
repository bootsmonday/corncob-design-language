import { defineConfig } from 'vite';
import { resolve } from 'path';
import path from 'node:path';
import fs from 'node:fs';
import react from '@vitejs/plugin-react';

function renderTemplate(template, locals) {
  return template.replace(/{{\s*([^{}\s]+)\s*}}/g, (_, key) => {
    return locals[key] !== undefined ? String(locals[key]) : '';
  });
}

function parseLocals(localsStr) {
  if (!localsStr) return {};
  const cleaned = localsStr.trim().replace(/^['"]|['"]$/g, '');
  try {
    return JSON.parse(cleaned);
  } catch (err) {
    console.error(`Failed to parse locals attribute: ${localsStr}`, err);
    return {};
  }
}

function processIncludes(html, parentDir, parentLocals = {}, visited = new Set(), dependencies = new Set()) {
  // Flexible regex: supports self-closing tag, quotes, extra whitespace

  const includeRegex = /<include\s+src="([^"]+)"(?:\s+locals=(['"])([\s\S]*?)\2)?\s*(?:\/)?>/gi;

  let result = html;
  const matches = [];

  let match;
  while ((match = includeRegex.exec(html)) !== null) {
    const [, src, , localsStr] = match;
    matches.push({ full: match[0], src, localsStr });
  }

  for (const { full, src, localsStr } of matches) {
    const filePath = path.resolve(parentDir, src.trim());
    dependencies.add(filePath);

    if (visited.has(filePath)) {
      console.warn(`Circular include prevented: ${src}`);
      result = result.replace(full, `<!-- Circular include: ${src} -->`);
      continue;
    }

    visited.add(filePath);

    let content;
    try {
      content = fs.readFileSync(filePath, 'utf-8');
    } catch {
      console.error(`Cannot include file: ${src} (${filePath})`);
      // Replace the include tag. The previous catch assigned a comment to
      // `content` and continued, which left the original <include> in the page.
      result = result.replace(full, `<!-- Failed to include: ${src} -->`);
      continue;
    }

    const mergedLocals = { ...parentLocals, ...parseLocals(localsStr) };
    content = renderTemplate(content, mergedLocals);
    content = processIncludes(content, path.dirname(filePath), mergedLocals, new Set(visited), dependencies);

    result = result.replace(full, content);
  }

  return result;
}

/**
 * To include the src is relative to the location that contains the file
 * 
<include src="./partials/header.html" locals='{"title": "Welcome Home", "theme": "dark"}'></include>

where the partial looks like: 
<header class="{{ theme }}">
  <h1>{{ title }}</h1>
  <nav>...</nav>
</header>

*/
function htmlIncludePlugin() {
  const includeDependenciesByHtmlFile = new Map();

  return {
    name: 'custom-html-include-locals',
    enforce: 'pre',
    transformIndexHtml(html, { filename }) {
      const dependencies = new Set();
      const transformedHtml = processIncludes(html, path.dirname(filename), {}, new Set(), dependencies);

      includeDependenciesByHtmlFile.set(filename, dependencies);

      return transformedHtml;
    },
    configureServer(server) {
      server.watcher.add(path.resolve(__dirname, 'src/**/*.html'));
      server.watcher.add(path.resolve(__dirname, 'stickersheets/**/*.html'));
    },
    handleHotUpdate({ file, server }) {
      if (!file.endsWith('.html')) {
        return;
      }

      const isIncludedHtmlDependency = Array.from(includeDependenciesByHtmlFile.values()).some((dependencies) => {
        return dependencies.has(file);
      });

      if (!isIncludedHtmlDependency) {
        return;
      }

      server.ws.send({ type: 'full-reload' });
      return [];
    },
  };
}

// Vite configuration that allows importing .html components as raw strings
// and serves the index.html as the entry point.

/*
  TODO: Consider using this plugin to allow for easier development of stickersheets and documentation. This would allow us to create reusable HTML components that can be included in our stickersheets and documentation without having to import them directly into our JS files. We can use the <include> tag to include these components in our HTML files, and we can pass locals to these components to make them more dynamic. For now, we are using the index.html as the entry point and importing components directly into the JS files, but this plugin could provide a more flexible and maintainable way to manage our HTML components in the future.
  does not work with modifiers like ?raw.
  Need to config Astro Vite separately.
  Leave for now, may use in the future for easier development of stickersheets and documentation. For now, we are using the index.html as the entry point and importing components directly into the JS files.
  resolve: {
    alias: {
      '@tokens': '/src/design-system/tokens',
      '@components': '/src/design-system/components',
      '@styles': '/src/design-system',
    },
  },

  */
export default defineConfig({
  plugins: [htmlIncludePlugin(), react()],

  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.js'),
      name: 'CorncobDesignLanguage',
      formats: ['es', 'umd'],
      fileName: (format) => `corncob-design-language.${format === 'es' ? 'esm' : 'umd'}.js`,
    },
    // Ensures CSS is not inlined in the JS bundle (default behavior)
    cssCodeSplit: true,
    // Customize the output file name for the CSS
    cssFileName: 'corncob-design-language.css',
    sourcemap: true,
    rollupOptions: {
      external: [],
      output: {
        assetFileNames: 'corncob-design-language.css',
        globals: {},
      },
    },
    minify: 'esbuild',
  },
  server: {
    open: '/public/index.html',
    hmr: true,
  },
  preview: {
    open: '/dist/index.html',
  },
});
