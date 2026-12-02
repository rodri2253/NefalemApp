// Cálculos de pesca: ¿trocear o vender cada pez?, salsas de pescado .1/.2/.3
//
// Datos del juego (ao-bin-dumps):
// - Trocear: cada pez da una cantidad fija de Trozos de pescado (T1_FISHCHOPS).
//   Comunes T1..T8: 1, 2, 3, 4, 6, 8, 10, 14 · Raros T3/T5/T7: 10, 20, 30 · Tiburón: 200.
// - Salsas: Básica (.1) = 15 trozos + 1 alga · Elaborada (.2) = 45 + 3 · Especial (.3) = 135 + 9.
//   Se usan para encantar comida: 3 / 9 / 27 salsas en los platos de pescado, 10 / 30 / 90 en otras comidas.
// - Ni trocear ni hacer salsas usan foco (la receta no tiene coste de foco).
//   La tasa de retorno se deja configurable: por defecto 15,25 % (bonus base 18 % de ciudad real),
//   0 % en islas y refugios.
import { bestBuy, bestSell, buyAt, sellAt, isFresh, STATION_FACTOR } from './production.js';
import { CITIES } from './albion.js';

export const CHOPS = 'T1_FISHCHOPS';
export const SEAWEED = 'T1_SEAWEED';
export const SAUCE_IDS = ['T1_FISHSAUCE_LEVEL1', 'T1_FISHSAUCE_LEVEL2', 'T1_FISHSAUCE_LEVEL3'];
export const SAUCE_LEVEL = { T1_FISHSAUCE_LEVEL1: 1, T1_FISHSAUCE_LEVEL2: 2, T1_FISHSAUCE_LEVEL3: 3 };

// Dónde se pesca cada pez (según su identificador)
const ZONES = [
  [/SALTWATER_ALL_BOSS/, 'Mar (jefe de pesca)'],
  [/SALTWATER/, 'Agua salada (costa)'],
  [/FRESHWATER_ALL/, 'Agua dulce (cualquier bioma)'],
  [/FOREST/, 'Agua dulce · Bosque'],
  [/MOUNTAIN/, 'Agua dulce · Montaña'],
  [/HIGHLANDS/, 'Agua dulce · Tierras altas'],
  [/STEPPE/, 'Agua dulce · Estepa'],
  [/SWAMP/, 'Agua dulce · Pantano'],
  [/AVALON/, 'Agua dulce · Caminos de Avalon'],
  [/DRAGON_AREA/, 'Agua dulce · Zona del dragón'],
];

export function fishZone(id) {
  return ZONES.find(([re]) => re.test(id))?.[1] || '';
}

export const FISH_FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'fresh', label: 'Comunes de agua dulce', test: (id, t) => t === 'common' && id.includes('FRESHWATER') },
  { id: 'salt', label: 'Comunes de agua salada', test: (id, t) => t === 'common' && id.includes('SALTWATER') },
  { id: 'rare', label: 'Raros', test: (id, t) => t === 'rare' },
  { id: 'boss', label: 'Tiburón', test: (id, t) => t === 'boss' },
];

export const returnFactor = (rrr) => 1 - Math.min(Math.max(rrr, 0), 0.95);

const stationFee = (value, settings) => (value * STATION_FACTOR * (Number(settings.stationFee) || 0)) / 100;

/**
 * Salsas: coste comprando trozos y algas, venta y profit.
 * También calcula cuánto vale cada trozo si lo conviertes en esa salsa (para comparar con vender los trozos).
 */
export function analyzeSauces(fishing, prices, settings, history, rrr) {
  const k = returnFactor(rrr);
  const chopsBuy = bestBuy(prices, CHOPS, settings);
  const chopsSell = bestSell(prices, CHOPS, settings, history);
  const seaweedBuy = bestBuy(prices, SEAWEED, settings);

  return SAUCE_IDS.map((id) => {
    const recipe = fishing.sauces[id] || [];
    const nChops = recipe.find(([r]) => r === CHOPS)?.[1] || 0;
    const nSeaweed = recipe.find(([r]) => r === SEAWEED)?.[1] || 0;
    const fee = stationFee(nChops * 1 + nSeaweed * 1, settings); // valor de objeto: trozo = 1, alga = 1
    const sell = bestSell(prices, id, settings, history);
    const buyCost =
      chopsBuy && seaweedBuy ? nChops * k * chopsBuy.unit + nSeaweed * k * seaweedBuy.unit + fee : null;
    const profit = sell && buyCost != null ? sell.net - buyCost : null;
    // Valor de un trozo convertido en salsa (restando algas y tasa)
    const perChop = sell && seaweedBuy && nChops ? (sell.net - nSeaweed * k * seaweedBuy.unit - fee) / (nChops * k) : null;
    return {
      id,
      level: SAUCE_LEVEL[id],
      nChops,
      nSeaweed,
      chopsUsed: nChops * k,
      seaweedUsed: nSeaweed * k,
      fee,
      chopsBuy,
      seaweedBuy,
      sell,
      buyCost,
      profit,
      margin: profit != null && buyCost > 0 ? profit / buyCost : null,
      perChop,
      chopsSell,
    };
  });
}

/**
 * Comparativa por ciudad de trozos, algas y las 3 salsas.
 * Para cada ciudad: precio de venta más bajo, orden de compra más alta, media vendida en 7 días y volumen.
 * Para cada salsa y ciudad: coste de fabricarla con materiales comprados AHÍ y profit vendiéndola AHÍ
 * (sin viajar), además de la mejor compra-reventa entre ciudades.
 */
