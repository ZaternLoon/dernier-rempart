import { createHash } from 'node:crypto';
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Écrit sw.js dans le dossier compilé : le modèle `src/app/sw.js`, complété de l'empreinte de chaque fichier publié. */
const serviceWorker = (dist: string): Plugin => ({
  name: 'service-worker',
  apply: 'build',
  closeBundle() {
    const files: Record<string, string> = {};
    for (const f of readdirSync(dist, { recursive: true, withFileTypes: true })) {
      const p = `${f.parentPath}/${f.name}`.replaceAll('\\', '/').slice(dist.length + 1);
      if (f.isFile() && p !== 'sw.js' && p !== 'manifest.webmanifest' && !p.startsWith('icones/'))
        files[p] = createHash('sha256').update(readFileSync(`${dist}/${p}`)).digest('hex').slice(0, 10);
    }
    const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1))),
      page = readFileSync(`${dist}/index.html`, 'utf8'),
      css = readFileSync(`${dist}/${Object.keys(sorted).find((p) => /^assets\/jeu-.*\.css$/.test(p))}`, 'utf8'),
      // ce que citent la page et sa feuille de style, plus les fichiers de la scène « Boot »
      shell = Object.keys(sorted).filter(
        (p) =>
          p === 'index.html' ||
          page.includes(`"./${p}"`) ||
          css.includes(`(../${p})`) ||
          ['assets/ui/ui.webp', 'assets/ui/ui.json', 'assets/ui/slices.json'].includes(p),
      );
    writeFileSync(
      `${dist}/sw.js`,
      readFileSync('src/app/sw.js', 'utf8')
        .replace('__FILES__', JSON.stringify(sorted))
        .replace('__SHELL__', JSON.stringify(shell)),
    );
  },
});

/** Version de test : un nom et des icônes à elle, pour ne jamais la confondre avec le jeu public, même installée à côté de lui. */
const edition = (dist: string): Plugin => ({
  name: 'version-de-test',
  apply: 'build',
  transformIndexHtml: (page) =>
    page
      .replace('<title>Dernier Rempart</title>', '<title>Dernier Rempart (version de test)</title>\n    <meta name="robots" content="noindex" />')
      .replace('name="claude:search" content="', '$&Version de test, avec sa propre sauvegarde. ')
      .replace('name="apple-mobile-web-app-title" content="Dernier Rempart"', 'name="apple-mobile-web-app-title" content="Rempart Test"'),
  writeBundle() {
    const f = `${dist}/manifest.webmanifest`,
      m = JSON.parse(readFileSync(f, 'utf8'));
    writeFileSync(f, JSON.stringify({ ...m, name: 'Dernier Rempart (test)', short_name: 'Rempart Test' }, null, 2));
    cpSync('src/app/essai', dist, { recursive: true });
  },
});

/** Version de test : les descriptions des personnages voyagent dans le programme (`src/core/sheets.ts`), pas en fichiers séparés. */
const joined = (dist: string): Plugin => {
  const units = readdirSync('public/assets/units').filter((f) => f.endsWith('.json'));
  return {
    name: 'planches-jointes',
    apply: 'build',
    enforce: 'pre',
    load(id) {
      if (!id.replaceAll('\\', '/').endsWith('/src/core/sheets.ts')) return null;
      const all = Object.fromEntries(units.map((f) => [`units/${f.slice(0, -5)}`, JSON.parse(readFileSync(`public/assets/units/${f}`, 'utf8'))]));
      return `export const SHEETS = JSON.parse(${JSON.stringify(JSON.stringify(all))});`;
    },
    writeBundle() {
      units.forEach((f) => rmSync(`${dist}/assets/units/${f}`));
    },
  };
};

// base relative : le dossier compilé fonctionne dans n'importe quel sous-répertoire
export default defineConfig(({ mode }) => {
  const essai = mode === 'essai',
    dist = essai ? 'dist-essai' : 'dist';
  return {
    base: './',
    build: { outDir: dist, target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 2500, rollupOptions: { input: { jeu: 'index.html', galerie: 'galerie.html' } } },
    server: { port: 5173 },
    plugins: [...(essai ? [edition(dist), joined(dist)] : []), serviceWorker(dist)],
  };
});
