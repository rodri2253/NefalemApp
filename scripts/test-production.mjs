// Pruebas del motor de cálculo: node scripts/test-production.mjs
import assert from 'node:assert/strict';
import { productionBonus, returnRate, evaluate, DEFAULT_SETTINGS, specialtyCity } from '../src/lib/production.js';
import * as prodLib from '../src/lib/production.js';

const pct = (x) => Math.round(x * 10000) / 100;
let n = 0;
const check = (name, fn) => {
  fn();
  n++;
  console.log('  ✓', name);
};

console.log('Tasa de retorno (valores de referencia de las guías):');
check('Refinado en ciudad sin bonus, sin foco = 15,25 %', () =>
  assert.equal(pct(returnRate(productionBonus({ kind: 'refine', group: 'planks', city: 'Thetford', focus: false, daily: 0 }))), 15.25));
check('Refinado en ciudad con bonus = 36,71 %', () =>
  assert.equal(pct(returnRate(productionBonus({ kind: 'refine', group: 'planks', city: 'Fort Sterling', focus: false, daily: 0 }))), 36.71));
check('Refinado en ciudad con bonus + foco = 53,92 %', () =>
  assert.equal(pct(returnRate(productionBonus({ kind: 'refine', group: 'planks', city: 'Fort Sterling', focus: true, daily: 0 }))), 53.92));
check('Refinado con bonus + foco + diario 20 = 57,81 %', () =>
  assert.equal(pct(returnRate(productionBonus({ kind: 'refine', group: 'planks', city: 'Fort Sterling', focus: true, daily: 20 }))), 57.81));
check('Crafteo espada en Lymhurst = 24,81 %', () =>
  assert.equal(pct(returnRate(productionBonus({ kind: 'craft', group: 'weapons/sword', city: 'Lymhurst', focus: false, daily: 0 }))), 24.81));
check('Crafteo espada en Lymhurst con foco = 47,92 %', () =>
  assert.equal(pct(returnRate(productionBonus({ kind: 'craft', group: 'weapons/sword', city: 'Lymhurst', focus: true, daily: 0 }))), 47.92));
check('Crafteo espada en Thetford con foco = 43,50 %', () =>
  assert.equal(pct(returnRate(productionBonus({ kind: 'craft', group: 'weapons/sword', city: 'Thetford', focus: true, daily: 0 }))), 43.5));

console.log('Ciudades de especialidad:');
check('Armadura de placas -> Bridgewatch', () => assert.equal(specialtyCity('craft', 'armors/plate_armor'), 'Bridgewatch'));
check('Casco de placas -> Fort Sterling', () => assert.equal(specialtyCity('craft', 'head/plate_helmet'), 'Fort Sterling'));
check('Escudos -> Martlock', () => assert.equal(specialtyCity('craft', 'offhands/shieldtype'), 'Martlock'));
check('Bolsas -> Brecilien', () => assert.equal(specialtyCity('craft', 'bags/bags'), 'Brecilien'));
check('Lingotes -> Thetford', () => assert.equal(specialtyCity('refine', 'metalbars'), 'Thetford'));
check('Monturas -> sin especialidad', () => assert.equal(specialtyCity('craft', 'mounts/basemounts'), null));

console.log('Cálculo completo (precios inventados):');
const now = new Date().toISOString().slice(0, 19);
const p = (sell, buy) => ({ sell, sellDate: now, buy, buyDate: now });
const prices = {
  T4_METALBAR: { Thetford: p(100, 90), Lymhurst: p(120, 80) },
  T4_LEATHER: { Martlock: p(200, 150), Lymhurst: p(180, 100) },
  T4_MAIN_SWORD: { Lymhurst: p(10000, 7000), Caerleon: p(12000, 6000), 'Black Market': p(0, 9000) },
  T4_ARTEFACT_X: { Caerleon: p(5000, 1000) },
};
const settings = { ...DEFAULT_SETTINGS, stationFee: 500, premium: true, focus: false, daily: 0 };
const sword = ['weapons/sword', 1, 1286, 384, 0, [['T4_METALBAR', 16, 1], ['T4_LEATHER', 8, 1]]];
const r = evaluate('craft', 'T4_MAIN_SWORD', sword, prices, settings);
const rrr = 33 / 133;
const expectedMat = 16 * 100 * (1 - rrr) + 8 * 180 * (1 - rrr);
const expectedFee = 384 * 0.1125 * 5; // 216 (ejemplo de albiondatabase)
const expectedNet = 12000 * (1 - 0.025 - 0.04);
check('Ciudad automática = Lymhurst', () => assert.equal(r.city, 'Lymhurst'));
check('Compra metal en Thetford (más barato)', () => assert.equal(r.ingredients[0].buy.city, 'Thetford'));
check('Compra cuero en Lymhurst (más barato)', () => assert.equal(r.ingredients[1].buy.city, 'Lymhurst'));
check('Tasa de estación = 216', () => assert.equal(r.stationFee, expectedFee));
check('Coste de materiales con retorno', () => assert.ok(Math.abs(r.matCost - expectedMat) < 1e-6));
check('Vende en Caerleon (orden de venta, mejor neto)', () => assert.equal(r.sell.city, 'Caerleon'));
check('Profit = neto - materiales - tasa', () => assert.ok(Math.abs(r.profit - (expectedNet - expectedMat - expectedFee)) < 1e-6));

