import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      filename: 'sw7.js',
      devOptions: { enabled: true },
      workbox: {
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        skipWaiting: true,
        clientsClaim: true,
        navigateFallbackDenylist: [/^\/bao(\/|\.md$)/],   // /bao.md is a file an agent or a person opens, not a page of the app
        globIgnores: ['**/node_modules/**/*', 'looks/**'],   // 80 looks: only the chosen one is kept on the device (below)
        runtimeCaching: [
          {
            urlPattern: /\/looks\//,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'looks', expiration: { maxEntries: 300 }, cacheableResponse: { statuses: [200] } },
          },
          {
            // Cover images — cache aggressively, but fall back to network if cache miss
            urlPattern: /\/(api|media)\/covers\//,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'covers',
              expiration: { maxEntries: 1000, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Artist images — same
            urlPattern: /\/(api|media)\/artist-images\//,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'artist-images',
              expiration: { maxEntries: 500, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Stable library lists — serve from cache instantly, revalidate in background
            urlPattern: /\/api(\/v1)?\/(artists|albums|stats)(\?|$)/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'api-data',
              expiration: { maxEntries: 200, maxAgeSeconds: 7 * 24 * 60 * 60 },
            },
          },
          {
            // Search and tracks — network first (fresher results)
            urlPattern: /\/api(\/v1)?\/(tracks|search)/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-data-search',
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 100, maxAgeSeconds: 24 * 60 * 60 },
            },
          },
        ],
      },
      manifest: {
        name: 'Cozyroom',
        short_name: 'Cozyroom',
        theme_color: '#0b0a09',
        background_color: '#0b0a09',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icon-hearth-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-hearth-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-hearth-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: {
    proxy: {
      '/api': 'http://localhost:8080',
      '/stream': 'http://localhost:8080',
      '/media': 'http://localhost:8080',
      '/stream-video': 'http://localhost:8080',
      '/hls': 'http://localhost:8080',
    },
  },
  build: {
    outDir: '../backend/dist',
    emptyOutDir: true,
  },
})
