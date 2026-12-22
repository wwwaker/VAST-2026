import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const frontend = new URL('../../../frontend/', import.meta.url);
const require = createRequire(new URL('package.json', frontend));
const {build} = require('esbuild');
await build({
  entryPoints: [fileURLToPath(new URL('src/features/provenance/index.tsx', frontend))],
  outdir: fileURLToPath(new URL('../build/provenance', frontend)),
  bundle: true,
  minify: true,
  format: 'iife',
  jsx: "automatic",
  target: 'es2022',
  logLevel: 'info',
});
