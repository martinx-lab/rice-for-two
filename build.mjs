import {build} from 'esbuild';
import {mkdir,copyFile} from 'node:fs/promises';
await mkdir('build',{recursive:true});
await build({entryPoints:['app/page.tsx'],outfile:'build/app.js',bundle:true,minify:true,jsx:'automatic',platform:'browser',define:{'process.env.NODE_ENV':'"production"'}});
await build({entryPoints:['app/api/deepseek.ts'],outfile:'build/ai.mjs',bundle:true,format:'esm',platform:'node'});
for(const [a,b] of [['app/globals.css','build/app.css'],['public/favicon.svg','build/favicon.svg'],['public/meal.svg','build/meal.svg']]) await copyFile(a,b);
