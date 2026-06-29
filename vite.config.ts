import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // The deployment URL is read from the environment (.env / .env.local),
  // never hardcoded. Only its PATH ends up in the build (asset URLs + SW scope).
  const env = loadEnv(mode, process.cwd(), '');
  const ACCESS_URL = env.PWA_ACCESS_URL || 'https://example.com/app/';
  const base = new URL(ACCESS_URL).pathname.replace(/\/?$/, '/');
  const ENTRY_FILE = 'app.html';

  return {
    base,
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        includeAssets: ['favicon.svg', 'icons/apple-touch-icon-180.png'],
        manifest: {
          id: base,
          name: 'Počasí — meteogram',
          short_name: 'Počasí',
          description:
            'Rychlé spuštění meteogramu z meteo.pl podle GPS nebo uložených míst.',
          lang: 'cs',
          dir: 'ltr',
          start_url: base + ENTRY_FILE,
          scope: base,
          display: 'standalone',
          display_override: ['standalone', 'minimal-ui'],
          orientation: 'portrait',
          theme_color: '#0b1026',
          background_color: '#0b1026',
          categories: ['weather', 'utilities'],
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
            { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,json,woff2,webmanifest}'],
          navigateFallback: base + 'index.html',
          navigateFallbackAllowlist: [new RegExp('^' + base)],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        },
        devOptions: { enabled: false },
      }),
    ],
    build: { target: 'es2020', cssTarget: 'chrome80', sourcemap: false },
  };
});

