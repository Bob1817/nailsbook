import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss()],
  build: isSsrBuild
    ? undefined
    : {
        rollupOptions: {
          output: {
            manualChunks(id) {
              if (!id.includes('node_modules')) return
              if (
                id.includes('/react/') ||
                id.includes('/react-dom/') ||
                id.includes('/react-router') ||
                id.includes('/scheduler/')
              ) {
                return 'react'
              }
              if (id.includes('/lucide-react/')) {
                return 'icons'
              }
              if (
                id.includes('/react-hook-form/') ||
                id.includes('/@hookform/') ||
                id.includes('/zod/')
              ) {
                return 'forms'
              }
            },
          },
        },
      },
  server: {
    port: 5175,
    proxy: {
      '/api': {
        target: 'https://api.lunails.cn',
        changeOrigin: true,
        secure: true,
      },
    },
  },
}))
