import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages project site is served from /<repo-name>/ — keep this in sync with the repo name.
export default defineConfig({
  base: '/135ops-demo/',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5174,
  },
})
