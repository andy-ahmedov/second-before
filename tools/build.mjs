import { build } from 'esbuild';
await build({
  entryPoints: ['src/app.js'],
  outfile: 'docs/game.js',
  bundle: true,
  format: 'iife',
  minify: true,
  charset: 'utf8',
  target: ['safari16', 'chrome100', 'firefox109'],
  legalComments: 'inline',
  logLevel: 'info',
});