const r2 = evaluate('craft', 'T4_MAIN_SWORD', sword, prices, { ...settings, sellMode: 'instant', premium: false });
check('Venta instantánea sin premium: Mercado Negro 9000 × 0,92', () => {
  assert.equal(r2.sell.city, 'Black Market');
  assert.ok(Math.abs(r2.sell.net - 9000 * 0.92) < 1e-6);
});

const r3 = evaluate('craft', 'T4_MAIN_SWORD', sword, prices, { ...settings, buyMode: 'order' });
check('Compra con orden: metal 80 × 1,025 en Lymhurst (orden más baja)', () => {
  assert.equal(r3.ingredients[0].buy.city, 'Lymhurst');
  assert.ok(Math.abs(r3.ingredients[0].buy.unit - 82) < 1e-9);
});

const art = ['weapons/axe', 1, 1715, 1280, 0, [['T4_METALBAR', 20, 1], ['T4_ARTEFACT_X', 1, 0]]];
const r4 = evaluate('craft', 'T4_2H_X', art, { ...prices, T4_2H_X: { Martlock: p(30000, 0) } }, settings);
check('El artefacto no se devuelve', () => {
  assert.equal(r4.ingredients[1].effective, 1);
  assert.equal(r4.ingredients[1].cost, 5000);
});

const stale = { T4_METALBAR: { Thetford: { sell: 1, sellDate: '2020-01-01T00:00:00', buy: 0, buyDate: null } } };
const r5 = evaluate('craft', 'T4_MAIN_SWORD', sword, stale, settings);
check('Precios antiguos se ignoran -> faltan precios, sin profit', () => {
  assert.equal(r5.missing, true);
  assert.equal(r5.profit, null);
});

const potion = ['consumables/potions', 5, 768, 4320, 0, [['T4_METALBAR', 10, 1]]];
const r6 = evaluate('craft', 'T6_POT', potion, { ...prices, T6_POT: { Brecilien: p(1000, 0) } }, settings);
check('Pociones: 5 unidades por fabricación, profit por unidad = profit / 5', () => {
  assert.equal(r6.city, 'Brecilien');
  assert.ok(Math.abs(r6.profitPerUnit - r6.profit / 5) < 1e-9);
  assert.ok(Math.abs(r6.revenue - 5 * 1000 * 0.935) < 1e-9);
});

const hist = { T4_MAIN_SWORD: { Lymhurst: { avg: 11000, perDay: 30 }, Caerleon: { avg: 9000, perDay: 4 } } };
const r7 = evaluate('craft', 'T4_MAIN_SWORD', sword, prices, { ...settings, sellMode: 'history' }, hist);
check('Precio medio 7 días: vende en Lymhurst a 11000 × 0,935, con volumen', () => {
  assert.equal(r7.sell.city, 'Lymhurst');
  assert.ok(Math.abs(r7.sell.net - 11000 * 0.935) < 1e-9);
  assert.equal(r7.sell.perDay, 30);
});
check('Precio actual también informa del volumen de esa ciudad', () => {
  const r8 = evaluate('craft', 'T4_MAIN_SWORD', sword, prices, settings, hist);
  assert.equal(r8.sell.city, 'Caerleon');
  assert.equal(r8.sell.perDay, 4);
});

const { sortRows } = await import('../src/lib/sort.js');
{
  check('Ranking: lo que se vende de verdad va antes que un anuncio absurdo sin ventas', () => {
    const rows = [
      { id: 'troll', profitPerUnit: 9e6, sell: { perDay: null } },
      { id: 'real', profitPerUnit: 500, sell: { perDay: 20 } },
      { id: 'nodata', profitPerUnit: null, sell: null },
    ];
    assert.deepEqual(sortRows(rows, 'profit').map((r) => r.id), ['real', 'troll', 'nodata']);
  });
}

