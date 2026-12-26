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
      // market data is fetched live (network first) so it is never precached
      workbox: { navigateFallbackDenylist: [/data\//] },
      manifest: {
        name: 'ED Carrier Trader',
        short_name: 'Carrier Trader',
        start_url: '/',
        display: 'standalone',
        background_color: '#0b0d12',
        theme_color: '#ff7100',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
});
