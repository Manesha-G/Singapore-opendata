import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/dosm-pop': {
        target: 'https://storage.dosm.gov.my',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/dosm-pop/, ''),
      },
      '/my-fuel': {
        target: 'https://storage.data.gov.my',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/my-fuel/, ''),
      },
    },
  },
})
