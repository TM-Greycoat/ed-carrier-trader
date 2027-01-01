import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Served from the root of a Cloudflare Pages site
export default defineConfig({
  base: '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        // Cloudflare Pages redirects /index.html -> /, and a service worker cannot serve a
        // redirected response for navigations (blank installed app), so precache '/' instead.
        globPatterns: ['**/*.{js,css,svg,png,webmanifest}'],
        additionalManifestEntries: [{ url: '/', revision: process.env.GITHUB_SHA ?? 'dev' }],
        navigateFallback: '/',
        navigateFallbackDenylist: [/^\/data\//],
      },
      manifest: {
        name: 'ED Carrier Trader',
        short_name: 'Carrier Trader',
        start_url: '/',
        display: 'standalone',
        background_color: '#0b0d12',
        theme_color: '#ff7100',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['src/**/*.test.{ts,tsx}'] },
});
