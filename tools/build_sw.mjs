/* Writes sw.js with the list of files the app needs and a hash of each. Run it after every change:
     node tools/build_sw.mjs          write sw.js
     node tools/build_sw.mjs --check  fail if sw.js is out of date (used by the tests) */
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), at = f => path.join(ROOT, f);
const walk = d => fs.readdirSync(at(d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]);
const files = ['index.html', 'manifest.webmanifest', ...walk('app').filter(f => /\.(js|css)$/.test(f)), ...walk('data').filter(f => f.endsWith('.json')), 'fonts/literata-latin.woff2', ...walk('icons').filter(f => f.endsWith('.png'))].sort();
const hash = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 10), list = Object.fromEntries(files.map(f => [f, hash(fs.readFileSync(at(f)))])), tpl = fs.readFileSync(at('tools/sw.template.js'), 'utf8');
const version = fs.readFileSync(at('app/version.js'), 'utf8').match(/VERSION = '([^']+)'/)[1];
const out = tpl.replace("'__CACHE__'", `'ed-${version}-${hash(JSON.stringify(list) + tpl)}'`).replace('__FILES__', JSON.stringify(list, null, 2)).replace('/* English Daily service worker. Generated', '/* English Daily service worker. DO NOT EDIT: generated');
if (process.argv.includes('--check')) { if (!fs.existsSync(at('sw.js')) || fs.readFileSync(at('sw.js'), 'utf8') !== out) { console.error('sw.js is out of date: run node tools/build_sw.mjs'); process.exit(1); } console.log('sw.js is up to date,', files.length, 'files'); }
else { fs.writeFileSync(at('sw.js'), out); console.log(`sw.js: ${files.length} files, ${Math.round(files.reduce((n, f) => n + fs.statSync(at(f)).size, 0) / 1024)} KB, cache ${out.match(/'(ed-[^']+)'/)[1]}`); }
