// Motor de cálculo de refinado y crafteo.
//
// Mecánicas (fuentes: datos oficiales del juego en ao-bin-dumps y guías de la comunidad,
// ver README):
// - Tasa de retorno de recursos (RRR) = B / (100 + B), con B = bonus de producción total en %.
//   · Base en ciudades reales, Caerleon y Brecilien: 18
//   · Especialidad de refinado de la ciudad: +40
//   · Especialidad de crafteo de la ciudad: +15
//   · Foco: +59
//   · Bonus diario: +10 o +20 (si toca a esa categoría)
// - Sólo se devuelven los ingredientes que el juego marca como retornables
//   (los artefactos, animales de montura, etc. no se devuelven).
// - Tasa de estación = valor de objeto × 0,1125 × (tasa por 100 de nutrición) / 100.
// - Mercado: orden de venta = 2,5 % de publicación + impuesto (4 % premium / 8 % sin premium).
//   Venta instantánea a orden de compra = sólo impuesto. Orden de compra = 2,5 % de publicación.

import { CITIES } from './albion.js';

export const BASE_BONUS = 18;
export const REFINE_SPECIALTY = 40;
export const CRAFT_SPECIALTY = 15;
export const FOCUS_BONUS = 59;
export const SETUP_FEE = 0.025;
export const STATION_FACTOR = 0.1125;

export const PRODUCTION_CITIES = CITIES.filter((c) => c !== 'Black Market');
export const BUY_CITIES = PRODUCTION_CITIES; // En el Mercado Negro no se puede comprar

export const REFINE_FAMILIES = [
  { id: 'planks', label: 'Tablas (madera)', raw: 'Madera', city: 'Fort Sterling' },
  { id: 'metalbars', label: 'Lingotes (mineral)', raw: 'Mineral', city: 'Thetford' },
  { id: 'cloth', label: 'Tela (fibra)', raw: 'Fibra', city: 'Lymhurst' },
  { id: 'leather', label: 'Cuero (piel)', raw: 'Piel', city: 'Martlock' },
  { id: 'stoneblock', label: 'Bloques (piedra)', raw: 'Piedra', city: 'Bridgewatch' },
];

// Especialidades de crafteo por ciudad (+15 %)
const CRAFT_CITY = {
  'weapons/sword': 'Lymhurst',
  'weapons/bow': 'Lymhurst',
  'weapons/arcanestaff': 'Lymhurst',
  'weapons/axe': 'Martlock',
  'weapons/quarterstaff': 'Martlock',
  'weapons/froststaff': 'Martlock',
  'weapons/crossbow': 'Bridgewatch',
  'weapons/dagger': 'Bridgewatch',
  'weapons/cursestaff': 'Bridgewatch',
  'weapons/mace': 'Thetford',
  'weapons/naturestaff': 'Thetford',
  'weapons/firestaff': 'Thetford',
  'weapons/hammer': 'Fort Sterling',
  'weapons/spear': 'Fort Sterling',
  'weapons/holystaff': 'Fort Sterling',
  'weapons/knuckles': 'Caerleon',
  'weapons/shapeshifterstaff': 'Caerleon',
  'armors/plate_armor': 'Bridgewatch',
  'armors/leather_armor': 'Thetford',
  'armors/cloth_armor': 'Fort Sterling',
  'head/plate_helmet': 'Fort Sterling',
  'head/leather_helmet': 'Lymhurst',
  'head/cloth_helmet': 'Thetford',
  'shoes/plate_shoes': 'Martlock',
  'shoes/leather_shoes': 'Lymhurst',
  'shoes/cloth_shoes': 'Bridgewatch',
  'consumables/potions': 'Brecilien',
  'consumables/food': 'Caerleon',
};

