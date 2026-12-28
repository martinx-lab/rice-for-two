import { build } from 'esbuild';
import { mkdir, copyFile } from 'node:fs/promises';
await mkdir('release/build', { recursive: true });
await build({ entryPoints: ['server.mjs'], outfile: 'release/server.mjs', bundle: true, format: 'esm', platform: 'node', target: 'node24' });
for (const f of ['app.js','app.css','favicon.svg','meal.svg']) await copyFile('build/'+f, 'release/build/'+f);
await copyFile('scf_bootstrap', 'release/scf_bootstrap');
console.log('CloudBase HTTP function package: release/');
