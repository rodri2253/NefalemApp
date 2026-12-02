// Descarga los datos oficiales de objetos (ao-data / ao-bin-dumps) y genera
// public/recipes.json con las recetas de refinado y crafteo.
//
// Formato de salida:
// {
//   "refine": { "<idMercado>": Receta },
//   "craft":  { "<idMercado>": Receta }
// }
// Receta = [grupo, cantidadCreada, focoBase, valorObjeto, plataExtra, [[idIngrediente, cantidad, seDevuelve(1|0)], ...]]
//   grupo: para refinado, el tipo de recurso (planks, metalbar, cloth, leather, stoneblock);
//          para crafteo, "shopcategory/shopsubcategory1" (ej. "weapons/sword").
//   valorObjeto: valor del objeto de la receta completa (base de la tasa de estación).
//
// Uso: npm run update-recipes
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = 'https://raw.githubusercontent.com/ao-data/ao-bin-dumps/master/items.json';
const NAMES = 'https://raw.githubusercontent.com/ao-data/ao-bin-dumps/master/formatted/items.json';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'recipes.json');

const CRAFT_CATEGORIES = new Set(['weapons', 'armors', 'head', 'shoes', 'offhands', 'bags', 'capes', 'mounts', 'gathering']);
const CONSUMABLES = new Set(['food', 'potions']);
// Ingredientes que no se pueden comprar en el mercado (puntos de facción, fichas, misiones)
const UNBUYABLE = /FACTION_.*_TOKEN|ARTEFACT_TOKEN_FAVOR|QUESTITEM|_TOKEN_/;

const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const marketId = (name, ench) => (Number(ench) > 0 ? `${name}@${Number(ench)}` : name);

console.log('Descargando datos de objetos...');
const [raw, namesRaw] = await Promise.all([
  fetch(SOURCE).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  }),
  fetch(NAMES).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  }),
]);
const tradable = new Set(namesRaw.map((i) => i.UniqueName).filter((id) => /^T[1-8]_/.test(id)));

// Índice: idMercado -> { item, ench, reqs, itemvalue }
const index = new Map();
for (const [, list] of Object.entries(raw.items)) {
  if (!Array.isArray(list)) continue;
  for (const it of list) {
    const name = it['@uniquename'];
    if (!name) continue;
    const baseEnch = Number(it['@enchantmentlevel'] || 0);
    index.set(marketId(name, baseEnch), {
      it,
      ench: baseEnch,
      reqs: arr(it.craftingrequirements),
      itemvalue: it['@itemvalue'] != null ? Number(it['@itemvalue']) : null,
    });
    for (const en of arr(it.enchantments?.enchantment)) {
      const lvl = Number(en['@enchantmentlevel']);
      index.set(marketId(name, lvl), {
        it,
        ench: lvl,
        reqs: arr(en.craftingrequirements),
        itemvalue: en['@itemvalue'] != null ? Number(en['@itemvalue']) : null,
      });
    }
  }
}

// Valor de objeto: el propio si existe; si no, suma de ingredientes de la receta principal
const valueCache = new Map();
function itemValue(id, depth = 0) {
  if (valueCache.has(id)) return valueCache.get(id);
  const e = index.get(id);
  let v = 0;
  if (e?.itemvalue != null) v = e.itemvalue;
  else if (e?.reqs.length && depth < 8) {
    const req = e.reqs[0];
    const amount = Number(req['@amountcrafted'] || 1);
    v = arr(req.craftresource).reduce((s, r) => s + itemValue(marketId(r['@uniquename'], r['@enchantmentlevel']), depth + 1) * Number(r['@count']), 0) / amount;
  }
  valueCache.set(id, v);
  return v;
}

function buildRecipe(group, req) {
  const res = arr(req.craftresource).map((r) => [
    marketId(r['@uniquename'], r['@enchantmentlevel']),
    Number(r['@count']),
    r['@maxreturnamount'] === '0' ? 0 : 1,
  ]);
  if (!res.length) return null;
  if (res.some(([id]) => UNBUYABLE.test(id) || !tradable.has(id))) return null;
  const amount = Number(req['@amountcrafted'] || 1);
  const value = res.reduce((s, [id, n]) => s + itemValue(id) * n, 0);
  return [group, amount, Number(req['@craftingfocus'] || 0), Math.round(value * 100) / 100, Number(req['@silver'] || 0), res];
}

const refine = {};
const craft = {};
for (const [id, e] of index) {
  if (!e.reqs.length || !tradable.has(id) || !/^T[1-8]_/.test(id)) continue;
  if (e.it['@showinmarketplace'] === 'false') continue;
  const cat = e.it['@shopcategory'];
  const sub = e.it['@shopsubcategory1'];

  if (cat === 'crafting' && sub === 'refinedresources') {
    const group = e.it['@shopsubcategory2']; // planks, metalbar, cloth, leather, stoneblock
    // Receta principal (la alternativa usa fichas de facción)
    const req = e.reqs.find((r) => !arr(r.craftresource).some((x) => UNBUYABLE.test(x['@uniquename'])));
    const rec = req && buildRecipe(group, req);
    if (rec) refine[id] = rec;
    continue;
  }

  const isCraft = CRAFT_CATEGORIES.has(cat) || (cat === 'consumables' && CONSUMABLES.has(sub));
  if (!isCraft) continue;
  // Primera receta comprable (las alternativas con fichas de favor no se compran en el mercado)
  for (const req of e.reqs) {
    const rec = buildRecipe(`${cat}/${sub}`, req);
    if (rec) {
      craft[id] = rec;
      break;
    }
  }
}

// --- Pesca ---
// chop: idPez -> trozos de pescado que da (receta de T1_FISHCHOPS)
// sauces: idSalsa -> [[ingrediente, cantidad], ...]
// fish: idPez -> [tipo ('common'|'rare'|'boss'), valorObjeto]
const chop = {};
for (const req of index.get('T1_FISHCHOPS')?.reqs || []) {
  const res = arr(req.craftresource);
  if (res.length === 1) chop[res[0]['@uniquename']] = Number(req['@amountcrafted'] || 1);
}
const sauces = {};
for (const lvl of [1, 2, 3]) {
  const id = `T1_FISHSAUCE_LEVEL${lvl}`;
  const req = index.get(id)?.reqs[0];
  if (req) sauces[id] = arr(req.craftresource).map((r) => [r['@uniquename'], Number(r['@count'])]);
}
const fish = {};
for (const id of Object.keys(chop)) {
  const e = index.get(id);
  const sub = e?.it['@shopsubcategory2'];
  fish[id] = [sub === 'common' ? 'common' : sub === 'rare' ? 'rare' : 'boss', e?.itemvalue ?? 0];
}
if (Object.keys(chop).length < 40 || Object.keys(sauces).length !== 3) throw new Error('Datos de pesca incompletos');

await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify({ refine, craft, fishing: { chop, sauces, fish } }));
console.log(
  `OK: ${Object.keys(refine).length} recetas de refinado, ${Object.keys(craft).length} de crafteo, ` +
    `${Object.keys(fish).length} peces y ${Object.keys(sauces).length} salsas en public/recipes.json`
);
