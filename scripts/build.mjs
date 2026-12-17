import { build } from 'esbuild';
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');

const shared = {
  entryPoints: ['src/index.js'],
  bundle: true,
  external: ['react', 'react-dom'],
  // ES2015 so older bundlers (webpack 4) can still parse the output.
  target: 'es2015',
  platform: 'neutral',
  legalComments: 'none',
  logLevel: 'warning',
};

await build({ ...shared, format: 'esm', outfile: 'dist/react-onclickoutside.mjs' });
await build({ ...shared, format: 'cjs', outfile: 'dist/react-onclickoutside.cjs.js' });

// One hand-written declaration file serves both module formats.
copyFileSync('types/index.d.ts', 'dist/index.d.ts');
copyFileSync('types/index.d.ts', 'dist/index.d.mts');
