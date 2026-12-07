/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import meta from './src/data/meta.json' with { type: 'json' };
import nike from './src/data/tables/nike.json' with { type: 'json' };
import adidas from './src/data/tables/adidas.json' with { type: 'json' };
import puma from './src/data/tables/puma.json' with { type: 'json' };
import newBalance from './src/data/tables/new-balance.json' with { type: 'json' };

const CATALOG_PATH = 'catalog/size-catalog.json';

/**
 * Publica el catálogo de tallas como JSON estático (/catalog/size-catalog.json).
 * La app lo consulta al recuperar conexión para recibir actualizaciones del catálogo.
 */
function sizeCatalogPlugin(): Plugin {
  const body = () =>
    JSON.stringify({
      version: meta.catalogVersion,
      generatedAt: meta.generatedAt,
      brands: [nike, adidas, puma, newBalance],
    });
  return {
    name: 'size-catalog',
    configureServer(server) {
      server.middlewares.use(`/${CATALOG_PATH}`, (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.end(body());
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: CATALOG_PATH, source: body() });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    sizeCatalogPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png', 'splash/*.png'],
      manifest: {
        id: '/',
        name: 'SIZE FINDER — RETAIL',
        short_name: 'Size Finder',
        description: 'Conversor de tallas de zapatillas con tablas oficiales por marca (US · EUR · CM).',
        lang: 'es-CL',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#18181b',
        background_color: '#18181b',
        categories: ['business', 'productivity', 'utilities'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Búsqueda universal de tallas', short_name: 'Universal', url: '/#/buscar' },
          { name: 'Guías de tallas', short_name: 'Guías', url: '/#/guias' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        // El catálogo publicado se sirve con NetworkFirst (no precache) para recibir actualizaciones.
        globIgnores: ['catalog/**'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname === `/${CATALOG_PATH}`,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'size-catalog',
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 2 },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