export function compareByCity(fishing, prices, settings, history, rrr) {
  const k = returnFactor(rrr);
  const items = [CHOPS, SEAWEED, ...SAUCE_IDS];
  const fresh = (d) => isFresh(d, settings.maxAge);

  const cities = CITIES.filter((c) => items.some((id) => prices[id]?.[c] || history[id]?.[c]));

  const cells = {}; // id -> ciudad -> datos de mercado
  for (const id of items) {
    cells[id] = {};
    for (const city of cities) {
      const p = prices[id]?.[city];
      const h = history[id]?.[city];
      cells[id][city] = {
        sell: p?.sell && fresh(p.sellDate) ? p.sell : null,
        sellDate: p?.sellDate || null,
        buy: p?.buy && fresh(p.buyDate) ? p.buy : null,
        buyDate: p?.buyDate || null,
        avg: h?.avg ?? null,
        perDay: h?.perDay ?? null,
        buyAt: buyAt(prices, id, city, settings),
        sellAt: sellAt(prices, id, city, settings, history),
      };
    }
  }

  // Mejor ciudad de cada objeto para comprar (más barato) y vender (más neto)
  const best = {};
  for (const id of items) {
    best[id] = { buy: bestBuy(prices, id, settings), sell: bestSell(prices, id, settings, history) };
  }

  // Fabricar y vender en la misma ciudad
  const local = {}; // idSalsa -> ciudad -> { cost, net, profit }
  const summary = {};
  for (const id of SAUCE_IDS) {
    const recipe = fishing.sauces[id] || [];
    const nChops = recipe.find(([r]) => r === CHOPS)?.[1] || 0;
    const nSeaweed = recipe.find(([r]) => r === SEAWEED)?.[1] || 0;
    const fee = stationFee(nChops + nSeaweed, settings);
    local[id] = {};
    let bestLocal = null;
    for (const city of cities) {
      const ch = cells[CHOPS][city].buyAt;
      const sw = cells[SEAWEED][city].buyAt;
      const sale = cells[id][city].sellAt;
      const cost = ch && sw ? nChops * k * ch.unit + nSeaweed * k * sw.unit + fee : null;
      const profit = cost != null && sale ? sale.net - cost : null;
      local[id][city] = { cost, net: sale?.net ?? null, profit, perDay: sale?.perDay ?? null };
      if (profit != null && (!bestLocal || profit > bestLocal.profit)) bestLocal = { city, profit, perDay: sale.perDay };
    }

    // Comprar la salsa ya hecha en una ciudad y revenderla en otra
    let flip = null;
    for (const from of cities) {
      const b = cells[id][from].buyAt;
      if (!b || !settings.buyCities.includes(from)) continue;
      for (const to of cities) {
        if (to === from || !settings.sellCities.includes(to)) continue;
        const s = cells[id][to].sellAt;
        if (!s) continue;
        const gain = s.net - b.unit;
        if (!flip || gain > flip.gain) flip = { from, to, buy: b.unit, net: s.net, gain, perDay: s.perDay };
      }
    }
    // Ciudad con el precio medio realmente vendido más alto (7 días), entre las ciudades de venta elegidas
    let topAvg = null;
    for (const city of cities) {
      const c = cells[id][city];
      if (!settings.sellCities.includes(city) || c.avg == null) continue;
      if (!topAvg || c.avg > topAvg.avg) topAvg = { city, avg: c.avg, perDay: c.perDay };
    }
    summary[id] = { bestLocal, flip, topAvg, buy: best[id].buy, sell: best[id].sell };
  }

  return { cities, items, cells, best, local, summary };
}

/**
 * Para cada pez: vender directamente o trocear (y vender los trozos o hacer salsa).
 * Trocear con retorno: por cada pez gastado obtienes chops / (1 - retorno) trozos de media.
 */
export function analyzeFish(fishing, prices, settings, history, rrr, sauces) {
  const k = returnFactor(rrr);
  const chopsSell = bestSell(prices, CHOPS, settings, history);
  const chopsBuy = bestBuy(prices, CHOPS, settings);

  // Mejor destino para un trozo: venderlo o convertirlo en la salsa que más rinda
  const routes = [];
  if (chopsSell) routes.push({ kind: 'chops', label: 'vender los trozos', perChop: chopsSell.net, city: chopsSell.city });
  for (const s of sauces) {
    if (s.perChop != null) routes.push({ kind: 'sauce', level: s.level, label: `hacer salsa .${s.level}`, perChop: s.perChop, city: s.sell.city });
  }
  const bestRoute = routes.reduce((b, r) => (!b || r.perChop > b.perChop ? r : b), null);

  return Object.entries(fishing.fish).map(([id, [type, value]]) => {
    const chops = fishing.chop[id] || 0;
    const chopsPerFish = chops / k;
    // Una tasa por cada troceado; con retorno, cada pez gastado equivale a 1/k troceados
    const fee = stationFee(value, settings) / k;
    const sell = bestSell(prices, id, settings, history);
    const buy = bestBuy(prices, id, settings);
    const chopValue = bestRoute ? chopsPerFish * bestRoute.perChop - fee : null;
    const sellValue = sell ? sell.net : null;

    let decision = 'unknown';
    if (chopValue != null && sellValue != null) decision = chopValue > sellValue ? 'chop' : 'sell';
    else if (chopValue != null) decision = 'chop-nodata';
    else if (sellValue != null) decision = 'sell-nodata';

    return {
      id,
      type,
      chops,
      chopsPerFish,
      sell,
      buy,
      sellValue,
      chopValue,
      route: bestRoute,
      decision,
      difference: chopValue != null && sellValue != null ? chopValue - sellValue : null,
      // Coste de un trozo si compras este pez para trocearlo (útil para hacer salsas)
      costPerChop: buy && chopsPerFish ? (buy.unit + fee) / chopsPerFish : null,
      chopsBuy,
    };
  });
}
