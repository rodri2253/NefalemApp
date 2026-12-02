// Descarga la lista oficial de objetos (ao-data / ao-bin-dumps) y genera
// public/items.json en formato compacto: [[id, nombreES, nombreEN], ...]
// Uso: npm run update-items
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = 'https://raw.githubusercontent.com/ao-data/ao-bin-dumps/master/formatted/items.json';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'items.json');

console.log('Descargando lista de objetos...');
const res = await fetch(SOURCE);
if (!res.ok) throw new Error(`Error HTTP ${res.status}`);
const raw = await res.json();

const seen = new Set();
const items = [];
for (const it of raw) {
  const id = it.UniqueName;
  const names = it.LocalizedNames;
  // Solo objetos con tier (los comerciables del mercado) y con nombre
  if (!id || !names || !/^T[1-8]_/.test(id) || seen.has(id)) continue;
  seen.add(id);
  items.push([id, names['ES-ES'] || names['EN-US'], names['EN-US'] || '']);
}

await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(items));
console.log(`OK: ${items.length} objetos guardados en public/items.json`);
