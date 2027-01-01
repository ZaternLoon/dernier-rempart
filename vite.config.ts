import { defineConfig } from 'vite';

// base relative : le dossier dist/ fonctionne dans n'importe quel sous-répertoire
export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 2500, rollupOptions: { input: { jeu: 'index.html', galerie: 'galerie.html' } } },
  server: { port: 5173 },
});
