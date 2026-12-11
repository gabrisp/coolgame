#!/usr/bin/env node
// Packs a game folder (coolgame.json + its files) into one .coolgame file.
//   node pack.mjs examples/diana            -> dist/diana.coolgame
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.error('Uso: node pack.mjs <carpeta-del-juego>');
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(join(dir, 'coolgame.json'), 'utf8'));
const files = {};
const walk = (d) => {
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name !== 'coolgame.json' && !name.startsWith('.')) files[relative(dir, p).split('\\').join('/')] = readFileSync(p, 'utf8');
  }
};
walk(dir);
const total = Object.values(files).reduce((n, t) => n + t.length, 0);
if (total > 150_000) throw new Error(`Ocupa ${total} caracteres; el máximo es 150000`);
if (!files[manifest.entry ?? 'index.html']) throw new Error(`Falta ${manifest.entry ?? 'index.html'}`);
mkdirSync('dist', { recursive: true });
const out = join('dist', `${manifest.id}.coolgame`);
writeFileSync(out, JSON.stringify({ ...manifest, files }, null, 2) + '\n');
console.log(`${out} (${Object.keys(files).length} archivos, ${total} caracteres)`);
