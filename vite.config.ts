import { readFile, rmdir, unlink, writeFile } from 'fs/promises';
import { join, resolve } from 'path';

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
        popup: resolve(__dirname, 'src/index.html'),
        options: resolve(__dirname, 'src/options.html'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: '[name].js',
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
