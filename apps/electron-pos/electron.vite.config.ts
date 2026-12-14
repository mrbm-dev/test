import { resolve } from 'node:path';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';
import tailwindcssPostcss from '@tailwindcss/postcss';

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@taraz/shared': resolve(__dirname, '../../packages/shared/src/index.ts')
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@taraz/shared': resolve(__dirname, '../../packages/shared/src/index.ts')
      }
    }
  },
  renderer: {
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src/renderer/src'),
        '@taraz/shared': resolve(__dirname, '../../packages/shared/src/index.ts')
      }
    },
    css: {
      postcss: {
        plugins: [
          tailwindcssPostcss({
            base: resolve(__dirname, 'src/renderer')
          })
        ]
      }
    },
    plugins: [react()]
  }
});
