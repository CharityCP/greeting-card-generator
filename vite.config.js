import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  root,
  base: '/greeting-card-generator/',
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
})
