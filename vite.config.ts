import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import { experienceServer } from './experienceServer'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  build: {
    rollupOptions: { input: ['index.html', 'portal/index.html', 'studio/index.html', 'admin/index.html'] },
  },
  plugins: [vue(), experienceServer()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
