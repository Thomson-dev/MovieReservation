import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    proxy: {
      // The browser calls http://localhost:5173/api/..., Vite forwards it to ASP.NET.
      // Same origin from the browser's point of view, so no CORS setup is needed in development.
      '/api': {
        // HTTPS port from Properties/launchSettings.json. Not the HTTP one (5001):
        // the backend's UseHttpsRedirection would redirect the browser to 7001 and trigger CORS.
        target: 'https://localhost:7001',
        changeOrigin: true,
        // The ASP.NET dev certificate is self-signed; allow it. Development only.
        secure: false,
      },
    },
  },
})
