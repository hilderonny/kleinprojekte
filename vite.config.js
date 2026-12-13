import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      // Manifest mit Zugangsdaten laden (Basic Auth über Caddy); API nie aus dem Cache.
      useCredentials: true,
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png}'], navigateFallbackDenylist: [/\/api\//] },
      manifest: {
        name: 'Kleinprojekte',
        short_name: 'Projekte',
        lang: 'de',
        description: 'Private Kleinprojekte planen: Aufgaben, Termine, Kosten, Kontakte – auf allen Geräten',
        theme_color: '#2f6f4f',
        background_color: '#f4f2ee',
        display: 'standalone',
        start_url: './',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  server: { proxy: { '/api': 'http://127.0.0.1:3000' } },
  test: { environment: 'node' },
})
