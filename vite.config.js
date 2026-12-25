import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, 'VITE_')

  return {
    root,
    base: '/greeting-card-generator/',
    define: {
      __LOCAL_ARCHIVE_BASE_URL__: JSON.stringify(
        mode === 'development' ? env.VITE_ARCHIVE_BASE_URL ?? '' : '',
      ),
    },
    build: {
      rollupOptions: {
        input: {
          index: resolve(root, 'index.html'),
          dissent: resolve(root, 'dissent.html'),
          domination: resolve(root, 'domination.html'),
          elite: resolve(root, 'elite.html'),
          unity: resolve(root, 'unity.html'),
        },
      },
    },
  }
})
