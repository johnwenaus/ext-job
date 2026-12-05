import { readFile, rmdir, unlink, writeFile } from 'fs/promises';
import { join } from 'path';
import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const HTML_ENTRY_NAMES = ['index.html', 'options.html'] as const;

/** Relative asset URLs are emitted for `dist/src/*.html`; moving up a level makes `../x` become `./x`. */
const PARENT_ASSET_URL = /(\s(?:src|href)=")\.\.\//g;

function srcHtmlEntriesToDistRoot(): Plugin {
  return {
    name: 'src-html-entries-to-dist-root',
    apply: 'build',
    enforce: 'post',
    async writeBundle(outputOptions) {
      const outDir = outputOptions.dir;
      if (!outDir) {
        return;
      }
      const srcDir = join(outDir, 'src');
      for (const name of HTML_ENTRY_NAMES) {
        const nestedHtml = join(srcDir, name);
        try {
          const html = await readFile(nestedHtml, 'utf8');
          const rebased = html.replace(PARENT_ASSET_URL, '$1./');
          await writeFile(join(outDir, name), rebased);
          await unlink(nestedHtml);
        } catch {
          // Missing nested HTML; ignore.
        }
      }
      try {
        await rmdir(srcDir);
      } catch {
        // Directory missing or not empty; ignore.
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), srcHtmlEntriesToDistRoot()],
  publicDir: 'public',
  server: {
    open: '/src/index.html',
  },
  build: {
    modulePreload: false,
    rollupOptions: {
      input: {
        popup: fileURLToPath(new URL('./src/index.html', import.meta.url)),
        options: fileURLToPath(new URL('./src/options.html', import.meta.url)),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunk-[name].js',
        assetFileNames: (assetInfo) => {
          const firstName = assetInfo.names?.[0] ?? '';
          if (firstName.endsWith('.css')) {
            return 'styles.css';
          }
          return '[name].[ext]';
        },
      },
    },
    outDir: 'dist',
    emptyOutDir: true,
  },
});