console.log('Buscador:');
{
  const { parseItems, matchesSearch, normalize } = await import('../src/lib/albion.js');
  const items = parseItems([
    ['T4_BAG', 'Bolsa del iniciado', "Adept's Bag"],
    ['T5_LOOTBAG_1V1_ARENA_RANK_UP_BRONZE1', 'Cofre de Arena 1v1 - Bronce I', '1v1 Arena Chest - Bronze I'],
  ]);
  const find = (q) => items.filter((it) => matchesSearch(it, normalize(q).split(/\s+/).filter(Boolean))).map((i) => i.id);
  check('«bag» encuentra la bolsa y no el cofre de arena (cuyo id contiene LOOTBAG)', () => assert.deepEqual(find('bag'), ['T4_BAG']));
  check('Busca en español sin tildes: «bolsa iniciado»', () => assert.deepEqual(find('bolsa iniciado'), ['T4_BAG']));
  check('Un id interno con «_» también funciona: «t5_lootbag»', () =>
    assert.deepEqual(find('t5_lootbag'), ['T5_LOOTBAG_1V1_ARENA_RANK_UP_BRONZE1']));
}

console.log('Pesca:');
const { analyzeSauces, analyzeFish } = await import('../src/lib/fishing.js');
const fishing = {
  chop: { T4_FISH_FRESHWATER_ALL_COMMON: 4, T5_FISH_FRESHWATER_SWAMP_RARE: 20 },
  fish: { T4_FISH_FRESHWATER_ALL_COMMON: ['common', 4], T5_FISH_FRESHWATER_SWAMP_RARE: ['rare', 20] },
  sauces: {
    T1_FISHSAUCE_LEVEL1: [['T1_FISHCHOPS', 15], ['T1_SEAWEED', 1]],
    T1_FISHSAUCE_LEVEL2: [['T1_FISHCHOPS', 45], ['T1_SEAWEED', 3]],
    T1_FISHSAUCE_LEVEL3: [['T1_FISHCHOPS', 135], ['T1_SEAWEED', 9]],
  },
};
const fp = {
  T1_FISHCHOPS: { Caerleon: p(200, 180) },
  T1_SEAWEED: { Caerleon: p(400, 350) },
  T1_FISHSAUCE_LEVEL1: { Brecilien: p(4000, 3000) },
  T1_FISHSAUCE_LEVEL2: { Brecilien: p(11000, 9000) },
  T1_FISHSAUCE_LEVEL3: { Brecilien: p(30000, 25000) },
  T4_FISH_FRESHWATER_ALL_COMMON: { Martlock: p(1000, 900) },
  T5_FISH_FRESHWATER_SWAMP_RARE: { Thetford: p(2000, 1500) },
};
const fs0 = { ...settings, stationFee: 0 };
const sauces0 = analyzeSauces(fishing, fp, fs0, {}, 0);
check('Salsa .1 sin retorno: coste = 15×200 + 1×400 = 3400', () => assert.equal(sauces0[0].buyCost, 3400));
check('Salsa .1: profit = 4000×0,935 − 3400 = 340', () => assert.ok(Math.abs(sauces0[0].profit - (4000 * 0.935 - 3400)) < 1e-9));
check('Salsa .1: valor por trozo = (3740 − 400) / 15', () => assert.ok(Math.abs(sauces0[0].perChop - (3740 - 400) / 15) < 1e-9));
const sauces15 = analyzeSauces(fishing, fp, fs0, {}, 0.1525);
check('Salsa .3 con retorno 15,25 %: usa 135 × 0,8475 trozos', () => assert.ok(Math.abs(sauces15[2].chopsUsed - 135 * 0.8475) < 1e-9));
const fishRows0 = analyzeFish(fishing, fp, fs0, {}, 0, sauces0);
const pike = fishRows0.find((r) => r.id === 'T4_FISH_FRESHWATER_ALL_COMMON');
const clam = fishRows0.find((r) => r.id === 'T5_FISH_FRESHWATER_SWAMP_RARE');
const bestPerChop = Math.max(200 * 0.935, ...sauces0.map((s) => s.perChop));
check('Lucio (4 trozos): vale más venderlo entero (935 > 4 × mejor trozo)', () => {
  assert.ok(Math.abs(pike.chopValue - 4 * bestPerChop) < 1e-9);
  assert.equal(pike.decision, 'sell');
});
check('Almeja rara (20 trozos): conviene trocearla', () => {
  assert.ok(Math.abs(clam.chopValue - 20 * bestPerChop) < 1e-9);
  assert.equal(clam.decision, 'chop');
});
check('Coste del trozo comprando el lucio = 1000 / 4', () => assert.equal(pike.costPerChop, 250));
const fishRows15 = analyzeFish(fishing, fp, fs0, {}, 0.1525, sauces15);
check('Con retorno 15,25 % cada pez rinde 4 / 0,8475 trozos', () =>
  assert.ok(Math.abs(fishRows15.find((r) => r.type === 'common').chopsPerFish - 4 / 0.8475) < 1e-9));

