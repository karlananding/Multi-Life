import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Licensed raw sprite packs (tens of thousands of files) live under public/assets/sprites and
// raw_assets locally. Keep Vite's file watcher and dependency scanner out of them, otherwise the
// dev server can stall on first load (blank page, no error) while it crawls every folder.
const HEAVY_ASSET_DIRS = ['**/public/assets/sprites/**', '**/raw_assets/**']

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    entries: ['index.html'],
  },
  // Bind to IPv4 explicitly. On some Windows setups Node resolves "localhost" to ::1 only, so a
  // browser, proxy or VPN that reaches localhost as 127.0.0.1 gets "connection refused".
  // Browsers fall back from ::1 to 127.0.0.1, so http://localhost:5173/ keeps working.
  server: {
    host: '127.0.0.1',
    port: 5173,
    watch: { ignored: HEAVY_ASSET_DIRS },
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
})
