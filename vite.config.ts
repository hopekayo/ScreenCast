import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5178,
    host: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3700',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://127.0.0.1:3700',
        changeOrigin: true,
      },
    },
  },
})
