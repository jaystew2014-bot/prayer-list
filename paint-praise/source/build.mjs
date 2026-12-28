import { build } from 'esbuild';
import { copyFileSync } from 'fs';
await build({ entryPoints: ['tv', 'host', 'play', 'print', 'check'].map(n => `src/${n}.js`), bundle: true, minify: true, format: 'iife', target: 'es2020', outdir: 'site', legalComments: 'none' });
copyFileSync('src/stage.css', 'site/stage.css');
