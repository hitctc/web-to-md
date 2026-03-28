import { fileURLToPath, URL } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => {
  const isDevelopmentBuild = mode !== 'production';

  return {
    base: './',
    plugins: [vue()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      target: 'es2020',
      sourcemap: isDevelopmentBuild,
      minify: isDevelopmentBuild ? false : 'esbuild',
      rollupOptions: {
        input: {
          popup: fileURLToPath(new URL('./index.html', import.meta.url)),
          options: fileURLToPath(new URL('./options.html', import.meta.url)),
          background: fileURLToPath(new URL('./src/background/index.ts', import.meta.url)),
          extractPage: fileURLToPath(new URL('./src/content/extract-page.ts', import.meta.url)),
        },
        output: {
          // 扩展运行时入口需要稳定文件名，便于 manifest 直接引用。
          entryFileNames(chunkInfo) {
            if (chunkInfo.name === 'background') return 'background.js';
            if (chunkInfo.name === 'extractPage') return 'extract-page.js';
            return 'assets/[name]-[hash].js';
          },
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
        },
      },
    },
  };
});