export function specialtyCity(kind, group) {
  if (kind === 'refine') return REFINE_FAMILIES.find((f) => f.id === group)?.city || null;
  if (CRAFT_CITY[group]) return CRAFT_CITY[group];
  if (group.startsWith('offhands/')) return 'Martlock';
  if (group.startsWith('bags/') || group.startsWith('capes/')) return 'Brecilien';
  if (group.startsWith('gathering/')) return 'Caerleon';
  return null; // monturas y otros: sólo el 18 % base
}

// Categorías para el filtro de la pestaña de crafteo
export const CRAFT_CATEGORIES = [
  { id: 'weapons', label: 'Armas', test: (g) => g.startsWith('weapons/') },
  { id: 'armors', label: 'Armaduras', test: (g) => g.startsWith('armors/') },
  { id: 'head', label: 'Cascos', test: (g) => g.startsWith('head/') },
  { id: 'shoes', label: 'Botas', test: (g) => g.startsWith('shoes/') },
  { id: 'offhands', label: 'Secundarias', test: (g) => g.startsWith('offhands/') },
  { id: 'bags', label: 'Bolsas', test: (g) => g.startsWith('bags/') },
  { id: 'capes', label: 'Capas', test: (g) => g.startsWith('capes/') },
  { id: 'potions', label: 'Pociones', test: (g) => g === 'consumables/potions' },
  { id: 'food', label: 'Comida', test: (g) => g === 'consumables/food' },
  { id: 'mounts', label: 'Monturas', test: (g) => g.startsWith('mounts/') },
  { id: 'gathering', label: 'Herramientas y equipo de recolección', test: (g) => g.startsWith('gathering/') },
];

export function productionBonus({ kind, group, city, focus, daily }) {
  let b = BASE_BONUS;
  if (city && city === specialtyCity(kind, group)) b += kind === 'refine' ? REFINE_SPECIALTY : CRAFT_SPECIALTY;
  if (focus) b += FOCUS_BONUS;
  b += Number(daily) || 0;
  return b;
}

export function returnRate(bonus) {
  return bonus / (100 + bonus);
}

function isFresh(date, maxAgeHours) {
  if (!date) return false;
  if (!maxAgeHours) return true;
  return Date.now() - new Date(date + 'Z').getTime() <= maxAgeHours * 3600000;
}

/** Mejor precio de compra de un ingrediente entre las ciudades permitidas */
export function bestBuy(prices, id, settings) {
  const byCity = prices[id] || {};
  let best = null;
  for (const city of settings.buyCities) {
    if (!BUY_CITIES.includes(city)) continue;
    const p = byCity[city];
    if (!p) continue;
    let unit = 0;
    let date = null;
    if (settings.buyMode === 'order') {
      if (p.buy && isFresh(p.buyDate, settings.maxAge)) {
        unit = p.buy * (1 + SETUP_FEE);
        date = p.buyDate;
      }
    } else if (p.sell && isFresh(p.sellDate, settings.maxAge)) {
      unit = p.sell;
      date = p.sellDate;
    }
    if (unit && (!best || unit < best.unit)) best = { city, unit, listed: settings.buyMode === 'order' ? p.buy : p.sell, date };
  }
  return best;
}

/**
 * Mejor ciudad para vender (precio neto tras tasas).
 * sellMode: 'order' (orden de venta al precio actual), 'instant' (a la mejor orden de compra)
 * o 'history' (orden de venta al precio medio realmente vendido en los últimos 7 días).
 */
