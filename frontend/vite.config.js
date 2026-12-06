import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000', // the backend binds to 127.0.0.1; `localhost` can resolve to IPv6 on Windows
        changeOrigin: true,
      }
    }
  }
})
