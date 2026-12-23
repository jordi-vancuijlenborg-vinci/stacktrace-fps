import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  // Chemins relatifs : le build fonctionne à n'importe quelle adresse, dont /stacktrace/.
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // Un rechargement à chaud au milieu d'un test de navigateur le ferait échouer.
    hmr: mode !== 'e2e',
  },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  test: { include: ['tests/**/*.test.ts'] },
}));
