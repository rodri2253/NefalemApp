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
import { bestBuy, bestSell, STATION_FACTOR } from './production.js';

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
