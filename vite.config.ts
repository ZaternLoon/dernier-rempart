import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Écrit dist/sw.js : le modèle `src/app/sw.js`, complété de l'empreinte de chaque fichier publié. */
const serviceWorker = (): Plugin => ({
  name: 'service-worker',
  apply: 'build',
  closeBundle() {
    const files: Record<string, string> = {};
    for (const f of readdirSync('dist', { recursive: true, withFileTypes: true })) {
      const p = `${f.parentPath}/${f.name}`.replaceAll('\\', '/').slice('dist/'.length);
      if (f.isFile() && p !== 'sw.js' && p !== 'manifest.webmanifest' && !p.startsWith('icones/'))
        files[p] = createHash('sha256').update(readFileSync('dist/' + p)).digest('hex').slice(0, 10);
    }
    const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1))),
      page = readFileSync('dist/index.html', 'utf8'),
      css = readFileSync('dist/' + Object.keys(sorted).find((p) => /^assets\/jeu-.*\.css$/.test(p)), 'utf8'),
      // ce que citent la page et sa feuille de style, plus les fichiers de la scène « Boot »
      shell = Object.keys(sorted).filter(
        (p) =>
          p === 'index.html' ||
          page.includes(`"./${p}"`) ||
          css.includes(`(../${p})`) ||
          ['assets/ui/ui.webp', 'assets/ui/ui.json', 'assets/ui/slices.json'].includes(p),
      );
    writeFileSync(
      'dist/sw.js',
      readFileSync('src/app/sw.js', 'utf8')
        .replace('__FILES__', JSON.stringify(sorted))
        .replace('__SHELL__', JSON.stringify(shell)),
    );
  },
});

// base relative : le dossier dist/ fonctionne dans n'importe quel sous-répertoire
export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 2500, rollupOptions: { input: { jeu: 'index.html', galerie: 'galerie.html' } } },
  server: { port: 5173 },
  plugins: [serviceWorker()],
});