check('Mejor venta: prefiere la ciudad con ventas reales a un anuncio caro que nadie compra', () => {
  const { bestSell } = prodLib;
  const pr = { X: { 'Fort Sterling': p(955, 0), Martlock: p(400, 390) } };
  const hi = { X: { Martlock: { avg: 330, perDay: 5000 } } };
  assert.equal(bestSell(pr, 'X', settings, hi).city, 'Martlock');
  assert.equal(bestSell(pr, 'X', settings, {}).city, 'Fort Sterling'); // sin historial: el anuncio más alto
});

check('Anuncio inflado (955 con media vendida 351): se usa la media y se marca', () => {
  const pr = { X: { 'Fort Sterling': p(955, 398) } };
  const hi = { X: { 'Fort Sterling': { avg: 351, perDay: 33000 } } };
  const s = prodLib.sellAt(pr, 'X', 'Fort Sterling', settings, hi);
  assert.equal(s.inflated, 955);
  assert.equal(s.listed, 351);
  assert.ok(Math.abs(s.net - 351 * 0.935) < 1e-9);
});
check('Anuncio normal (400 con media 330): se usa el anuncio', () => {
  const s = prodLib.sellAt({ X: { M: p(400, 0) } }, 'X', 'M', settings, { X: { M: { avg: 330, perDay: 10 } } });
  assert.equal(s.inflated, undefined);
  assert.equal(s.listed, 400);
});

console.log('Comparativa de salsas por ciudad:');
const { compareByCity } = await import('../src/lib/fishing.js');
const cp = {
  T1_FISHCHOPS: { Caerleon: p(200, 180), Brecilien: p(260, 240) },
  T1_SEAWEED: { Caerleon: p(400, 350), Brecilien: p(300, 280) },
  T1_FISHSAUCE_LEVEL1: { Caerleon: p(3000, 2500), Brecilien: p(4000, 3000) },
  T1_FISHSAUCE_LEVEL2: { Brecilien: p(11000, 9000) },
  T1_FISHSAUCE_LEVEL3: {},
};
const cmp = compareByCity(fishing, cp, fs0, {}, 0);
check('Muestra sólo ciudades con datos, en orden', () => assert.deepEqual(cmp.cities, ['Caerleon', 'Brecilien']));
check('Fabricar .1 en Caerleon sin viajar: 3000×0,935 − (15×200 + 400)', () =>
  assert.ok(Math.abs(cmp.local.T1_FISHSAUCE_LEVEL1.Caerleon.profit - (3000 * 0.935 - 3400)) < 1e-9));
check('Fabricar .1 en Brecilien sin viajar: 4000×0,935 − (15×260 + 300)', () =>
  assert.ok(Math.abs(cmp.local.T1_FISHSAUCE_LEVEL1.Brecilien.profit - (4000 * 0.935 - 4200)) < 1e-9));
check('Mejor sitio para fabricar .1 sin viajar = Brecilien (−460 es mejor que −595 en Caerleon)', () =>
  assert.equal(cmp.summary.T1_FISHSAUCE_LEVEL1.bestLocal.city, 'Brecilien'));
check('Comprar .1 en Caerleon (3000) y revender en Brecilien: 4000×0,935 − 3000 = 740', () => {
  const f = cmp.summary.T1_FISHSAUCE_LEVEL1.flip;
  assert.equal(f.from, 'Caerleon');
  assert.equal(f.to, 'Brecilien');
  assert.ok(Math.abs(f.gain - 740) < 1e-9);
});
check('Salsa .3 sin datos en ninguna ciudad: sin profit ni reventa', () => {
  assert.equal(cmp.summary.T1_FISHSAUCE_LEVEL3.bestLocal, null);
  assert.equal(cmp.summary.T1_FISHSAUCE_LEVEL3.flip, null);
});
check('Casillas «comprar aquí»: trozos más baratos en Caerleon, algas en Brecilien', () => {
  assert.equal(cmp.best.T1_FISHCHOPS.buy.city, 'Caerleon');
  assert.equal(cmp.best.T1_SEAWEED.buy.city, 'Brecilien');
});

