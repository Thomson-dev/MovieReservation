import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  // Read .env / .env.local. The '' prefix loads ALL variables, not only VITE_ ones.
  // API_PROXY_TARGET deliberately has no VITE_ prefix: it is used here, by the dev
  // server, and never needs to reach the browser bundle.
  const env = loadEnv(mode, process.cwd(), '')

  // Where the dev server forwards /api requests. Defaults to the local ASP.NET API:
  // the HTTPS port from Properties/launchSettings.json. Set API_PROXY_TARGET in
  // .env.local to use another API, e.g. the deployed one on Render.
  const apiTarget = env.API_PROXY_TARGET || 'https://localhost:7001'
  const isLocalApi = new URL(apiTarget).hostname === 'localhost'

  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    build: {
      // The 3D seat view (three.js) is ~940 kB minified, but it is lazy-loaded: only the seat
      // picker downloads it. The main bundle is ~380 kB, so this limit still flags it if it
      // ever grows past 1 MB by accident.
      chunkSizeWarningLimit: 1000,
    },
    server: {
      proxy: {
        // The browser calls http://localhost:5173/api/..., Vite forwards it to the API.
        // Same origin from the browser's point of view, so no CORS setup is needed in development.
        '/api': {
          target: apiTarget,
          changeOrigin: true,
          // The ASP.NET dev certificate is self-signed, so skip the certificate check for the
          // local API only. A deployed API (Render) has a real certificate: keep checking it.
          secure: !isLocalApi,
        },
      },
    },
  }
})