export function bestSell(prices, id, settings, history = {}) {
  const byCity = prices[id] || {};
  const hist = history[id] || {};
  const tax = settings.premium ? 0.04 : 0.08;
  let best = null;
  for (const city of settings.sellCities) {
    const p = byCity[city];
    const h = hist[city];
    let net = 0;
    let listed = 0;
    let date = null;
    if (settings.sellMode === 'history') {
      if (h?.avg) {
        listed = h.avg;
        net = h.avg * (1 - SETUP_FEE - tax);
      }
    } else if (!p) {
      continue;
    } else if (settings.sellMode === 'instant') {
      if (p.buy && isFresh(p.buyDate, settings.maxAge)) {
        listed = p.buy;
        net = p.buy * (1 - tax);
        date = p.buyDate;
      }
    } else if (p.sell && isFresh(p.sellDate, settings.maxAge)) {
      listed = p.sell;
      net = p.sell * (1 - SETUP_FEE - tax);
      date = p.sellDate;
    }
    if (net && (!best || net > best.net)) best = { city, net, listed, date, perDay: h?.perDay ?? null, avg: h?.avg ?? null };
  }
  return best;
}

/** Ciudad donde se produce: la elegida por el usuario o la de especialidad */
export function productionCity(kind, group, settings) {
  if (settings.craftCity && settings.craftCity !== 'auto') return settings.craftCity;
  return specialtyCity(kind, group) || 'Caerleon';
}

/**
 * Calcula el resultado de una receta.
 * recipe = [grupo, cantidadCreada, foco, valorObjeto, plata, ingredientes]
 * Devuelve valores por "tanda" (una fabricación) y por unidad.
 */
export function evaluate(kind, id, recipe, prices, settings, history = {}) {
  const [group, amount, focusCost, value, silver, resources] = recipe;
  const city = productionCity(kind, group, settings);
  const bonus = productionBonus({ kind, group, city, focus: settings.focus, daily: settings.daily });
  const rrr = returnRate(bonus);

  let missing = false;
  let matCost = 0;
  const ingredients = resources.map(([rid, count, returnable]) => {
    const buy = bestBuy(prices, rid, settings);
    if (!buy) missing = true;
    const effective = returnable ? count * (1 - rrr) : count;
    const cost = buy ? buy.unit * effective : 0;
    matCost += cost;
    return { id: rid, count, returnable: !!returnable, effective, buy, cost };
  });

  const stationFee = (value * STATION_FACTOR * (Number(settings.stationFee) || 0)) / 100 + silver;
  const sell = bestSell(prices, id, settings, history);
  const revenue = sell ? sell.net * amount : 0;
  const totalCost = matCost + stationFee;
  const complete = !missing && !!sell;
  const profit = complete ? revenue - totalCost : null;

  // Plata ganada por cada punto de foco (comparando con y sin foco)
  let silverPerFocus = null;
  if (complete && focusCost > 0) {
    const bNo = productionBonus({ kind, group, city, focus: false, daily: settings.daily });
    const bYes = productionBonus({ kind, group, city, focus: true, daily: settings.daily });
    const saved = ingredients.reduce(
      (s, ing) => s + (ing.returnable ? ing.buy.unit * ing.count * (returnRate(bYes) - returnRate(bNo)) : 0),
      0
    );
    silverPerFocus = saved / focusCost;
  }

  return {
    id,
    kind,
    group,
    amount,
    focusCost,
    city,
    bonus,
    rrr,
    ingredients,
    stationFee,
    matCost,
    totalCost,
    sell,
    revenue,
    complete,
    missing,
    profit,
    profitPerUnit: profit == null ? null : profit / amount,
    costPerUnit: totalCost / amount,
    margin: profit == null || totalCost <= 0 ? null : profit / totalCost,
    silverPerFocus,
  };
}

export const DEFAULT_SETTINGS = {
  server: 'europe',
  lang: 'en',
  premium: true,
  focus: false,
  daily: 0,
  stationFee: 500,
  buyMode: 'instant',
  sellMode: 'order',
  maxAge: 48,
  buyCities: BUY_CITIES,
  sellCities: CITIES,
  autoRefresh: false,
};

const SETTINGS_KEY = 'nefalem.production.settings';

export function loadSettings() {
  try {
    const s = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
    s.buyCities = s.buyCities.filter((c) => BUY_CITIES.includes(c));
    s.sellCities = s.sellCities.filter((c) => CITIES.includes(c));
    return s;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}
