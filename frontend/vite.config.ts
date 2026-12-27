import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// The files of the looks keep their names when they are drawn anew, and are kept for a day on the way and on the device. So their address carries a print of what is in them (FE-A24).
const print = (dir: string) => { const h = createHash('md5'), add = (d: string) => { for (const f of readdirSync(d, { withFileTypes: true })) if (f.isFile()) h.update(f.name).update(readFileSync(`${d}/${f.name}`)); else if (d !== 'public/looks') { h.update(f.name); add(`${d}/${f.name}`) } }; add(dir); return h.digest('hex').slice(0, 8) }
const LOOKS = { css: print('public/looks'), ...Object.fromEntries(['t', 'room', 'acts', 'moods', 'icon'].map(d => [d, print(`public/looks/${d}`)])) } as Record<string, string>
let out = 'dist'
const looks: Plugin = {
  name: 'looks', apply: 'build',
  configResolved: c => { out = c.build.outDir },
  transformIndexHtml: html => {
    const to = html.replace('/looks/icon/tron.webp', `$&?v=${LOOKS.icon}`).replace(`'.css" onerror`, `'.css?v=${LOOKS.css}" onerror`)
    if (to.split('?v=').length !== 3) throw new Error('index.html: a look file without its print')
    return to
  },
  closeBundle() { for (const f of readdirSync(`${out}/looks`)) if (f.endsWith('.css')) writeFileSync(`${out}/looks/${f}`, readFileSync(`${out}/looks/${f}`, 'utf8').replace(/url\("?(\/looks\/[^")?]+)"?\)/g, `url("$1?v=${LOOKS.css}")`)) },
}

export default defineConfig({
  define: { __LOOKS__: JSON.stringify(LOOKS) },
  plugins: [
    looks,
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
        globIgnores: ['**/node_modules/**/*', 'looks/**', 'vendor/**'],   // many looks: only the chosen one is kept on the device (below); the command line of Agents (vendor/) comes when it is opened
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
          { src: '/icon-room-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-room-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-room-tile-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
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
