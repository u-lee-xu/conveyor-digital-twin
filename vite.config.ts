import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: [
      'example.com',
      '.内网穿透.com',
      '.example.com',
      '.nyat.app',
      'localhost',
      '10.40.32.59',
    ],
  },
})