console.log('Clips:');
{
  const { parseClipUrl, validateClip } = await import('../src/lib/clips.js');
  const yt = parseClipUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s');
  check('YouTube normal → reproductor youtube-nocookie y miniatura', () => {
    assert.equal(yt.provider, 'youtube');
    assert.equal(yt.embed(), 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0');
    assert.equal(yt.url, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  });
  check('YouTube corto (youtu.be) y Shorts', () => {
    assert.equal(parseClipUrl('https://youtu.be/dQw4w9WgXcQ?si=abc').id, 'dQw4w9WgXcQ');
    assert.equal(parseClipUrl('https://youtube.com/shorts/dQw4w9WgXcQ').id, 'dQw4w9WgXcQ');
  });
  check('Clip de Twitch (dos formatos) con el dominio de la web como «parent»', () => {
    const a = parseClipUrl('https://clips.twitch.tv/FunnyClipSlug-AbC123');
    const b = parseClipUrl('https://www.twitch.tv/canal/clip/FunnyClipSlug-AbC123?filter=clips');
    assert.equal(a.id, 'FunnyClipSlug-AbC123');
    assert.equal(b.id, 'FunnyClipSlug-AbC123');
    assert.equal(a.embed('rodri2253.github.io'), 'https://clips.twitch.tv/embed?clip=FunnyClipSlug-AbC123&parent=rodri2253.github.io&autoplay=true');
  });
  check('Streamable', () => assert.equal(parseClipUrl('https://streamable.com/abc12').embed(), 'https://streamable.com/e/abc12?autoplay=1'));
  check('Medal: sólo enlace, sin reproductor', () => {
    const m = parseClipUrl('https://medal.tv/games/albion-online/clips/abcDEF123/xyz');
    assert.equal(m.provider, 'medal');
    assert.equal(m.embed, null);
  });
  check('Rechaza: http, otras webs, javascript:, IDs falsos, enlaces de vídeo de Twitch que no son clips', () => {
    for (const bad of [
      'http://youtube.com/watch?v=dQw4w9WgXcQ',
      'https://evil.com/watch?v=dQw4w9WgXcQ',
      'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ',
      'javascript:alert(1)',
      'https://www.youtube.com/watch?v=<script>',
      'https://www.youtube.com/watch?v=short',
      'https://www.twitch.tv/canal',
      'https://clips.twitch.tv/"><img>',
      '',
      'no es un enlace',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ' + 'x'.repeat(300),
    ])
      assert.equal(parseClipUrl(bad), null, bad);
  });
  const { applyLike } = await import('../src/lib/clips.js');
  const base = [
    { id: 'a', like_count: 2 },
    { id: 'b', like_count: 0 },
  ];
  check('Me gusta: suma 1 y lo marca, sin tocar los demás clips ni la lista original', () => {
    const r = applyLike(base, new Set(), 'a', true);
    assert.equal(r.clips[0].like_count, 3);
    assert.equal(r.clips[1].like_count, 0);
    assert.ok(r.liked.has('a'));
    assert.equal(base[0].like_count, 2);
  });
  check('Quitar me gusta: resta 1 y lo desmarca', () => {
    const r = applyLike(base, new Set(['a']), 'a', false);
    assert.equal(r.clips[0].like_count, 1);
    assert.ok(!r.liked.has('a'));
  });
  check('El contador nunca baja de 0', () => assert.equal(applyLike(base, new Set(), 'b', false).clips[1].like_count, 0));
  check('Formulario: valida título, descripción y categoría', () => {
    const ok = { url: 'https://youtu.be/dQw4w9WgXcQ', title: 'Gank épico', description: '', category: 'gank' };
    assert.equal(validateClip(ok), null);
    assert.match(validateClip({ ...ok, title: ' a ' }), /al menos 3/);
    assert.match(validateClip({ ...ok, title: 'x'.repeat(101) }), /máximo 100/);
    assert.match(validateClip({ ...ok, description: 'x'.repeat(301) }), /máximo 300/);
    assert.match(validateClip({ ...ok, category: 'hack' }), /categoría/);
    assert.match(validateClip({ ...ok, url: 'https://evil.com/x' }), /no es válido/);
  });
}

console.log(`\n${n} pruebas superadas`);
